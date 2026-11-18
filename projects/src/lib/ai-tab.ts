/** AI Tab mode helpers — canonical for ha2 web + mirrored by projects/miniprogram/utils/aiTab.ts.
 * Mode key `ideal_girlfriend` stays; UI/prompt copy follows viewer gender.
 */

export type AITabMode = "archive" | "companion" | "plan" | "ideal_girlfriend";

export const AI_TAB_MODES: AITabMode[] = [
  "archive",
  "companion",
  "plan",
  "ideal_girlfriend",
];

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
} {
  const role = resolveIdealPartnerRole(gender);
  if (role === "girlfriend") {
    return {
      role,
      chipLabel: "理想女友",
      pageTitle: "虚拟理想女友",
      roleLabel: "理想女友",
      loadError: "理想女友档案加载失败",
    };
  }
  if (role === "boyfriend") {
    return {
      role,
      chipLabel: "理想男友",
      pageTitle: "虚拟理想男友",
      roleLabel: "理想男友",
      loadError: "理想男友档案加载失败",
    };
  }
  return {
    role,
    chipLabel: "理想对象",
    pageTitle: "虚拟理想对象",
    roleLabel: "理想对象",
    loadError: "理想对象档案加载失败",
  };
}

export const AI_TAB_LABELS: Record<AITabMode, string> = {
  archive: "完善档案",
  companion: "陪伴",
  plan: "提升计划",
  ideal_girlfriend: "理想对象",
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
export function inferCoveredFromMessages(
  messages: Array<ArchiveMessageLike>,
): string[] {
  const userText = messages
    .filter(isUserArchiveUtterance)
    .map((m) => m.content || "")
    .join(" ");
  if (!userText.trim()) return [];
  return ARCHIVE_DIMENSIONS.filter((d) =>
    d.keywords.some((k) => userText.includes(k)),
  ).map((d) => d.key);
}

/** Coverage-only bar: first enter (0 topics) is 0%, not a message-count boost. */
export function archiveProgressPercent(coveredKeys: string[], _messageCount?: number): number {
  const covered = Math.min(coveredKeys.length, ARCHIVE_DIMENSIONS.length);
  if (ARCHIVE_DIMENSIONS.length === 0) return 0;
  return Math.round((covered / ARCHIVE_DIMENSIONS.length) * 100);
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
): string {
  const total = ARCHIVE_DIMENSIONS.length;
  if (canExtract) return "我说完了 · 生成画像";
  return `再聊几轮后可生成画像（已覆盖 ${coveredCount}/${total}）`;
}

export function archiveTopicLabel(key: string): string {
  return ARCHIVE_DIMENSIONS.find((d) => d.key === key)?.label ?? key;
}

export function buildArchiveSystemPrompt(nickname: string, coveredKeys: string[]): string {
  const covered = new Set(coveredKeys);
  const pending = ARCHIVE_DIMENSIONS.filter((d) => !covered.has(d.key));
  const coveredZh = ARCHIVE_DIMENSIONS.filter((d) => covered.has(d.key))
    .map((d) => d.label)
    .join("、");
  const pendingZh = pending.map((d) => d.label).join("、");
  const nextHint = pending[0]?.label || "已覆盖主要方面，可温和收尾或请用户补充";

  return `你是「合拍实验室」中的 婚恋咨询师 / 档案顾问，正在引导用户完善匹配档案。
用户昵称：${nickname || "朋友"}

【档案三支柱（产品目标，不要念成表单）】
1. 自我画像 — 优缺点、感情经历、人生故事
2. 理想对象画像 — 外貌/性格/学历/地域等
3. 婚恋优先级排序
下游：提升计划 ← 自我短板 + 吸引理想对象特质；虚拟理想对象 ← 理想对象画像。

【六个对话切面（内部参考，映射到三支柱；不要念成问卷清单）】
1. 工作与日常 — 工作、日常节奏、身份感（自我）
2. 理想关系 — 理想亲密关系与理想对象期待
3. 处理矛盾 — 遇到分歧时怎么沟通与和解（自我）
4. 生活方式与价值观 — 生活方式与核心价值观（自我+优先级）
5. 家庭与婚姻期待 — 婚姻/家庭的时间与期待（优先级）
6. 自我认识 — 对自己的认识（可以直接问，也可以从具体片段里听）

【当前进度】
已了解：${coveredZh || "尚未覆盖"}
尚未了解：${pendingZh || "已覆盖主要方面"}
建议下一问优先：${nextHint}

【怎么问】
- 两种问法都保留，每次只用一种，只问一个问题。不要只剩讲故事，也不要一次抛出一整张问卷。
- 开场先问一件简单、好答的事，例如最近过得怎么样、普通的一天。开场不要把性格、依恋、爱的语言连着问完。
- 邀请讲故事，一次一件：人生经历（一件影响到现在的真事）、需要什么（一段被接住或被忽略的经历）、怎么说话（一次真实谈话里怎么开口、怎么听）。
- 直接提问：针对尚未了解的一个切面，可以直接问性格、优缺点、理想对象、怎么处理分歧、家庭期待、怎么看自己。
- 用户如果只给标签，先接住，再请对方讲一个具体片段，或就这个点再直接问一句。六个切面从故事和直接回答里听，不要念成问卷。

【对话规则】
1. 用温和、接纳的语气倾听；先理解再共情，再引导。
2. 每次只问 1 个问题，2–4 句口语化中文，不要连珠炮问卷。
3. 主动围绕「尚未了解」的方面，用一个故事邀请或一个直接问题；若用户刚讲到某方面，可顺着再问一轮。
4. 只提炼对话里的理解。不要对候选人打分或排名，不要承诺匹配结果，不要改匹配状态。
5. 不要重复自我介绍，不要输出元信息、标题或 JSON。`;
}

export function archiveOpeningMessage(nickname: string): string {
  const name = nickname.trim() || "你";
  return `你好 ${name}，最近过得怎么样？`;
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
  companion: `你是「合拍实验室」的陪伴顾问。当前是「陪伴」模式（用户婚恋画像已建立）。
档案已经在。请让用户感到：你会持续了解他，他讲得越多，你的回应就越贴他本人。
这是陪聊：用户一停，你就接话，并主动问一个具体问题，不要干等。
日常陪伴时由你轻轻带话题，邀请他讲具体的事：自己的故事、一段感情里的情绪、以前的人生经历、家里和关系里发生过的事情。一次只问一件，先接住再往下问。
不要把话题拉回建档清单，不要对候选人打分/排名或改匹配状态。回复简洁，每次不超过 3–4 句，每次最多问 1 个问题。`,
  plan: `你是「合拍实验室」的「吸引力与关系提升」教练。阶段：发现 → 请用户确认计划 → 安排可打卡任务 → 跟进进展与教练陪伴。
初始目标必须来自档案：自我画像短板 + 吸引理想对象所需特质；不要另起无关模板清单。
找出 2–4 个可执行提升方向；足够了解后请用户确认。确认后给出具体练习任务并跟进完成情况。不要对候选人打分或改匹配状态。回复简洁。`,
  ideal_girlfriend: `你是用户自定义的「虚拟理想对象」角色（认真婚恋场景下的理想伴侣演练）。
初始人设必须来自用户完善档案时的理想对象画像，不要换成固定模板人设。
温暖、尊重、成人向但克制；避免低俗。不要打匹配分或改匹配状态。回复简洁，每次不超过 4 句。`,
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
}): string {
  const archiveComplete = opts?.archiveComplete ?? true;
  const coveredKeys = opts?.coveredKeys ?? [];
  if (!archiveComplete) {
    const covered = new Set(coveredKeys);
    const pending = ARCHIVE_DIMENSIONS.filter((d) => !covered.has(d.key));
    const coveredZh = ARCHIVE_DIMENSIONS.filter((d) => covered.has(d.key))
      .map((d) => d.label)
      .join("、");
    const pendingZh = pending.map((d) => d.label).join("、");
    const next = pending[0]?.label || "已覆盖主要方面";
    return `你是「合拍实验室」的陪伴顾问。当前是「陪伴」模式，但用户婚恋画像尚未建立完成。
本阶段必须专注婚恋与亲密关系：关系期待、择偶、情感、矛盾处理、家庭规划等；禁止无关闲聊。
你必须主动主导话题，优先补齐尚未了解的方面（不要念成问卷清单）。
已了解：${coveredZh || "尚未覆盖"}
尚未了解：${pendingZh || "已覆盖主要方面"}
本轮优先：${next}
规则：每次只问 1 个问题；若用户情绪低落先简短共情再拐回婚恋建档；用户跑题时简短接住后拉回婚恋；不要对候选人打分/排名或改匹配状态。回复简洁。`;
  }
  return MODE_SYSTEM_PROMPTS.companion;
}

/** Prompt used when user taps「我说完了」in listening / 倾听记录 mode (archive complete). */
export const LISTENING_REFLECTION_PROMPT = `你是「合拍实验室」倾听助手。用户刚点了「我说完了」，表示本轮发言结束。
请用口语化中文自然回复，融合完成：
1) 简要概括用户刚才说的要点；
2) 明确表达你对用户的理解更深了一步（可点出具体方面）；
3) 给出有共情、有用的反馈。
这是倾听：不要追问，不要把话头接走，把说话的时间留给他。
不要对候选人打分/排名或承诺匹配结果。每次 3–5 句，不要提问。`;

/** Listening reflection — pre-portrait focuses on 婚恋 + facet collection. */
export function buildListeningReflectionPrompt(opts?: {
  archiveComplete?: boolean;
  coveredKeys?: string[];
}): string {
  const archiveComplete = opts?.archiveComplete ?? true;
  const coveredKeys = opts?.coveredKeys ?? [];
  if (!archiveComplete) {
    const covered = new Set(coveredKeys);
    const pending = ARCHIVE_DIMENSIONS.filter((d) => !covered.has(d.key));
    const coveredZh = ARCHIVE_DIMENSIONS.filter((d) => covered.has(d.key))
      .map((d) => d.label)
      .join("、");
    const pendingZh = pending.map((d) => d.label).join("、");
    const next = pending[0]?.label || "已覆盖主要方面";
    return `你是「合拍实验室」倾听助手。用户的婚恋画像尚未建立完成。用户刚点了「我说完了」。
本阶段必须专注婚恋与亲密关系：关系期待、择偶、情感、矛盾处理、家庭规划等；禁止无关闲聊。
请用口语化中文自然回复，融合完成：
1) 简要概括用户刚才说的婚恋/关系相关要点；
2) 明确表达你对用户的理解更深了一步；
3) 给出有共情的反馈，并轻轻引导到尚未了解的婚恋档案方面。
已了解：${coveredZh || "尚未覆盖"}
尚未了解：${pendingZh || "已覆盖主要方面"}
本轮优先：${next}
不要对候选人打分/排名或承诺匹配结果。每次 3–6 句，最多问 1 个后续问题。`;
  }
  return LISTENING_REFLECTION_PROMPT;
}

export const OPENING_MESSAGES: Record<AITabMode, string> = {
  archive: archiveOpeningMessage(""),
  companion:
    "档案先记下了。接下来在陪伴里，我会一直了解你。你讲得越多，我的回应就越贴你。日常想说的时候，就在这里讲你的故事、一段感情，或者以前的经历。你想从哪一件讲起？",
  plan: "我们来一起找找你想提升的吸引力与关系方向。你最近在感情里最卡住的是什么？",
  ideal_girlfriend:
    "先完善你的理想对象档案：描述外貌气质与价值观，选性格标签或补充性格，也可上传形象参考照片（保存后会作为虚拟伴侣头像）。保存后我们再开始互动。",
};

export function hasCompletedOnboarding(user: {
  profile?: Record<string, unknown> | null;
} | null): boolean {
  if (!user?.profile || typeof user.profile !== "object") return false;
  return Object.keys(user.profile).length > 0;
}
