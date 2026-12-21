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
