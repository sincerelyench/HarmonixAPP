import { store } from '../../store/store'
import { streamLlmChat, saveOnboarding, llmSummary } from '../../api/ai'
import { updateProfile } from '../../api/match'
import { createVoiceRecorder } from '../../utils/voice'
import { toast } from '../../utils/toast'
import {
  ARCHIVE_DIMENSIONS,
  archiveOpeningMessage,
  archiveProgressPercent,
  buildArchiveSystemPrompt,
  dimensionsFromCovered,
  inferCoveredFromMessages,
  type DimensionView,
} from '../../utils/aiTab'

interface Msg {
  role: 'user' | 'assistant'
  content: string
}

interface IdealAspect {
  label: string
  value: string
}

interface PlanItem {
  title: string
  priority: string
  priorityLabel: string
  detail: string
}

interface SummaryView {
  ready: boolean
  fallbackText: string
  relationship: string
  personality: string[]
  coreIssue: string
  growthPoints: string[]
  hasSelf: boolean
  idealArchetype: string
  idealDescription: string
  idealAspects: IdealAspect[]
  hasIdeal: boolean
  plan: PlanItem[]
  hasPlan: boolean
}

function emptyDims(): DimensionView[] {
  return dimensionsFromCovered([])
}

function emptySummaryView(): SummaryView {
  return {
    ready: false,
    fallbackText: '',
    relationship: '',
    personality: [],
    coreIssue: '',
    growthPoints: [],
    hasSelf: false,
    idealArchetype: '',
    idealDescription: '',
    idealAspects: [],
    hasIdeal: false,
    plan: [],
    hasPlan: false,
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.map((v) => asString(v)).filter(Boolean)
}

/** Skip empty / placeholder ideal facets — avoid code-like「未提及」dumps. */
function isMeaningful(value: string): boolean {
  if (!value) return false
  const normalized = value.replace(/\s+/g, '')
  return !['未提及', '暂无', '无', '未知', 'N/A', 'n/a', '-', '—'].includes(normalized)
}

function priorityLabel(p: string): string {
  if (p === 'P1') return '优先'
  if (p === 'P2') return '重要'
  if (p === 'P3') return '参考'
  return p || '建议'
}

function parseSummaryPayload(raw: unknown): {
  view: SummaryView
  structured: Record<string, unknown> | null
} {
  let obj: unknown = raw
  if (typeof raw === 'string') {
    const text = raw.trim()
    if (!text) {
      return { view: emptySummaryView(), structured: null }
    }
    try {
      obj = JSON.parse(text)
    } catch {
      const view = emptySummaryView()
      view.ready = true
      view.fallbackText = text.slice(0, 1200)
      return { view, structured: null }
    }
  }

  const root = asRecord(obj)
  if (!root) {
    return { view: emptySummaryView(), structured: null }
  }

  const self = asRecord(root.self) || {}
  const ideal = asRecord(root.ideal) || {}
  const planRaw = Array.isArray(root.plan) ? root.plan : []

  const relationship = asString(self.relationship)
  const personality = asStringList(self.personality)
  const coreIssue = asString(self.coreIssue)
  const growthPoints = asStringList(self.growthPoints)
  const hasSelf = !!(relationship || personality.length || coreIssue || growthPoints.length)

  const idealArchetype = asString(ideal.archetype)
  const idealDescription = asString(ideal.description)
  const aspectDefs: Array<[string, string]> = [
    ['外貌', asString(ideal.appearance)],
    ['收入', asString(ideal.income)],
    ['性格', asString(ideal.personality)],
    ['价值观', asString(ideal.values)],
  ]
  const idealAspects = aspectDefs
    .filter(([, v]) => isMeaningful(v))
    .map(([label, value]) => ({ label, value }))
  const hasIdeal =
    isMeaningful(idealArchetype) ||
    isMeaningful(idealDescription) ||
    idealAspects.length > 0

  const plan: PlanItem[] = planRaw
    .map((item) => {
      const row = asRecord(item)
      if (!row) return null
      const title = asString(row.title)
      const detail = asString(row.detail)
      if (!title && !detail) return null
      const priority = asString(row.priority) || 'P2'
      return {
        title: title || '行动建议',
        priority,
        priorityLabel: priorityLabel(priority),
        detail,
      }
    })
    .filter((x): x is PlanItem => !!x)

  const view: SummaryView = {
    ready: true,
    fallbackText: '',
    relationship,
    personality,
    coreIssue,
    growthPoints,
    hasSelf,
    idealArchetype,
    idealDescription,
    idealAspects,
    hasIdeal,
    plan,
    hasPlan: plan.length > 0,
  }

  // If API returned a flat prose field only
  if (!hasSelf && !hasIdeal && !view.hasPlan) {
    const prose =
      asString(root.self_summary) ||
      asString(root.summary) ||
      asString(root.text)
    if (prose) {
      view.fallbackText = prose
    }
  }

  const structured: Record<string, unknown> = {
    self: {
      relationship,
      personality,
      coreIssue,
      growthPoints,
    },
    ideal: {
      archetype: idealArchetype,
      description: idealDescription,
      appearance: asString(ideal.appearance),
      income: asString(ideal.income),
      personality: asString(ideal.personality),
      values: asString(ideal.values),
    },
    plan: plan.map((p) => ({
      title: p.title,
      priority: p.priority,
      detail: p.detail,
    })),
  }

  return { view, structured }
}

Page({
  data: {
    step: 'welcome' as 'welcome' | 'info' | 'chat' | 'summary',
    nickname: '',
    age: '',
    gender: 'female',
    messages: [] as Msg[],
    draft: '',
    recording: false,
    liveCaption: '',
    scrollInto: '',
    summary: emptySummaryView(),
    confirming: false,
    loading: false,
    dimensions: emptyDims(),
    coveredKeys: [] as string[],
    progress: 0,
    coveredCount: 0,
    totalDims: ARCHIVE_DIMENSIONS.length,
  },

  _voice: null as ReturnType<typeof createVoiceRecorder> | null,
  _summaryRaw: null as Record<string, unknown> | null,

  onShow() {
    const token = store.get('token')
    if (!token) {
      wx.redirectTo({ url: '/pages/login/login' })
      return
    }
    if (!this._voice) {
      this._voice = createVoiceRecorder({
        onStart: () => {
          this.setData({ recording: true, liveCaption: '正在聆听…' })
        },
        onInterim: (text) => {
          this.setData({ liveCaption: text || '正在聆听…', recording: true })
        },
        onTranscript: (text) => {
          this.setData({ recording: false, liveCaption: '' })
          void this._send(text)
        },
        onError: () => {
          this.setData({ recording: false, liveCaption: '' })
        },
      })
    }
  },

  nextWelcome() {
    this.setData({ step: 'info' })
  },
  backWelcome() {
    this.setData({ step: 'welcome' })
  },
  onNick(e: { detail: { value: string } }) {
    this.setData({ nickname: e.detail.value })
  },
  onAge(e: { detail: { value: string } }) {
    this.setData({ age: e.detail.value })
  },
  onGender(e: WechatMiniprogram.TouchEvent) {
    this.setData({ gender: String(e.currentTarget.dataset['g'] || 'other') })
  },
  onDraft(e: { detail: { value: string } }) {
    this.setData({ draft: e.detail.value })
  },

  _refreshProgress(messages: Msg[]) {
    const coveredKeys = inferCoveredFromMessages(messages)
    const dimensions = dimensionsFromCovered(coveredKeys)
    const progress = archiveProgressPercent(coveredKeys, messages.length)
    this.setData({
      coveredKeys,
      dimensions,
      progress,
      coveredCount: coveredKeys.length,
    })
  },

  async nextInfo() {
    const nickname = this.data.nickname.trim()
    if (!nickname) {
      toast('请填写昵称')
      return
    }
    const age = Number(this.data.age) || 28
    const profile = { nickname, age, gender: this.data.gender }
    try {
      await saveOnboarding({ action: 'create', profile, messages: [], cognitiveCards: [] })
    } catch {
      // non-blocking
    }
    const opening: Msg = {
      role: 'assistant',
      content: archiveOpeningMessage(nickname),
    }
    const messages = [opening]
    this.setData({
      step: 'chat',
      messages,
      scrollInto: 'm0',
    })
    this._refreshProgress(messages)
  },

  sendText() {
    const text = this.data.draft.trim()
    if (!text) return
    this.setData({ draft: '' })
    void this._send(text)
  },

  toggleMic() {
    if (!this._voice) return
    if (this.data.recording) {
      this._voice.stop()
      this.setData({ recording: false })
    } else {
      this._voice.start()
    }
  },

  async _send(text: string) {
    if (this.data.loading) return
    const userMsg: Msg = { role: 'user', content: text }
    const next = [...this.data.messages, userMsg, { role: 'assistant' as const, content: '' }]
    this.setData({
      messages: next,
      loading: true,
      scrollInto: `m${next.length - 1}`,
    })
    this._refreshProgress([...this.data.messages, userMsg])

    const historyForPrompt = next.slice(0, -1)
    const coveredKeys = inferCoveredFromMessages(historyForPrompt)
    const system = buildArchiveSystemPrompt(this.data.nickname, coveredKeys)

    let assistant = ''
    try {
      const { promise } = streamLlmChat(
        'archive',
        historyForPrompt.map((m) => ({ role: m.role, content: m.content })),
        (chunk) => {
          assistant += chunk
          const copy = [...this.data.messages]
          copy[copy.length - 1] = { role: 'assistant', content: assistant }
          this.setData({ messages: copy, scrollInto: `m${copy.length - 1}` })
        },
        system,
      )
      await promise
      if (!assistant) {
        const copy = [...this.data.messages]
        copy[copy.length - 1] = { role: 'assistant', content: '我在听，你可以多说一点。' }
        this.setData({ messages: copy })
      }
      this._refreshProgress(this.data.messages)
    } catch (err) {
      const detail =
        err instanceof Error && err.message
          ? err.message.slice(0, 80)
          : ''
      const copy = [...this.data.messages]
      copy[copy.length - 1] = {
        role: 'assistant',
        content: detail
          ? `暂时无法回复：${detail}`
          : '暂时无法回复，请稍后再试。',
      }
      this.setData({ messages: copy })
    } finally {
      this.setData({ loading: false })
    }
  },

  async finishChat() {
    this.setData({ step: 'summary', summary: emptySummaryView() })
    this._summaryRaw = null
    try {
      const res = await llmSummary({
        messages: this.data.messages,
        profile: {
          nickname: this.data.nickname,
          age: Number(this.data.age) || 28,
          gender: this.data.gender,
        },
      })
      const { view, structured } = parseSummaryPayload(res)
      this._summaryRaw = structured
      if (!view.ready || (!view.hasSelf && !view.hasIdeal && !view.hasPlan && !view.fallbackText)) {
        view.ready = true
        view.fallbackText =
          '根据对话，你正在认真探索自己的关系需求。后续可在 AI「完善档案」继续补充。'
      }
      this.setData({ summary: view })
    } catch {
      this.setData({
        summary: {
          ...emptySummaryView(),
          ready: true,
          fallbackText:
            '根据对话，你正在认真探索自己的关系需求。后续可在 AI「完善档案」继续补充。',
        },
      })
    }
  },

  async confirmSummary() {
    if (this.data.confirming) return
    const user = store.get('user')
    if (!user) {
      wx.redirectTo({ url: '/pages/login/login' })
      return
    }
    const nickname = this.data.nickname.trim()
    const age = Number(this.data.age) || 28
    const gender = this.data.gender
    const basicProfile = { nickname, age, gender }
    const structured = this._summaryRaw || {
      self: {
        relationship: this.data.summary.relationship,
        personality: this.data.summary.personality,
        coreIssue: this.data.summary.coreIssue,
        growthPoints: this.data.summary.growthPoints,
      },
      ideal: {
        archetype: this.data.summary.idealArchetype,
        description: this.data.summary.idealDescription,
      },
      plan: this.data.summary.plan.map((p) => ({
        title: p.title,
        priority: p.priority,
        detail: p.detail,
      })),
    }
    const profilePayload: Record<string, unknown> = {
      ...structured,
      onboarding_stage: 'completed',
      covered_topics: this.data.coveredKeys,
      nickname,
      age,
      gender,
    }

    this.setData({ confirming: true })
    try {
      // Match ha2 web: finish persists summary onto user.profile (+ session row).
      await saveOnboarding({
        action: 'finish',
        profile: basicProfile,
        messages: this.data.messages,
        cognitiveCards: [],
        summary: profilePayload,
      })
      // Also upsert via /profile (POST) so archive-complete checks stay consistent.
      try {
        const res = await updateProfile({
          userId: user.id,
          nickname,
          age,
          gender,
          profile: profilePayload,
        })
        if (res?.user) {
          store.set('user', {
            id: String(res.user.id ?? user.id),
            email: String(res.user.email ?? user.email),
            nickname: (res.user.nickname as string | null) ?? nickname,
            age: typeof res.user.age === 'number' ? res.user.age : age,
            gender: (res.user.gender as string | null) ?? gender,
            profile: (asRecord(res.user.profile) as Record<string, unknown>) || profilePayload,
          })
        } else {
          store.set('user', {
            ...user,
            nickname,
            age,
            gender,
            profile: profilePayload,
          })
        }
      } catch {
        // saveOnboarding already wrote profile; keep local session in sync.
        store.set('user', {
          ...user,
          nickname,
          age,
          gender,
          profile: profilePayload,
        })
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : '保存失败，请稍后重试')
      this.setData({ confirming: false })
      return
    }
    this.setData({ confirming: false })
    wx.switchTab({ url: '/pages/ai/ai' })
  },
})
