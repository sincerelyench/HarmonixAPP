/**
 * When the AI Tab「提升计划」chip appears.
 *
 * Keep in sync with backend/app/services/plan_offer.py,
 * projects/miniprogram/utils/planOffer.ts, miniprogram/utils/planOffer.ts,
 * and ios PlanOffer in RootRouting.swift.
 *
 * Visibility is content extraction. It does not score matches or move
 * pending → mutual → heartbeat → closed.
 */

export type PlanOfferSource = "chat" | "match_feedback";

export type PlanOffer = {
  visible: true;
  source: PlanOfferSource;
  /** The user's words, or the rejection clause that opened the tab. */
  focus: string;
};

export type PlanCoaching = {
  why: string;
  how: string;
  benefits: string[];
  tasks: { id: string; title: string; status: "pending" }[];
  /** Appended to the plan coach prompt. Not a user-facing fixed script. */
  coachHint: string;
};

const GROWTH_CUE =
  /缺点|短板|不足|弱点|毛病|不擅长|不太会|做不好|控制不住|想提升|想改进|想改变|提升自己|改变自己|变得更好|改掉|克服|希望自己(?:能|更|可以|以后|慢慢|学会)|不够自信|不够主动|不够体贴|不够成熟|不够稳定|拖延|自卑/;
const SELF = /我(?!们)|自己/;
const NEGATED = /不(想|要|打算)(提升|改进|改变)|没有(什么)?(缺点|短板|不足|弱点|毛病)/;
const OTHER_ONLY = /[他她](的)?(缺点|短板|不足|弱点)/;
const OTHER_HOPE = /希望(对方|对象|他|她)/;
const SELF_SHORT = /我(的)?(缺点|短板|不足|弱点|毛病|不擅长)/;

const DEFICITS = [
  "不太会",
  "不会表达",
  "不会沟通",
  "不会聊天",
  "不会倾听",
  "不会照顾",
  "总是打断",
  "爱打断",
  "不回消息",
  "回复太慢",
  "回复很慢",
  "很冷淡",
  "太冷淡",
  "敷衍",
  "情绪不稳",
  "脾气差",
  "脾气不好",
  "太黏",
  "黏人",
  "不够主动",
  "不主动",
  "拖延",
  "不靠谱",
  "不尊重",
  "控制欲",
  "不修边幅",
  "太自我",
  "不够体贴",
  "态度差",
  "态度不好",
  "不上进",
  "没有规划",
  "没规划",
  "没有边界",
  "说话冲",
  "说话太冲",
];

const LOGISTICS = [
  "距离",
  "太远",
  "异地",
  "年龄",
  "有对象",
  "有伴侣",
  "已婚",
  "不想恋爱",
  "暂时不想",
  "父母",
  "家里",
  "时机",
  "外貌",
  "没感觉",
  "没有感觉",
  "价值观",
  "三观",
  "兴趣",
  "性格不符",
  "性格不合",
  "不合适",
  "类型",
];

export function clipFocus(text: string, limit = 80): string {
  const compact = text.replace(/\s+/g, " ").trim();
  if (compact.length <= limit) return compact;
  return `${compact.slice(0, limit - 1)}…`;
}

export function extractOwnGrowthFocus(text: string): string | null {
  const raw = text.replace(/\s+/g, " ").trim();
  if (raw.length < 4) return null;
  const clauses = raw
    .split(/[。！？!?；;\n]/)
    .map((c) => c.trim())
    .filter(Boolean);
  const parts = clauses.length ? clauses : [raw];
  for (const clause of parts) {
    const compact = clause.replace(/ /g, "");
    if (!SELF.test(compact)) continue;
    if (NEGATED.test(compact)) continue;
    if (OTHER_HOPE.test(compact) && !/希望自己/.test(compact)) continue;
    if (OTHER_ONLY.test(compact) && !SELF_SHORT.test(compact) && !compact.includes("我想") && !compact.includes("自己")) {
      continue;
    }
    if (!GROWTH_CUE.test(compact)) continue;
    return clipFocus(raw);
  }
  return null;
}

export function judgeRejectionForGrowth(reason: string): { suggest: boolean; focus: string } {
  const raw = reason.replace(/\s+/g, " ").trim();
  if (raw.length < 2) return { suggest: false, focus: "" };
  const clauses = raw
    .split(/[。！？!?；;，,\n]/)
    .map((c) => c.trim())
    .filter(Boolean);
  const parts = clauses.length ? clauses : [raw];
  const hits = parts.filter(
    (clause) =>
      !LOGISTICS.some((token) => clause.includes(token)) &&
      DEFICITS.some((token) => clause.includes(token)),
  );
  if (!hits.length) return { suggest: false, focus: "" };
  return { suggest: true, focus: clipFocus(hits.join("；")) };
}

export function growthFocusFromMessages(
  messages: Array<{ role?: string; content?: string }> | null | undefined,
): string | null {
  for (const message of messages || []) {
    if (message.role !== "user") continue;
    const focus = extractOwnGrowthFocus(String(message.content || ""));
    if (focus) return focus;
  }
  return null;
}

export function visibleAiTopTabs(planVisible: boolean): Array<"archive" | "companion" | "plan"> {
  return planVisible ? ["archive", "companion", "plan"] : ["archive", "companion"];
}

export function readPlanOffer(profile: unknown): PlanOffer | null {
  if (!profile || typeof profile !== "object") return null;
  const raw = (profile as Record<string, unknown>).plan_offer;
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  if (row.visible !== true) return null;
  const focus = typeof row.focus === "string" ? row.focus.trim() : "";
  if (!focus) return null;
  const source: PlanOfferSource = row.source === "match_feedback" ? "match_feedback" : "chat";
  return { visible: true, source, focus };
}

export type RejectionNotice = {
  match_id: string;
  candidate_id?: string | null;
  from_name: string;
  reason: string;
};

export function readRejectionNotices(profile: unknown): RejectionNotice[] {
  if (!profile || typeof profile !== "object") return [];
  const raw = (profile as Record<string, unknown>).rejection_notices;
  if (!Array.isArray(raw)) return [];
  const out: RejectionNotice[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const reason = typeof row.reason === "string" ? row.reason.trim() : "";
    const matchId = String(row.match_id ?? row.matchId ?? "").trim();
    if (!reason || !matchId) continue;
    out.push({
      match_id: matchId,
      candidate_id: typeof row.candidate_id === "string" ? row.candidate_id : null,
      from_name: typeof row.from_name === "string" && row.from_name.trim() ? row.from_name.trim() : "对方",
      reason,
    });
  }
  return out;
}

/** Plan cards follow the excerpt that opened the tab. Not one script for every user. */
export function coachingFromFocus(focus: string, source: PlanOfferSource): PlanCoaching {
  const quote = clipFocus(focus, 42);
  const why =
    source === "match_feedback"
      ? `对方婉拒时说到「${quote}」。这不一定是你的错。如果这句里有你想练的部分，计划只围绕它。`
      : `你提到「${quote}」。这份计划只围绕这件事，帮你把它变成可以练习的一小步。`;
  const how =
    `围绕「${quote}」来，不换成别的清单：\n` +
    "1. 先用自己的话写下它具体发生在哪一次；\n" +
    "2. 选一个 10 分钟能重复的练法，或让助手换一种相近的帮助；\n" +
    "3. 练完用三句话复盘：哪里顺、哪里卡住、下次改哪一句。";
  const benefits = [
    `面对「${quote}」时，能说出自己当时在做什么`,
    "下次类似场面有一个可以重复的小动作，而不是只停在自责",
  ];
  const short = clipFocus(focus, 18);
  const tasks = [
    { id: "f1", title: `写下「${short}」具体发生的一次`, status: "pending" as const },
    { id: "f2", title: `为「${short}」定一个 10 分钟小练习`, status: "pending" as const },
    { id: "f3", title: `复盘「${short}」：顺、卡住、下次改哪句`, status: "pending" as const },
  ];
  const coachHint =
    `【这次要围绕的原话】\n${clipFocus(focus, 200)}\n` +
    (source === "match_feedback"
      ? "这是对方拒绝时告诉用户的理由。\n"
      : "这是用户自己说的缺点或想提升的点。\n") +
    "请按这句原话提供练习、解释，或相近的帮助（复盘、演练、小步行动都可以）。" +
    "不要换成与这句话无关的固定文案。不要对候选人打分、排名，也不要改匹配状态。";
  return { why, how, benefits, tasks, coachHint };
}

export function offerFromGrowthText(text: string): PlanOffer | null {
  const focus = extractOwnGrowthFocus(text);
  if (!focus) return null;
  return { visible: true, source: "chat", focus };
}

export function offerFromRejectionReason(reason: string): PlanOffer | null {
  const judged = judgeRejectionForGrowth(reason);
  if (!judged.suggest || !judged.focus) return null;
  return { visible: true, source: "match_feedback", focus: judged.focus };
}
