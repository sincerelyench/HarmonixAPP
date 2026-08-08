import { store } from '../../store/store'
import { streamLlmChat } from '../../api/ai'
import { createVoiceRecorder, type VoiceRecorder } from '../../utils/voice'
import { refreshContactTab } from '../../utils/tabState'
import { toast } from '../../utils/toast'
import {
  AI_TAB_LABELS,
  AI_TAB_MODES,
  ARCHIVE_DIMENSIONS,
  MODE_SYSTEM_PROMPTS,
  buildCompanionSystemPrompt,
  buildListeningReflectionPrompt,
  OPENING_MESSAGES,
  PLAN_PAGE_TITLE,
  archiveOpeningMessage,
  archiveProgressPercent,
  buildArchiveSystemPrompt,
  defaultAITabMode,
  dimensionsFromCovered,
  hasCompletedOnboarding,
  inferCoveredFromMessages,
  isArchiveCompleteFromProfile,
  type AITabMode,
  type DimensionView,
} from '../../utils/aiTab'

interface Msg {
  role: 'user' | 'assistant'
  content: string
}

/** Voice overlay mode — mirrors iOS VoiceChatView companion / listeningRecord. */
type ListeningKind = 'companion' | 'listening'

function emptyMessages(nickname = ''): Record<AITabMode, Msg[]> {
  return {
    archive: [{ role: 'assistant', content: archiveOpeningMessage(nickname) }],
    companion: [{ role: 'assistant', content: OPENING_MESSAGES.companion }],
    plan: [{ role: 'assistant', content: OPENING_MESSAGES.plan }],
  }
}

function hintForKind(kind: ListeningKind): string {
  return kind === 'listening'
    ? '慢慢说，说完点「我说完了」；会话不会退出'
    : '点麦克风说话，文字会实时出现在上方'
}

Page({
  data: {
    aiMode: 'companion' as AITabMode,
    modes: AI_TAB_MODES,
    labels: AI_TAB_LABELS,
    planTitle: PLAN_PAGE_TITLE,
    headerTitle: 'AI 陪伴',
    headerSub: '文字 + 语音随时聊',
    placeholder: '输入消息...',
    messages: [] as Msg[],
    messagesByMode: emptyMessages(),
    draft: '',
    loading: false,
    recording: false,
    scrollInto: '',
    planConfirmed: false,
    listening: null as ListeningKind | null,
    listeningHint: '',
    listenLog: [] as Msg[],
    pendingListenText: '',
    liveCaption: '',
    coverageTip: '',
    dimensions: dimensionsFromCovered([]) as DimensionView[],
    coveredCount: 0,
    totalDims: ARCHIVE_DIMENSIONS.length,
    progress: 0,
  },

  _voice: null as VoiceRecorder | null,
  _didDefault: false,
  _coveredKeys: [] as string[],
  _coverageTipTimer: null as ReturnType<typeof setTimeout> | null,
  /** When true, next listening transcript flushes via「我说完了」instead of accumulate+restart. */
  _finishingUtterance: false,

  onShow() {
    this.getTabBar?.()?.init?.(0)
    void refreshContactTab(this as never, 0)

    const app = getApp<IAppOption>()
    void app.waitForLogin().then(() => {
      const token = store.get('token')
      const user = store.get('user')
      if (!token || !user) {
        wx.redirectTo({ url: '/pages/login/login' })
        return
      }
      if (!hasCompletedOnboarding(user)) {
        wx.redirectTo({ url: '/pages/onboarding/onboarding' })
        return
      }
      const nick = (user.nickname || '').trim()
      if (!this._didDefault && nick) {
        const byMode = { ...this.data.messagesByMode }
        if (byMode.archive.length === 1 && byMode.archive[0].role === 'assistant') {
          byMode.archive = [{ role: 'assistant', content: archiveOpeningMessage(nick) }]
          this.setData({ messagesByMode: byMode })
        }
      }
      if (!this._didDefault) {
        const mode = defaultAITabMode(isArchiveCompleteFromProfile(user.profile))
        this._didDefault = true
        this._applyMode(mode)
      } else {
        this._applyMode(this.data.aiMode)
      }
    })

    if (!this._voice) {
      this._voice = createVoiceRecorder({
        onStart: () => {
          this.setData({ recording: true, liveCaption: '正在聆听…' })
        },
        onInterim: (text) => {
          if (!this.data.listening && !this.data.recording) return
          this.setData({ liveCaption: text || '正在聆听…', recording: true })
        },
        onTranscript: (text) => {
          this.setData({ recording: false })
          if (!this.data.listening) {
            this.setData({ liveCaption: '' })
            void this._send(text)
            return
          }
          if (this.data.listening === 'listening') {
            const prev = (this.data.pendingListenText || '').trim()
            const merged = prev ? `${prev}${text}` : text
            this.setData({
              pendingListenText: merged,
              liveCaption: merged,
            })
            if (this._finishingUtterance) {
              this._finishingUtterance = false
              void this._sendListening(merged)
              return
            }
            // Keep listening open: restart capture for continuous listen.
            if (this.data.listening === 'listening' && this._voice) {
              this._voice.start()
            }
            return
          }
          // 陪聊：一轮说完即发送，保持 overlay
          this.setData({ pendingListenText: '', liveCaption: '' })
          void this._sendListening(text)
        },
        onError: () => {
          this.setData({ recording: false })
          if (this._finishingUtterance) {
            this._finishingUtterance = false
            this._flushListeningUtterance()
          }
        },
      })
    }
  },

  onHide() {
    this._stopVoiceQuiet()
  },

  onUnload() {
    this._stopVoiceQuiet()
    if (this._coverageTipTimer) clearTimeout(this._coverageTipTimer)
  },

  _stopVoiceQuiet() {
    try {
      this._voice?.stop()
    } catch {
      /* ignore */
    }
    this.setData({ recording: false })
  },

  _presentCoverageTip(key: string) {
    const dim = ARCHIVE_DIMENSIONS.find((d) => d.key === key)
    const label = dim?.label || key
    this.setData({ coverageTip: `对你的「${label}」了解增加了` })
    if (this._coverageTipTimer) clearTimeout(this._coverageTipTimer)
    this._coverageTipTimer = setTimeout(() => {
      this.setData({ coverageTip: '' })
      this._coverageTipTimer = null
    }, 2600)
  },

  _noteCoverageFromMessages(messages: Msg[]) {
    const next = inferCoveredFromMessages(messages)
    const old = new Set(this._coveredKeys)
    const newly = next.find((k) => !old.has(k))
    this._coveredKeys = next
    if (newly) this._presentCoverageTip(newly)
    this._refreshArchiveProgress(messages)
  },

  _refreshArchiveProgress(messages: Msg[]) {
    const coveredKeys = inferCoveredFromMessages(messages)
    this.setData({
      dimensions: dimensionsFromCovered(coveredKeys),
      coveredCount: coveredKeys.length,
      progress: archiveProgressPercent(coveredKeys, messages.length),
    })
  },

  _applyMode(mode: AITabMode) {
    const headerTitle =
      mode === 'archive' ? '完善档案' : mode === 'plan' ? '吸引力提升' : 'AI 陪伴'
    const headerSub =
      mode === 'plan'
        ? PLAN_PAGE_TITLE
        : mode === 'archive'
          ? '围绕六个方面慢慢了解你'
          : '文字 + 语音随时聊'
    const placeholder = mode === 'archive' ? '说说真实想法…' : '输入消息...'
    const messages = this.data.messagesByMode[mode]
    this.setData({
      aiMode: mode,
      headerTitle,
      headerSub,
      placeholder,
      messages,
    })
    if (mode === 'archive') this._refreshArchiveProgress(messages)
  },

  switchMode(e: WechatMiniprogram.TouchEvent) {
    const mode = String(e.currentTarget.dataset['mode']) as AITabMode
    if (!AI_TAB_MODES.includes(mode)) return
    this._applyMode(mode)
  },

  onDraft(e: { detail: { value: string } }) {
    this.setData({ draft: e.detail.value })
  },

  sendText() {
    const text = this.data.draft.trim()
    if (!text) return
    this.setData({ draft: '' })
    void this._send(text)
  },

  confirmPlan() {
    const mode: AITabMode = 'plan'
    const byMode = { ...this.data.messagesByMode }
    byMode[mode] = [
      ...byMode[mode],
      {
        role: 'assistant',
        content: '好，计划已确认。我们按这些方向慢慢练，你今天想先从哪一项开始？',
      },
    ]
    this.setData({
      planConfirmed: true,
      messagesByMode: byMode,
      messages: byMode[mode],
    })
  },

  /** Header「通话」→ voice overlay, default 陪聊 (iOS openVoiceForCurrentMode). */
  openVoice() {
    this._enterVoice('companion')
  },

  switchVoiceMode(e: WechatMiniprogram.TouchEvent) {
    const kind = String(e.currentTarget.dataset['kind'] || '') as ListeningKind
    if (kind !== 'companion' && kind !== 'listening') return
    if (this.data.listening === kind) return
    this._enterVoice(kind, { keepLog: true })
  },

  _enterVoice(kind: ListeningKind, opts?: { keepLog?: boolean }) {
    this._finishingUtterance = false
    this._stopVoiceQuiet()
    this.setData({
      listening: kind,
      listeningHint: hintForKind(kind),
      listenLog: opts?.keepLog ? this.data.listenLog : [],
      pendingListenText: '',
      liveCaption: '',
      recording: false,
    })
    // 倾听：自动开麦连续录入（对齐 iOS continuous capture / 隐藏 composer mic）
    if (kind === 'listening' && this._voice) {
      this._voice.start()
    }
  },

  closeListening() {
    this._finishingUtterance = false
    this._stopVoiceQuiet()
    this.setData({
      listening: null,
      recording: false,
      liveCaption: '',
      pendingListenText: '',
    })
  },

  /**
   * 「我说完了」— keep overlay open; stop mic to flush ASR into pending,
   * then send reflection turn (listening_record).
   */
  finishUtterance() {
    if (this.data.listening !== 'listening') return
    if (this.data.recording && this._voice) {
      // Stop → onTranscript with _finishingUtterance sends reflection turn.
      this._finishingUtterance = true
      this._voice.stop()
      return
    }
    this._flushListeningUtterance()
  },

  _flushListeningUtterance() {
    const pending = (this.data.pendingListenText || '').trim()
    if (pending) {
      void this._sendListening(pending)
      return
    }
    const caption = (this.data.liveCaption || '').trim()
    if (caption && caption !== '正在聆听…') {
      void this._sendListening(caption)
      return
    }
    toast('请先说话或录音')
  },

  toggleMic() {
    if (!this._voice || this.data.listening !== 'companion') return
    if (this.data.recording) {
      this._voice.stop()
      this.setData({ recording: false })
    } else {
      this._voice.start()
    }
  },

  async _send(text: string) {
    if (this.data.loading || !text.trim()) return
    const mode = this.data.aiMode
    const byMode = { ...this.data.messagesByMode }
    const history = [...byMode[mode], { role: 'user' as const, content: text }]
    byMode[mode] = [...history, { role: 'assistant', content: '' }]
    this.setData({
      messagesByMode: byMode,
      messages: byMode[mode],
      loading: true,
      scrollInto: `m${byMode[mode].length - 1}`,
    })
    if (mode === 'archive' || mode === 'companion') this._noteCoverageFromMessages(history)

    const user = store.get('user')
    const coveredKeys = mode === 'archive' ? inferCoveredFromMessages(history) : []
    const systemOverride =
      mode === 'archive'
        ? buildArchiveSystemPrompt(user?.nickname || '', coveredKeys)
        : mode === 'companion'
          ? buildCompanionSystemPrompt({
              archiveComplete: isArchiveCompleteFromProfile(user?.profile),
              coveredKeys: this._coveredKeys,
            })
          : undefined

    let assistant = ''
    try {
      const { promise } = streamLlmChat(
        mode,
        history.map((m) => ({ role: m.role, content: m.content })),
        (chunk) => {
          assistant += chunk
          const copy = { ...this.data.messagesByMode }
          const list = [...copy[mode]]
          list[list.length - 1] = { role: 'assistant', content: assistant }
          copy[mode] = list
          this.setData({ messagesByMode: copy, messages: list, scrollInto: `m${list.length - 1}` })
        },
        systemOverride,
      )
      await promise
      if (!assistant) {
        const copy = { ...this.data.messagesByMode }
        const list = [...copy[mode]]
        list[list.length - 1] = { role: 'assistant', content: '抱歉，我暂时无法回复，请稍后再试。' }
        copy[mode] = list
        this.setData({ messagesByMode: copy, messages: list })
      }
      if (mode === 'archive') this._refreshArchiveProgress(this.data.messagesByMode.archive)
    } catch (err) {
      const detail =
        err instanceof Error && err.message ? err.message.slice(0, 80) : ''
      const copy = { ...this.data.messagesByMode }
      const list = [...copy[mode]]
      list[list.length - 1] = {
        role: 'assistant',
        content: detail
          ? `抱歉，暂时无法回复：${detail}`
          : '抱歉，我暂时无法回复，请稍后再试。',
      }
      copy[mode] = list
      this.setData({ messagesByMode: copy, messages: list })
    } finally {
      this.setData({ loading: false })
    }
  },

  async _sendListening(text: string) {
    if (!this.data.listening || !text.trim()) return
    // Pause capture while AI replies
    this._stopVoiceQuiet()
    const modeForPrompt: AITabMode =
      this.data.listening === 'companion'
        ? 'companion'
        : this.data.aiMode === 'archive'
          ? 'archive'
          : 'companion'
    const userMsg: Msg = { role: 'user', content: text }
    const prevLog = this.data.listenLog
    const historyForPrompt = [...prevLog, userMsg]
    const log = [...prevLog, userMsg, { role: 'assistant' as const, content: '' }]
    this.setData({ listenLog: log, pendingListenText: '', liveCaption: '' })
    this._noteCoverageFromMessages(historyForPrompt)

    let assistant = ''
    const user = store.get('user')
    const archiveComplete = isArchiveCompleteFromProfile(user?.profile)
    const coveredKeys =
      modeForPrompt === 'archive' ? inferCoveredFromMessages(historyForPrompt) : []
    const system =
      this.data.listening === 'listening'
        ? buildListeningReflectionPrompt({
            archiveComplete,
            coveredKeys: this._coveredKeys,
          })
        : modeForPrompt === 'archive'
          ? buildArchiveSystemPrompt(user?.nickname || '', coveredKeys)
          : modeForPrompt === 'companion'
            ? buildCompanionSystemPrompt({
                archiveComplete,
                coveredKeys: this._coveredKeys,
              })
            : MODE_SYSTEM_PROMPTS[modeForPrompt]

    try {
      const { promise } = streamLlmChat(
        modeForPrompt,
        historyForPrompt.map((m) => ({ role: m.role, content: m.content })),
        (chunk) => {
          assistant += chunk
          const copy = [...this.data.listenLog]
          copy[copy.length - 1] = { role: 'assistant', content: assistant }
          this.setData({ listenLog: copy })
        },
        system,
      )
      await promise
      const byMode = { ...this.data.messagesByMode }
      byMode[modeForPrompt] = [
        ...byMode[modeForPrompt],
        userMsg,
        { role: 'assistant', content: assistant || '我在。' },
      ]
      this.setData({
        messagesByMode: byMode,
        messages: this.data.aiMode === modeForPrompt ? byMode[modeForPrompt] : this.data.messages,
        pendingListenText: '',
      })
      if (modeForPrompt === 'archive') this._refreshArchiveProgress(byMode.archive)
    } catch {
      const copy = [...this.data.listenLog]
      copy[copy.length - 1] = { role: 'assistant', content: '这一轮没听清，可以再说一次。' }
      this.setData({ listenLog: copy })
    } finally {
      // Resume continuous listen after reflection
      if (this.data.listening === 'listening' && this._voice) {
        this._voice.start()
      }
    }
  },
})
