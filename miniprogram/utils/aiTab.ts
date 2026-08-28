// utils/aiTab.ts — mirrors iOS AITabMode / AITabRouting
//
// Companion / listening system prompts for root miniprogram are served by
// Harmonix backend companion_service (not client-local). Pre-portrait gate is
// the same as `isArchiveComplete` below / backend `needs_archive_collection`.
// Mode key `ideal_girlfriend` stays; UI copy follows viewer gender.

export type AITabMode = 'archive' | 'companion' | 'plan' | 'ideal_girlfriend'

export const AI_TAB_MODES: AITabMode[] = [
  'archive',
  'companion',
  'plan',
  'ideal_girlfriend',
]

export type IdealPartnerRole = 'girlfriend' | 'boyfriend' | 'partner'

export function resolveIdealPartnerRole(
  gender: string | null | undefined,
): IdealPartnerRole {
  const g = (gender ?? '').trim().toLowerCase()
  if (g === 'male' || g === 'm' || g === 'man' || g === '男') return 'girlfriend'
  if (g === 'female' || g === 'f' || g === 'woman' || g === '女') return 'boyfriend'
  return 'partner'
}

export function idealPartnerCopy(gender: string | null | undefined): {
  role: IdealPartnerRole
  chipLabel: string
  pageTitle: string
  roleLabel: string
  loadError: string
} {
  const role = resolveIdealPartnerRole(gender)
  if (role === 'girlfriend') {
    return {
      role,
      chipLabel: '理想女友',
      pageTitle: '虚拟理想女友',
      roleLabel: '理想女友',
      loadError: '理想女友档案加载失败',
    }
  }
  if (role === 'boyfriend') {
    return {
      role,
      chipLabel: '理想男友',
      pageTitle: '虚拟理想男友',
      roleLabel: '理想男友',
      loadError: '理想男友档案加载失败',
    }
  }
  return {
    role,
    chipLabel: '理想对象',
    pageTitle: '虚拟理想对象',
    roleLabel: '理想对象',
    loadError: '理想对象档案加载失败',
  }
}

export const AI_TAB_LABELS: Record<AITabMode, string> = {
  archive: '完善档案',
  companion: '陪伴',
  plan: '提升计划',
  ideal_girlfriend: '理想对象',
}

export function aiTabLabel(mode: AITabMode, gender?: string | null): string {
  if (mode === 'ideal_girlfriend') return idealPartnerCopy(gender).chipLabel
  return AI_TAB_LABELS[mode]
}

export const PLAN_PAGE_TITLE = '吸引力和关系提升计划'
/** @deprecated Prefer idealPartnerCopy(gender).pageTitle */
export const IDEAL_GF_PAGE_TITLE = '虚拟理想对象'

export const IDEAL_GF_PERSONALITY_TAGS = [
  '温柔',
  '体贴',
  '理性',
  '幽默',
  '独立',
  '开朗',
  '细腻',
  '有主见',
  '稳重',
  '善于倾听',
]

export const ARCHIVE_ALL_TOPICS = [
  'work_identity',
  'relationship_vision',
  'conflict_approach',
  'lifestyle_values',
  'family_timeline',
  'self_awareness',
]

/** Labels must match backend `TOPIC_LABELS_ZH` in onboard_chat_service. */
export const ARCHIVE_TOPIC_LABELS: Record<string, string> = {
  work_identity: '工作与日常',
  relationship_vision: '理想关系',
  conflict_approach: '处理矛盾',
  lifestyle_values: '生活方式与价值观',
  family_timeline: '家庭与婚姻期待',
  self_awareness: '自我认识',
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

export function isIdealGirlfriendProfileReady(profile: {
  description?: string
  personality_tags?: string[]
  personality_text?: string
} | null | undefined): boolean {
  const desc = (profile?.description ?? '').trim()
  const tags = (profile?.personality_tags ?? []).filter((t) => String(t).trim())
  const ptext = (profile?.personality_text ?? '').trim()
  return desc.length >= 4 && (tags.length > 0 || ptext.length >= 2)
}
