/**
 * Server-side assembly for the daily "Today" brief.
 * Deterministic inputs (messages / weather / local news / global Focus) plus
 * LLM phrasing only; deterministic fallback keeps the card useful offline.
 */

import { Config, LLMClient } from "coze-coding-dev-sdk";
import { getDbPool, ensureHa2Schema } from "@/lib/db";
import { normalizeCityName } from "@/lib/city";
import { getDoubaoChatModel, getDoubaoSdkConfig } from "@/lib/ha2-ai-config";
import {
  readTodayPermissions,
  todayDateKey,
  weatherCodeLabel,
  type TodayBrief,
  type TodayNewsItem,
  type TodaySuggestion,
  type TodayWeather,
} from "@/lib/today";

const MODE_LABELS: Record<string, string> = {
  archive: "自我发现",
  companion: "日常生活记录",
  plan: "提升计划",
  ideal_girlfriend: "理想对象",
  marriage_priority: "婚恋优先级",
  marriage_story: "婚恋故事",
  dating_steward: "关系管家",
  message_coach: "表达助手",
  emotion_care: "情绪疏导",
  self_improve: "自我提高",
};

async function fetchWithTimeout(url: string, ms = 6500): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: { "user-agent": "Harmonix-AI/1.0" },
      cache: "no-store",
    });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchWithRetry(
  url: string,
  ms = 4000,
  attempts = 2,
): Promise<Response | null> {
  for (let i = 0; i < attempts; i += 1) {
    const res = await fetchWithTimeout(url, ms);
    if (res?.ok) return res;
    if (i < attempts - 1) {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  return null;
}

async function fetchWeather(city: string): Promise<TodayWeather | null> {
  if (!city) return null;
  const geoRes = await fetchWithRetry(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=zh&format=json`,
  );
  if (!geoRes?.ok) return null;
  const geo = (await geoRes.json().catch(() => null)) as {
    results?: Array<{ latitude?: number; longitude?: number; name?: string }>;
  } | null;
  const hit = geo?.results?.[0];
  if (!hit || typeof hit.latitude !== "number" || typeof hit.longitude !== "number") {
    return null;
  }
  const wRes = await fetchWithRetry(
    `https://api.open-meteo.com/v1/forecast?latitude=${hit.latitude}&longitude=${hit.longitude}` +
      "&current=temperature_2m,weather_code" +
      "&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
      "&timezone=auto&forecast_days=1",
  );
  if (!wRes?.ok) return null;
  const w = (await wRes.json().catch(() => null)) as {
    current?: { temperature_2m?: number; weather_code?: number };
    daily?: {
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
      precipitation_probability_max?: number[];
    };
  } | null;
  if (!w) return null;
  const code = w.current?.weather_code ?? null;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null);
  return {
    city,
    description: weatherCodeLabel(code),
    tempC: num(w.current?.temperature_2m),
    tempMaxC: num(w.daily?.temperature_2m_max?.[0]),
    tempMinC: num(w.daily?.temperature_2m_min?.[0]),
    precipitationProbability: num(w.daily?.precipitation_probability_max?.[0]),
  };
}

function decodeXml(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, "")
    .trim();
}

async function fetchNewsFeed(query: string, matchedPreference?: string): Promise<TodayNewsItem[]> {
  const url =
    `https://news.google.com/rss/search?q=${encodeURIComponent(query)}` +
    "&hl=zh-CN&gl=CN&ceid=CN:zh-Hans";
  const res = await fetchWithRetry(url, 4500, 2);
  if (!res?.ok) return [];
  const xml = await res.text().catch(() => "");
  if (!xml) return [];
  const items: TodayNewsItem[] = [];
  const matches = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  for (const block of matches) {
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
    const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/);
    const sourceMatch = block.match(/<source[^>]*>([\s\S]*?)<\/source>/);
    const title = titleMatch ? decodeXml(titleMatch[1]) : "";
    if (!title) continue;
    items.push({
      title: title.slice(0, 120),
      link: linkMatch ? decodeXml(linkMatch[1]) : undefined,
      source: sourceMatch ? decodeXml(sourceMatch[1]) : undefined,
      ...(matchedPreference ? { matchedPreference } : {}),
    });
    if (items.length >= 4) break;
  }
  return items;
}

async function fetchLocalNews(city: string, preferenceKeywords: string[]): Promise<TodayNewsItem[]> {
  if (!city) {
    // No city: still surface preference-based headlines when we know interests.
    const keywords = preferenceKeywords.slice(0, 2);
    if (!keywords.length) return [];
    const lists = await Promise.all(
      keywords.map((kw) => fetchNewsFeed(kw, kw).catch(() => [])),
    );
    return dedupeNews(lists.flat()).slice(0, 4);
  }
  const keywords = preferenceKeywords.slice(0, 2);
  const queries = [
    ...keywords.map((kw) => fetchNewsFeed(`${city} ${kw}`, kw).catch(() => [])),
    fetchNewsFeed(city).catch(() => []),
  ];
  const results = await Promise.all(queries);
  const prefItems = results.slice(0, keywords.length).flat();
  const cityItems = results[results.length - 1] ?? [];
  return dedupeNews([...prefItems, ...cityItems]).slice(0, 4);
}

function dedupeNews(items: TodayNewsItem[]): TodayNewsItem[] {
  const seen = new Set<string>();
  const out: TodayNewsItem[] = [];
  for (const item of items) {
    const key = item.title.replace(/\s+/g, "").slice(0, 40);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

const PREFERENCE_FIELD_KEYS = [
  "hobbies",
  "weekend_routine",
  "weekday_routine",
  "ideal_life",
  "social_preference",
  "preferred_dynamics",
  "self_description",
  "strengths",
];

const GENERIC_KEYWORDS = new Set([
  "喜欢",
  "一般",
  "没有",
  "其他",
  "等等",
  "比较",
  "自己",
  "可以",
  "一个",
  "一些",
  "什么",
  "什么都可以",
  "不限",
]);

function pushKeywords(raw: unknown, out: string[], limit: number): void {
  const pushOne = (value: string) => {
    const clean = value.replace(/\s+/g, "").replace(/^[·•\-—]+/, "").trim();
    if (clean.length < 2 || clean.length > 12) return;
    if (GENERIC_KEYWORDS.has(clean)) return;
    if (out.includes(clean)) return;
    out.push(clean);
  };
  if (typeof raw === "string") {
    for (const part of raw.split(/[,，、;；/|。\n]/)) pushOne(part);
  } else if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === "string") pushOne(item);
    }
  }
  if (out.length > limit) out.length = limit;
}

/** Deterministic interest keywords from authorized V1.1 profile fields + profile JSON. */
async function fetchPreferenceKeywords(
  userId: string,
  profile: Record<string, unknown>,
): Promise<string[]> {
  const keywords: string[] = [];
  try {
    const pool = getDbPool();
    const res = await pool.query<{ field_key: string; value: unknown }>(
      `SELECT field_key, value FROM ha2_user_profile_fields
       WHERE user_id = $1 AND field_key = ANY($2::text[])
         AND status IN ('confirmed', 'candidate', 'disputed')
         AND value IS NOT NULL
       ORDER BY CASE field_key WHEN 'hobbies' THEN 0 WHEN 'weekend_routine' THEN 1 ELSE 2 END`,
      [userId, PREFERENCE_FIELD_KEYS],
    );
    for (const row of res.rows) {
      pushKeywords(row.value, keywords, 5);
      if (keywords.length >= 5) break;
    }
  } catch {
    /* profile fields are best-effort */
  }
  if (keywords.length < 5) {
    pushKeywords(profile.hobbies, keywords, 5);
    pushKeywords(profile.interests, keywords, 5);
  }
  return keywords.slice(0, 5);
}

function asStoredMessages(value: unknown): Array<{ role: string; content: string }> {
  if (!Array.isArray(value)) return [];
  const out: Array<{ role: string; content: string }> = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const role = (item as { role?: string }).role;
    const content = (item as { content?: string }).content;
    if (typeof content !== "string" || !content.trim()) continue;
    if (role !== "user" && role !== "assistant") continue;
    out.push({ role, content: content.trim() });
  }
  return out;
}

async function fetchRecentSignals(userId: string): Promise<string[]> {
  const pool = getDbPool();
  const rows = await pool.query<{ mode: string; messages: unknown; updated_at: string | Date }>(
    `SELECT mode, messages, updated_at FROM ha2_ai_threads
     WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 6`,
    [userId],
  );
  const signals: string[] = [];
  const seen = new Set<string>();
  for (const row of rows.rows) {
    const label =
      MODE_LABELS[row.mode] ?? (row.mode.startsWith("custom_") ? "自定义助手" : row.mode);
    const messages = asStoredMessages(row.messages)
      .filter((m) => m.role === "user" && m.content.length >= 4)
      .slice(-2);
    for (const m of messages.reverse()) {
      const snippet = m.content.replace(/\s+/g, " ").slice(0, 120);
      const key = `${label}:${snippet}`;
      if (seen.has(key)) continue;
      seen.add(key);
      signals.push(`[${label}] ${snippet}`);
      if (signals.length >= 5) return signals;
    }
  }
  return signals;
}

async function fetchGlobalFocus(
  userId: string,
): Promise<{ title: string; detail?: string; sourceMode?: string } | null> {
  const pool = getDbPool();
  const res = await pool.query<{
    title: string;
    detail: string | null;
    source_mode: string | null;
  }>(
    `SELECT title, detail, source_mode FROM ha2_global_focus WHERE user_id = $1`,
    [userId],
  );
  const row = res.rows[0];
  if (!row) return null;
  return {
    title: row.title,
    detail: row.detail ?? undefined,
    sourceMode: row.source_mode ?? undefined,
  };
}

function fallbackBrief(input: {
  date: string;
  city: string;
  weather: TodayWeather | null;
  news: TodayNewsItem[];
  recentSignals: string[];
  preferenceKeywords: string[];
  focus: { title: string; detail?: string; sourceMode?: string } | null;
}): TodayBrief {
  const { date, city, weather, news, recentSignals, preferenceKeywords, focus } = input;
  const temp = weather?.tempC;
  const wet = weather?.description.match(/雨|雪|雷|阵雨|毛毛雨/);
  const cold = temp != null && temp <= 5;
  const hot = temp != null && temp >= 28;

  const outfit = wet
    ? "今天有降水，带伞并选防水一点的鞋和外套。"
    : cold
      ? `今天约 ${temp}℃，外套或厚外套 + 保暖内搭，注意早晚温差。`
      : hot
        ? `今天约 ${temp}℃，轻薄透气的衣服，注意防晒补水。`
        : "天气平稳，舒适外套 + 轻内搭即可，方便进出室内外。";
  const social = focus
    ? `围绕「${focus.title}」做一件 10 分钟能完成的小事：写下今天想推进的一步。`
    : recentSignals.length > 0
      ? "顺着你最近聊到的事，给一位相关的人发一句具体的问候或约定。"
      : "今天主动联系一位最近想起的人，或到合拍里看 1 位候选人的资料。";
  const other = weather
    ? `今天${city ? city + " " : ""}${weather.description}，${weather.precipitationProbability != null ? `降水概率 ${weather.precipitationProbability}%` : "出门前看一眼天气"}。`
    : news[0]
      ? `留意本地新闻：${news[0].title}`
      : "今天留 10 分钟给自己，记一件开心或烦心的小事。";

  const suggestions: TodaySuggestion[] = [
    { category: "社交", title: focus ? "推进你的 Focus" : "主动联系一个人", body: social },
    { category: "穿搭", title: "今日穿搭", body: outfit },
    { category: "其他", title: "今天留意", body: other },
  ];

  const preferredNews = news.find((n) => n.matchedPreference);
  const summaryParts = [
    weather
      ? `今天${city || "你所在的城市"}${weather.description}${temp != null ? `，约 ${temp}℃（${weather.tempMinC ?? "?"}~${weather.tempMaxC ?? "?"}℃）` : ""}`
      : city
        ? `今天${city}的天气暂时没取到`
        : "还没设置城市，选好城市后可以看当天天气和本地新闻",
    preferredNews
      ? `本地有一条和「${preferredNews.matchedPreference}」相关的消息：${preferredNews.title}`
      : "",
    focus ? `你的 Focus 是「${focus.title}」` : "",
    recentSignals.length ? `也看了你最近的消息，按今天的节奏给你一点建议。` : "",
  ].filter(Boolean);

  return {
    date,
    city,
    weather,
    news,
    recentSignals,
    preferenceKeywords,
    focus,
    summary: summaryParts.join("。") + "。",
    suggestions,
    task: focus
      ? {
          title: `为「${focus.title}」推进一小步`,
          reason: "来自你的全局 Focus，今天完成一件 10 分钟内能做完的小事即可。",
        }
      : {
          title: "照顾好自己，再主动联系一个人",
          reason: "结合今天的天气和最近的消息，先从轻松的一步开始。",
        },
    generatedAt: new Date().toISOString(),
    generatedBy: "fallback",
  };
}

function safeParseJson<T>(text: string): T | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]) as T;
  } catch {
    try {
      return JSON.parse(m[0].replace(/,\s*([}\]])/g, "$1")) as T;
    } catch {
      return null;
    }
  }
}

function normalizeLlmBrief(
  parsed: {
    summary?: unknown;
    suggestions?: unknown;
    task?: unknown;
  } | null,
  base: TodayBrief,
): TodayBrief {
  if (!parsed) return base;
  const suggestions: TodaySuggestion[] = [];
  if (Array.isArray(parsed.suggestions)) {
    for (const item of parsed.suggestions) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const category =
        rec.category === "穿搭" ? "穿搭" : rec.category === "社交" ? "社交" : "其他";
      const title = typeof rec.title === "string" ? rec.title.trim().slice(0, 40) : "";
      const body = typeof rec.body === "string" ? rec.body.trim().slice(0, 220) : "";
      if (!title || !body) continue;
      if (suggestions.some((s) => s.category === category)) continue;
      suggestions.push({ category, title, body });
      if (suggestions.length >= 4) break;
    }
  }
  for (const fallback of base.suggestions) {
    if (!suggestions.some((s) => s.category === fallback.category)) {
      suggestions.push(fallback);
    }
  }
  const summary =
    typeof parsed.summary === "string" && parsed.summary.trim()
      ? parsed.summary.trim().slice(0, 260)
      : base.summary;
  let task = base.task;
  if (parsed.task && typeof parsed.task === "object") {
    const rec = parsed.task as Record<string, unknown>;
    const title = typeof rec.title === "string" ? rec.title.trim().slice(0, 60) : "";
    const reason = typeof rec.reason === "string" ? rec.reason.trim().slice(0, 160) : "";
    if (title) task = { title, reason: reason || base.task?.reason || "" };
  }
  return {
    ...base,
    summary,
    suggestions,
    task,
    generatedBy: "llm",
  };
}

async function phraseWithLlm(base: TodayBrief): Promise<TodayBrief> {
  const system = `你是合拍AI「日常生活记录/陪伴」里的 Today 每日简报助手。只给出当天可执行的小建议，不打匹配分、不排序、不改任何关系状态。
严格输出一个 JSON 对象：
{
  "summary": "一两句自然的今日总结（结合天气、最近消息、Focus）",
  "suggestions": [
    {"category": "社交", "title": "≤14字", "body": "≤70字，具体可执行"},
    {"category": "穿搭", "title": "≤14字", "body": "≤70字，结合天气"},
    {"category": "其他", "title": "≤14字", "body": "≤70字"}
  ],
  "task": {"title": "今天可完成的一件小事", "reason": "为什么是它"}
}
规则：
- 只能使用输入里的天气、新闻、最近消息和 Focus，不得编造新闻、温度或用户经历。
- 只能使用输入里 city 对应的城市天气与新闻；city 为空时不要假设城市。
- 本地新闻优先引用 preferenceKeywords 相关（新闻里的 matchedPreference）的条目，用自然的话提到它和用户喜好的关联。
- 社交/交友建议要具体、轻量、尊重对方，不催促、不代发消息。
- 穿搭建议必须结合今天温度/降水/天气。
- 如果 Focus 存在，今日任务围绕 Focus 推进一小步；没有 Focus 就给一个轻松可完成的小任务。
- 语气松弛、不评判、不婚恋咨询师口吻。`;
  const context = JSON.stringify(
    {
      date: base.date,
      city: base.city,
      weather: base.weather,
      preferenceKeywords: base.preferenceKeywords,
      news: base.news.map((n) => ({
        title: n.title,
        matchedPreference: n.matchedPreference ?? null,
      })),
      recentSignals: base.recentSignals,
      focus: base.focus,
    },
    null,
    1,
  );
  const client = new LLMClient(new Config(getDoubaoSdkConfig()));
  const res = await client.invoke(
    [
      { role: "system", content: system },
      { role: "user", content: context },
    ],
    { model: getDoubaoChatModel(), temperature: 0.5 },
  );
  const text = typeof res?.content === "string" ? res.content : "";
  return normalizeLlmBrief(safeParseJson(text), base);
}

export async function buildTodayBriefForUser(
  userId: string,
  opts?: { refresh?: boolean },
): Promise<TodayBrief> {
  await ensureHa2Schema();
  const pool = getDbPool();
  const date = todayDateKey();
  if (!opts?.refresh) {
    const cached = await pool.query<{ brief: TodayBrief }>(
      `SELECT brief FROM ha2_daily_briefs WHERE user_id = $1 AND date_key = $2`,
      [userId, date],
    );
    const row = cached.rows[0];
    if (row?.brief && typeof row.brief === "object" && row.brief.date) {
      return row.brief;
    }
  }

  const userRow = await pool.query<{ profile: Record<string, unknown> | null }>(
    `SELECT profile FROM ha2_users WHERE id = $1`,
    [userId],
  );
  const profile = userRow.rows[0]?.profile ?? {};
  const permissions = readTodayPermissions(profile);
  const rawCity =
    (typeof profile.city === "string" && profile.city) ||
    (typeof profile.location === "string" && profile.location) ||
    "";
  const city = normalizeCityName(rawCity) ?? rawCity.trim().slice(0, 20);

  const preferenceKeywords = permissions.interests
    ? await fetchPreferenceKeywords(userId, profile).catch(() => [])
    : [];

  const [weather, news, recentSignals, focus] = await Promise.all([
    fetchWeather(city).catch(() => null),
    fetchLocalNews(city, preferenceKeywords).catch(() => []),
    permissions.messages ? fetchRecentSignals(userId).catch(() => []) : Promise.resolve([]),
    fetchGlobalFocus(userId).catch(() => null),
  ]);

  const base = fallbackBrief({
    date,
    city,
    weather,
    news,
    recentSignals,
    preferenceKeywords,
    focus,
  });
  let brief = base;
  try {
    brief = await phraseWithLlm(base);
  } catch (error) {
    console.warn("[today] llm phrasing failed, using fallback", error);
  }

  await pool
    .query(
      `INSERT INTO ha2_daily_briefs (user_id, date_key, brief, updated_at)
       VALUES ($1, $2, $3::jsonb, NOW())
       ON CONFLICT (user_id, date_key) DO UPDATE
         SET brief = EXCLUDED.brief, updated_at = NOW()`,
      [userId, date, JSON.stringify(brief)],
    )
    .catch(() => undefined);
  return brief;
}
