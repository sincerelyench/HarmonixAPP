/**
 * Client helpers for Harmonix FastAPI.
 * Browser calls same-origin `/api/hx/*` (Next proxy → /ha/api/v1) to avoid CORS.
 * Companion chat SSE when token present. Demo codes 101–105 removed (HX-19).
 */

import { apiPath } from "@/lib/base-path";
import {
  diaryPreviewText,
  type DiaryFields,
  type DiaryMood,
} from "@/lib/diary-format";

const TOKEN_KEY = "someone_harmonix_token";
const USER_KEY = "someone_user_id";
const OPENID_KEY = "someone_stable_openid";

/** Same-origin proxy base (preferred). */
export function harmonixApiBase(): string {
  if (typeof window !== "undefined") {
    return apiPath("/api/hx");
  }
  return (
    process.env.HARMONIX_API_INTERNAL?.trim() ||
    process.env.NEXT_PUBLIC_HARMONIX_API_BASE?.trim() ||
    "http://127.0.0.1:18000/ha/api/v1"
  ).replace(/\/+$/, "");
}

export function readToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function writeToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function readDemoUserId(): number {
  if (typeof window === "undefined") return 0;
  const raw = localStorage.getItem(USER_KEY);
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

export function writeDemoUserId(id: number): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(USER_KEY, String(id));
}

function stableOpenid(): string {
  if (typeof window === "undefined") return "spa_ssr";
  let openid = localStorage.getItem(OPENID_KEY);
  if (!openid) {
    openid =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? `spa_${crypto.randomUUID()}`
        : `spa_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(OPENID_KEY, openid);
  }
  return openid;
}

/**
 * Viewer gender for ideal-portrait opposite-sex samples.
 * Prefer Harmonix GET /user/me; no demo-persona fallback (HX-19).
 */
export async function fetchViewerGender(): Promise<string | null> {
  const token = readToken();
  if (!token) return null;
  try {
    const res = await fetch(`${harmonixApiBase()}/user/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = (await res.json()) as { gender?: string | null };
      if (typeof data.gender === "string" && data.gender.trim()) {
        return data.gender.trim();
      }
    }
  } catch {
    /* ignore */
  }
  return null;
}

export type WxLoginResult = {
  access_token: string;
  user_id: number;
  is_new_user?: boolean;
};

/** Login with a stable local openid (dev) or an explicit code. */
export async function demoLogin(code?: string | number): Promise<WxLoginResult> {
  const resolved =
    code === undefined || code === null || code === ""
      ? stableOpenid()
      : String(code);
  const res = await fetch(`${harmonixApiBase()}/auth/wx_login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code: resolved }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`登录失败 (${res.status})${text ? `: ${text.slice(0, 120)}` : ""}`);
  }
  const data = (await res.json()) as WxLoginResult;
  writeToken(data.access_token);
  writeDemoUserId(data.user_id);
  return data;
}

export type DiaryEntry = {
  id: string;
  createdAt: number;
  /** 随手记的正文 */
  text: string;
  mood?: DiaryMood;
  /** Legacy structured fields; kept only for old localStorage rows */
  fields?: DiaryFields;
  /** Legacy spa single-line summary; kept for old localStorage rows */
  whatHappened?: string;
  pressure?: string;
  needs?: string;
  gratitude?: string;
  did?: string;
  todo?: string;
};

const DIARY_KEY = "someone_diary_entries";

function normalizeDiaryEntry(
  raw: Partial<DiaryEntry> & { fields?: DiaryFields },
): DiaryEntry {
  let legacyText = diaryPreviewText(raw.fields || {}, raw.whatHappened);
  if (!legacyText) {
    legacyText = diaryPreviewText(
      {
        whatHappened: raw.whatHappened || "",
        pressure: raw.pressure || "",
        needs: raw.needs || "",
        gratitude: raw.gratitude || "",
        did: raw.did || "",
        todo: raw.todo || "",
      },
      "",
    );
  }
  const text = (raw.text || "").trim() || legacyText;
  return {
    id: raw.id || `d_${Date.now().toString(36)}`,
    createdAt: raw.createdAt || Date.now(),
    text,
    mood: raw.mood,
    fields: raw.fields,
    whatHappened: text,
  };
}

export function readDiaryEntries(): DiaryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(DIARY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<DiaryEntry>[];
    return Array.isArray(parsed) ? parsed.map((e) => normalizeDiaryEntry(e)) : [];
  } catch {
    return [];
  }
}

export function appendDiaryEntry(
  entry: { text: string; mood?: DiaryMood } & { id?: string; createdAt?: number },
): DiaryEntry {
  const full = normalizeDiaryEntry({
    id: entry.id ?? `d_${Date.now().toString(36)}`,
    createdAt: entry.createdAt ?? Date.now(),
    text: entry.text,
    mood: entry.mood,
  });
  const list = [full, ...readDiaryEntries()].slice(0, 60);
  localStorage.setItem(DIARY_KEY, JSON.stringify(list));
  return full;
}

export function formatDiaryAsMessage(entry: DiaryEntry): string {
  return entry.text || diaryPreviewText(entry.fields || {}, entry.whatHappened);
}

export type ChatMessage = { role: "user" | "assistant"; content: string };

export type InventedBotFields = {
  title: string;
  subtitle: string;
  opening: string;
  system_prompt: string;
  requirement: string;
};

/**
 * Polish custom bot metadata via Harmonix POST /bots/invent.
 * Falls back to caller-provided local invent on auth/network/LLM failure.
 */
export async function inventBotRemote(requirement: string): Promise<{
  bot: InventedBotFields | null;
  polished: boolean;
  error?: string;
}> {
  const token = readToken();
  if (!token) {
    return { bot: null, polished: false, error: "尚未登录" };
  }
  const res = await fetch(`${harmonixApiBase()}/bots/invent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ requirement }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    return {
      bot: null,
      polished: false,
      error: `invent 失败 (${res.status})${text ? `: ${text.slice(0, 120)}` : ""}`,
    };
  }
  const data = (await res.json()) as {
    bot?: InventedBotFields;
    polished?: boolean;
  };
  if (!data.bot?.title) {
    return { bot: null, polished: false, error: "invent 响应缺少 bot" };
  }
  return { bot: data.bot, polished: Boolean(data.polished) };
}

/**
 * Stream companion / Personal Agent chat via Harmonix.
 * Companion SSE uses { type: "delta", text } — must read `text`.
 * Pass agentBrief for 合拍 AI Personal Agent mode (custom bots / diary).
 * LLM traits/explain only — never scoring / state transitions.
 */
export async function streamCompanionChat(opts: {
  message: string;
  sessionId?: string | null;
  agentBrief?: string | null;
  agentTitle?: string | null;
  onDelta: (text: string) => void;
  onMeta?: (meta: Record<string, unknown>) => void;
  signal?: AbortSignal;
}): Promise<{ sessionId: string | null; error?: string }> {
  const token = readToken();
  if (!token) {
    return {
      sessionId: null,
      error: "尚未登录 Harmonix。",
    };
  }

  const body: Record<string, unknown> = {
    message: opts.message,
    session_id: opts.sessionId || undefined,
  };
  const brief = opts.agentBrief?.trim();
  if (brief) body.agent_brief = brief;
  const title = opts.agentTitle?.trim();
  if (title) body.agent_title = title;

  const res = await fetch(`${harmonixApiBase()}/companion/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
    signal: opts.signal,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    return {
      sessionId: opts.sessionId ?? null,
      error:
        res.status === 503
          ? "AI 暂时不可用，请稍后重试。"
          : `对话失败 (${res.status})${text ? `: ${text.slice(0, 160)}` : ""}`,
    };
  }

  if (!res.body) {
    return { sessionId: opts.sessionId ?? null, error: "无流式响应。" };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let sessionId = opts.sessionId ?? null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() ?? "";
    for (const chunk of chunks) {
      const line = chunk
        .split("\n")
        .map((l) => l.trim())
        .find((l) => l.startsWith("data:"));
      if (!line) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      try {
        const evt = JSON.parse(payload) as {
          event?: string;
          type?: string;
          content?: string;
          delta?: string;
          text?: string;
          message?: string;
          session_id?: string;
          [k: string]: unknown;
        };
        const kind = evt.event || evt.type;
        if (kind === "delta") {
          const piece = String(evt.text ?? evt.delta ?? evt.content ?? "");
          if (piece) opts.onDelta(piece);
        } else if (kind === "meta") {
          if (typeof evt.session_id === "string") sessionId = evt.session_id;
          opts.onMeta?.(evt);
        } else if (kind === "error") {
          return {
            sessionId,
            error: String(evt.message ?? evt.content ?? "AI 返回错误"),
          };
        } else if (evt.delta || evt.text || evt.content) {
          // tolerate providers that omit type
          opts.onDelta(String(evt.text ?? evt.delta ?? evt.content ?? ""));
        }
      } catch {
        // ignore malformed SSE lines
      }
    }
  }

  return { sessionId };
}

/**
 * Personal Agent control plane — writes server authoritative control state.
 * Pause/approve bypass the model. Client remains display/input/approval only.
 */
export async function paControl(body: {
  command: "pause" | "resume" | "approve_action" | "stop_action" | "stop_all";
  action_id?: string;
  note?: string;
}): Promise<{ state?: unknown; error?: string; via_model?: boolean }> {
  const token = readToken();
  if (!token) return { error: "未登录" };
  const res = await fetch(`${harmonixApiBase()}/personal-agent/control`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    return { error: `控制写入失败 (${res.status}) ${text.slice(0, 120)}` };
  }
  return (await res.json()) as { state?: unknown; via_model?: boolean };
}

export async function paFetchState(): Promise<{
  state?: unknown;
  harness_prefix?: string;
  harness_tail?: string;
  error?: string;
}> {
  const token = readToken();
  if (!token) return { error: "未登录" };
  const res = await fetch(`${harmonixApiBase()}/personal-agent/state`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    return { error: `拉取权威状态失败 (${res.status})` };
  }
  return (await res.json()) as {
    state?: unknown;
    harness_prefix?: string;
    harness_tail?: string;
  };
}

export async function paUpsertFocus(body: {
  title: string;
  detail?: string;
  focus_id?: string;
  revision?: string;
  status?: "active" | "paused" | "done";
}): Promise<{ state?: unknown; error?: string }> {
  const token = readToken();
  if (!token) return { error: "未登录" };
  const res = await fetch(`${harmonixApiBase()}/personal-agent/focus`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    return { error: `Focus 写入失败 (${res.status})` };
  }
  return (await res.json()) as { state?: unknown };
}

export async function paIdleCompress(): Promise<{ state?: unknown; error?: string }> {
  const token = readToken();
  if (!token) return { error: "未登录" };
  const res = await fetch(`${harmonixApiBase()}/personal-agent/context/idle-compress`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return { error: `空闲压缩失败 (${res.status})` };
  return (await res.json()) as { state?: unknown };
}

export type RelationshipProfilePillars = {
  self_profile?: string[];
  ideal_partner_profile?: string[];
  relationship_priorities?: string[];
  growth_plan?: string[];
};

function mergeProfileLines(existing: string[], incoming: string[], max = 20): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of [...existing, ...incoming]) {
    const s = String(raw || "").trim();
    if (!s || seen.has(s)) continue;
    seen.add(s);
    out.push(s.slice(0, 80));
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Merge specialty-bot deposits into FastAPI relationship-profile (readable archive).
 * Replaces only provided pillars after merging with GET; never scores / transitions.
 */
export async function mergeRelationshipProfile(
  partial: RelationshipProfilePillars,
): Promise<{ ok: boolean; error?: string }> {
  const token = readToken();
  if (!token) return { ok: false, error: "未登录" };
  try {
    const getRes = await fetch(`${harmonixApiBase()}/user/relationship-profile`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const current = getRes.ok
      ? ((await getRes.json()) as RelationshipProfilePillars)
      : {};
    const body: RelationshipProfilePillars = {};
    if (partial.ideal_partner_profile) {
      body.ideal_partner_profile = mergeProfileLines(
        current.ideal_partner_profile || [],
        partial.ideal_partner_profile,
      );
    }
    if (partial.relationship_priorities) {
      body.relationship_priorities = mergeProfileLines(
        current.relationship_priorities || [],
        partial.relationship_priorities,
      );
    }
    if (partial.self_profile) {
      body.self_profile = mergeProfileLines(
        current.self_profile || [],
        partial.self_profile,
      );
    }
    if (partial.growth_plan) {
      body.growth_plan = mergeProfileLines(
        current.growth_plan || [],
        partial.growth_plan,
      );
    }
    if (!Object.keys(body).length) return { ok: true };
    const patchRes = await fetch(`${harmonixApiBase()}/user/relationship-profile`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    if (!patchRes.ok) {
      return { ok: false, error: `写回档案失败 (${patchRes.status})` };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "写回档案网络失败" };
  }
}

/** Ranked matches — deterministic scoring lives on Harmonix backend. */
export async function fetchMatches(): Promise<{
  items: unknown[];
  error?: string;
}> {
  const token = readToken();
  if (!token) return { items: [], error: "未登录" };
  const userId = readDemoUserId();
  const res = await fetch(`${harmonixApiBase()}/match/${userId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    return {
      items: [],
      error:
        res.status === 503
          ? "匹配服务暂时不可用"
          : `拉取合拍列表失败 (${res.status})`,
    };
  }
  const data = await res.json();
  const items = Array.isArray(data)
    ? data
    : Array.isArray(data?.matches)
      ? data.matches
      : Array.isArray(data?.items)
        ? data.items
        : [];
  return { items };
}

/** Empty-state insight: fits-you count + reverse gap summaries (no names). */
export async function fetchMatchEmptyInsight(): Promise<{
  insight: import("./match-empty-insight").EmptyInsightApiPayload | null;
  error?: string;
}> {
  const token = readToken();
  if (!token) return { insight: null, error: "未登录" };
  const res = await fetch(`${harmonixApiBase()}/match/empty-insight`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    // Soft-fail: UI still shows honest placeholder copy without API.
    return {
      insight: null,
      error:
        res.status === 404
          ? undefined
          : `空状态说明暂不可用 (${res.status})`,
    };
  }
  const data = await res.json();
  if (!data || typeof data !== "object" || data.error) {
    return { insight: null };
  }
  return { insight: data as import("./match-empty-insight").EmptyInsightApiPayload };
}
