// utils/aiTab.ts — mirrors iOS AITabMode / AITabRouting
//
// Companion / listening system prompts for root miniprogram are served by
// Harmonix backend companion_service (not client-local). Pre-portrait gate is
// the same as `isArchiveComplete` below / backend `needs_archive_collection`.

export type AITabMode = 'archive' | 'companion' | 'plan'

export const AI_TAB_MODES: AITabMode[] = ['archive', 'companion', 'plan']

export const AI_TAB_LABELS: Record<AITabMode, string> = {
  archive: '完善档案',
  companion: '陪伴',
  plan: '吸引力提升',
}

export const PLAN_PAGE_TITLE = '吸引力和关系提升计划'

export const ARCHIVE_ALL_TOPICS = [
  'work_identity',
  'relationship_vision',
  'conflict_approach',
  'lifestyle_values',
  'family_timeline',
  'self_awareness',
]

export const ARCHIVE_TOPIC_LABELS: Record<string, string> = {
  work_identity: '工作身份',
  relationship_vision: '关系愿景',
  conflict_approach: '冲突处理',
  lifestyle_values: '生活价值观',
  family_timeline: '家庭时间线',
  self_awareness: '自我觉察',
}

export function archiveDimensionsFromCovered(covered: string[]) {
  const set = new Set(covered)
  return ARCHIVE_ALL_TOPICS.map((key) => ({
    key,
    label: ARCHIVE_TOPIC_LABELS[key] || key,
    covered: set.has(key),
  }))
}

export function isArchiveComplete(onboardingStage: string | null | undefined): boolean {
  const normalized = (onboardingStage ?? '').trim().toLowerCase()
  return ['traits_extracted', 'active', 'completed', 'confirmed'].includes(normalized)
}

export function defaultAITabMode(archiveComplete: boolean): AITabMode {
  return archiveComplete ? 'companion' : 'archive'
}
