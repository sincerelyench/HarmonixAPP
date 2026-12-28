/**
 * Daily "Today" brief — shared types + client helpers for 日常生活记录/陪伴.
 *
 * The brief reads the user's recent messages, today's weather, local news and
 * the global Focus, then proposes practical suggestions (社交/穿搭/其他) and
 * one small task for the day. Deterministic data assembly; LLM only phrases
 * suggestions (fallback is deterministic). Never scores/ranks/changes match state.
 */

import { apiPath } from "@/lib/base-path";

export type TodaySuggestion = {
  category: "社交" | "穿搭" | "其他";
  title: string;
  body: string;
};

export type TodayWeather = {
  city: string;
  description: string;
  tempC: number | null;
  tempMaxC: number | null;
  tempMinC: number | null;
  precipitationProbability: number | null;
};

export type TodayNewsItem = {
  title: string;
  source?: string;
  link?: string;
  /** Set when the item came from a preference keyword query. */
  matchedPreference?: string;
};

export type TodayPermissions = {
  location?: boolean;
  notifications?: boolean;
  messages?: boolean;
  interests?: boolean;
  calendar?: boolean;
  contacts?: boolean;
  callLogs?: boolean;
  alarms?: boolean;
  sms?: boolean;
  health?: boolean;
  photos?: boolean;
  files?: boolean;
  appUsage?: boolean;
};

export const DEFAULT_TODAY_PERMISSIONS: Required<TodayPermissions> = {
  location: false,
  notifications: false,
  messages: true,
  interests: true,
  calendar: false,
  contacts: false,
  callLogs: false,
  alarms: false,
  sms: false,
  health: false,
  photos: false,
  files: false,
  appUsage: false,
};

/** Read user-authorized Today scopes from profile JSON (defaults: messages/interests on). */
export function readTodayPermissions(profile: unknown): Required<TodayPermissions> {
  const raw =
    profile && typeof profile === "object" && !Array.isArray(profile)
      ? (profile as Record<string, unknown>).today_permissions
      : null;
  const rec =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  return {
    location: rec.location === true,
    notifications: rec.notifications === true,
    messages: rec.messages !== false,
    interests: rec.interests !== false,
    calendar: rec.calendar === true,
    contacts: rec.contacts === true,
    callLogs: rec.callLogs === true,
    alarms: rec.alarms === true,
    sms: rec.sms === true,
    health: rec.health === true,
    photos: rec.photos === true,
    files: rec.files === true,
    appUsage: rec.appUsage === true,
  };
}

export type TodayBrief = {
  date: string;
  city: string;
  weather: TodayWeather | null;
  news: TodayNewsItem[];
  recentSignals: string[];
  /** Preference keywords derived deterministically from profile fields. */
  preferenceKeywords: string[];
  focus: { title: string; detail?: string; sourceMode?: string } | null;
  summary: string;
  suggestions: TodaySuggestion[];
  task: { title: string; reason: string } | null;
  generatedAt: string;
  generatedBy: "llm" | "fallback";
};

/** YYYY-MM-DD in Asia/Shanghai. */
export function todayDateKey(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export const WMO_WEATHER_ZH: Record<number, string> = {
  0: "晴",
  1: "大致晴朗",
  2: "多云",
  3: "阴",
  45: "有雾",
  48: "雾凇",
  51: "小毛毛雨",
  53: "毛毛雨",
  55: "较强毛毛雨",
  56: "冻毛毛雨",
  57: "冻毛毛雨",
  61: "小雨",
  63: "中雨",
  65: "大雨",
  66: "冻雨",
  67: "冻雨",
  71: "小雪",
  73: "中雪",
  75: "大雪",
  77: "雪粒",
  80: "小阵雨",
  81: "阵雨",
  82: "强阵雨",
  85: "小阵雪",
  86: "强阵雪",
  95: "雷阵雨",
  96: "雷阵雨伴冰雹",
  99: "强雷阵雨伴冰雹",
};

export function weatherCodeLabel(code: number | null | undefined): string {
  if (code == null) return "未知";
  return WMO_WEATHER_ZH[code] ?? "天气变化";
}

export async function fetchTodayBrief(opts?: { refresh?: boolean }): Promise<TodayBrief | null> {
  try {
    const url = apiPath(`/api/today/brief${opts?.refresh ? "?refresh=1" : ""}`);
    const res = await fetch(url, { credentials: "include", cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { brief?: TodayBrief | null };
    return data.brief ?? null;
  } catch {
    return null;
  }
}

/** Ask the server to reverse-geocode coordinates → save profile.city + clear today cache. */
export async function postTodayLocation(
  latitude: number,
  longitude: number,
): Promise<{ city: string } | null> {
  try {
    const res = await fetch(apiPath("/api/today/location"), {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ latitude, longitude }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { city?: string };
    return data.city ? { city: data.city } : null;
  } catch {
    return null;
  }
}
