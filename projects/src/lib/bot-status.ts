/**
 * Bot-list attention dots for ha2 Grok home.
 * Red = proactive unread; yellow = seen, awaiting reply/feedback.
 * Proxies FastAPI /personal-agent/bot-status when available; localStorage fallback.
 */

import { apiPath } from "@/lib/base-path";

export type BotDot = "red" | "yellow";

export type BotStatusRow = {
  bot_id: string;
  last_proactive_at: number | null;
  last_seen_at: number | null;
  last_replied_at: number | null;
  preview: string | null;
  event_kind: string | null;
  event_id: string | null;
  dot: BotDot | null;
};

const LOCAL_KEY = "ha2_bot_status_v1";

function emptyRow(botId: string): BotStatusRow {
  return {
    bot_id: botId,
    last_proactive_at: null,
    last_seen_at: null,
    last_replied_at: null,
    preview: null,
    event_kind: null,
    event_id: null,
    dot: null,
  };
}

export function computeBotDot(row: {
  last_proactive_at?: number | null;
  last_seen_at?: number | null;
  last_replied_at?: number | null;
}): BotDot | null {
  const proactive = Number(row.last_proactive_at || 0);
  if (proactive <= 0) return null;
  const seen = Number(row.last_seen_at || 0);
  const replied = Number(row.last_replied_at || 0);
  if (seen < proactive) return "red";
  if (replied < proactive) return "yellow";
  return null;
}

function readLocalMap(): Record<string, BotStatusRow> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as { bots?: Record<string, BotStatusRow> };
    return parsed.bots && typeof parsed.bots === "object" ? parsed.bots : {};
  } catch {
    return {};
  }
}

function writeLocalMap(bots: Record<string, BotStatusRow>) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify({ bots, updated_at: Date.now() }));
  } catch {
    /* ignore */
  }
}

function upsertLocal(row: BotStatusRow) {
  const map = readLocalMap();
  const next = { ...row, dot: computeBotDot(row) };
  map[row.bot_id] = next;
  if (row.bot_id === "recommend" || row.bot_id === "match") {
    for (const alias of ["recommend", "match"]) {
      map[alias] = { ...next, bot_id: alias };
    }
  }
  writeLocalMap(map);
  return next;
}

export function listLocalBotStatus(): BotStatusRow[] {
  return Object.values(readLocalMap()).map((r) => ({
    ...r,
    dot: computeBotDot(r),
  }));
}

export function getLocalBotDot(botId: string): BotDot | null {
  const row = readLocalMap()[botId];
  return row ? computeBotDot(row) : null;
}

export function getLocalBotPreview(botId: string): string | null {
  return readLocalMap()[botId]?.preview ?? null;
}

export function markLocalProactive(
  botId: string,
  preview: string,
  opts?: { event_kind?: string; event_id?: string; at?: number },
): BotStatusRow {
  const at = opts?.at ?? Date.now();
  const prev = readLocalMap()[botId] || emptyRow(botId);
  return upsertLocal({
    ...prev,
    bot_id: botId,
    last_proactive_at: at,
    preview,
    event_kind: opts?.event_kind || "proactive",
    event_id: opts?.event_id || null,
  });
}

export function markLocalSeen(botId: string, at = Date.now()): BotStatusRow {
  const prev = readLocalMap()[botId] || emptyRow(botId);
  const proactive = Number(prev.last_proactive_at || 0);
  if (proactive <= 0) return { ...prev, dot: null };
  const seen = Number(prev.last_seen_at || 0);
  if (seen >= proactive) return { ...prev, dot: computeBotDot(prev) };
  return upsertLocal({
    ...prev,
    last_seen_at: Math.max(at, proactive),
  });
}

export function markLocalReplied(
  botId: string,
  opts?: { dismiss?: boolean; at?: number },
): BotStatusRow {
  const at = opts?.at ?? Date.now();
  const prev = readLocalMap()[botId] || emptyRow(botId);
  const proactive = Number(prev.last_proactive_at || 0);
  if (proactive <= 0) return { ...prev, dot: null };
  const seen = Number(prev.last_seen_at || 0);
  return upsertLocal({
    ...prev,
    last_seen_at: seen < proactive ? Math.max(at, proactive) : prev.last_seen_at,
    last_replied_at: Math.max(at, proactive),
    event_kind: opts?.dismiss ? "dismissed" : prev.event_kind,
  });
}

function mergeRemote(bots: BotStatusRow[]) {
  const map = readLocalMap();
  for (const b of bots) {
    map[b.bot_id] = { ...b, dot: computeBotDot(b) };
  }
  writeLocalMap(map);
}

async function paFetch(path: string, init?: RequestInit): Promise<Response | null> {
  try {
    return await fetch(apiPath(path), {
      credentials: "include",
      cache: "no-store",
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers || {}),
      },
    });
  } catch {
    return null;
  }
}

export async function fetchBotStatus(): Promise<BotStatusRow[]> {
  const res = await paFetch("/api/personal-agent/bot-status");
  if (res?.ok) {
    const data = (await res.json()) as { bots?: BotStatusRow[] };
    const bots = Array.isArray(data.bots) ? data.bots : [];
    mergeRemote(bots);
    return bots.map((b) => ({ ...b, dot: computeBotDot(b) }));
  }
  return listLocalBotStatus();
}

export async function pushBotProactive(input: {
  bot_id: string;
  preview: string;
  event_kind?: string;
  event_id?: string;
  force?: boolean;
}): Promise<BotStatusRow[]> {
  markLocalProactive(input.bot_id, input.preview, {
    event_kind: input.event_kind,
    event_id: input.event_id,
  });
  const res = await paFetch("/api/personal-agent/bot-status/proactive", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (res?.ok) {
    const data = (await res.json()) as { bots?: BotStatusRow[] };
    if (Array.isArray(data.bots)) mergeRemote(data.bots);
  }
  return listLocalBotStatus();
}

export async function markBotSeen(botId: string): Promise<BotStatusRow[]> {
  markLocalSeen(botId);
  const res = await paFetch("/api/personal-agent/bot-status/seen", {
    method: "POST",
    body: JSON.stringify({ bot_id: botId }),
  });
  if (res?.ok) {
    const data = (await res.json()) as { bots?: BotStatusRow[] };
    if (Array.isArray(data.bots)) mergeRemote(data.bots);
  }
  return listLocalBotStatus();
}

export async function markBotReplied(
  botId: string,
  opts?: { dismiss?: boolean },
): Promise<BotStatusRow[]> {
  markLocalReplied(botId, opts);
  const res = await paFetch("/api/personal-agent/bot-status/replied", {
    method: "POST",
    body: JSON.stringify({ bot_id: botId, dismiss: Boolean(opts?.dismiss) }),
  });
  if (res?.ok) {
    const data = (await res.json()) as { bots?: BotStatusRow[] };
    if (Array.isArray(data.bots)) mergeRemote(data.bots);
  }
  return listLocalBotStatus();
}

/** Demo interest ping into 合拍 bot when no active attention. */
export async function ensureDemoMatchInterest(): Promise<BotStatusRow[]> {
  const local = listLocalBotStatus();
  const match =
    local.find((b) => b.bot_id === "match") ||
    local.find((b) => b.bot_id === "recommend");
  if (match?.dot) return local;

  const res = await paFetch("/api/personal-agent/bot-status/ensure-demo", {
    method: "POST",
    body: JSON.stringify({
      preview: "有人表达了对你的兴趣（演示推送）。打开合拍查看「收到的心动」。",
    }),
  });
  if (res?.ok) {
    const data = (await res.json()) as { bots?: BotStatusRow[] };
    if (Array.isArray(data.bots)) {
      mergeRemote(data.bots);
      return listLocalBotStatus();
    }
  }

  if (!match || !match.last_proactive_at) {
    markLocalProactive(
      "match",
      "有人表达了对你的兴趣（演示推送）。打开合拍查看「收到的心动」。",
      {
        event_kind: "match_interest",
        event_id: "demo_match_interest_ping",
      },
    );
  }
  return listLocalBotStatus();
}

export function statusMapFromRows(rows: BotStatusRow[]): Map<string, BotStatusRow> {
  const map = new Map<string, BotStatusRow>();
  for (const r of rows) map.set(r.bot_id, r);
  return map;
}

/**
 * Focus-driven visibility nudge → companion proactive (Always-on surface).
 * Does not invent match scores or change relationship status.
 */
export function applyFocusNudgeToCompanion(preview: string): BotStatusRow {
  return markLocalProactive("companion", preview, {
    event_kind: "focus_nudge",
    event_id: `focus_nudge_${Math.floor(Date.now() / (6 * 60 * 60 * 1000))}`,
  });
}
