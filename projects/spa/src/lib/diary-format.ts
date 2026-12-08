/**
 * Diary field schema ported from voicedairy/riji (https://yqchen.blog/riji/).
 * Flow: structured questions first → then free chat / AI review.
 * Brand: 合拍 AI · personal 社交 agent（不是婚恋咨询师）.
 */

export type DiaryFieldId =
  | "yesterday_priorities"
  | "time_allocation"
  | "achievement"
  | "gratitude"
  | "mood"
  | "deprioritize"
  | "tomorrow_top3"
  | "difficulties";

export type DiaryStructuredField = {
  id: DiaryFieldId;
  name: string;
  question: string;
  order: number;
};

/** Canonical 8 prompts from riji Template / DiaryEntry normalize. */
export const DIARY_STRUCTURED_FIELDS: DiaryStructuredField[] = [
  {
    id: "yesterday_priorities",
    name: "昨日优先级执行回顾",
    question: "昨天计划的三件事，今天分别完成了百分之多少？",
    order: 1,
  },
  {
    id: "time_allocation",
    name: "今日时间分配",
    question:
      "今天睡觉、吃饭、工作学习、休闲等各部分的完成情况百分比如何？深度工作和深度思考各持续了多久？",
    order: 2,
  },
  {
    id: "achievement",
    name: "今天最有成就感的事",
    question: "今天最有成就感、也最认可自己的一件事是什么呢？",
    order: 3,
  },
  {
    id: "gratitude",
    name: "今天想感恩的人或事",
    question: "今天有什么想感恩的人或事吗？",
    order: 4,
  },
  {
    id: "mood",
    name: "今天的心情如何",
    question: "今天的心情如何？",
    order: 5,
  },
  {
    id: "deprioritize",
    name: "需要放低优先级的事",
    question: "有什么事需要放低优先级吗？",
    order: 6,
  },
  {
    id: "tomorrow_top3",
    name: "明天最重要的三件事",
    question: "明天最重要的三件事是什么？",
    order: 7,
  },
  {
    id: "difficulties",
    name: "今天遇到的困难和解决方法",
    question: "今天遇到了什么困难？是怎么解决的呢？",
    order: 8,
  },
];

export type DiaryFields = Partial<Record<DiaryFieldId, string>>;

export function diaryPreviewText(fields: DiaryFields, legacyWhat?: string): string {
  const prefer: DiaryFieldId[] = [
    "achievement",
    "mood",
    "gratitude",
    "difficulties",
    "tomorrow_top3",
    "yesterday_priorities",
    "time_allocation",
    "deprioritize",
  ];
  for (const id of prefer) {
    const v = fields[id]?.trim();
    if (v) return v;
  }
  return (legacyWhat || "").trim();
}

/** Format for companion / Personal Agent chat (mirrors riji buildDiaryContext). */
export function formatDiaryFieldsAsMessage(
  fields: DiaryFields,
  templateName = "每日日记",
): string {
  const lines = [`【模板】${templateName}`, "【日记 · 记录一天】", ""];
  for (const field of DIARY_STRUCTURED_FIELDS) {
    const content = fields[field.id]?.trim();
    if (!content) continue;
    lines.push(`${field.order}. ${field.name}（${field.question}）：`);
    lines.push(`   ${content}`);
    lines.push("");
  }
  return lines.join("\n").trim();
}

/** agent_brief for 陪伴加日记 — structured first, then free chat (riji review+chat). */
export const DIARY_COMPANION_AGENT_BRIEF = `用户在「陪伴加日记」里记录一天。你是合拍 AI 的 personal 社交 agent（日记优先）。

流程（与日记站 riji 一致）：
1) 结构化：按固定问题听用户今天的记录（昨日优先级回顾、时间分配、成就感、感恩、心情、放低优先级、明天三件事、困难与解决）。
2) 结构化写完后：先简短总结今天主线 + 关心当下状态，再进入自由聊；每次最多 1 个追问，结合日记原文，不要泛泛「今天怎么样」。
3) 目的就是让我理解你——了解越深，之后才能按需求找合适的人（兴趣/搭子/招聘/生意/共事/恋爱等均可）。

硬约束：不要扮演婚恋咨询师；不要打匹配分或改 pending→mutual→heartbeat→closed；不要伪造推荐名单。`;

export const DIARY_COMPANION_OPENING =
  "你好，我是合拍 AI——「陪伴加日记」。先一起记录今天：我会按固定问题问你，写完后再自由聊。第一题——昨天计划的三件事，今天分别完成了百分之多少？";
