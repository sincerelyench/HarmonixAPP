import { store } from '../../store/store'
import { streamLlmChat, saveOnboarding, getLatestOnboarding, llmSummary } from '../../api/ai'
import { hasCompletedOnboarding } from '../../utils/aiTab'
import { updateProfile } from '../../api/match'
import { createVoiceRecorder } from '../../utils/voice'
import { createBargeInMonitor, type BargeInMonitor } from '../../utils/bargeIn'
import { createReplySpeaker, stopAllTtsPlayback } from '../../utils/tts'
import { speakerForUserGender } from '../../utils/ttsSpeaker'
import { toast } from '../../utils/toast'
import { bindKeyboardHeightChange, composerBottomInset, readWindowMetrics } from '../../utils/windowMetrics'
import {
  ARCHIVE_FIRST_TOPIC_CHIPS,
  ARCHIVE_PROBES,
  archiveCanExtract,
  archiveDepthFromMessages,
  archiveExtractButtonLabel,
  archiveOpeningMessage,
  buildArchiveSystemPrompt,
  countUserArchiveMessages,
  dimensionsFromCovered,
  inferCoveredFromMessages,
  shouldShowArchiveFirstTopicChips,
  type DimensionView,
} from '../../utils/aiTab'
import { offerFromGrowthText } from '../../utils/planOffer'
import {
  PROVINCE_NAMES,
  cascadeColumns,
  citiesForProvince,
  normalizeCityName,
} from '../../utils/city'

interface Msg {
  role: 'user' | 'assistant'
  content: string
  streaming?: boolean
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
    city: '',
    provinceIndex: 0,
    cityIndex: 0,
    cascadeRange: cascadeColumns(0) as string[][],
    cityLabel: '请选择省 / 市',
    messages: [] as Msg[],
    draft: '',
    recording: false,
    liveCaption: '',
    immersive: false,
    voicePhase: 'idle' as 'idle' | 'listening' | 'replying',
    voiceBargeArmed: false,
    assistantLine: '',
    scrollInto: '',
    summary: emptySummaryView(),
    confirming: false,
    loading: false,
    dimensions: emptyDims(),
    coveredKeys: [] as string[],
    progress: 0,
    coveredCount: 0,
    totalDims: ARCHIVE_PROBES.length,
    canExtract: false,
    extractLabel: archiveExtractButtonLabel(false, 0),
    pageHeight: 0,
    keyboardHeight: 0,
    composerInset: 0,
    chatShellStyle: '',
    firstTopicChips: ARCHIVE_FIRST_TOPIC_CHIPS,
    showFirstTopicChips: false,
  },

  _voice: null as ReturnType<typeof createVoiceRecorder> | null,
  _immersive: false,
  _pauseTimer: null as ReturnType<typeof setTimeout> | null,
  _replyGen: 0,
  _chatAbort: null as null | (() => void),
  _replySpeaker: null as null | ReturnType<typeof createReplySpeaker>,
  _bargeMonitor: null as BargeInMonitor | null,
  _summaryRaw: null as Record<string, unknown> | null,
  _sessionId: '' as string,
  _restored: false,
  _voiceBubbleIndex: -1,
  _offKeyboard: null as (() => void) | null,

  _syncWindow(keyboardHeight?: number) {
    const kb = keyboardHeight ?? this.data.keyboardHeight
    const metrics = readWindowMetrics()
    const inset = composerBottomInset(kb, metrics.safeBottom)
    this.setData({
      pageHeight: metrics.windowHeight,
      keyboardHeight: kb,
      composerInset: inset,
      chatShellStyle: `height:${metrics.windowHeight}px;padding-bottom:${inset}px`,
    })
  },

  onLoad() {
    this._syncWindow(0)
    this._offKeyboard = bindKeyboardHeightChange((height) => {
      this._syncWindow(height)
    })
  },

  onUnload() {
    this._offKeyboard?.()
    this._offKeyboard = null
    this.closeImmersive()
  },

  onShow() {
    const token = store.get('token')
    if (!token) {
      wx.redirectTo({ url: '/pages/login/login' })
      return
    }
    const user = store.get('user')
    if (user && hasCompletedOnboarding(user) && this.data.step !== 'summary') {
      wx.switchTab({ url: '/pages/ai/ai' })
      return
    }
    if (!this._restored && this.data.step === 'welcome' && this.data.messages.length === 0) {
      this._restored = true
      void this._restoreLatest()
    }
    if (!this._voice) {
      this._voice = createVoiceRecorder({
        onStart: () => {
          this.setData({ recording: true, liveCaption: '正在聆听…', voicePhase: 'listening' })
          if (!this._immersive) this._upsertVoiceBubble('正在聆听…', { streaming: true })
        },
        onInterim: (text) => {
          const show = text || '正在聆听…'
          this.setData({ liveCaption: show, recording: true, voicePhase: 'listening' })
          if (!this._immersive) this._upsertVoiceBubble(show, { streaming: true })
          this._armPauseSend(show)
        },
        onTranscript: (text) => {
          if (!this._immersive) return
          this._clearPauseTimer()
          this.setData({ recording: false, liveCaption: text, voicePhase: 'replying' })
          void this._send(text, { reuseVoiceBubble: !this._immersive }).then(() => {
            if (this._immersive) this._resumeImmersiveListen()
          })
        },
        onError: () => {
          this._clearPauseTimer()
          this._dropEmptyVoiceBubble()
          this.setData({ recording: false, liveCaption: '' })
          if (this._immersive) this.setData({ voicePhase: 'listening' })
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
  onCityColumnChange(e: { detail: { column: number; value: number } }) {
    const { column, value } = e.detail
    if (column === 0) {
      this.setData({
        provinceIndex: value,
        cityIndex: 0,
        cascadeRange: cascadeColumns(value),
      })
    } else {
      this.setData({ cityIndex: value })
    }
  },

  onCityPick(e: { detail: { value: number[] } }) {
    const [pIdx, cIdx] = e.detail.value
    const province = PROVINCE_NAMES[pIdx] || ''
    const cities = citiesForProvince(province)
    const city = normalizeCityName(cities[cIdx] || '')
    this.setData({
      provinceIndex: pIdx,
      cityIndex: cIdx,
      cascadeRange: cascadeColumns(pIdx),
      city: city || '',
      cityLabel: city ? `${province} · ${city}` : '请选择省 / 市',
    })
  },

  onDraft(e: { detail: { value: string } }) {
    this.setData({ draft: e.detail.value })
  },

  _refreshProgress(messages: Msg[]) {
    const coveredKeys = inferCoveredFromMessages(messages)
    const dimensions = dimensionsFromCovered(coveredKeys)
    const userCount = countUserArchiveMessages(messages)
    const depth = archiveDepthFromMessages(messages)
    const canExtract = archiveCanExtract(coveredKeys, userCount)
    this.setData({
      coveredKeys,
      dimensions,
      progress: depth.percent,
      coveredCount: depth.done,
      totalDims: depth.total,
      canExtract,
      extractLabel: archiveExtractButtonLabel(canExtract, coveredKeys.length, depth),
      showFirstTopicChips: shouldShowArchiveFirstTopicChips(messages),
    })
  },

  async nextInfo() {
    const nickname = this.data.nickname.trim()
    const city = normalizeCityName(this.data.city)
    if (!nickname) {
      toast('请填写昵称')
      return
    }
    if (!city) {
      toast('请选择常住城市')
      return
    }
    const age = Number(this.data.age) || 28
    const profile = { nickname, age, gender: this.data.gender, city }
    try {
      const saved = await saveOnboarding({
        action: this._sessionId ? 'update' : 'create',
        id: this._sessionId || undefined,
        profile,
        messages: this.data.messages,
        cognitiveCards: [],
      })
      if (saved?.id) this._sessionId = saved.id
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
      showFirstTopicChips: true,
    })
    this._refreshProgress(messages)
  },

  sendText() {
    const text = this.data.draft.trim()
    if (!text) return
    this.setData({ draft: '' })
    void this._send(text)
  },

  onFirstTopicChip(e: WechatMiniprogram.TouchEvent) {
    const sendText = String(e.currentTarget.dataset['send'] || '').trim()
    if (!sendText || this.data.loading) return
    void this._send(sendText)
  },

  _clearPauseTimer() {
    if (this._pauseTimer) {
      clearTimeout(this._pauseTimer)
      this._pauseTimer = null
    }
  },

  _stopReplyAudio() {
    try {
      this._replySpeaker?.cancel()
    } catch {
      /* ignore */
    }
    this._replySpeaker = null
    stopAllTtsPlayback()
  },

  _stopBargeMonitor() {
    try {
      this._bargeMonitor?.stop()
    } catch {
      /* ignore */
    }
    if (this.data.voiceBargeArmed) this.setData({ voiceBargeArmed: false })
  },

  _startBargeMonitor() {
    this._stopBargeMonitor()
    if (!this._immersive) return
    if (!this._bargeMonitor) {
      this._bargeMonitor = createBargeInMonitor(() => {
        if (!this._immersive) return
        if (!this.data.loading && !this._replySpeaker) return
        this._interruptReply()
        this._resumeImmersiveListen()
      })
    }
    this._bargeMonitor.start()
    this.setData({ voiceBargeArmed: true })
  },

  _armPauseSend(text: string) {
    this._clearPauseTimer()
    if (!this._immersive) return
    const spoken = (text || '').trim()
    if (!spoken || spoken === '正在聆听…') return
    this._pauseTimer = setTimeout(() => {
      this._pauseTimer = null
      if (!this._immersive || !this._voice?.isRecording()) return
      this.setData({ voicePhase: 'replying' })
      this._voice.stop()
    }, 450)
  },

  _resumeImmersiveListen() {
    if (!this._immersive || this.data.loading || !this._voice) return
    this._stopBargeMonitor()
    if (this._voice.isRecording()) return
    this.setData({
      voicePhase: 'listening',
      recording: true,
      liveCaption: '正在聆听…',
      voiceBargeArmed: false,
    })
    this._voice.start()
  },

  enterImmersive() {
    if (!this._voice || this.data.loading) return
    this._immersive = true
    this.setData({
      immersive: true,
      voicePhase: 'listening',
      liveCaption: '正在聆听…',
      voiceBargeArmed: false,
    })
    if (!this._voice.isRecording()) this._voice.start()
  },

  closeImmersive() {
    this._immersive = false
    this._clearPauseTimer()
    this._interruptReply()
    try {
      this._voice?.cancel()
    } catch {
      /* ignore */
    }
    this._dropEmptyVoiceBubble()
    this.setData({
      immersive: false,
      recording: false,
      liveCaption: '',
      voicePhase: 'idle',
      voiceBargeArmed: false,
    })
  },

  toggleMic() {
    if (!this._voice) return
    if (!this._immersive) {
      this.enterImmersive()
      return
    }
    if (this.data.loading || this._replySpeaker) {
      this._interruptReply()
      this._resumeImmersiveListen()
      return
    }
    if (this.data.recording || this._voice.isRecording()) {
      this._clearPauseTimer()
      this.setData({ voicePhase: 'replying' })
      this._voice.stop()
      return
    }
    this._resumeImmersiveListen()
  },

  _upsertVoiceBubble(text: string, opts?: { streaming?: boolean }) {
    const show = (text || '').trim() || '正在聆听…'
    const streaming = opts?.streaming !== false
    const list = [...this.data.messages]
    const idx = this._voiceBubbleIndex
    if (idx >= 0 && idx < list.length && list[idx].role === 'user') {
      list[idx] = { role: 'user', content: show, streaming }
    } else {
      list.push({ role: 'user', content: show, streaming })
      this._voiceBubbleIndex = list.length - 1
    }
    this.setData({
      messages: list,
      scrollInto: `m${list.length - 1}`,
    })
  },

  _dropEmptyVoiceBubble() {
    const idx = this._voiceBubbleIndex
    if (idx < 0) return
    const list = [...this.data.messages]
    const cur = list[idx]
    if (
      cur?.role === 'user' &&
      cur.streaming &&
      (!cur.content.trim() || cur.content === '正在聆听…')
    ) {
      list.splice(idx, 1)
      this._voiceBubbleIndex = -1
      this.setData({ messages: list, liveCaption: '' })
    }
  },

  _interruptReply() {
    this._replyGen += 1
    try {
      this._chatAbort?.()
    } catch {
      /* ignore */
    }
    this._chatAbort = null
    this._stopReplyAudio()
    this._stopBargeMonitor()
    this.setData({ loading: false, voicePhase: 'listening', voiceBargeArmed: false })
  },

  async _send(text: string, opts?: { reuseVoiceBubble?: boolean }) {
    if (this.data.loading) return
    const trimmed = text.trim()
    if (!trimmed) return
    const growth = offerFromGrowthText(trimmed)
    if (growth) {
      const user = store.get('user')
      if (user) {
        store.set('user', {
          ...user,
          profile: { ...(user.profile || {}), plan_offer: growth },
        })
      }
      void updateProfile({ profile: { plan_offer: growth } }).catch(() => undefined)
    }
    const gen = ++this._replyGen
    try {
      this._chatAbort?.()
    } catch {
      /* ignore */
    }
    this._stopReplyAudio()

    let next: Msg[]
    if (opts?.reuseVoiceBubble && this._voiceBubbleIndex >= 0) {
      const idx = this._voiceBubbleIndex
      this._voiceBubbleIndex = -1
      next = this.data.messages.map((m, i) =>
        i === idx ? { role: 'user', content: trimmed, streaming: false } : m,
      )
      next = [...next, { role: 'assistant', content: '', streaming: true }]
    } else {
      this._dropEmptyVoiceBubble()
      this._voiceBubbleIndex = -1
      next = [
        ...this.data.messages.filter(
          (m) =>
            !(
              m.role === 'user' &&
              m.streaming &&
              (!m.content.trim() || m.content === '正在聆听…')
            ),
        ),
        { role: 'user', content: trimmed },
        { role: 'assistant', content: '', streaming: true },
      ]
    }

    const speaker = this._immersive
      ? createReplySpeaker({
          voice: speakerForUserGender(this.data.gender || store.get('user')?.gender),
        })
      : null
    this._replySpeaker = speaker
    if (this._immersive) this._startBargeMonitor()

    this.setData({
      messages: next,
      loading: true,
      voicePhase: this._immersive ? 'replying' : this.data.voicePhase,
      voiceBargeArmed: !!this._immersive,
      assistantLine: '',
      scrollInto: `m${next.length - 1}`,
      liveCaption: '',
    })
    const userOnly = next.filter((m) => m.role === 'user' || !m.streaming)
    this._refreshProgress(userOnly)

    const historyForPrompt = next
      .slice(0, -1)
      .filter((m) => !m.streaming)
      .map((m) => ({ role: m.role, content: m.content }))
    const coveredKeys = inferCoveredFromMessages(historyForPrompt)
    const system = buildArchiveSystemPrompt(
      this.data.nickname,
      coveredKeys,
      archiveDepthFromMessages(historyForPrompt).probeIds,
      { voice: this._immersive, messages: historyForPrompt },
    )

    let assistant = ''
    try {
      const { promise, abort } = streamLlmChat(
        'archive',
        historyForPrompt,
        (chunk) => {
          if (gen !== this._replyGen) return
          assistant += chunk
          const copy = [...this.data.messages]
          copy[copy.length - 1] = { role: 'assistant', content: assistant, streaming: true }
          this.setData({
            messages: copy,
            assistantLine: assistant,
            scrollInto: `m${copy.length - 1}`,
          })
          if (speaker && gen === this._replyGen) speaker.push(chunk)
        },
        system,
      )
      this._chatAbort = abort
      await promise
      if (gen !== this._replyGen) return
      const copy = [...this.data.messages]
      const line = assistant || '我在听，你可以多说一点。'
      copy[copy.length - 1] = {
        role: 'assistant',
        content: line,
        streaming: false,
      }
      this.setData({ messages: copy, assistantLine: line })
      this._refreshProgress(copy)
      void this._persistDraft(copy)
      if (speaker && this._replySpeaker === speaker) {
        try {
          await speaker.finish()
        } catch {
          /* ignore */
        }
        if (this._replySpeaker === speaker) this._replySpeaker = null
      }
    } catch (err) {
      if (gen !== this._replyGen) return
      if (speaker && this._replySpeaker === speaker) {
        speaker.cancel()
        this._replySpeaker = null
      }
      const detail =
        err instanceof Error && err.message
          ? err.message.slice(0, 80)
          : ''
      const copy = [...this.data.messages]
      const line = detail
        ? `暂时无法回复：${detail}`
        : '暂时无法回复，请稍后再试。'
      copy[copy.length - 1] = {
        role: 'assistant',
        content: line,
        streaming: false,
      }
      this.setData({ messages: copy, assistantLine: line })
    } finally {
      if (gen === this._replyGen) {
        this._chatAbort = null
        this._stopBargeMonitor()
        this.setData({ loading: false })
      }
    }
  },

  _basicProfile() {
    return {
      nickname: this.data.nickname.trim(),
      age: Number(this.data.age) || 28,
      gender: this.data.gender,
      city: normalizeCityName(this.data.city),
    }
  },

  _settledMessages(messages: Msg[]) {
    return messages
      .filter((m) => !m.streaming && m.content.trim() && m.content !== '正在聆听…')
      .map((m) => ({ role: m.role, content: m.content }))
  },

  async _persistDraft(messages: Msg[]) {
    const profile = this._basicProfile()
    if (!profile.nickname) return
    try {
      const saved = await saveOnboarding({
        action: this._sessionId ? 'update' : 'create',
        id: this._sessionId || undefined,
        profile,
        messages: this._settledMessages(messages),
        cognitiveCards: [],
      })
      if (saved?.id) this._sessionId = saved.id
    } catch {
      // 本地气泡还在；下次进入从服务端补
    }
  },

  async _restoreLatest() {
    try {
      const res = await getLatestOnboarding()
      const session = res.session
      if (!session) return
      const profileObj = asRecord(session.profile)
      if (session.status === 'completed' && profileObj && Object.keys(profileObj).length > 0) {
        const user = store.get('user')
        if (user) {
          store.set('user', {
            ...user,
            nickname: session.nickname || user.nickname,
            age: typeof session.age === 'number' ? session.age : user.age,
            gender: session.gender || user.gender,
            profile: profileObj,
          })
        }
        wx.switchTab({ url: '/pages/ai/ai' })
        return
      }
      const messages: Msg[] = Array.isArray(session.messages)
        ? session.messages
            .filter((m) => (m.role === 'user' || m.role === 'assistant') && m.content)
            .map((m) => ({ role: m.role as 'user' | 'assistant', content: String(m.content) }))
        : []
      if (!session.nickname && messages.length === 0) return
      if (session.id) this._sessionId = session.id
      const step = messages.length > 0 ? 'chat' : 'info'
      this.setData({
        step,
        nickname: session.nickname || '',
        age: session.age ? String(session.age) : this.data.age,
        gender: session.gender || this.data.gender,
        city: typeof profileObj.city === 'string' ? profileObj.city : this.data.city,
        messages,
      })
      this._refreshProgress(messages)
    } catch {
      // 保持欢迎页
    }
  },

  async finishChat() {
    if (!this.data.canExtract) {
      toast(this.data.extractLabel)
      return
    }
    this.setData({ step: 'summary', summary: emptySummaryView() })
    this._summaryRaw = null
    try {
      const res = await llmSummary({
        messages: this.data.messages,
        profile: {
          nickname: this.data.nickname,
          age: Number(this.data.age) || 28,
          gender: this.data.gender,
          city: normalizeCityName(this.data.city),
        },
      })
      const { view, structured } = parseSummaryPayload(res)
      this._summaryRaw = structured
      if (!view.ready || (!view.hasSelf && !view.hasIdeal && !view.hasPlan && !view.fallbackText)) {
        view.ready = true
        view.fallbackText =
          '根据对话，你正在认真探索自己的关系需求。后续可在「完善档案」继续补充。'
      }
      this.setData({ summary: view })
      const payload = structured || { text: view.fallbackText, onboarding_stage: 'completed' }
      void this._saveFinished(payload)
    } catch {
      this.setData({
        summary: {
          ...emptySummaryView(),
          ready: true,
          fallbackText:
            '根据对话，你正在认真探索自己的关系需求。后续可在「完善档案」继续补充。',
        },
      })
      void this._saveFinished({
        text: '根据对话，你正在认真探索自己的关系需求。后续可在「完善档案」继续补充。',
        onboarding_stage: 'completed',
      })
    }
  },

  async _saveFinished(summary: Record<string, unknown>) {
    const basic = this._basicProfile()
    if (!basic.nickname) return
    const profilePayload: Record<string, unknown> = {
      ...summary,
      onboarding_stage: 'completed',
      nickname: basic.nickname,
      age: basic.age,
      gender: basic.gender,
      city: basic.city,
    }
    try {
      const saved = await saveOnboarding({
        action: 'finish',
        id: this._sessionId || undefined,
        profile: basic,
        messages: this._settledMessages(this.data.messages),
        cognitiveCards: [],
        summary: profilePayload,
      })
      if (saved?.id) this._sessionId = saved.id
      const user = store.get('user')
      if (user) {
        store.set('user', {
          ...user,
          nickname: basic.nickname,
          age: basic.age,
          gender: basic.gender,
          profile: profilePayload,
        })
      }
    } catch {
      // 「确认并进入 AI」还会再写一次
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
    const city = normalizeCityName(this.data.city)
    const basicProfile = { nickname, age, gender, city }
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
      city,
    }

    this.setData({ confirming: true })
    try {
      // Match ha2 web: finish persists summary onto user.profile (+ session row).
      await saveOnboarding({
        action: 'finish',
        id: this._sessionId || undefined,
        profile: basicProfile,
        messages: this._settledMessages(this.data.messages),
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
