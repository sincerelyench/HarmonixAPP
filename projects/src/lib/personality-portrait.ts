export interface PortraitMessage {
  role?: string;
  content?: string;
}

export interface PortraitSummary {
  self?: {
    relationship?: string;
    coreIssue?: string;
    growthPoints?: string[];
    personality?: string[];
  };
  ideal?: {
    description?: string;
    personality?: string;
    values?: string;
  };
}

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function userLines(messages: PortraitMessage[] | null | undefined, skip: Set<string>): string[] {
  const lines: string[] = [];
  for (const message of messages ?? []) {
    const role = (message.role ?? "").toLowerCase();
    if (role !== "user") continue;
    const line = clean(message.content);
    if (line.length < 6 || skip.has(line)) continue;
    skip.add(line);
    lines.push(line);
  }
  return lines.slice(-12);
}

function sentence(value: unknown): string {
  const text = clean(value);
  return text.length >= 6 ? text : "";
}

/**
 * Write a personality portrait from archive chat, daily companion chat, and
 * the sentences already understood in the archive. Short tags are not a
 * portrait. This text does not score or rank anyone, and it does not move
 * match status.
 */
export function composePersonalityPortrait(
  messages: PortraitMessage[] | null | undefined,
  summary?: PortraitSummary | null,
  companionMessages?: PortraitMessage[] | null,
): string | null {
  const seen = new Set<string>();
  const archiveLines = userLines(messages, seen);
  const companionLines = userLines(companionMessages, seen);

  const relationship = sentence(summary?.self?.relationship);
  const coreIssue = sentence(summary?.self?.coreIssue);
  const growth = (summary?.self?.growthPoints ?? []).map(sentence).filter(Boolean);
  const ideal = sentence(summary?.ideal?.description);
  const idealPersonality = sentence(summary?.ideal?.personality);
  const values = sentence(summary?.ideal?.values);

  const understood: string[] = [];
  if (relationship) understood.push(`相处方式：${relationship}`);
  if (coreIssue) understood.push(`放在心上的一点：${coreIssue}`);
  if (growth.length > 0) understood.push(`可以慢慢练的地方：${growth.join("；")}`);
  if (ideal) understood.push(`想靠近的人：${ideal}`);
  if (idealPersonality) understood.push(`在意的性格：${idealPersonality}`);
  if (values) understood.push(`在意的价值观：${values}`);

  if (archiveLines.length === 0 && companionLines.length === 0 && understood.length === 0) return null;

  const parts: string[] = [];
  if (archiveLines.length > 0) {
    parts.push(
      [
        "你在建档里已经说过这些话。人格画像按原话写在这里，不是先贴一组标签：",
        ...archiveLines.map((line, index) => `${index + 1}. ${line.slice(0, 280)}`),
      ].join("\n"),
    );
  }
  if (companionLines.length > 0) {
    parts.push(
      [
        "日常陪伴里，你已经说过这些话：",
        ...companionLines.map((line, index) => `${index + 1}. ${line.slice(0, 280)}`),
      ].join("\n"),
    );
  }
  if (understood.length > 0) {
    parts.push(["档案里已经理解到这些，不是一组标签：", ...understood.map((line) => `- ${line.slice(0, 280)}`)].join("\n"));
  }

  parts.push("这段画像只整理你已经说过、档案里已经理解到的内容，好让「我的」记住你。它不打匹配分，也不改变合拍状态。");
  return parts.join("\n\n");
}
