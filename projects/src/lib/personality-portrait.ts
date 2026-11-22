export interface PortraitMessage {
  role?: string;
  content?: string;
}

export interface PortraitSummary {
  self?: {
    relationship?: string;
    coreIssue?: string;
    growthPoints?: string[];
  };
  ideal?: {
    description?: string;
  };
}

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

/**
 * Write a personality portrait from what the user already said while building
 * their archive. Tags alone are not a portrait. This text does not score or
 * rank anyone, and it does not move match status.
 */
export function composePersonalityPortrait(
  messages: PortraitMessage[] | null | undefined,
  summary?: PortraitSummary | null,
): string | null {
  const lines = (messages ?? [])
    .filter((message) => {
      const role = (message.role ?? "").toLowerCase();
      return role === "user";
    })
    .map((message) => clean(message.content))
    .filter((line) => line.length >= 6)
    .slice(-12);

  const relationship = clean(summary?.self?.relationship);
  const coreIssue = clean(summary?.self?.coreIssue);
  const growth = (summary?.self?.growthPoints ?? []).map(clean).filter(Boolean);
  const ideal = clean(summary?.ideal?.description);

  if (lines.length === 0 && !relationship && !coreIssue && !ideal) return null;

  const parts: string[] = [];
  if (lines.length > 0) {
    parts.push(
      [
        "你在建档里已经说过这些话。人格画像按原话写在这里，不是先贴一组标签：",
        ...lines.map((line, index) => `${index + 1}. ${line.slice(0, 280)}`),
      ].join("\n"),
    );
  }

  const reading: string[] = [];
  if (relationship) reading.push(`从这些话里读到的相处方式：${relationship}`);
  if (coreIssue) reading.push(`你反复放在心上的一点：${coreIssue}`);
  if (growth.length > 0) reading.push(`你提到可以慢慢练的地方：${growth.join("；")}`);
  if (ideal) reading.push(`你描述想靠近的人：${ideal}`);
  if (reading.length > 0) parts.push(reading.join("\n"));
  if (parts.length === 0) return null;

  parts.push("这段画像只整理你已经说过的内容，好让「我的」记住你。它不打匹配分，也不改变合拍状态。");
  return parts.join("\n\n");
}
