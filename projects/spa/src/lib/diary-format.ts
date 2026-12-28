/**
 * 日常生活记录 — 轻量随手记：开心的事、不开心的事，或随便写点什么。
 * Brand: 合拍 AI · personal 社交 agent（不是婚恋咨询师）.
 */

export type DiaryMood = "happy" | "unhappy" | "casual";

export const DIARY_MOODS: Array<{
  id: DiaryMood;
  label: string;
  placeholder: string;
}> = [
  {
    id: "happy",
    label: "开心的事",
    placeholder: "今天有什么开心的事？写一点就好…",
  },
  {
    id: "unhappy",
    label: "不开心的事",
    placeholder: "今天有什么不开心的事？说说看…",
  },
  {
    id: "casual",
    label: "随便记记",
    placeholder: "随便写写今天…",
  },
];

/** Legacy structured diary fields, kept only to read old localStorage rows. */
export type DiaryFields = Partial<Record<string, string>>;

export function diaryPreviewText(fields: DiaryFields, legacyWhat?: string): string {
  for (const value of Object.values(fields)) {
    const v = (value || "").trim();
    if (v) return v;
  }
  return (legacyWhat || "").trim();
}

export const DIARY_COMPANION_AGENT_BRIEF = `用户在「日常生活记录」里随手记今天。你是合拍 AI 的 personal 社交 agent。

这里是用户随手记录今天的地方：开心的事、不开心的事、随便记点什么都可以。松弛一点，像朋友聊天，不要变成问卷或打卡。
先接住对方说的内容和情绪，再轻轻回应或追问一句；每次最多问 1 个问题，回复 2–4 句。不要求用户按固定栏目记录，不催进度，不连续提问。
若用户主动聊到自己的生活、偏好或关系期待，自然理解；不要强行拐回建档问卷。

硬约束：不要扮演婚恋咨询师；不要打匹配分或改 pending→mutual→heartbeat→closed；不要伪造推荐名单。`;

export const DIARY_COMPANION_OPENING =
  "今天过得怎么样？开心的事、不开心的事，或者随便记点什么，都可以。";
