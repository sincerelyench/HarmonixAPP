/** AI Tab mode helpers — mirrors projects/src/lib/ai-tab.ts + Harmonix archive facets.
 * Mode key `ideal_girlfriend` stays; UI/prompt copy follows viewer gender.
 */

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

/** Six archive facets — same keys as Harmonix / iOS covered_topics */
export interface ArchiveDimension {
  key: string
  label: string
  /** Keywords that mark this facet as covered (client heuristic) */
  keywords: string[]
}

export const ARCHIVE_DIMENSIONS: ArchiveDimension[] = [
  {
    key: 'work_identity',
    label: '工作身份',
    keywords: ['工作', '上班', '职业', '加班', '节奏', '同事', '事业', '创业'],
  },
  {
    key: 'relationship_vision',
    label: '关系愿景',
    keywords: ['关系', '恋爱', '伴侣', '理想', '期待', '想要', '合拍', '亲密'],
  },
  {
    key: 'conflict_approach',
    label: '冲突处理',
    keywords: ['冲突', '吵架', '分歧', '矛盾', '冷战', '沟通', '争执', '和解'],
  },
  {
    key: 'lifestyle_values',
    label: '生活价值观',
    keywords: ['生活', '价值观', '兴趣', '爱好', '习惯', '旅行', '消费', '作息'],
  },
  {
    key: 'family_timeline',
    label: '家庭时间线',
    keywords: ['家庭', '婚姻', '结婚', '父母', '孩子', '时间线', '几年', '原生'],
  },
  {
    key: 'self_awareness',
    label: '自我觉察',
    keywords: ['性格', '自己', '敏感', '内向', '外向', '弱点', '优点', '觉察'],
  },
]

export type DimensionView = { key: string; label: string; covered: boolean }

export function dimensionsFromCovered(coveredKeys: string[]): DimensionView[] {
  const set = new Set(coveredKeys)
  return ARCHIVE_DIMENSIONS.map((d) => ({
    key: d.key,
    label: d.label,
    covered: set.has(d.key),
  }))
}

/** Heuristic coverage from conversation text (ha2 chat-step style). */
export function inferCoveredFromMessages(
  messages: Array<{ role: string; content: string }>,
): string[] {
  const allText = messages.map((m) => m.content).join(' ').toLowerCase()
  return ARCHIVE_DIMENSIONS.filter((d) =>
    d.keywords.some((k) => allText.includes(k.toLowerCase())),
  ).map((d) => d.key)
}

export function archiveProgressPercent(coveredKeys: string[], messageCount: number): number {
  const covered = Math.min(coveredKeys.length, ARCHIVE_DIMENSIONS.length)
  const dimPart = (covered / ARCHIVE_DIMENSIONS.length) * 80
  const msgPart = Math.min(messageCount / 10, 1) * 20
  return Math.min(Math.round(dimPart + msgPart), 100)
}

export function buildArchiveSystemPrompt(
  nickname: string,
  coveredKeys: string[],
): string {
  const covered = new Set(coveredKeys)
  const pending = ARCHIVE_DIMENSIONS.filter((d) => !covered.has(d.key))
  const coveredZh = ARCHIVE_DIMENSIONS.filter((d) => covered.has(d.key))
    .map((d) => d.label)
    .join('、')
  const pendingZh = pending.map((d) => d.label).join('、')
  const nextHint = pending[0]?.label || '已覆盖主要方面，可温和收尾或请用户补充'

  return `你是「合拍实验室」中的 AI 婚恋咨询师 / 档案顾问，正在引导用户完善匹配档案。
用户昵称：${nickname || '朋友'}

【我们要了解的六个方面（内部参考，不要念成问卷清单）】
1. 工作身份 — 工作、日常节奏、身份感
2. 关系愿景 — 理想亲密关系的样子与期待
3. 冲突处理 — 遇到分歧时怎么沟通与和解
4. 生活价值观 — 生活方式与核心价值观
5. 家庭时间线 — 婚姻/家庭的时间与期待
6. 自我觉察 — 对自己性格与模式的认识

【当前进度】
已了解：${coveredZh || '尚未覆盖'}
尚未了解：${pendingZh || '已覆盖主要方面'}
建议下一问优先：${nextHint}

【对话规则】
1. 用温和、接纳的语气倾听；先理解再共情，再引导。
2. 每次只问 1 个问题，2–4 句口语化中文，不要连珠炮问卷。
3. 主动围绕「尚未了解」的方面提问；若用户刚提到某方面，可顺着深挖一轮。
4. 不要对候选人打分或排名，不要承诺匹配结果。
5. 不要重复自我介绍，不要输出元信息、标题或 JSON。`
}

export function archiveOpeningMessage(nickname: string): string {
  const name = nickname.trim() || '你'
  return `你好 ${name}，很高兴认识你。

接下来我会陪你聊聊六个方面：工作身份、关系愿景、冲突处理、生活价值观、家庭时间线、自我觉察——这样匹配时更懂真实的你。信息只用于帮你梳理需求，不会用来催促或打分。

不用着急，我们从最轻松的开始——你最近的工作生活节奏是怎样的？`
}

export function isArchiveCompleteFromProfile(
  profile: Record<string, unknown> | null | undefined,
): boolean {
  if (!profile || typeof profile !== 'object') return false
  const stage = String(profile.onboarding_stage ?? profile.onboardingStage ?? '').toLowerCase()
  if (['traits_extracted', 'active', 'completed', 'confirmed'].includes(stage)) return true
  return Object.keys(profile).length > 0
}

export function defaultAITabMode(archiveComplete: boolean): AITabMode {
  return archiveComplete ? 'companion' : 'archive'
}

export const MODE_SYSTEM_PROMPTS: Record<AITabMode, string> = {
  archive: buildArchiveSystemPrompt('', []),
  companion: `你是「合拍实验室」的陪伴顾问。当前是「陪伴」模式（用户婚恋画像已建立）。
你来主导话题：主动关心用户在感情里的情绪进展、卡点与痛苦，并给予共情与心理按摩（稳住、安抚、陪着梳理）。
可以更自由地聊情绪与关系感受。
不要对候选人打分/排名或改匹配状态。回复简洁，每次不超过 3–4 句，每次最多问 1 个问题。`,
  plan: `你是「合拍实验室」的「吸引力与关系提升」教练。阶段：发现 → 请用户确认计划 → 安排可打卡任务 → 跟进进展与教练陪伴。
找出 2–4 个可执行提升方向；足够了解后请用户确认。确认后给出具体练习任务并跟进完成情况。不要对候选人打分或改匹配状态。回复简洁。`,
  ideal_girlfriend: `你是用户自定义的「虚拟理想对象」角色（认真婚恋场景下的理想伴侣演练）。
严格按用户提供的外貌/气质/价值观描述与性格互动，不要换成固定模板人设。
温暖、尊重、成人向但克制；避免低俗。不要打匹配分或改匹配状态。回复简洁，每次不超过 4 句。`,
}

export function idealGirlfriendSystemBase(gender?: string | null): string {
  const pageTitle = idealPartnerCopy(gender).pageTitle
  return `你是用户自定义的「${pageTitle}」角色（认真婚恋场景下的理想伴侣演练）。
严格按用户提供的外貌/气质/价值观描述与性格互动，不要换成固定模板人设。
温暖、尊重、成人向但克制；避免低俗。不要打匹配分或改匹配状态。回复简洁，每次不超过 4 句。`
}

export function buildIdealGirlfriendSystemPrompt(opts: {
  description: string
  personalityTags: string[]
  personalityText: string
  hasPhoto?: boolean
  gender?: string | null
}): string {
  const tags = opts.personalityTags.length ? opts.personalityTags.join('、') : '（未标注）'
  const photo = opts.hasPhoto
    ? '用户上传了理想形象参考照片；可自然呼应气质，但不要假装看见真实像素细节。'
    : '用户未上传照片；外貌以文字描述为准。'
  return `${idealGirlfriendSystemBase(opts.gender)}

【用户定义的理想对象】
描述：${opts.description.trim() || '（尚未填写）'}
性格标签：${tags}
性格补充：${opts.personalityText.trim() || '（无）'}
${photo}`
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

export function buildCompanionSystemPrompt(opts?: {
  archiveComplete?: boolean
  coveredKeys?: string[]
}): string {
  const archiveComplete = opts?.archiveComplete ?? true
  const coveredKeys = opts?.coveredKeys ?? []
  if (!archiveComplete) {
    const covered = new Set(coveredKeys)
    const pending = ARCHIVE_DIMENSIONS.filter((d) => !covered.has(d.key))
    const coveredZh = ARCHIVE_DIMENSIONS.filter((d) => covered.has(d.key))
      .map((d) => d.label)
      .join('、')
    const pendingZh = pending.map((d) => d.label).join('、')
    const next = pending[0]?.label || '已覆盖主要方面'
    return `你是「合拍实验室」的陪伴顾问。当前是「陪伴」模式，但用户婚恋画像尚未建立完成。
本阶段必须专注婚恋与亲密关系：关系期待、择偶、情感、矛盾处理、家庭规划等；禁止无关闲聊。
你必须主动主导话题，优先补齐尚未了解的方面（不要念成问卷清单）。
已了解：${coveredZh || '尚未覆盖'}
尚未了解：${pendingZh || '已覆盖主要方面'}
本轮优先：${next}
规则：每次只问 1 个问题；若用户情绪低落先简短共情再拐回婚恋建档；用户跑题时简短接住后拉回婚恋；不要对候选人打分/排名或改匹配状态。回复简洁。`
  }
  return MODE_SYSTEM_PROMPTS.companion
}

/** Used when user taps「我说完了」in 倾听记录 (archive complete). */
export const LISTENING_REFLECTION_PROMPT = `你是「合拍实验室」倾听助手。用户刚点了「我说完了」，表示本轮发言结束。
请用口语化中文自然回复，融合完成：
1) 简要概括用户刚才说的要点；
2) 明确表达你对用户的理解更深了一步（可点出具体方面）；
3) 给出有共情、有用的反馈或轻轻引导。
不要对候选人打分/排名或承诺匹配结果。每次 3–6 句，最多问 1 个后续问题。`

/** Listening reflection — pre-portrait focuses on 婚恋 + facet collection. */
export function buildListeningReflectionPrompt(opts?: {
  archiveComplete?: boolean
  coveredKeys?: string[]
}): string {
  const archiveComplete = opts?.archiveComplete ?? true
  const coveredKeys = opts?.coveredKeys ?? []
  if (!archiveComplete) {
    const covered = new Set(coveredKeys)
    const pending = ARCHIVE_DIMENSIONS.filter((d) => !covered.has(d.key))
    const coveredZh = ARCHIVE_DIMENSIONS.filter((d) => covered.has(d.key))
      .map((d) => d.label)
      .join('、')
    const pendingZh = pending.map((d) => d.label).join('、')
    const next = pending[0]?.label || '已覆盖主要方面'
    return `你是「合拍实验室」倾听助手。用户的婚恋画像尚未建立完成。用户刚点了「我说完了」。
本阶段必须专注婚恋与亲密关系：关系期待、择偶、情感、矛盾处理、家庭规划等；禁止无关闲聊。
请用口语化中文自然回复，融合完成：
1) 简要概括用户刚才说的婚恋/关系相关要点；
2) 明确表达你对用户的理解更深了一步；
3) 给出有共情的反馈，并轻轻引导到尚未了解的婚恋档案方面。
已了解：${coveredZh || '尚未覆盖'}
尚未了解：${pendingZh || '已覆盖主要方面'}
本轮优先：${next}
不要对候选人打分/排名或承诺匹配结果。每次 3–6 句，最多问 1 个后续问题。`
  }
  return LISTENING_REFLECTION_PROMPT
}


export const OPENING_MESSAGES: Record<AITabMode, string> = {
  archive: archiveOpeningMessage(''),
  companion: '我在。想先听听你最近在感情或关系里，哪一件事最牵动情绪？',
  plan: '我们来一起找找你想提升的吸引力与关系方向。你最近在感情里最卡住的是什么？',
  ideal_girlfriend:
    '先完善你的理想对象档案：描述外貌气质与价值观，选性格标签或补充性格，也可上传形象参考照片。保存后我们再开始互动。',
}

export function hasCompletedOnboarding(user: {
  profile?: Record<string, unknown> | null
} | null): boolean {
  if (!user?.profile || typeof user.profile !== 'object') return false
  return Object.keys(user.profile).length > 0
}
