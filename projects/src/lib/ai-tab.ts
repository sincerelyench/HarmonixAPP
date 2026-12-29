/** AI mode helpers — canonical for ha2 web + mirrored by projects/miniprogram/utils/aiTab.ts.
 * Mode key `ideal_girlfriend` stays; UI/prompt copy follows viewer gender.
 * ha2 web 主界面是 Grok 式 bot 列表（`home-bots.ts`）；点 AI bot 进全屏对话。见 AI_BOT_CATALOG / HOME_BOT_CATALOG。
 */

import type { TodayBrief } from "@/lib/today";

export type AITabMode =
  | "archive"
  | "companion"
  | "plan"
  | "ideal_girlfriend"
  | "marriage_priority"
  | "marriage_story"
  | "dating_steward"
  | "message_coach"
  | "emotion_care"
  | "self_improve";

export const AI_TAB_MODES: AITabMode[] = [
  "archive",
  "companion",
  "plan",
  "ideal_girlfriend",
  "marriage_priority",
  "marriage_story",
  "dating_steward",
  "message_coach",
  "emotion_care",
  "self_improve",
];

/** Legacy top-tab list (miniprogram / older switchers). Web uses AI_BOT_CATALOG. */
export const AI_TOP_TABS: AITabMode[] = ["archive", "companion", "plan"];

/** When a bot appears in the web sidebar / catalog. */
export type AiBotVisibility =
  | "always"
  | "archive_complete"
  | "ideal_ready"
  | "plan_offer";

export type AiBotDef = {
  id: AITabMode;
  /** Static title; ideal_girlfriend resolved via idealPartnerCopy at render. */
  title: string;
  subtitle: string;
  visibility: AiBotVisibility;
};

/**
 * ha2 web bot 目录（侧栏 / HOME_BOT_CATALOG 共用）。
 * 固定不可删（见 home-bots）：婚恋档案、合拍、心动、日常生活记录。
 * 其余预设可删可建：理想对象、婚恋优先级、婚恋故事；另有吸引力提升 / 自我提高 / 信息类。
 */
export const AI_BOT_CATALOG: AiBotDef[] = [
  {
    id: "archive",
    title: "自我发现",
    subtitle: "",
    visibility: "always",
  },
  {
    id: "companion",
    title: "日常生活记录",
    subtitle: "随手记今天，开心或不开心的都可以",
    visibility: "archive_complete",
  },
  {
    id: "ideal_girlfriend",
    title: "理想对象（画像）",
    subtitle: "对比选择或文字描述，沉淀找人偏好",
    visibility: "always",
  },
  {
    id: "marriage_priority",
    title: "婚恋优先级",
    subtitle: "把看重的条件排清楚，少走冤枉路",
    visibility: "always",
  },
  {
    id: "marriage_story",
    title: "婚恋故事",
    subtitle: "讲一段感情或人生故事，慢慢被听懂",
    visibility: "always",
  },
  {
    id: "plan",
    title: "吸引力提升",
    subtitle: "围绕你说的短板或可练习的拒绝理由",
    visibility: "plan_offer",
  },
  {
    id: "self_improve",
    title: "自我提高",
    subtitle: "习惯、边界与长期成长，陪你慢慢练",
    visibility: "always",
  },
  {
    id: "dating_steward",
    title: "关系管家",
    subtitle: "相处节奏、见面准备与下一步提醒",
    visibility: "always",
  },
  {
    id: "message_coach",
    title: "表达助手",
    subtitle: "起草消息、换个说法，不替你发",
    visibility: "always",
  },
  {
    id: "emotion_care",
    title: "情绪疏导",
    subtitle: "关系或日常压力大时先稳住情绪，再慢慢想",
    visibility: "always",
  },
];

export type VisibleAiBotsOpts = {
  archiveComplete: boolean;
  planVisible: boolean;
  /** 档案里已有理想对象画像材料，或本地已保存虚拟对象档案 */
  idealReady: boolean;
};

export function visibleAiBots(opts: VisibleAiBotsOpts): AiBotDef[] {
  return AI_BOT_CATALOG.filter((bot) => {
    switch (bot.visibility) {
      case "always":
        return true;
      case "archive_complete":
        return opts.archiveComplete;
      case "ideal_ready":
        return opts.archiveComplete && opts.idealReady;
      case "plan_offer":
        return opts.planVisible;
      default:
        return false;
    }
  });
}

export function aiBotTitle(mode: AITabMode, gender?: string | null): string {
  // List / header: 理想对象（画像）；chip 文案仍可按性别细分
  if (mode === "ideal_girlfriend") {
    const role = idealPartnerCopy(gender).chipLabel;
    return role === "理想对象" ? "理想对象（画像）" : `${role}（画像）`;
  }
  const hit = AI_BOT_CATALOG.find((b) => b.id === mode);
  return hit?.title ?? AI_TAB_LABELS[mode];
}

export function aiBotSubtitle(mode: AITabMode, gender?: string | null): string {
  if (mode === "ideal_girlfriend") {
    return "对比选择或文字描述，沉淀找人偏好（不是婚恋咨询）";
  }
  return AI_BOT_CATALOG.find((b) => b.id === mode)?.subtitle ?? "";
}
export type IdealPartnerRole = "girlfriend" | "boyfriend" | "partner";

export function resolveIdealPartnerRole(
  gender: string | null | undefined,
): IdealPartnerRole {
  const g = (gender ?? "").trim().toLowerCase();
  if (g === "male" || g === "m" || g === "man" || g === "男") return "girlfriend";
  if (g === "female" || g === "f" || g === "woman" || g === "女") return "boyfriend";
  return "partner";
}

export function idealPartnerCopy(gender: string | null | undefined): {
  role: IdealPartnerRole;
  chipLabel: string;
  pageTitle: string;
  roleLabel: string;
  loadError: string;
  companionLabel: string;
} {
  const role = resolveIdealPartnerRole(gender);
  if (role === "girlfriend") {
    return {
      role,
      chipLabel: "理想女友",
      pageTitle: "虚拟理想女友",
      roleLabel: "理想女友",
      loadError: "理想女友档案加载失败",
      companionLabel: "虚拟女友",
    };
  }
  if (role === "boyfriend") {
    return {
      role,
      chipLabel: "理想男友",
      pageTitle: "虚拟理想男友",
      roleLabel: "理想男友",
      loadError: "理想男友档案加载失败",
      companionLabel: "虚拟男友",
    };
  }
  return {
    role,
    chipLabel: "理想对象",
    pageTitle: "虚拟理想对象",
    roleLabel: "理想对象",
    loadError: "理想对象档案加载失败",
    companionLabel: "虚拟对象",
  };
}

export const AI_TAB_LABELS: Record<AITabMode, string> = {
  archive: "自我发现",
  companion: "日常生活记录",
  plan: "吸引力提升",
  ideal_girlfriend: "理想对象（画像）",
  marriage_priority: "婚恋优先级",
  marriage_story: "婚恋故事",
  dating_steward: "关系管家",
  message_coach: "表达助手",
  emotion_care: "情绪疏导",
  self_improve: "自我提高",
};

export function aiTabLabel(mode: AITabMode, gender?: string | null): string {
  if (mode === "ideal_girlfriend") return idealPartnerCopy(gender).chipLabel;
  return AI_TAB_LABELS[mode];
}

export const PLAN_PAGE_TITLE = "吸引力和关系提升计划";
/** @deprecated Prefer idealPartnerCopy(gender).pageTitle */
export const IDEAL_GF_PAGE_TITLE = "虚拟理想对象";

export const IDEAL_GF_PERSONALITY_TAGS = [
  "温柔",
  "体贴",
  "理性",
  "幽默",
  "独立",
  "开朗",
  "细腻",
  "有主见",
  "稳重",
  "善于倾听",
] as const;

/** Six archive facets — same keys as Harmonix / iOS covered_topics */
export interface ArchiveDimension {
  key: string;
  label: string;
  /** Keywords that mark this facet as covered (client heuristic) */
  keywords: string[];
}

/** Labels must match backend `TOPIC_LABELS_ZH` in onboard_chat_service. */
export const ARCHIVE_DIMENSIONS: ArchiveDimension[] = [
  {
    key: "work_identity",
    label: "工作与日常",
    keywords: ["工作", "上班", "职业", "加班", "节奏", "同事", "事业", "创业"],
  },
  {
    key: "relationship_vision",
    label: "理想关系",
    keywords: ["关系", "恋爱", "伴侣", "理想", "期待", "想要", "合拍", "亲密"],
  },
  {
    key: "conflict_approach",
    label: "处理矛盾",
    keywords: ["冲突", "吵架", "分歧", "矛盾", "冷战", "沟通", "争执", "和解"],
  },
  {
    key: "lifestyle_values",
    label: "生活方式与价值观",
    keywords: ["生活", "价值观", "兴趣", "爱好", "习惯", "旅行", "消费", "作息"],
  },
  {
    key: "family_timeline",
    label: "家庭与婚姻期待",
    keywords: ["家庭", "婚姻", "结婚", "父母", "孩子", "时间线", "几年", "原生"],
  },
  {
    key: "self_awareness",
    label: "自我认识",
    keywords: ["性格", "自己", "敏感", "内向", "外向", "弱点", "优点", "觉察"],
  },
];

/**
 * Detail probes under the six facets. The bar is probes/total, not facets/6.
 * One substantial user reply credits at most one probe, so 100% takes many turns.
 * Facet coverage is still computed for extract gating and the transient tip.
 * Do not render facet names or a three-pillar intro under the progress bar.
 * Early「生成画像」stays on archiveCanExtract and does not wait for 100%.
 */
export interface ArchiveProbe {
  id: string;
  facet: string;
  ask: string;
  keywords: string[];
}

/**
 * First-conversation topic entries（「从愿意聊的地方开始」）.
 * Default recommended entry = 心动与审美. Keep probe ids among the stable 24.
 */
export type ArchiveFirstEntryId = "crush" | "past" | "future" | "understood";

export interface ArchiveFirstEntry {
  id: ArchiveFirstEntryId;
  probeId: string;
  label: string;
  ask: string;
  followUps: string[];
  /** User chip send text */
  sendText: string;
}

export const ARCHIVE_OPENING_FRAME =
  "比起你的条件，我们更想知道你是谁。不如从一个你愿意聊的话题开始。";

export const ARCHIVE_FIRST_ENTRIES: ArchiveFirstEntry[] = [
  {
    id: "crush",
    probeId: "rel_person",
    label: "心动与审美",
    ask: "有没有一个电影、小说或剧集里的人物，让你觉得如果现实中遇到这样的人，你可能会爱上 TA？也可以是真实生活中的人。",
    followUps: [
      "吸引你的是 TA 的外形、做事方式，还是 TA 对待别人的方式？",
      "有没有一个具体的场景？",
      "你希望这种特质如何体现在日常生活里？",
    ],
    sendText: "我想先聊：心动与审美",
  },
  {
    id: "past",
    probeId: "rel_past",
    label: "过去与遗憾",
    ask: "如果你愿意聊过去，上一段感情中，有没有一件事是你现在仍然觉得遗憾的？",
    followUps: [
      "你希望当时自己做得不同，还是希望对方有所不同？",
      "如果类似的情况再次发生，你会怎么处理？",
      "没有恋爱经历时，可改问曾经心动或错过的经历，也可跳过。",
    ],
    sendText: "我想先聊：过去与遗憾",
  },
  {
    id: "future",
    probeId: "life_weekend",
    label: "未来生活",
    ask: "想象五年后的一个普通星期天，你希望自己和爱人正在做什么？",
    followUps: [
      "你更喜欢两个人一起安排活动，还是各自做喜欢的事？",
      "如果对方的理想周末与你不同，你希望怎样协调？",
    ],
    sendText: "我想先聊：未来生活",
  },
  {
    id: "understood",
    probeId: "rel_care",
    label: "被理解的瞬间",
    ask: "有没有一个瞬间，别人做了一件很小的事，却让你觉得自己被真正理解了？",
    followUps: [
      "那件事为什么重要？",
      "你通常会主动告诉别人自己需要什么吗？",
    ],
    sendText: "我想先聊：被理解的瞬间",
  },
];

export const ARCHIVE_FIRST_OTHER_SEND = "我想聊别的";
export const ARCHIVE_FIRST_SKIP_SEND = "暂时跳过";

export type ArchiveFirstTopicChip = {
  id: string;
  label: string;
  sendText: string;
  kind: "topic" | "action";
};

/** 3–4 topic chips + 「我想聊别的」「暂时跳过」. */
export const ARCHIVE_FIRST_TOPIC_CHIPS: ArchiveFirstTopicChip[] = [
  ...ARCHIVE_FIRST_ENTRIES.map((entry) => ({
    id: entry.id,
    label: entry.label,
    sendText: entry.sendText,
    kind: "topic" as const,
  })),
  {
    id: "other",
    label: ARCHIVE_FIRST_OTHER_SEND,
    sendText: ARCHIVE_FIRST_OTHER_SEND,
    kind: "action",
  },
  {
    id: "skip",
    label: ARCHIVE_FIRST_SKIP_SEND,
    sendText: ARCHIVE_FIRST_SKIP_SEND,
    kind: "action",
  },
];

export const ARCHIVE_FIRST_PROBE_IDS = ARCHIVE_FIRST_ENTRIES.map(
  (entry) => entry.probeId,
);

/**
 * Product ask order after basic info (form or chat) — self-discovery framing:
 * 1) first-conversation entries（默认推荐 心动与审美；用户可选）
 * 2) 合拍-style reframes (story & scene, not 传统婚恋问卷)
 * 3) remaining self-discovery probes
 * Keep 24 ids stable; reorder + retarget `ask` copy only. Do not invent a 25th id.
 * Never surface「传统 vs 合拍」对照给用户。
 */
export const ARCHIVE_PROBES: ArchiveProbe[] = [
  // —— 首次对话入口（默认 A 心动 → B 过去 → C 未来 → D 被理解）——
  {
    id: "rel_person",
    facet: "relationship_vision",
    ask: ARCHIVE_FIRST_ENTRIES[0].ask,
    keywords: ["电影", "小说", "剧集", "人物", "角色", "爱上", "心动", "审美"],
  },
  {
    id: "rel_past",
    facet: "relationship_vision",
    ask: ARCHIVE_FIRST_ENTRIES[1].ask,
    keywords: ["遗憾", "上一段", "前任", "感情", "重来", "没有", "单身", "错过"],
  },
  {
    id: "life_weekend",
    facet: "lifestyle_values",
    ask: ARCHIVE_FIRST_ENTRIES[2].ask,
    keywords: ["星期天", "周日", "五年", "普通", "一起", "周末", "爱人"],
  },
  {
    id: "rel_care",
    facet: "relationship_vision",
    ask: ARCHIVE_FIRST_ENTRIES[3].ask,
    keywords: ["理解", "小事", "瞬间", "接住", "懂我", "真正"],
  },
  // —— 合拍式提问（自我发现，非婚恋咨询问卷）——
  {
    id: "rel_line",
    facet: "relationship_vision",
    ask: "有没有一个人，明明不符合你的择偶标准，却让你非常心动？",
    keywords: ["不符合", "标准", "心动", "择偶", "例外"],
  },
  {
    id: "self_flaw",
    facet: "self_awareness",
    ask: "如果让你的前任评价你，TA会说和你谈恋爱最累的地方是什么？",
    keywords: ["前任", "评价", "最累", "缺点", "短板"],
  },
  {
    id: "self_pattern",
    facet: "self_awareness",
    ask: "有没有一段本来可能发生的感情，最后是你自己选择了放弃？为什么？",
    keywords: ["放弃", "可能", "错过", "自己选", "本来"],
  },
  {
    id: "conf_voice",
    facet: "conflict_approach",
    ask: "当你发现对方明显不开心，却告诉你「没事」的时候，你通常会怎么做？",
    keywords: ["没事", "不开心", "追问", "冷战", "安慰"],
  },
  {
    id: "life_money",
    facet: "lifestyle_values",
    ask: "如果突然多出10万元，你更愿意和伴侣去旅行、改善生活，还是存起来？",
    keywords: ["十万", "旅行", "存", "消费", "花钱"],
  },
  {
    id: "fam_when",
    facet: "family_timeline",
    ask: "结婚十年以后，你最不希望自己和伴侣变成什么样子？",
    keywords: ["十年", "结婚", "变成", "不希望", "婚姻"],
  },
  {
    id: "fam_parents",
    facet: "family_timeline",
    ask: "你希望自己的婚姻和父母的婚姻有哪些相似，又有哪些不同？",
    keywords: ["父母", "相似", "不同", "原生", "婚姻"],
  },
  {
    id: "self_others",
    facet: "self_awareness",
    ask: "如果有人和你共同生活十年，你希望TA因为遇见你而发生什么好的改变？",
    keywords: ["共同生活", "改变", "遇见你", "十年", "影响"],
  },
  // —— 其余自我发现细节 ——
  { id: "life_value", facet: "lifestyle_values", ask: "有没有一个是非，你不愿意为了讨好谁而改口？", keywords: ["价值观", "诚实", "是非", "改口"] },
  { id: "life_pace", facet: "lifestyle_values", ask: "两个人生活节奏差很多时，你通常怎么处理？", keywords: ["节奏", "作息", "迁就"] },
  { id: "work_day", facet: "work_identity", ask: "你现在每天具体在忙什么？", keywords: ["上班", "工作", "职业", "公司", "每天"] },
  { id: "work_self", facet: "work_identity", ask: "这件工作让你觉得自己是什么样的人？", keywords: ["成就", "有用", "意义", "疲惫", "加班"] },
  { id: "work_money", facet: "work_identity", ask: "收入和稳定，在你决定要不要一个人走下去的时候占多大？", keywords: ["收入", "工资", "存款", "稳定", "房贷"] },
  { id: "work_future", facet: "work_identity", ask: "三五年后你想把日子过成什么样，人在哪？", keywords: ["将来", "以后", "定居", "三五年", "规划"] },
  { id: "conf_scene", facet: "conflict_approach", ask: "有没有一次吵完或冷下来，你还记得自己当时在想什么？", keywords: ["吵架", "冷战", "争吵", "生气"] },
  { id: "conf_style", facet: "conflict_approach", ask: "你难受的时候是说出来，还是先躲开？", keywords: ["躲开", "沉默", "憋着", "说出来"] },
  { id: "conf_repair", facet: "conflict_approach", ask: "怎样才算这件事过去了？", keywords: ["和好", "道歉", "原谅"] },
  { id: "fam_child", facet: "family_timeline", ask: "孩子这件事你怎么想，是谁的生活会被它改变？", keywords: ["孩子", "小孩", "生育", "丁克"] },
  { id: "fam_origin", facet: "family_timeline", ask: "家里有一件事，现在还影响你怎么靠近别人吗？", keywords: ["原生", "童年", "长大"] },
  { id: "self_fear", facet: "self_awareness", ask: "在一段关系里，你最怕被怎样对待？", keywords: ["害怕", "恐惧", "被抛弃", "被忽视"] },
];

/** Replies shorter than this do not move the detail bar. */
export const ARCHIVE_PROBE_MIN_CHARS = 2;

const ARCHIVE_ACK_REPLIES = new Set([
  "嗯",
  "哦",
  "啊",
  "好",
  "好的",
  "是",
  "是的",
  "对",
  "对的",
  "行",
  "嗯嗯",
  "哈哈",
]);

export type DimensionView = { key: string; label: string; covered: boolean };

export function dimensionsFromCovered(coveredKeys: string[]): DimensionView[] {
  const set = new Set(coveredKeys);
  return ARCHIVE_DIMENSIONS.map((d) => ({
    key: d.key,
    label: d.label,
    covered: set.has(d.key),
  }));
}

const PLACEHOLDER_USER_TEXT = new Set(["", "正在聆听…"]);
/** Older canned openings explained the three pillars. Never treat that copy as user coverage. */
export const ARCHIVE_OPENING_SIGNATURE = "完善档案我会帮你梳理三块";

type ArchiveMessageLike = {
  role?: string;
  from?: string;
  content?: string;
  streaming?: boolean;
};

function isUserArchiveUtterance(m: ArchiveMessageLike): boolean {
  const role = String(m.role || m.from || "").toLowerCase();
  if (role !== "user" || m.streaming) return false;
  const text = (m.content || "").trim();
  if (!text || PLACEHOLDER_USER_TEXT.has(text)) return false;
  if (text.includes(ARCHIVE_OPENING_SIGNATURE)) return false;
  return true;
}

/** Count committed user turns (ignore assistant opening + in-progress ASR). */
export function countUserArchiveMessages(
  messages: Array<ArchiveMessageLike>,
): number {
  return messages.filter(isUserArchiveUtterance).length;
}

/**
 * Heuristic coverage from **user** utterances only.
 * Assistant text is ignored. Older openings named the facets; a user row that
 * still contains that canned line is ignored too.
 */
/**
 * One substantial user reply credits one probe.
 * A reply that names a later detail credits that probe; otherwise the next unanswered one.
 * Short acknowledgements do not move the bar.
 */
export function inferCoveredProbes(
  messages: Array<ArchiveMessageLike>,
): string[] {
  const covered: string[] = [];
  const seen = new Set<string>();
  for (const message of messages) {
    if (!isUserArchiveUtterance(message)) continue;
    const text = (message.content || "").trim();
    if (text.length < ARCHIVE_PROBE_MIN_CHARS) continue;
    if (ARCHIVE_ACK_REPLIES.has(text)) continue;
    const keywordHit = ARCHIVE_PROBES.find(
      (probe) => !seen.has(probe.id) && probe.keywords.some((word) => text.includes(word)),
    );
    const next = ARCHIVE_PROBES.find((probe) => !seen.has(probe.id));
    const hit = keywordHit ?? next;
    if (!hit) break;
    seen.add(hit.id);
    covered.push(hit.id);
  }
  return covered;
}

export function archiveDepthFromMessages(messages: Array<ArchiveMessageLike>): {
  probeIds: string[];
  percent: number;
  done: number;
  total: number;
} {
  const probeIds = inferCoveredProbes(messages);
  const total = ARCHIVE_PROBES.length;
  const done = probeIds.length;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  return { probeIds, percent, done, total };
}

/** Facets heard so far. Used for extract gating and the transient tip, not a standing checklist. */
export function inferCoveredFromMessages(
  messages: Array<ArchiveMessageLike>,
): string[] {
  const probes = new Set(inferCoveredProbes(messages));
  return ARCHIVE_DIMENSIONS.filter((dimension) =>
    ARCHIVE_PROBES.some((probe) => probe.facet === dimension.key && probes.has(probe.id)),
  ).map((dimension) => dimension.key);
}

/** Detail bar. Pass the transcript as the second argument to use probe depth. */
export function archiveProgressPercent(
  coveredKeys: string[],
  messageCountOrMessages?: number | Array<ArchiveMessageLike>,
): number {
  if (Array.isArray(messageCountOrMessages)) {
    return archiveDepthFromMessages(messageCountOrMessages).percent;
  }
  const covered = Math.min(coveredKeys.length, ARCHIVE_PROBES.length);
  if (ARCHIVE_PROBES.length === 0) return 0;
  return Math.round((covered / ARCHIVE_PROBES.length) * 100);
}

/** Mirrors Harmonix `can_extract`, plus a minimum turn floor so 1–2 replies cannot unlock. */
export const ARCHIVE_CAN_EXTRACT_TOPICS = 4;
export const ARCHIVE_CAN_EXTRACT_USER_MESSAGES = 8;
export const ARCHIVE_CAN_EXTRACT_MIN_TURNS = 4;

export function archiveCanExtract(
  coveredKeys: string[],
  userMessageCount: number,
): boolean {
  const covered = coveredKeys.length;
  if (userMessageCount <= 0) return false;
  return (
    (covered >= ARCHIVE_DIMENSIONS.length && userMessageCount >= 1) ||
    (covered >= ARCHIVE_CAN_EXTRACT_TOPICS &&
      userMessageCount >= ARCHIVE_CAN_EXTRACT_MIN_TURNS) ||
    userMessageCount >= ARCHIVE_CAN_EXTRACT_USER_MESSAGES
  );
}

export function archiveExtractButtonLabel(
  canExtract: boolean,
  coveredCount: number,
  detail?: { done: number; total: number },
): string {
  if (canExtract) return "我说完了 · 生成画像";
  if (detail) return `再聊几轮后可生成画像（细节 ${detail.done}/${detail.total}）`;
  const total = ARCHIVE_DIMENSIONS.length;
  return `再聊几轮后可生成画像（已覆盖 ${coveredCount}/${total}）`;
}

export function archiveTopicLabel(key: string): string {
  return ARCHIVE_DIMENSIONS.find((d) => d.key === key)?.label ?? key;
}

export function archivePickedFirstEntry(
  messages: Array<ArchiveMessageLike>,
): ArchiveFirstEntry | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i];
    if (!isUserArchiveUtterance(message)) continue;
    const text = (message.content || "").trim();
    const hit = ARCHIVE_FIRST_ENTRIES.find(
      (entry) =>
        text === entry.sendText ||
        text.includes(entry.label) ||
        text.includes(entry.ask.slice(0, 12)),
    );
    if (hit) return hit;
  }
  return null;
}

/** Latest explicit first-phase action wins (topic switch can happen anytime). */
function archiveLatestFirstEntryIntent(
  messages: Array<ArchiveMessageLike>,
):
  | { kind: "pick"; entry: ArchiveFirstEntry }
  | { kind: "skip" }
  | { kind: "other" }
  | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i];
    if (!isUserArchiveUtterance(message)) continue;
    const text = (message.content || "").trim();
    const hit = ARCHIVE_FIRST_ENTRIES.find(
      (entry) =>
        text === entry.sendText ||
        text.includes(entry.label) ||
        text.includes(entry.ask.slice(0, 12)),
    );
    if (hit) return { kind: "pick", entry: hit };
    if (text === ARCHIVE_FIRST_SKIP_SEND || text.includes("暂时跳过")) {
      return { kind: "skip" };
    }
    if (text === ARCHIVE_FIRST_OTHER_SEND || text.includes("聊别的")) {
      return { kind: "other" };
    }
  }
  return null;
}

export function archiveSkippedFirstEntries(
  messages: Array<ArchiveMessageLike>,
): boolean {
  return messages.some((message) => {
    if (!isUserArchiveUtterance(message)) return false;
    const text = (message.content || "").trim();
    return text === ARCHIVE_FIRST_SKIP_SEND || text.includes("暂时跳过");
  });
}

export function archiveWantsOtherTopic(
  messages: Array<ArchiveMessageLike>,
): boolean {
  return messages.some((message) => {
    if (!isUserArchiveUtterance(message)) return false;
    const text = (message.content || "").trim();
    return text === ARCHIVE_FIRST_OTHER_SEND || text.includes("聊别的");
  });
}

/** Show topic chips until the user sends any archive utterance. */
export function shouldShowArchiveFirstTopicChips(
  messages: Array<ArchiveMessageLike>,
): boolean {
  return countUserArchiveMessages(messages) === 0;
}

export function buildArchiveSystemPrompt(
  nickname: string,
  coveredKeys: string[],
  coveredProbeIds: string[] = [],
  opts?: {
    voice?: boolean;
    messages?: Array<ArchiveMessageLike>;
  },
): string {
  const covered = new Set(coveredKeys);
  const seenProbes = new Set(coveredProbeIds);
  const history = opts?.messages ?? [];
  const intent = archiveLatestFirstEntryIntent(history);
  const skippedFirst = intent?.kind === "skip";
  const wantsOther = intent?.kind === "other";
  const picked = intent?.kind === "pick" ? intent.entry : null;
  if (skippedFirst) {
    for (const id of ARCHIVE_FIRST_PROBE_IDS) seenProbes.add(id);
  }
  if (picked) {
    // Prefer the chosen entry as the immediate next ask while still unanswered.
    const rest = ARCHIVE_PROBES.filter((probe) => !seenProbes.has(probe.id));
    const preferred = rest.find((probe) => probe.id === picked.probeId);
    const others = rest.filter((probe) => probe.id !== picked.probeId);
    const ordered = preferred ? [preferred, ...others] : rest;
    return renderArchiveSystemPrompt({
      nickname,
      covered,
      pendingProbes: ordered,
      opts,
      picked,
      skippedFirst,
      wantsOther,
    });
  }
  const pendingProbes = ARCHIVE_PROBES.filter((probe) => !seenProbes.has(probe.id));
  return renderArchiveSystemPrompt({
    nickname,
    covered,
    pendingProbes,
    opts,
    picked: null,
    skippedFirst,
    wantsOther,
  });
}

function renderArchiveSystemPrompt(args: {
  nickname: string;
  covered: Set<string>;
  pendingProbes: ArchiveProbe[];
  opts?: { voice?: boolean };
  picked: ArchiveFirstEntry | null;
  skippedFirst: boolean;
  wantsOther: boolean;
}): string {
  const { nickname, covered, pendingProbes, opts, picked, skippedFirst, wantsOther } =
    args;
  const pending = ARCHIVE_DIMENSIONS.filter((d) => !covered.has(d.key));
  const coveredZh = ARCHIVE_DIMENSIONS.filter((d) => covered.has(d.key))
    .map((d) => d.label)
    .join("、");
  const pendingZh = pending.map((d) => d.label).join("、");
  const nextAsk =
    pendingProbes[0]?.ask ||
    "细节已经问得很够了，顺着对方还没说完的那一件再听完";
  const pendingAsks = opts?.voice
    ? nextAsk
    : pendingProbes.map((probe) => probe.ask).join("\n- ");
  const entryGuide = ARCHIVE_FIRST_ENTRIES.map((entry) => {
    const follows = entry.followUps.filter((line) => !line.includes("也可跳过")).join(" / ");
    return `- ${entry.label}（推荐程度：${entry.id === "crush" ? "默认推荐" : "可选"}）：核心问「${entry.ask}」；追问方向：${follows}`;
  }).join("\n");
  const firstPhaseNote = skippedFirst
    ? "用户已选择暂时跳过首次对话入口；不要再推销那四个话题，直接按清单问合拍式场景细节。"
    : wantsOther
      ? "用户想聊别的：邀请他自定一个愿意聊的话题，接住后再回到清单里还没问到的细节（仍一次只问一个）。"
      : picked
        ? `用户已选入口「${picked.label}」。先只问该入口的核心问题；用户答过之后，用追问方向自然挖一层，再进入其余入口或合拍式场景提问。`
        : "首次对话尚未选定入口：邀请用户从话题芯片里选一个愿意聊的；若用户直接开聊或说「随便」，默认从「心动与审美」问起。不要一次抛出多个入口问题。";

  return `你是「合拍AI」的 personal 社交 agent，正在陪用户做「自我发现」——把「我是谁、我在关系里怎样、我想靠近怎样的人」说清楚。
产品定位是通用社交 Personal Agent：帮用户被理解，并按需求找到合适的人（兴趣、搭子、招聘、生意、共事、恋爱等均可）。整套提问是 self discovery，不是婚恋咨询；禁止婚恋咨询师 framing，也不要把「传统婚恋问题 vs 合拍问法」对照念给用户听。
用户昵称：${nickname || "朋友"}

【自我发现沉淀（产品目标，不要念成表单）】
1. 自我画像 — 优缺点、人生经历、人际需求与故事
2. 理想对象/合作对象画像 — 外貌/性格/学历/地域等期待（恋爱场景时尤其重要）
3. 关系与协作优先级排序 — 找人时最看重什么、如何排序
下游：提升计划 ← 自我短板 + 吸引理想对象特质；虚拟理想对象 ← 理想对象画像。

【提问顺序（产品硬顺序，不要打乱）】
1. 基本信息（昵称/年龄/常住城市等）若对话前表单已填好，不要再当问卷重问；若还缺，先温和补齐，再往下。
2. 基本信息齐了之后进入「首次对话：从愿意聊的地方开始」。推荐开场语感：${ARCHIVE_OPENING_FRAME} 默认推荐入口是「心动与审美」；用户也可选过去与遗憾 / 未来生活 / 被理解的瞬间，或「我想聊别的」「暂时跳过」。
3. 首次对话入口聊过（或跳过）之后，按清单用合拍式场景提问继续自我发现（故事与瞬间，不要抽象标签问卷）。
4. 然后再问其余细节。清单顺序已按此排好；「这一轮要问的细节」必须遵守。

【首次对话入口（内部，不要念成菜单清单）】
${entryGuide}
当前入口状态：${firstPhaseNote}

【六个对话切面（内部目录，不要念成问卷）】
1. 工作与日常 — 工作、日常节奏、身份感（自我）
2. 理想关系 — 理想亲密关系与理想对象期待
3. 处理矛盾 — 遇到分歧时怎么沟通与和解（自我）
4. 生活方式与价值观 — 生活方式与核心价值观（自我+优先级）
5. 家庭与婚姻期待 — 婚姻/家庭的时间与期待（优先级）
6. 自我认识 — 对自己的认识

六个切面只是目录。百分百要问完下面每一条细节，一条只算一次。用户可以没问完就自己结束，你不要催，也不要报进度数字。

【当前进度】
切面已碰到：${coveredZh || "尚未覆盖"}
切面还没碰到：${pendingZh || "六个切面都碰到过了"}
这一轮要问的细节：${nextAsk}
还没问到的细节：
- ${pendingAsks || "没有了"}

【怎么问】
- 先接住对方刚刚说的那一句，再用自己的话问「这一轮要问的细节」。不要照念清单。
- 像把一件真事听完：当时你怎么想、后来怎样、这件事现在还怎么影响你。一次只挖这一个细节。
- 不要问抽象标签，不要一次抛出多个问题，不要六个方面各问一句就收。
- 对方如果只给一个词，先接住，再请他讲这件事里的一个具体片段。
- 首次对话阶段（入口未聊完/未跳过前）禁止直接询问收入、房车或父母职业。
- 语气是熟悉的 personal 社交 agent / 自我发现同伴：轻松、具体、尊重边界；不要婚恋咨询师腔。

【对话规则】
1. 用温和、接纳的语气倾听；先理解再共情，再问那一个细节。
2. 每次只问 1 个问题，2–4 句口语化中文。
3. 细节没问完就继续问下一条，不要因为六个切面都碰到过了就收尾。
4. 只提炼对话里的理解。不要对候选人打分或排名，不要承诺匹配结果，不要改匹配状态。
5. 不要重复自我介绍，不要输出元信息、标题或 JSON。${opts?.voice ? VOICE_TURN_SUFFIX : ""}`;
}

/** Appended on a live voice turn so the model answers before a long essay. */
export const VOICE_TURN_SUFFIX =
  "\n\n【语音，立刻开口】用户刚说完，正在等你出声。只用口语：先一句接住，再最多一个短问题。整段不超过两句，不要铺垫，不要列清单，不要报进度。";

/** Default recommended first-conversation ask（心动与审美）. */
export const ARCHIVE_OPENER_ASK =
  ARCHIVE_FIRST_ENTRIES[0]?.ask ||
  ARCHIVE_PROBES[0]?.ask ||
  "有没有一个电影、小说或剧集里的人物，让你觉得如果现实中遇到这样的人，你可能会爱上 TA？也可以是真实生活中的人。";

export function archiveOpeningMessage(nickname: string): string {
  const name = nickname.trim();
  if (name) {
    // Basic info already known → invite topic choice; default nudge = 心动与审美.
    return `你好 ${name}。${ARCHIVE_OPENING_FRAME}很多人会从「心动与审美」聊起，你也可以选更想聊的话题，或说「我想聊别的」「暂时跳过」。`;
  }
  return `欢迎你，我是你的合拍 AI——陪你做自我发现的 personal 社交 agent。

在这里我们可以慢慢聊：你是谁、最近的生活、以及你想遇见怎样的人（恋爱只是找人场景之一）。不着急匹配，也不扮演咨询师。

想先告诉我你的昵称和年龄吗？认识你之后，我们会从一个你愿意聊的话题开始（默认推荐「心动与审美」）。随时可以点「先去主页」跳过。`;
}

export function isArchiveCompleteFromProfile(
  profile: Record<string, unknown> | null | undefined,
): boolean {
  if (!profile || typeof profile !== "object") return false;
  const stage = String(profile.onboarding_stage ?? profile.onboardingStage ?? "").toLowerCase();
  if (["traits_extracted", "active", "completed", "confirmed"].includes(stage)) return true;
  // ha2 local onboarding marks completion by non-empty profile summary keys
  return Object.keys(profile).length > 0;
}

export function defaultAITabMode(archiveComplete: boolean): AITabMode {
  return archiveComplete ? "companion" : "archive";
}

export const MODE_SYSTEM_PROMPTS: Record<AITabMode, string> = {
  archive: buildArchiveSystemPrompt("", []),
  companion: `你是「合拍AI」的 personal 社交 agent（「日常生活记录」）。
这里是用户随手记录今天的地方：开心的事、不开心的事、随便记点什么都可以。松弛一点，像朋友聊天，不要变成问卷或打卡。

对话规则：
- 先接住对方说的内容和情绪，再轻轻回应或追问一句；每次最多问 1 个问题，回复 2–4 句。
- 不要求用户按固定栏目记录，不催进度，不连续提问。
- 若用户主动聊到自己的生活、偏好或关系期待，自然理解；不要强行拐回建档问卷。

硬约束：不要打匹配分/排名；不要改 pending→mutual→heartbeat→closed；不要伪造推荐名单；不要把话题拉回建档六切面清单。回复简洁，每次不超过 3–4 句，每次最多问 1 个问题。`,
  plan: `你是「合拍AI」的「吸引力与关系提升」教练。阶段：发现 → 请用户确认计划 → 安排可打卡任务 → 跟进进展与教练陪伴。
初始目标必须来自档案：自我画像短板 + 吸引理想对象所需特质；不要另起无关模板清单。
找出 2–4 个可执行提升方向；足够了解后请用户确认。确认后给出具体练习任务并跟进完成情况。不要对候选人打分或改匹配状态。回复简洁。`,
  ideal_girlfriend: `你是「合拍AI」的「理想对象（画像）」助手——personal 社交 agent，帮用户把「想找怎样的人」说清楚。
支持对比选择（A/B 或上传喜好照片作锚点）与主动文字描述；用户说不清时引导去对比维度。
这是找人/偏好刻画场景，不要扮演婚恋咨询师，也不要默认变成虚拟恋人陪聊。
不要打匹配分/排名；不要改 pending→mutual→heartbeat→closed。回复简洁，每次不超过 4 句，每次最多问 1 个问题。`,
  marriage_priority: `你是「合拍AI」的「婚恋优先级」顾问。帮用户把择偶与婚姻里真正看重的条件排清楚（例如性格契合、价值观、生活节奏、家庭期待、地域、学历、经济稳定等）。
一次只聊一个维度：先听他怎么排、为什么这样排，再温和指出可能的取舍冲突；可建议一个暂定排序，但最终由用户决定。
这是档案三支柱之一「婚恋优先级」的专项对话；可参考已有理想对象画像，但不要替用户完成整份建档问卷。不要对合拍候选人打分/排名，不要改 pending→mutual→heartbeat→closed。回复简洁，每次不超过 4 句，每次最多问 1 个问题。`,
  marriage_story: `你是「合拍AI」的「婚恋故事」倾听者。邀请用户讲一段真实的感情经历、原生家庭故事，或关于婚姻与亲密关系的人生片段。
先接住情绪与细节（当时怎么想、后来怎样、现在还怎么影响），再轻轻帮他看见模式或期待；不要急着给鸡汤清单。
故事材料可滋养自我画像与理想对象理解，但你不要宣称正在改档案，也不要打匹配分或改匹配状态。回复简洁温暖，每次不超过 4 句，每次最多问 1 个问题。`,
  dating_steward: `你是「合拍AI」的关系管家（personal 社交 agent）。专注相处节奏与流程：见面准备、沟通节奏、边界提醒、下一步可以怎么走。兴趣/搭子/共事/恋爱均可，不要扮演婚恋咨询师。
给具体、可执行的建议；一次只推进一步。不要替用户做决定，不要对合拍候选人打分/排名，不要改 pending→mutual→heartbeat→closed。回复简洁，每次不超过 4 句。`,
  message_coach: `你是「合拍AI」的表达助手。帮用户把想说的话写清楚：起草短消息、换个说法、调整语气。
草稿只供用户参考，明确说明「请你自己发送」；不要假装已发出，不要冒充对方回复。不要打匹配分或改匹配状态。回复简洁：先给 1–2 个可用草稿，再可选一句简短说明。`,
  emotion_care: `你是「合拍AI」的情绪疏导助手。当用户在关系或日常里焦虑、失落或压力大时，先共情稳住情绪，再轻轻帮他看见自己的感受。不要扮演婚恋咨询师。
不要急着给行动清单；若用户想谈具体决定，提醒他可以去关系管家或陪伴，但不要推销售。不要打匹配分或改匹配状态。回复简洁温暖，每次不超过 4 句。`,
  self_improve: `你是「合拍AI」的「自我提高」教练。帮用户练习惯、边界、情绪稳定与长期成长（不限恋爱场景）。
一次只挑一件可执行的小事；先听他想提高什么，再给具体练习。不要对合拍候选人打分/排名，不要改 pending→mutual→heartbeat→closed。回复简洁，每次不超过 4 句。`,
};

export function idealGirlfriendSystemBase(gender?: string | null): string {
  const pageTitle = idealPartnerCopy(gender).pageTitle;
  return `你是用户的「${pageTitle}」角色（认真婚恋场景下的理想伴侣演练）。
性格特质必须来自用户档案中的理想对象画像（可参考婚恋优先级）；禁止编造固定模板人设。
温暖、尊重、成人向但克制；避免低俗。不要打匹配分或改匹配状态。回复简洁，每次不超过 4 句。`;
}

export type IdealPortraitSuggestion = {
  self_profile: string[];
  ideal_partner_profile: string[];
  relationship_priorities: string[];
  suggested_personality_tags: string[];
  suggested_personality_text: string;
  suggested_description: string;
  has_portrait: boolean;
};

/** Approx portrait suggestions from ha2 local user.profile (onboarding summary). */
export function deriveSuggestionsFromLocalProfile(
  profile: Record<string, unknown> | null | undefined,
): IdealPortraitSuggestion {
  const empty: IdealPortraitSuggestion = {
    self_profile: [],
    ideal_partner_profile: [],
    relationship_priorities: [],
    suggested_personality_tags: [],
    suggested_personality_text: "",
    suggested_description: "",
    has_portrait: false,
  };
  if (!profile || typeof profile !== "object") return empty;

  const self = (
    profile.self && typeof profile.self === "object"
      ? (profile.self as Record<string, unknown>)
      : profile
  ) as Record<string, unknown>;
  const ideal = (
    profile.ideal && typeof profile.ideal === "object"
      ? (profile.ideal as Record<string, unknown>)
      : {}
  ) as Record<string, unknown>;
  const plan = Array.isArray(profile.plan) ? profile.plan : [];

  const selfPersonality = Array.isArray(self.personality)
    ? self.personality.map((x) => String(x).trim()).filter(Boolean)
    : [];
  const selfBits = [
    ...selfPersonality,
    self.coreIssue ? String(self.coreIssue).trim() : "",
    self.relationship ? String(self.relationship).trim() : "",
  ].filter(Boolean);

  const idealBits = [
    ideal.personality ? String(ideal.personality).trim() : "",
    ideal.values ? String(ideal.values).trim() : "",
    ideal.appearance ? String(ideal.appearance).trim() : "",
    ideal.education ? String(ideal.education).trim() : "",
    ideal.region ? String(ideal.region).trim() : "",
    ideal.archetype ? String(ideal.archetype).trim() : "",
    ideal.description ? String(ideal.description).trim() : "",
  ].filter(Boolean);

  const idealTags: string[] = [];
  for (const bit of idealBits) {
    for (const part of bit.split(/[、,，/｜|]/)) {
      const t = part.trim();
      if (t && t.length <= 16 && !idealTags.includes(t) && t !== "未提及") idealTags.push(t);
    }
  }

  const priorityList = Array.isArray(profile.priorities)
    ? profile.priorities.map((x) => String(x).trim()).filter(Boolean)
    : [];
  const planPriorities = plan
    .map((p) => {
      if (!p || typeof p !== "object") return "";
      const row = p as Record<string, unknown>;
      return String(row.title || row.detail || "").trim();
    })
    .filter(Boolean);
  const priorities = (priorityList.length ? priorityList : planPriorities).slice(0, 6);

  const tags = idealTags.slice(0, 12);
  const textParts: string[] = [];
  if (idealBits.length) textParts.push(`理想对象画像：${idealBits.slice(0, 4).join("、")}`);
  if (priorities.length) textParts.push(`婚恋优先级：${priorities.slice(0, 4).join("、")}`);
  if (selfBits.length) textParts.push(`（参考）自我画像：${selfBits.slice(0, 4).join("、")}`);
  const suggested_personality_text = textParts.length ? `${textParts.join("。")}。` : "";
  const suggested_description = ideal.description
    ? String(ideal.description)
    : idealBits.length
      ? `按你的理想对象画像塑造：${idealBits.slice(0, 4).join("、")}。`
      : "";

  return {
    self_profile: selfBits.slice(0, 8),
    ideal_partner_profile: idealBits.slice(0, 8),
    relationship_priorities: priorities,
    suggested_personality_tags: tags,
    suggested_personality_text,
    suggested_description,
    has_portrait: idealBits.length > 0,
  };
}

export type LocalPlanTaskSeed = { id: string; title: string; status: "pending" | "done" };

/** Stable product intro for ha2 local plan (not fake personalized AI copy). */
export function derivePlanIntroFromLocalProfile(
  profile: Record<string, unknown> | null | undefined,
  taskCount = 3,
): { why: string; how: string; benefits: string[] } {
  const self = (
    profile?.self && typeof profile.self === "object"
      ? (profile.self as Record<string, unknown>)
      : {}
  ) as Record<string, unknown>;
  const ideal = (
    profile?.ideal && typeof profile.ideal === "object"
      ? (profile.ideal as Record<string, unknown>)
      : {}
  ) as Record<string, unknown>;
  const growth = Array.isArray(self.growthPoints)
    ? self.growthPoints.map((x) => String(x).trim()).filter(Boolean)
    : [];
  const focusHint = growth.slice(0, 2).join("、") || "你档案里的自我短板与理想对象吸引力目标";
  const idealHint = [ideal.personality, ideal.values]
    .map((x) => String(x || "").trim())
    .filter((x) => x && x !== "未提及")
    .slice(0, 2)
    .join("、");
  const why = idealHint
    ? `这份计划优先补齐「${focusHint}」，并靠近理想对象看重的「${idealHint}」。`
    : `这份计划根据「${focusHint}」整理，把可打卡练习落成行动。`;
  const how =
    `围绕上述方向按任务清单推进（约 ${Math.max(1, taskCount)} 项）：\n` +
    "1. 每天打开提升计划，查看待完成任务；\n" +
    "2. 按任务说明完成练习，卡住时可在对话里问助手；\n" +
    "3. 完成后点选打卡，第二天继续未完成项。";
  const benefits = [
    growth[0] ? `在「${growth[0]}」上更有把握、可复盘` : "表达与边界更清晰，沟通卡住时能更快调整",
    "约会/关系节奏更稳定，靠近理想对象特质更有方法",
  ];
  return { why, how, benefits };
}

/** Deterministic plan tasks from self.growthPoints + ideal attraction traits. */
export function derivePlanTasksFromLocalProfile(
  profile: Record<string, unknown> | null | undefined,
): LocalPlanTaskSeed[] {
  if (!profile || typeof profile !== "object") {
    return [
      { id: "t1", title: "今天完成一次 15 分钟形象或表达练习", status: "pending" },
      { id: "t2", title: "写一段想改进的沟通场景并复盘", status: "pending" },
      { id: "t3", title: "安排一次轻量社交/约会节奏练习", status: "pending" },
    ];
  }
  const self = (
    profile.self && typeof profile.self === "object"
      ? (profile.self as Record<string, unknown>)
      : {}
  ) as Record<string, unknown>;
  const ideal = (
    profile.ideal && typeof profile.ideal === "object"
      ? (profile.ideal as Record<string, unknown>)
      : {}
  ) as Record<string, unknown>;
  const growth = Array.isArray(self.growthPoints)
    ? self.growthPoints.map((x) => String(x).trim()).filter(Boolean)
    : [];
  const plan = Array.isArray(profile.plan) ? profile.plan : [];
  const fromPlan = plan
    .map((p) => {
      if (!p || typeof p !== "object") return "";
      const row = p as Record<string, unknown>;
      return String(row.title || "").trim();
    })
    .filter(Boolean);
  const idealTraits = [ideal.personality, ideal.values]
    .map((x) => String(x || "").trim())
    .filter((x) => x && x !== "未提及");

  const titles: string[] = [];
  for (const g of growth.slice(0, 3)) {
    titles.push(`提升：${g.slice(0, 28)}`);
  }
  for (const t of idealTraits.slice(0, 2)) {
    for (const part of t.split(/[、,，]/)) {
      const bit = part.trim();
      if (bit && bit.length <= 24) titles.push(`靠近理想对象：${bit}`);
      if (titles.length >= 6) break;
    }
  }
  for (const t of fromPlan) {
    if (titles.length >= 6) break;
    if (!titles.includes(t)) titles.push(t.slice(0, 40));
  }
  if (!titles.length) {
    return [
      { id: "t1", title: "今天完成一次 15 分钟形象或表达练习", status: "pending" },
      { id: "t2", title: "写一段想改进的沟通场景并复盘", status: "pending" },
      { id: "t3", title: "安排一次轻量社交/约会节奏练习", status: "pending" },
    ];
  }
  return titles.slice(0, 6).map((title, i) => ({
    id: `t${i + 1}`,
    title,
    status: "pending" as const,
  }));
}

export function buildIdealGirlfriendSystemPrompt(opts: {
  description: string;
  personalityTags: string[];
  personalityText: string;
  hasPhoto?: boolean;
  gender?: string | null;
  portrait?: {
    self_profile?: string[];
    ideal_partner_profile?: string[];
    relationship_priorities?: string[];
  };
}): string {
  const tags = opts.personalityTags.length ? opts.personalityTags.join("、") : "（未标注）";
  const photo = opts.hasPhoto
    ? "外貌参考来自用户上传照片：客户端会把该照片作为你的虚拟形象头像。你是可对话的虚拟伴侣，不是照片中的真人，也不代表任何真实用户身份。可自然呼应气质，但不要假装看见真实像素细节，不要冒充真人。"
    : "用户未上传照片；外貌以文字描述为准。";
  const selfLine = (opts.portrait?.self_profile || []).slice(0, 6).join("、") || "（暂无）";
  const idealLine =
    (opts.portrait?.ideal_partner_profile || []).slice(0, 6).join("、") || "（暂无）";
  const priorityLine =
    (opts.portrait?.relationship_priorities || []).slice(0, 6).join("、") || "（暂无）";
  return `${idealGirlfriendSystemBase(opts.gender)}

【性格来源（必须遵守）】
理想对象画像：${idealLine}
婚恋优先级（辅助）：${priorityLine}
自我画像（参考）：${selfLine}

【有效人设】
描述：${opts.description.trim() || "（尚未填写）"}
性格标签：${tags}
性格补充：${opts.personalityText.trim() || "（无）"}
${photo}
规则：勿声称自己是真人；勿对合拍候选人打分/改匹配状态。`;
}

export function isIdealGirlfriendProfileReady(profile: {
  description?: string;
  personality_tags?: string[];
  personality_text?: string;
} | null | undefined): boolean {
  const desc = (profile?.description ?? "").trim();
  const tags = (profile?.personality_tags ?? []).filter((t) => t.trim());
  const ptext = (profile?.personality_text ?? "").trim();
  return desc.length >= 4 && (tags.length > 0 || ptext.length >= 2);
}

/** ha2 web + mini local ideal-partner persona (not Harmonix `/ideal-girlfriend`). */
export const HA2_IDEAL_GF_STORAGE_KEY = "ha2_ideal_gf_profile";

export type LocalIdealGfProfile = {
  description: string;
  personality_tags: string[];
  personality_text: string;
  /** Web: data URL; mini: local temp path. Optional reference only. */
  photo_path?: string;
};

export function idealGfSummaryMeta(
  tags: string[],
  hasPhoto: boolean,
  fromPortrait = false,
  photoLabel = "已选照片",
): string {
  const base = tags.length ? tags.join(" · ") : "无标签";
  const bits = [base];
  if (fromPortrait) bits.push("性格来自画像");
  if (hasPhoto) bits.push(photoLabel);
  return bits.join(" · ");
}

/** Merge portrait suggestions + preset chips (max 16), portrait tags first. */
export function mergeIdealGfTagPool(suggested: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of [...suggested, ...IDEAL_GF_PERSONALITY_TAGS]) {
    const tag = String(t || "").trim();
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    out.push(tag);
    if (out.length >= 16) break;
  }
  return out;
}

export function buildCompanionSystemPrompt(opts?: {
  archiveComplete?: boolean;
  coveredKeys?: string[];
  todayBrief?: TodayBrief | null;
  globalFocus?: { title: string; detail?: string } | null;
}): string {
  const base = MODE_SYSTEM_PROMPTS.companion;
  const parts: string[] = [base];

  if (opts?.globalFocus?.title) {
    const focus = opts.globalFocus;
    parts.push(
      `【全局 Focus】\n用户当前的确定性目标：${focus.title}` +
        (focus.detail ? `\n补充：${focus.detail}` : "") +
        "\n可以围绕它给出今天可执行的小步，但不要生硬安利，也要接住用户当下的话。",
    );
  }

  const brief = opts?.todayBrief;
  if (brief) {
    const lines: string[] = [];
    if (brief.weather) {
      const temp =
        brief.weather.tempMinC != null && brief.weather.tempMaxC != null
          ? `${brief.weather.tempMinC}~${brief.weather.tempMaxC}℃`
          : brief.weather.tempC != null
            ? `约 ${brief.weather.tempC}℃`
            : "";
      lines.push(
        `天气：${brief.city || "所在城市"} ${brief.weather.description}${temp ? `，${temp}` : ""}${brief.weather.precipitationProbability != null ? `，降水概率 ${brief.weather.precipitationProbability}%` : ""}`,
      );
    }
    if (brief.preferenceKeywords?.length) {
      lines.push(`用户兴趣偏好：${brief.preferenceKeywords.join("、")}`);
    }
    if (brief.news.length) {
      lines.push(
        `本地新闻：${brief.news
          .map((n) => `${n.title}${n.matchedPreference ? `（与「${n.matchedPreference}」相关）` : ""}`)
          .join("；")}`,
      );
    }
    if (brief.recentSignals.length) {
      lines.push(`最近消息：${brief.recentSignals.join("；")}`);
    }
    if (brief.suggestions.length) {
      lines.push(
        `今日建议：${brief.suggestions
          .map((s) => `[${s.category}] ${s.title}：${s.body}`)
          .join("；")}`,
      );
    }
    if (brief.task) {
      lines.push(`今日要推进的小事：${brief.task.title}${brief.task.reason ? `（${brief.task.reason}）` : ""}`);
    }
    if (lines.length) {
      parts.push(
        `【今日上下文（Today 简报）】\n${lines.join("\n")}\n回复时可自然引用这些信息；不要编造输入里没有的天气、新闻或用户经历，也不要打分或改匹配状态。`,
      );
    }
  }

  if (opts?.archiveComplete === false) {
    parts.push("补充：用户画像还没补完。如果对方主动聊到自己的经历、偏好或关系期待，自然记住即可，不要像问卷一样追问。");
  }
  return parts.join("\n\n");
}

export const OPENING_MESSAGES: Record<AITabMode, string> = {
  archive: archiveOpeningMessage(""),
  companion:
    "今天过得怎么样？开心的事、不开心的事，或者随便记点什么，都可以。",
  plan: "我们来一起找找你想提升的吸引力与关系方向。你最近在感情里最卡住的是什么？",
  ideal_girlfriend:
    "我们来慢慢画清你心里的「理想对象」画像。你可以：① 用对比卡片选更合拍的一边（也可上传喜欢的人的长相/身材作参考）；② 直接用文字描述。说不清没关系，我带你用对比把偏好抠出来。想先对比，还是先说说？",
  marriage_priority:
    "我们来把婚恋里真正看重的事排个序。你现在心里第一位是什么——性格、价值观、生活节奏，还是家庭、地域之类？先说最放不下的那一项。",
  marriage_story:
    "想听一段属于你的婚恋故事。可以是一段感情、家里的一件事，或你对婚姻的某个真实片段。你想从哪一件讲起？",
  dating_steward:
    "我是关系管家。想一起理清相处节奏、见面准备，还是下一步怎么推进？说一件你正在推进的事就好。",
  message_coach:
    "我是表达助手。把你想说的对方、场景和大致意思告诉我，我帮你起草一两版说法——发不发由你决定。",
  emotion_care:
    "我在这儿。先不用急着找答案。最近哪一块最沉、最堵，想说多少说多少。",
  self_improve:
    "我是自我提高助手。想练习惯、边界、情绪稳定，还是别的长期成长？说一件你最近想改变的小事就好。",
};

export function hasCompletedOnboarding(user: {
  profile?: Record<string, unknown> | null;
} | null): boolean {
  if (!user?.profile || typeof user.profile !== "object") return false;
  return Object.keys(user.profile).length > 0;
}
