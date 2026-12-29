import { getFieldMeta, hasFieldMeta, type FieldState } from "@/lib/profile-fields";

export const THIN_UNDERSTANDING =
  "目前了解还不多。你再说一些自己的情况后，这里会写成一段对你的理解。";

function clean(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "boolean") return value ? "是" : "否";
  if (Array.isArray(value)) {
    return value
      .map((item) => clean(item))
      .filter(Boolean)
      .join("、");
  }
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function alreadyCovered(bits: string[], text: string): boolean {
  return bits.some((bit) => bit === text || bit.includes(text) || text.includes(bit));
}

/**
 * One paragraph of what is already stored about the user.
 * Uses profile fields, memory items, and the user's own chat lines.
 * Does not invent facts. Thin archives get a short honest sentence.
 */
export function composeUnderstandingParagraph(input: {
  nickname?: string | null;
  age?: number | null;
  city?: string | null;
  fields?: Record<string, FieldState> | null;
  memories?: Array<{ content?: string | null }> | null;
  userLines?: string[] | null;
}): string {
  const bits: string[] = [];
  const push = (text: string) => {
    const value = text.trim().replace(/[。．.]+$/, "");
    if (!value || alreadyCovered(bits, value)) return;
    bits.push(value);
  };

  const nickname = (input.nickname || "").trim();
  if (nickname && nickname !== "用户") push(`你叫${nickname}`);
  if (typeof input.age === "number" && input.age > 0) push(`年龄${input.age}`);
  const city = (input.city || "").trim();
  if (city) push(`常住${city}`);

  const fields = input.fields ?? {};
  for (const [key, state] of Object.entries(fields)) {
    if (!hasFieldMeta(key)) continue;
    const status = state.status ?? "unknown";
    if (!["confirmed", "candidate"].includes(status)) continue;
    const value = clean(state.value);
    if (!value) continue;
    const looksLikeSentence =
      value.length > 16 || /[，。！？,.!?]/.test(value) || value.startsWith("我");
    if (looksLikeSentence) {
      push(value);
    } else {
      push(`${getFieldMeta(key).label}${value}`);
    }
  }

  for (const item of input.memories ?? []) {
    const content = clean(item.content);
    if (content.length >= 2) push(content);
  }

  for (const line of input.userLines ?? []) {
    const content = clean(line);
    if (content.length >= 2) push(content);
  }

  if (bits.length === 0) return THIN_UNDERSTANDING;
  if (bits.length < 2 && (input.userLines ?? []).length === 0 && Object.keys(fields).length === 0) {
    return THIN_UNDERSTANDING;
  }
  return `目前了解到：${bits.slice(0, 8).join("，")}。`;
}
