// utils/aiTab.ts — mirrors iOS AITabMode / AITabRouting
//
// Companion / listening system prompts for root miniprogram are served by
// Harmonix backend companion_service (not client-local). Pre-portrait gate is
// the same as `isArchiveComplete` below / backend `needs_archive_collection`.
// Mode key `ideal_girlfriend` stays; UI copy follows viewer gender.

export type AITabMode = 'archive' | 'companion' | 'plan' | 'ideal_girlfriend'

/** Top chips. Virtual partner stays inside 陪伴; plan appears only after the gate. */
export const AI_TOP_TABS: AITabMode[] = ['archive', 'companion', 'plan']

export function visibleAiTopTabs(planVisible: boolean): AITabMode[] {
  return planVisible ? AI_TOP_TABS : AI_TOP_TABS.filter((mode) => mode !== 'plan')
}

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
  companionLabel: string
  loadError: string
} {
  const role = resolveIdealPartnerRole(gender)
  if (role === 'girlfriend') {
    return {
      role,
      chipLabel: '理想女友',
      pageTitle: '虚拟理想女友',
      roleLabel: '理想女友',
      companionLabel: '虚拟女友',
      loadError: '理想女友档案加载失败',
    }
  }
  if (role === 'boyfriend') {
    return {
      role,
      chipLabel: '理想男友',
      pageTitle: '虚拟理想男友',
      roleLabel: '理想男友',
      companionLabel: '虚拟男友',
      loadError: '理想男友档案加载失败',
    }
  }
  return {
    role,
    chipLabel: '理想对象',
    pageTitle: '虚拟理想对象',
    roleLabel: '理想对象',
    companionLabel: '虚拟对象',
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

/**
 * 24 detail probes. The bar is n/24, not facets/6.
 * One substantial user reply credits at most one probe.
 * Facet names stay off the progress strip; they only feed the extract gate and the brief tip.
 */
export interface ArchiveProbe {
  id: string
  facet: string
  keywords: string[]
}

export const ARCHIVE_PROBES: ArchiveProbe[] = [
  { id: 'work_day', facet: 'work_identity', keywords: ['上班', '工作', '职业', '公司', '每天'] },
  { id: 'work_self', facet: 'work_identity', keywords: ['成就', '有用', '意义', '疲惫', '加班'] },
  { id: 'work_money', facet: 'work_identity', keywords: ['收入', '工资', '存款', '稳定', '房贷'] },
  { id: 'work_future', facet: 'work_identity', keywords: ['将来', '以后', '定居', '三五年', '规划'] },
  { id: 'rel_past', facet: 'relationship_vision', keywords: ['前任', '分手', '上一段', '恋爱'] },
  { id: 'rel_care', facet: 'relationship_vision', keywords: ['接住', '忽略', '在乎', '陪伴'] },
  { id: 'rel_person', facet: 'relationship_vision', keywords: ['理想', '对象', '相处', '晚上'] },
  { id: 'rel_line', facet: 'relationship_vision', keywords: ['底线', '不退', '不能接受', '原则'] },
  { id: 'conf_scene', facet: 'conflict_approach', keywords: ['吵架', '冷战', '争吵', '生气'] },
  { id: 'conf_style', facet: 'conflict_approach', keywords: ['躲开', '沉默', '憋着', '说出来'] },
  { id: 'conf_repair', facet: 'conflict_approach', keywords: ['和好', '道歉', '原谅'] },
  { id: 'conf_voice', facet: 'conflict_approach', keywords: ['委屈', '失望', '开口'] },
  { id: 'life_weekend', facet: 'lifestyle_values', keywords: ['周末', '休息', '爱好', '兴趣'] },
  { id: 'life_money', facet: 'lifestyle_values', keywords: ['花钱', '消费', '舍得', '省钱'] },
  { id: 'life_value', facet: 'lifestyle_values', keywords: ['价值观', '诚实', '是非'] },
  { id: 'life_pace', facet: 'lifestyle_values', keywords: ['节奏', '作息', '迁就'] },
  { id: 'fam_parents', facet: 'family_timeline', keywords: ['父母', '催婚', '妈妈', '爸爸'] },
  { id: 'fam_when', facet: 'family_timeline', keywords: ['结婚', '婚姻', '什么时候'] },
  { id: 'fam_child', facet: 'family_timeline', keywords: ['孩子', '小孩', '生育', '丁克'] },
  { id: 'fam_origin', facet: 'family_timeline', keywords: ['原生', '童年', '长大'] },
  { id: 'self_others', facet: 'self_awareness', keywords: ['性格', '内向', '外向', '朋友说'] },
  { id: 'self_flaw', facet: 'self_awareness', keywords: ['缺点', '短板', '毛病'] },
  { id: 'self_pattern', facet: 'self_awareness', keywords: ['反复', '总是', '每次都'] },
  { id: 'self_fear', facet: 'self_awareness', keywords: ['害怕', '恐惧', '被抛弃', '被忽视'] },
]

export const ARCHIVE_PROBE_MIN_CHARS = 2
const ARCHIVE_ACK_REPLIES = new Set([
  '嗯',
  '哦',
  '啊',
  '好',
  '好的',
  '是',
  '是的',
  '对',
  '对的',
  '行',
  '嗯嗯',
  '哈哈',
])
export const ARCHIVE_CAN_EXTRACT_TOPICS = 4
export const ARCHIVE_CAN_EXTRACT_USER_MESSAGES = 8
export const ARCHIVE_CAN_EXTRACT_MIN_TURNS = 4

const PLACEHOLDER_USER_TEXT = new Set(['', '正在聆听…'])
const ARCHIVE_OPENING_SIGNATURE = '完善档案我会帮你梳理三块'

type ArchiveMessageLike = {
  role?: string
  from?: string
  content?: string
  text?: string
  streaming?: boolean
}

function utteranceText(message: ArchiveMessageLike): string {
  return String(message.content || message.text || '').trim()
}

function isUserArchiveUtterance(message: ArchiveMessageLike): boolean {
  const role = String(message.role || message.from || '').toLowerCase()
  if (role !== 'user' || message.streaming) return false
  const text = utteranceText(message)
  if (!text || PLACEHOLDER_USER_TEXT.has(text)) return false
  if (text.includes(ARCHIVE_OPENING_SIGNATURE)) return false
  return true
}

export function countUserArchiveMessages(messages: Array<ArchiveMessageLike>): number {
  return messages.filter(isUserArchiveUtterance).length
}

export function inferCoveredProbes(messages: Array<ArchiveMessageLike>): string[] {
  const covered: string[] = []
  const seen = new Set<string>()
  for (const message of messages) {
    if (!isUserArchiveUtterance(message)) continue
    const text = utteranceText(message)
    if (text.length < ARCHIVE_PROBE_MIN_CHARS) continue
    if (ARCHIVE_ACK_REPLIES.has(text)) continue
    const keywordHit = ARCHIVE_PROBES.find(
      (probe) => !seen.has(probe.id) && probe.keywords.some((word) => text.includes(word)),
    )
    const next = ARCHIVE_PROBES.find((probe) => !seen.has(probe.id))
    const hit = keywordHit ?? next
    if (!hit) break
    seen.add(hit.id)
    covered.push(hit.id)
  }
  return covered
}

export function archiveDepthFromMessages(messages: Array<ArchiveMessageLike>): {
  probeIds: string[]
  percent: number
  done: number
  total: number
} {
  const probeIds = inferCoveredProbes(messages)
  const total = ARCHIVE_PROBES.length
  const done = probeIds.length
  const percent = total === 0 ? 0 : Math.round((done / total) * 100)
  return { probeIds, percent, done, total }
}

export function inferCoveredFromMessages(messages: Array<ArchiveMessageLike>): string[] {
  const probes = new Set(inferCoveredProbes(messages))
  return ARCHIVE_ALL_TOPICS.filter((key) =>
    ARCHIVE_PROBES.some((probe) => probe.facet === key && probes.has(probe.id)),
  )
}

export function archiveCanExtract(coveredKeys: string[], userMessageCount: number): boolean {
  const covered = coveredKeys.length
  if (userMessageCount <= 0) return false
  return (
    (covered >= ARCHIVE_ALL_TOPICS.length && userMessageCount >= 1) ||
    (covered >= ARCHIVE_CAN_EXTRACT_TOPICS && userMessageCount >= ARCHIVE_CAN_EXTRACT_MIN_TURNS) ||
    userMessageCount >= ARCHIVE_CAN_EXTRACT_USER_MESSAGES
  )
}

export function archiveExtractButtonLabel(
  canExtract: boolean,
  detail?: { done: number; total: number },
): string {
  if (canExtract) return '我说完了 · 生成画像'
  const done = detail?.done ?? 0
  const total = detail?.total ?? ARCHIVE_PROBES.length
  return `再聊几轮后可生成画像（细节 ${done}/${total}）`
}

/** Shown when 陪伴 has no saved turns yet. Invites stories; does not send the user back to 完善档案. */
export const COMPANION_OPENING =
  '档案先记下了。接下来在陪伴里，我会一直了解你。你讲得越多，我的回应就越贴你。日常想说的时候，就在这里讲你的故事、一段感情，或者以前的经历。你想从哪一件讲起？'

export const LAND_COMPANION_KEY = 'hx_land_companion'
