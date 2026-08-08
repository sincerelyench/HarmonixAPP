/** AI Tab modes — mirrors iOS `AITabMode` / `AITabRouting`.
 *
 * Companion / listening prompts for ha live on the Harmonix backend
 * (`companion_service`): when archive incomplete (`needs_archive_collection` /
 * onboarding_stage not in traits_extracted/active/completed/confirmed), both
 * 陪聊 and 倾听 stay 婚恋-focused and collect archive facets. Client gates use
 * `isArchiveComplete` below (same stage set).
 */

export type AITabMode = "archive" | "companion" | "plan";

export const AI_TAB_MODES: AITabMode[] = ["archive", "companion", "plan"];

export const AI_TAB_LABELS: Record<AITabMode, string> = {
  archive: "完善档案",
  companion: "陪伴",
  plan: "吸引力提升",
};

export const PLAN_PAGE_TITLE = "吸引力和关系提升计划";

export const ARCHIVE_ALL_TOPICS = [
  "work_identity",
  "relationship_vision",
  "conflict_approach",
  "lifestyle_values",
  "family_timeline",
  "self_awareness",
] as const;

export const ARCHIVE_TOPIC_LABELS: Record<string, string> = {
  work_identity: "工作与日常",
  relationship_vision: "理想关系",
  conflict_approach: "处理矛盾",
  lifestyle_values: "生活方式与价值观",
  family_timeline: "家庭与婚姻期待",
  self_awareness: "自我认识",
};

/** Same gate as iOS `RootRouting.onboardingStageIndicatesTraitsExtracted`. */
export function isArchiveComplete(onboardingStage: string | null | undefined): boolean {
  const normalized = (onboardingStage ?? "").trim().toLowerCase();
  return ["traits_extracted", "active", "completed", "confirmed"].includes(normalized);
}

export function defaultAITabMode(archiveComplete: boolean): AITabMode {
  return archiveComplete ? "companion" : "archive";
}
