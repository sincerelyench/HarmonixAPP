import {
  DIRECT_ONBOARD_DIMENSIONS,
  DIRECT_ONBOARD_QUESTIONS,
  type DirectOnboardDimension,
  type DirectOnboardQuestion,
} from "@/lib/direct-onboard-questions";

export type ArchiveChatStyle = "flexible" | "direct";

export const ARCHIVE_CHAT_STYLE_KEY_PREFIX = "ha2_archive_chat_style_v1:";
export const ARCHIVE_DIRECT_INDEX_KEY_PREFIX = "ha2_archive_direct_index_v1:";
export const ARCHIVE_STYLE_THREADS_KEY_PREFIX = "ha2_archive_style_threads_v1:";

export interface ArchiveStyleMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ArchiveStyleThreads {
  flexible: ArchiveStyleMessage[];
  direct: ArchiveStyleMessage[];
}

export const DIRECT_ARCHIVE_COMPLETE_MESSAGE =
  "这 8 个方面已经聊完了。有想补充或修改的随时告诉我。";

export const DIRECT_ARCHIVE_OPENING_MESSAGE = `我们按这 8 个方面直接了解你：${DIRECT_ONBOARD_DIMENSIONS.join("、")}。直接回答下面的问题就好。`;

export const DEFAULT_ARCHIVE_BOT_NAME = "VIA";

/** First chat line for both 柔和 / 高效 when the user has not named the bot yet. */
export const ARCHIVE_BOT_NAME_QUESTION = "你希望我叫什么名字？";

export function isArchiveBotNameQuestion(text: string): boolean {
  const value = text.trim();
  return (
    value === ARCHIVE_BOT_NAME_QUESTION ||
    value === "你希望我叫什么名字" ||
    value === "你希望我叫什么名字?"
  );
}

export function archiveBotNameConfirmation(name: string): string {
  const safe = name.trim().slice(0, 24) || DEFAULT_ARCHIVE_BOT_NAME;
  return `好的，以后你可以叫我「${safe}」。`;
}

export function isArchiveBotNameConfirmation(text: string): boolean {
  return /^好的，以后你可以叫我「[^」]+」。?$/.test(text.trim());
}

function isArchiveBotNameNeutralText(text: string): boolean {
  return isArchiveBotNameQuestion(text) || isArchiveBotNameConfirmation(text);
}

/**
 * Deterministic, local-only parsing of the user's answer to the bot-name
 * question. No model call is made; unclear / "随便" answers fall back to VIA.
 */
export function extractArchiveBotName(raw: string): string {
  let text = raw.trim();
  if (!text) return DEFAULT_ARCHIVE_BOT_NAME;
  const wrapChars = /^[\s"'“”‘’「」『』《》【】]+|[\s"'“”‘’「」『』《》【】。.!！?？~～,，、]+$/g;
  text = text.replace(wrapChars, "");
  if (
    /^(随便|都行|都可以|你定|你来定|你决定|不知道|没想好|没有|无所谓|不用|随你|看你|任你|什么都行|怎么都行)/.test(
      text,
    )
  ) {
    return DEFAULT_ARCHIVE_BOT_NAME;
  }
  const prefixes = [
    "我希望你叫做",
    "我希望你叫",
    "我想让你叫",
    "以后就叫你",
    "以后你就叫",
    "以后叫你",
    "我想叫你",
    "你可以叫",
    "你就叫",
    "那你叫",
    "我给你起名叫",
    "就叫",
    "你叫",
    "叫做",
    "名字叫",
    "名字是",
    "叫你",
    "叫",
  ].sort((a, b) => b.length - a.length);
  for (const prefix of prefixes) {
    if (text.startsWith(prefix)) {
      text = text.slice(prefix.length).trim();
      break;
    }
  }
  text = text.split(/[，。,.!?！？；;\n]/)[0].trim();
  const suffixes = [
    "这个名字",
    "怎么样",
    "可以吗",
    "好吗",
    "行吗",
    "好不好",
    "好了",
    "就行",
    "就可以",
    "吧",
    "呀",
    "啊",
    "哦",
    "哈",
  ].sort((a, b) => b.length - a.length);
  let changed = true;
  while (changed && text) {
    changed = false;
    for (const suffix of suffixes) {
      if (text.endsWith(suffix) && text.length > suffix.length) {
        text = text.slice(0, -suffix.length).trim();
        changed = true;
        break;
      }
    }
  }
  text = text.replace(wrapChars, "").trim();
  if (!text) return DEFAULT_ARCHIVE_BOT_NAME;
  return text.slice(0, 24);
}

/** True while the thread still holds the pending "你希望我叫什么名字？" line. */
export function isArchiveThreadAwaitingBotName(
  messages: ReadonlyArray<{ role: string; content: string }>,
): boolean {
  const askedIndex = messages.findIndex(
    (message) =>
      message.role === "assistant" &&
      isArchiveBotNameQuestion(message.content),
  );
  if (askedIndex < 0) return false;
  // Once the confirmation is appended the naming step is complete.
  return !messages
    .slice(askedIndex + 1)
    .some(
      (message) =>
        message.role === "assistant" &&
        isArchiveBotNameConfirmation(message.content),
    );
}

/** A brand-new thread whose only message is the pending naming question. */
export function isArchiveThreadOnlyBotNamePrompt(
  messages: ReadonlyArray<{ role: string; content: string }>,
): boolean {
  return (
    messages.length === 1 &&
    messages[0]?.role === "assistant" &&
    isArchiveBotNameQuestion(messages[0].content)
  );
}

/**
 * Ask for the bot name on any unnamed thread. Brand-new threads open with the
 * question; existing unnamed threads get it appended as the next chat line.
 */
export function ensureArchiveBotNamePrompt(
  messages: ReadonlyArray<{ role: string; content: string }>,
  botName: string,
): ArchiveStyleMessage[] {
  const base = messages
    .filter(
      (message) =>
        (message.role === "user" || message.role === "assistant") &&
        typeof message.content === "string" &&
        message.content.trim().length > 0,
    )
    .map((message) => ({
      role: message.role as "user" | "assistant",
      content: message.content,
    }));
  if (botName.trim()) return base;
  if (base.length === 0) {
    return [{ role: "assistant", content: ARCHIVE_BOT_NAME_QUESTION }];
  }
  if (isArchiveThreadAwaitingBotName(base)) return base;
  if (
    base.some(
      (message) =>
        message.role === "assistant" &&
        (isArchiveBotNameQuestion(message.content) ||
          isArchiveBotNameConfirmation(message.content)),
    )
  ) {
    return base;
  }
  return [...base, { role: "assistant", content: ARCHIVE_BOT_NAME_QUESTION }];
}

/** Remove a still-pending naming question while keeping earlier history. */
export function stripArchiveBotNamePrompt(
  messages: ReadonlyArray<{ role: string; content: string }>,
): ArchiveStyleMessage[] {
  if (!isArchiveThreadAwaitingBotName(messages)) {
    return messages.map((message) => ({
      role: message.role as "user" | "assistant",
      content: message.content,
    }));
  }
  return messages
    .filter(
      (message) =>
        !(
          message.role === "assistant" &&
          isArchiveBotNameQuestion(message.content)
        ),
    )
    .map((message) => ({
      role: message.role as "user" | "assistant",
      content: message.content,
    }));
}

/**
 * Assistant lines appended right after the user answers the bot-name question:
 * confirm the name, then continue with the style's normal opening / first ask.
 */
export function buildArchiveNameContinuation(args: {
  style: ArchiveChatStyle;
  name: string;
  flexibleOpening: string;
  /** True when the thread already had chat history before the naming prompt. */
  existingThread?: boolean;
  /** Direct style: question to resume in an already-running thread. */
  directResumePrompt?: string | null;
}): ArchiveStyleMessage[] {
  const name = args.name.trim().slice(0, 24) || DEFAULT_ARCHIVE_BOT_NAME;
  const out: ArchiveStyleMessage[] = [
    { role: "assistant", content: archiveBotNameConfirmation(name) },
  ];
  if (args.existingThread) {
    if (args.style === "direct" && args.directResumePrompt?.trim()) {
      out.push({
        role: "assistant",
        content: args.directResumePrompt.trim(),
      });
    }
    return out;
  }
  if (args.style === "direct") {
    out.push({ role: "assistant", content: DIRECT_ARCHIVE_OPENING_MESSAGE });
    out.push({ role: "assistant", content: directAssistantPrompt(0) });
  } else {
    out.push({
      role: "assistant",
      content: args.flexibleOpening.trim() || `欢迎你，我是你的 ${name}。`,
    });
  }
  return out;
}

/** Message count occupied by the naming Q/A + confirmation prefix, if any. */
function archiveBotNamingPrefixLength(
  messages: ReadonlyArray<{ role: string; content: string }>,
): number {
  if (messages.length === 0) return 0;
  const first = messages[0];
  if (
    !first ||
    first.role !== "assistant" ||
    !isArchiveBotNameQuestion(first.content)
  ) {
    return 0;
  }
  let i = 1;
  if (i < messages.length && messages[i]?.role === "user") i += 1;
  if (
    i < messages.length &&
    messages[i]?.role === "assistant" &&
    isArchiveBotNameConfirmation(messages[i].content)
  ) {
    i += 1;
  }
  return i;
}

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

export interface ArchiveProactiveDisplay {
  probesDone: number;
  probesTotal: number;
  settledFields: number | null;
  totalFields: number | null;
  topicLabel: string | null;
  question: string;
  canSwitch: boolean;
}

/**
 * Display-only parser for the daily archive proactive message. The stored
 * copy is untouched; the chat UI renders its progress as bars and the
 * question as plain text instead of one long bubble.
 */
export function parseArchiveProactiveDisplay(
  raw: string,
): ArchiveProactiveDisplay | null {
  if (!raw) return null;
  const text = refreshLegacyArchiveDisplayText(raw).replace(/\r\n/g, "\n");
  const progress =
    /了解进展：已聊\s*(\d+)\s*\/\s*(\d+)(?:[，,]\s*已确认档案字段\s*(\d+)\s*\/\s*(\d+))?/.exec(
      text,
    );
  if (!progress) return null;
  const probesDone = Number(progress[1]);
  const probesTotal = Number(progress[2]);
  if (
    !Number.isFinite(probesDone) ||
    !Number.isFinite(probesTotal) ||
    probesTotal <= 0
  ) {
    return null;
  }
  const settledFields = progress[3] != null ? Number(progress[3]) : null;
  const totalFields = progress[4] != null ? Number(progress[4]) : null;

  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  let topicLabel: string | null = null;
  let question = "";
  const topicIdx = lines.findIndex((line) =>
    line.startsWith("今天想听你讲个故事"),
  );
  if (topicIdx >= 0) {
    const header = lines[topicIdx];
    const topic = /（([^）]+)）/.exec(header);
    if (topic) topicLabel = topic[1].trim() || null;
    const next = lines[topicIdx + 1];
    if (next) question = next;
  }
  if (!question) {
    const rest = text.slice((progress.index ?? 0) + progress[0].length);
    const quoted = /「([^」\n]+)」?/.exec(rest);
    if (quoted) question = quoted[1];
  }
  question = question.replace(/^「/, "").replace(/」$/, "").trim();
  if (!question) return null;
  return {
    probesDone,
    probesTotal,
    settledFields,
    totalFields,
    topicLabel,
    question,
    canSwitch: text.includes("换一个"),
  };
}

export function withDirectArchiveOpening(
  messages: Array<{ role: string; content: string }>,
): Array<{ role: string; content: string }> {
  if (messages.length === 0) {
    return [{ role: "assistant", content: DIRECT_ARCHIVE_OPENING_MESSAGE }];
  }
  // Naming question stays the very first line until the user answers it.
  if (isArchiveThreadAwaitingBotName(messages)) return messages;
  const first = messages[0];
  if (first?.role === "assistant" && isGentleArchiveOpening(first.content)) {
    return [
      { role: "assistant", content: DIRECT_ARCHIVE_OPENING_MESSAGE },
      ...messages.slice(1),
    ];
  }
  if (
    messages.some(
      (message) =>
        message.role === "assistant" &&
        message.content === DIRECT_ARCHIVE_OPENING_MESSAGE,
    )
  ) {
    return messages;
  }
  const prefix = archiveBotNamingPrefixLength(messages);
  if (prefix > 0) {
    return [
      ...messages.slice(0, prefix),
      { role: "assistant", content: DIRECT_ARCHIVE_OPENING_MESSAGE },
      ...messages.slice(prefix),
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

/** Direct-style (高效) assistant copy: the 8-theme opening, checklist questions, and completion line. */
export function isDirectArchiveStyleAssistantText(text: string): boolean {
  return isDirectArchiveOpening(text) || isDirectArchiveAssistantText(text);
}

/** Make sure a 高效 thread opens with the 8-theme direct opening. */
export function ensureDirectArchiveOpening(
  messages: ArchiveStyleMessage[],
): ArchiveStyleMessage[] {
  if (messages.length === 0) return [];
  // Still waiting for the user to name the bot: keep only the question.
  if (isArchiveThreadAwaitingBotName(messages)) return messages;
  if (
    messages.some(
      (message) =>
        message.role === "assistant" &&
        isDirectArchiveOpening(message.content),
    )
  ) {
    return messages;
  }
  const prefix = archiveBotNamingPrefixLength(messages);
  if (prefix > 0) {
    return [
      ...messages.slice(0, prefix),
      { role: "assistant", content: DIRECT_ARCHIVE_OPENING_MESSAGE },
      ...messages.slice(prefix),
    ];
  }
  return [
    { role: "assistant", content: DIRECT_ARCHIVE_OPENING_MESSAGE },
    ...messages,
  ];
}

/**
 * Display-side split of a legacy shared archive transcript into the 柔和 and
 * 高效 threads. Direct assistant questions always go to 高效; a user reply
 * belongs to whichever style asked right before it.
 */
export function splitArchiveThreadByStyle(
  messages: ReadonlyArray<{ role: string; content: string }>,
  defaultStyle: ArchiveChatStyle = "flexible",
): ArchiveStyleThreads {
  const cleaned: ArchiveStyleMessage[] = [];
  for (const message of messages) {
    if (!message) continue;
    if (message.role !== "user" && message.role !== "assistant") continue;
    const content =
      typeof message.content === "string" ? message.content.trim() : "";
    if (!content) continue;
    cleaned.push({ role: message.role, content });
  }
  // Naming question / confirmation are style-neutral; attach each to the next
  // styled assistant turn (or the previous one) so 柔和 / 高效 split stays clean.
  const rawStyles: Array<ArchiveChatStyle | null> = cleaned.map((message) => {
    if (message.role !== "assistant") return null;
    if (isDirectArchiveStyleAssistantText(message.content)) return "direct";
    if (isArchiveBotNameNeutralText(message.content)) return null;
    return "flexible";
  });
  const resolvedStyles: ArchiveChatStyle[] = rawStyles.map((style, index) => {
    if (style) return style;
    if (cleaned[index]?.role !== "assistant") return defaultStyle;
    for (let j = index + 1; j < cleaned.length; j += 1) {
      if (cleaned[j]?.role === "assistant" && rawStyles[j]) {
        return rawStyles[j]!;
      }
    }
    for (let j = index - 1; j >= 0; j -= 1) {
      if (cleaned[j]?.role === "assistant" && rawStyles[j]) {
        return rawStyles[j]!;
      }
    }
    return defaultStyle;
  });
  const flexible: ArchiveStyleMessage[] = [];
  const direct: ArchiveStyleMessage[] = [];
  let lastAssistantStyle: ArchiveChatStyle = defaultStyle;
  for (let i = 0; i < cleaned.length; i += 1) {
    const message = cleaned[i];
    if (message.role === "assistant") {
      lastAssistantStyle = resolvedStyles[i] ?? defaultStyle;
      (lastAssistantStyle === "direct" ? direct : flexible).push(message);
      continue;
    }
    // A user reply belongs to the style that asked / answered around it: look
    // at the next assistant turn first, then fall back to the previous one.
    let nextStyle: ArchiveChatStyle | null = null;
    for (let j = i + 1; j < cleaned.length; j += 1) {
      const next = cleaned[j];
      if (next.role === "assistant") {
        nextStyle = resolvedStyles[j] ?? null;
        break;
      }
    }
    ((nextStyle ?? lastAssistantStyle) === "direct" ? direct : flexible).push(
      message,
    );
  }
  return { flexible, direct };
}

function appendMissingStyleMessages(
  base: ArchiveStyleMessage[],
  extra: ArchiveStyleMessage[],
): ArchiveStyleMessage[] {
  if (extra.length === 0) return base;
  const seen = new Set(base.map((m) => `${m.role}\u0000${m.content}`));
  const out = [...base];
  for (const message of extra) {
    const key = `${message.role}\u0000${message.content}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ role: message.role, content: message.content });
  }
  return out;
}

/**
 * Combine the server archive thread (single slot, whichever style was active
 * last) with the browser-cached per-style threads so 柔和 and 高效 never mix.
 */
export function mergeArchiveStyleThreads(args: {
  serverThread: ReadonlyArray<{ role: string; content: string }>;
  stored?: Partial<ArchiveStyleThreads> | null;
  activeStyle?: ArchiveChatStyle;
}): ArchiveStyleThreads {
  const split = splitArchiveThreadByStyle(
    args.serverThread,
    args.activeStyle ?? "flexible",
  );
  const storedFlexible = args.stored?.flexible ?? [];
  const storedDirect = args.stored?.direct ?? [];
  const serverIsDirect = split.direct.some((m) => m.role === "assistant");
  if (serverIsDirect) {
    const flexible = storedFlexible.length
      ? appendMissingStyleMessages(storedFlexible, split.flexible)
      : split.flexible;
    return {
      flexible,
      direct: ensureDirectArchiveOpening(split.direct),
    };
  }
  const flexible = split.flexible.length ? split.flexible : storedFlexible;
  return {
    flexible,
    direct: ensureDirectArchiveOpening(storedDirect),
  };
}

function cleanStyleMessages(value: unknown): ArchiveStyleMessage[] {
  if (!Array.isArray(value)) return [];
  const out: ArchiveStyleMessage[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") {
      continue;
    }
    const text = content.trim();
    if (!text) continue;
    out.push({ role, content: text });
  }
  return out;
}

export function archiveStyleThreadsStorageKey(userId: string): string {
  return `${ARCHIVE_STYLE_THREADS_KEY_PREFIX}${userId}`;
}

function readRawStoredArchiveStyleThreads(
  userId: string,
): Partial<ArchiveStyleThreads> {
  if (typeof window === "undefined" || !userId) return {};
  try {
    const raw = window.localStorage.getItem(archiveStyleThreadsStorageKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as {
      flexible?: unknown;
      direct?: unknown;
    } | null;
    return {
      flexible: cleanStyleMessages(parsed?.flexible),
      direct: cleanStyleMessages(parsed?.direct),
    };
  } catch {
    return {};
  }
}

export function readStoredArchiveStyleThreads(
  userId: string,
): ArchiveStyleThreads {
  const raw = readRawStoredArchiveStyleThreads(userId);
  return {
    flexible: raw.flexible ?? [],
    direct: raw.direct ?? [],
  };
}

export function readStoredArchiveStyleThread(
  userId: string,
  style: ArchiveChatStyle,
): ArchiveStyleMessage[] {
  return readStoredArchiveStyleThreads(userId)[style];
}

export function writeStoredArchiveStyleThreads(
  userId: string,
  threads: {
    flexible?: ReadonlyArray<{ role: string; content: string }>;
    direct?: ReadonlyArray<{ role: string; content: string }>;
  },
): void {
  if (typeof window === "undefined" || !userId) return;
  try {
    window.localStorage.setItem(
      archiveStyleThreadsStorageKey(userId),
      JSON.stringify({
        flexible: cleanStyleMessages(threads.flexible ?? []),
        direct: cleanStyleMessages(threads.direct ?? []),
      }),
    );
  } catch {
    /* ignore */
  }
}

export function writeStoredArchiveStyleThread(
  userId: string,
  style: ArchiveChatStyle,
  messages: ReadonlyArray<{ role: string; content: string }>,
): void {
  if (typeof window === "undefined" || !userId) return;
  const current = readRawStoredArchiveStyleThreads(userId);
  writeStoredArchiveStyleThreads(userId, {
    flexible: style === "flexible" ? messages : current.flexible ?? [],
    direct: style === "direct" ? messages : current.direct ?? [],
  });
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
