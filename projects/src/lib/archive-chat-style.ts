import {
  DIRECT_ONBOARD_DIMENSIONS,
  DIRECT_ONBOARD_QUESTIONS,
  type DirectOnboardDimension,
  type DirectOnboardQuestion,
} from "@/lib/direct-onboard-questions";

export type ArchiveChatStyle = "flexible" | "direct";

export const ARCHIVE_CHAT_STYLE_KEY_PREFIX = "ha2_archive_chat_style_v1:";
export const ARCHIVE_DIRECT_INDEX_KEY_PREFIX = "ha2_archive_direct_index_v1:";

export const DIRECT_ARCHIVE_COMPLETE_MESSAGE =
  "这 8 个方面已经聊完了。有想补充或修改的随时告诉我。";

export const DIRECT_ARCHIVE_OPENING_MESSAGE = `我们按这 8 个方面直接了解你：${DIRECT_ONBOARD_DIMENSIONS.join("、")}。直接回答下面的问题就好。`;

export function isGentleArchiveOpening(text: string): boolean {
  return (
    text.includes("心动与审美") ||
    text.includes("比起你的条件，我们更想知道你是谁")
  );
}

export function isDirectArchiveOpening(text: string): boolean {
  return text === DIRECT_ARCHIVE_OPENING_MESSAGE;
}

/**
 * Display-only normalization for persisted assistant copy composed before the
 * VIA rename / chip removal. Stored transcripts are not rewritten by this.
 */
export function refreshLegacyArchiveDisplayText(text: string): string {
  return text
    .replace(/早上好，我是「自我发现」。/g, "早上好，我是 VIA。")
    .replace(/档案进展：自我发现细节\s*/g, "了解进展：已聊 ")
    .replace(/陪你做自我发现的 personal 社交 agent/g, "陪你慢慢认识自己的 personal 社交 agent")
    .replace(/你可以点上面的主题切换，或直接回答下面的问题。/g, "直接回答下面的问题就好。");
}

export function withDirectArchiveOpening(
  messages: Array<{ role: string; content: string }>,
): Array<{ role: string; content: string }> {
  if (messages.length === 0) {
    return [{ role: "assistant", content: DIRECT_ARCHIVE_OPENING_MESSAGE }];
  }
  const first = messages[0];
  if (first?.role === "assistant" && isGentleArchiveOpening(first.content)) {
    return [
      { role: "assistant", content: DIRECT_ARCHIVE_OPENING_MESSAGE },
      ...messages.slice(1),
    ];
  }
  return messages;
}

export function archiveChatStyleStorageKey(userId: string): string {
  return `${ARCHIVE_CHAT_STYLE_KEY_PREFIX}${userId}`;
}

export function archiveDirectIndexStorageKey(userId: string): string {
  return `${ARCHIVE_DIRECT_INDEX_KEY_PREFIX}${userId}`;
}

export function parseArchiveChatStyle(value: unknown): ArchiveChatStyle {
  return value === "direct" ? "direct" : "flexible";
}

export function readStoredArchiveChatStyle(userId: string): ArchiveChatStyle | null {
  if (typeof window === "undefined" || !userId) return null;
  try {
    const raw = window.localStorage.getItem(archiveChatStyleStorageKey(userId));
    if (raw === "direct" || raw === "flexible") return raw;
  } catch {
    /* ignore */
  }
  return null;
}

export function writeStoredArchiveChatStyle(
  userId: string,
  style: ArchiveChatStyle,
): void {
  if (typeof window === "undefined" || !userId) return;
  try {
    window.localStorage.setItem(archiveChatStyleStorageKey(userId), style);
  } catch {
    /* ignore */
  }
}

export function readStoredArchiveDirectIndex(userId: string): number | null {
  if (typeof window === "undefined" || !userId) return null;
  try {
    const raw = window.localStorage.getItem(archiveDirectIndexStorageKey(userId));
    if (raw == null) return null;
    const n = Number(raw);
    if (Number.isInteger(n) && n >= 0) return n;
  } catch {
    /* ignore */
  }
  return null;
}

export function writeStoredArchiveDirectIndex(userId: string, index: number): void {
  if (typeof window === "undefined" || !userId) return;
  try {
    window.localStorage.setItem(
      archiveDirectIndexStorageKey(userId),
      String(Math.max(0, index)),
    );
  } catch {
    /* ignore */
  }
}

export function resolveArchiveChatStyle(opts: {
  userId?: string | null;
  profileStyle?: unknown;
}): ArchiveChatStyle {
  const stored = opts.userId ? readStoredArchiveChatStyle(opts.userId) : null;
  if (stored) return stored;
  return parseArchiveChatStyle(opts.profileStyle);
}

export function nextDirectQuestionIndex(
  messages: Array<{ role: string; content: string }>,
  storedIndex?: number | null,
): number {
  let fromHistory = 0;
  for (const item of DIRECT_ONBOARD_QUESTIONS) {
    const asked = messages.some(
      (message) =>
        message.role === "assistant" && message.content.includes(item.question),
    );
    if (!asked) break;
    fromHistory += 1;
  }
  if (typeof storedIndex === "number" && storedIndex > fromHistory) {
    return Math.min(storedIndex, DIRECT_ONBOARD_QUESTIONS.length);
  }
  return fromHistory;
}

export function directQuestionAt(index: number): DirectOnboardQuestion | null {
  return DIRECT_ONBOARD_QUESTIONS[index] ?? null;
}

export function directAssistantPrompt(index: number): string {
  return directQuestionAt(index)?.question ?? DIRECT_ARCHIVE_COMPLETE_MESSAGE;
}

export function isDirectArchiveAssistantText(text: string): boolean {
  if (text === DIRECT_ARCHIVE_COMPLETE_MESSAGE) return true;
  return DIRECT_ONBOARD_QUESTIONS.some((item) => text.includes(item.question));
}

/** First question of a theme that has not been asked yet; otherwise the theme's first question. */
export function firstDirectIndexForGroup(
  group: string,
  messages: Array<{ role: string; content: string }>,
): number {
  const indexes = DIRECT_ONBOARD_QUESTIONS.flatMap((item, index) =>
    item.group === group ? [index] : [],
  );
  if (indexes.length === 0) return 0;
  const unanswered = indexes.find((index) => {
    const question = DIRECT_ONBOARD_QUESTIONS[index]?.question;
    if (!question) return false;
    return !messages.some(
      (message) =>
        message.role === "assistant" && message.content.includes(question),
    );
  });
  return unanswered ?? indexes[0];
}

export function directGroupAt(index: number): DirectOnboardDimension | null {
  return directQuestionAt(index)?.group
    ? (directQuestionAt(index)!.group as DirectOnboardDimension)
    : null;
}
