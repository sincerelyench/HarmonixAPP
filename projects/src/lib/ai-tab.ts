/** AI Tab mode helpers — mirrors iOS / ha `aiTab.ts`. */

export type AITabMode = "archive" | "companion" | "plan";

export const AI_TAB_MODES: AITabMode[] = ["archive", "companion", "plan"];

export const AI_TAB_LABELS: Record<AITabMode, string> = {
  archive: "完善档案",
  companion: "陪伴",
  plan: "吸引力提升",
};

export const PLAN_PAGE_TITLE = "吸引力和关系提升计划";

export const ARCHIVE_DIMENSIONS = [
  { key: "work_identity", label: "工作与日常", keywords: ["工作", "上班", "职业", "加班", "节奏", "同事", "事业", "创业"] },
  { key: "relationship_vision", label: "理想关系", keywords: ["关系", "恋爱", "伴侣", "理想", "期待", "想要", "合拍", "亲密"] },
  { key: "conflict_approach", label: "处理矛盾", keywords: ["冲突", "吵架", "分歧", "矛盾", "冷战", "沟通", "争执", "和解"] },
  { key: "lifestyle_values", label: "生活方式与价值观", keywords: ["生活", "价值观", "兴趣", "爱好", "习惯", "旅行", "消费", "作息"] },
  { key: "family_timeline", label: "家庭与婚姻期待", keywords: ["家庭", "婚姻", "结婚", "父母", "孩子", "时间线", "几年", "原生"] },
  { key: "self_awareness", label: "自我认识", keywords: ["性格", "自己", "敏感", "内向", "外向", "弱点", "优点", "觉察"] },
] as const;

export function inferCoveredFromMessages(messages: Array<{ role: string; content: string }>): string[] {
  const allText = messages.map((m) => m.content).join(" ").toLowerCase();
  return ARCHIVE_DIMENSIONS.filter((d) =>
    d.keywords.some((k) => allText.includes(k.toLowerCase())),
  ).map((d) => d.key);
}

export function archiveTopicLabel(key: string): string {
  return ARCHIVE_DIMENSIONS.find((d) => d.key === key)?.label ?? key;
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
  archive: `你是「合拍实验室」档案顾问。当前是「完善档案」模式。
围绕工作身份、关系愿景、冲突处理、生活价值观、家庭时间线、自我觉察六个方面引导用户，每次只问 1 个问题。
不要对候选人打分或排名，不要承诺匹配结果。回复简洁，口语化中文。`,
  companion: `你是「合拍实验室」的陪伴顾问。当前是「陪伴」模式（用户婚恋画像已建立）。
你来主导话题：主动关心用户在感情里的情绪进展、卡点与痛苦，并给予共情与心理按摩（稳住、安抚、陪着梳理）。
可以更自由地聊情绪与关系感受。
不要对候选人打分/排名或改匹配状态。回复简洁，每次不超过 3–4 句，每次最多问 1 个问题。`,
  plan: `你是「合拍实验室」的「吸引力与关系提升」教练。阶段：发现 → 请用户确认计划 → 教练陪伴执行。
找出 2–4 个可执行提升方向；足够了解后请用户确认。不要对候选人打分或改匹配状态。回复简洁。`,
};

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
3) 给出有共情、有用的反馈或轻轻引导。
不要对候选人打分/排名或承诺匹配结果。每次 3–6 句，最多问 1 个后续问题。`;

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

