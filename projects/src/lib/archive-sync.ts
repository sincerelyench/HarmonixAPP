/**
 * Specialty-bot → 婚恋档案 write-back + delayed proactive nudge.
 * Ideal portrait / marriage_priority / marriage_story (OCP-like) deposit readable
 * archive memory; after a round completes, delay then push into 婚恋档案 session.
 * Deterministic product copy only — LLM never scores or transitions matches.
 */

import type { IdealPartnerPortraitPrefs } from "@/lib/ideal-partner-portrait";
import { COMPARE_DIMENSIONS, portraitReady } from "@/lib/ideal-partner-portrait";

export const ARCHIVE_SYNC_MESSAGE =
  "我对你的了解又加深了，已经存到档案里。";

/** Delay before 婚恋档案 bot proactive ("隔一段时间"). */
export const ARCHIVE_SYNC_DELAY_MS = 10_000;

export type ArchiveSyncSourceBot =
  | "ideal_girlfriend"
  | "marriage_priority"
  | "marriage_story";

export type ArchiveMemoryState = {
  /** Readable ideal-partner lines (archive pillar). */
  ideal_partner_profile: string[];
  /** Readable priority lines (archive pillar). */
  relationship_priorities: string[];
  /** Story / self notes deposited from specialty bots. */
  self_profile: string[];
  entries: Array<{
    source: ArchiveSyncSourceBot;
    lines: string[];
    at: number;
  }>;
  updatedAt: number;
};

export type PendingArchiveSync = {
  id: string;
  message: string;
  source: ArchiveSyncSourceBot;
  dueAt: number;
  delivered: boolean;
};

const MEMORY_KEY = "ha2_archive_memory_v1";
const PENDING_KEY = "ha2_archive_sync_pending_v1";
const FIRED_KEY = "ha2_archive_sync_fired_v1";

const timers = new Map<string, number>();

function emptyMemory(): ArchiveMemoryState {
  return {
    ideal_partner_profile: [],
    relationship_priorities: [],
    self_profile: [],
    entries: [],
    updatedAt: 0,
  };
}

export function mergeUniqueLines(
  existing: string[],
  incoming: string[],
  max = 20,
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (raw: string) => {
    const s = raw.trim().replace(/\s+/g, " ");
    if (!s || s.length < 2 || s.length > 80 || seen.has(s)) return;
    seen.add(s);
    out.push(s);
  };
  for (const line of existing) push(line);
  for (const line of incoming) push(line);
  return out.slice(0, max);
}

/** Map portrait compare/describe prefs → readable ideal_partner_profile lines. */
export function portraitPrefsToArchiveLines(
  prefs: IdealPartnerPortraitPrefs,
): string[] {
  const lines: string[] = [];
  for (const dim of COMPARE_DIMENSIONS) {
    const pick = prefs.picks[dim.id];
    if (pick?.label) {
      lines.push(`${dim.title}：${pick.label}`);
    }
  }
  for (const tag of prefs.preferenceTags) {
    if (tag.trim()) lines.push(tag.trim());
  }
  const free = prefs.freeText.trim();
  if (free) {
    for (const part of free.split(/[，。,.、；;\n|/]+/)) {
      const s = part.trim();
      if (s.length >= 2) lines.push(s);
    }
  }
  return mergeUniqueLines([], lines, 20);
}

export function readArchiveMemory(): ArchiveMemoryState {
  if (typeof window === "undefined") return emptyMemory();
  try {
    const raw = localStorage.getItem(MEMORY_KEY);
    if (!raw) return emptyMemory();
    const parsed = JSON.parse(raw) as Partial<ArchiveMemoryState>;
    return {
      ideal_partner_profile: Array.isArray(parsed.ideal_partner_profile)
        ? parsed.ideal_partner_profile.map(String).filter(Boolean).slice(0, 20)
        : [],
      relationship_priorities: Array.isArray(parsed.relationship_priorities)
        ? parsed.relationship_priorities.map(String).filter(Boolean).slice(0, 20)
        : [],
      self_profile: Array.isArray(parsed.self_profile)
        ? parsed.self_profile.map(String).filter(Boolean).slice(0, 20)
        : [],
      entries: Array.isArray(parsed.entries)
        ? parsed.entries
            .filter(
              (e) =>
                e &&
                typeof e === "object" &&
                typeof (e as { source?: unknown }).source === "string",
            )
            .slice(-30) as ArchiveMemoryState["entries"]
        : [],
      updatedAt:
        typeof parsed.updatedAt === "number" && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : 0,
    };
  } catch {
    return emptyMemory();
  }
}

export function writeArchiveMemory(state: ArchiveMemoryState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(MEMORY_KEY, JSON.stringify(state));
  } catch {
    /* ignore quota */
  }
}

export function depositArchiveMemory(input: {
  source: ArchiveSyncSourceBot;
  ideal_partner_profile?: string[];
  relationship_priorities?: string[];
  self_profile?: string[];
}): ArchiveMemoryState {
  const prev = readArchiveMemory();
  const lines = mergeUniqueLines(
    [],
    [
      ...(input.ideal_partner_profile || []),
      ...(input.relationship_priorities || []),
      ...(input.self_profile || []),
    ],
    24,
  );
  const next: ArchiveMemoryState = {
    ideal_partner_profile: mergeUniqueLines(
      prev.ideal_partner_profile,
      input.ideal_partner_profile || [],
    ),
    relationship_priorities: mergeUniqueLines(
      prev.relationship_priorities,
      input.relationship_priorities || [],
    ),
    self_profile: mergeUniqueLines(prev.self_profile, input.self_profile || []),
    entries: [
      ...prev.entries,
      {
        source: input.source,
        lines,
        at: Date.now(),
      },
    ].slice(-30),
    updatedAt: Date.now(),
  };
  writeArchiveMemory(next);
  return next;
}

/** Profile payload fragment for ha2 POST /api/profile (readable archive). */
export function archiveMemoryToProfileFragment(
  memory: ArchiveMemoryState,
): Record<string, unknown> {
  return {
    archive_memory: memory,
    // Keep pillar-shaped fields for「我的」/人格画像 readers.
    ideal: {
      description: memory.ideal_partner_profile.slice(0, 6).join("；"),
      personality: memory.ideal_partner_profile
        .filter((l) => /性格|温柔|爽朗|细腻|直接/.test(l))
        .slice(0, 4)
        .join("、"),
      values: memory.ideal_partner_profile
        .filter((l) => /价值观|稳定|成长|生活/.test(l))
        .slice(0, 4)
        .join("、"),
      preference_tags: memory.ideal_partner_profile.slice(0, 12),
    },
    priorities: memory.relationship_priorities.slice(0, 12),
  };
}

function readFired(): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(FIRED_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeFired(map: Record<string, number>) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(FIRED_KEY, JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

export function hasArchiveSyncFired(fingerprint: string): boolean {
  return Boolean(readFired()[fingerprint]);
}

export function markArchiveSyncFired(fingerprint: string): void {
  const map = readFired();
  map[fingerprint] = Date.now();
  // Cap size
  const entries = Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 40);
  writeFired(Object.fromEntries(entries));
}

function readPending(): PendingArchiveSync[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PendingArchiveSync[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePending(list: PendingArchiveSync[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(list.slice(-20)));
  } catch {
    /* ignore */
  }
}

export function listPendingArchiveSync(): PendingArchiveSync[] {
  return readPending();
}

/**
 * Consume sync messages that are due (or force all undelivered).
 * Marks them delivered so archive chat injects at most once each.
 */
export function consumeDueArchiveSyncMessages(opts?: {
  forceAll?: boolean;
  now?: number;
}): string[] {
  const now = opts?.now ?? Date.now();
  const list = readPending();
  const out: string[] = [];
  const next = list.map((item) => {
    if (item.delivered) return item;
    if (!opts?.forceAll && item.dueAt > now) return item;
    out.push(item.message || ARCHIVE_SYNC_MESSAGE);
    return { ...item, delivered: true };
  });
  if (out.length) writePending(next);
  return out;
}

export type ScheduleArchiveSyncOpts = {
  source: ArchiveSyncSourceBot;
  fingerprint: string;
  delayMs?: number;
  /** Push list red-dot / preview (bot-status). */
  pushProactive?: (input: {
    bot_id: string;
    preview: string;
    event_kind: string;
    event_id: string;
  }) => void | Promise<void>;
  /** If user is already in 婚恋档案, deliver immediately when timer fires. */
  onDeliver?: (message: string) => void;
};

/**
 * After a specialty-bot round completes: deposit is caller's job;
 * this schedules the delayed 婚恋档案 proactive message (idempotent per fingerprint).
 */
export function scheduleArchiveDeepenNudge(
  opts: ScheduleArchiveSyncOpts,
): boolean {
  if (typeof window === "undefined") return false;
  if (hasArchiveSyncFired(opts.fingerprint)) return false;
  markArchiveSyncFired(opts.fingerprint);

  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? `as_${crypto.randomUUID()}`
      : `as_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const delay = Math.max(2_000, opts.delayMs ?? ARCHIVE_SYNC_DELAY_MS);
  const dueAt = Date.now() + delay;
  const pending: PendingArchiveSync = {
    id,
    message: ARCHIVE_SYNC_MESSAGE,
    source: opts.source,
    dueAt,
    delivered: false,
  };
  writePending([...readPending().filter((p) => !p.delivered || p.dueAt > Date.now() - 86_400_000), pending]);

  const prevTimer = timers.get(opts.fingerprint);
  if (prevTimer != null) window.clearTimeout(prevTimer);

  const timer = window.setTimeout(() => {
    timers.delete(opts.fingerprint);
    const eventId = id;
    void Promise.resolve(
      opts.pushProactive?.({
        bot_id: "archive",
        preview: ARCHIVE_SYNC_MESSAGE,
        event_kind: "archive_sync",
        event_id: eventId,
      }),
    ).catch(() => {
      /* local pending still holds the message */
    });
    // Mark due (dueAt already in past after timer); consumer opens archive later.
    const list = readPending().map((p) =>
      p.id === id ? { ...p, dueAt: Date.now() } : p,
    );
    writePending(list);
    opts.onDeliver?.(ARCHIVE_SYNC_MESSAGE);
  }, delay);
  timers.set(opts.fingerprint, timer);
  return true;
}

/**
 * Ideal portrait round fingerprints (coarse — avoid nudge spam per pick):
 * - first ready (≥2 dims or free text)
 * - all compare dimensions filled
 * - describe mode with substantial free text (separate lane)
 */
export function idealPortraitRoundFingerprint(
  prefs: IdealPartnerPortraitPrefs,
): string | null {
  if (!portraitReady(prefs)) return null;
  const pickCount = Object.keys(prefs.picks).length;
  const allDims = COMPARE_DIMENSIONS.every((d) => prefs.picks[d.id]?.label);
  if (allDims) return "ideal:round:full";
  if (prefs.workMode === "describe" && prefs.freeText.trim().length >= 8) {
    // Bucket by length so small edits don't re-fire; big additions can.
    const bucket = Math.floor(prefs.freeText.trim().length / 40);
    return `ideal:round:describe:${bucket}`;
  }
  if (pickCount >= 2) return "ideal:round:ready";
  return null;
}

export function substantialUserLines(
  messages: Array<{ role?: string; content?: string }>,
  minLen = 8,
): string[] {
  const out: string[] = [];
  for (const m of messages) {
    if ((m.role || "").toLowerCase() !== "user") continue;
    const t = (m.content || "").trim().replace(/\s+/g, " ");
    if (t.length < minLen) continue;
    out.push(t.slice(0, 120));
  }
  return out;
}

/** Enough OCP-like chat dimensions: ≥3 substantial user turns. */
export function ocpChatRoundReady(
  messages: Array<{ role?: string; content?: string }>,
): boolean {
  return substantialUserLines(messages).length >= 3;
}

export function priorityLinesFromChat(
  messages: Array<{ role?: string; content?: string }>,
): string[] {
  const lines = substantialUserLines(messages, 6);
  return mergeUniqueLines(
    [],
    lines.map((l, i) => (i < 5 ? l : "")).filter(Boolean),
    12,
  );
}

export function storyLinesFromChat(
  messages: Array<{ role?: string; content?: string }>,
): string[] {
  const lines = substantialUserLines(messages, 10);
  return mergeUniqueLines(
    [],
    lines.slice(0, 5).map((l) => (l.length > 60 ? `${l.slice(0, 57)}…` : l)),
    12,
  );
}

export function marriageChatFingerprint(
  source: "marriage_priority" | "marriage_story",
  messages: Array<{ role?: string; content?: string }>,
): string | null {
  if (!ocpChatRoundReady(messages)) return null;
  const n = substantialUserLines(messages).length;
  // Fire at 3 turns, then again at 6+ (enough new dimensions).
  const tier = n >= 6 ? "deep" : "ready";
  return `${source}:round:${tier}`;
}

/**
 * Inject archive sync assistant bubbles if not already present.
 * Returns the next message list (or same reference if unchanged).
 */
export function appendArchiveSyncMessages<T extends { role: string; content: string }>(
  messages: T[],
  syncTexts: string[],
): T[] {
  if (!syncTexts.length) return messages;
  let next = messages;
  for (const text of syncTexts) {
    const trimmed = text.trim() || ARCHIVE_SYNC_MESSAGE;
    const already = next.some(
      (m) => m.role === "assistant" && m.content.trim() === trimmed,
    );
    if (already) continue;
    next = [...next, { role: "assistant", content: trimmed } as T];
  }
  return next;
}
