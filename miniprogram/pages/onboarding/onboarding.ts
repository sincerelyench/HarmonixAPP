// pages/onboarding/onboarding.ts
//
// Agent-paced onboarding (personal 社交 agent) — mirrors frontend/src/pages/Onboarding.tsx.
//
// Architecture:
//   • onLoad / onShow: GET /user/onboard-session → personalised opening (LLM)
//   • Each user message: POST /user/onboard-chat → SSE stream via enableChunked
//   • Topic tracking & canExtract gate: driven by backend meta events
//   • Extract button: calls existing POST /user/onboard (backend uses Redis session history)
//   • Session persisted in Redis (24h); resumable on page re-load
//   • Nudge chips: computed from covered_topics gap; max 2 shown after AI reply
//   • Voice input: WechatSI short-chunk progressive bubble when plugin available;
//     else RecorderManager + /ai/speech-to-text (honest「正在聆听…」)
//
// LLM boundary preserved: no scoring/ranking logic here.

import { store } from '../../store/store'
import { offerFromGrowthText } from '../../utils/planOffer'
import {
  onboardUser,
  getOnboardSession,
  streamOnboardChat,
  getUser,
  type OnboardChatMeta,
  type OnboardSessionHistoryItem,
} from '../../api/user'
import { ApiError } from '../../api/client'
import { showError, showSuccess } from '../../utils/toast'
import { logger } from '../../utils/logger'
import { createVoiceRecorder, type VoiceRecorder } from '../../utils/voice'
import { createBargeInMonitor, type BargeInMonitor } from '../../utils/bargeIn'
import { createReplySpeaker, stopAllTtsPlayback } from '../../utils/tts'
import { speakerForUserGender } from '../../utils/ttsSpeaker'
import {
  archiveCanExtract,
  archiveDepthFromMessages,
  archiveExtractButtonLabel,
  countUserArchiveMessages,
  inferCoveredFromMessages,
} from '../../utils/aiTab'

interface Message {
  id: number
  from: 'ai' | 'user'
  text: string
  streaming?: boolean
}

// iOS-aligned onboarding topics — must match backend covered_topics keys
const ALL_TOPICS = [
  'work_identity',
  'relationship_vision',
  'conflict_approach',
  'lifestyle_values',
  'family_timeline',
  'self_awareness',
]

/** Labels must match backend `TOPIC_LABELS_ZH` in onboard_chat_service. */
const TOPIC_LABELS: Record<string, string> = {
  work_identity: '工作与日常',
  relationship_vision: '理想关系',
  conflict_approach: '处理矛盾',
  lifestyle_values: '生活方式与价值观',
  family_timeline: '家庭与婚姻期待',
  self_awareness: '自我认识',
}

// Nudge chip text for each missing topic
const NUDGE_CHIP_MAP: Record<string, string> = {
  work_identity: '我想讲讲最近普通的一天',
  relationship_vision: '我想说说我需要怎样的相处',
  conflict_approach: '我想讲一次我怎么把话说开',
  lifestyle_values: '我想讲一段对我重要的经历',
  family_timeline: '我想说说我对家的期待',
  self_awareness: '我想用一件小事说说我平时怎么表达',
}

function dimsFromCovered(covered: string[]) {
  const set = new Set(covered)
  return ALL_TOPICS.map((key) => ({
    key,
    label: TOPIC_LABELS[key],
    covered: set.has(key),
  }))
}

Page({
  data: {
    messages: [
      {
        id: 0,
        from: 'ai' as const,
        text: '你好，最近过得怎么样？',
      },
    ] as Message[],
    draft: '',
    isStreaming: false,
    sessionLoading: true,
    sessionId: null as string | null,
    canExtract: false,
    progressPercent: 0,
    detailDone: 0,
    detailTotal: 24,
    extractLabel: '再聊几轮后可生成画像（细节 0/24）',
    messageCount: 0,
    extracting: false,
    extractionStage: 'collecting' as 'collecting' | 'extracting' | 'preparing',
    extractionError: '',
    userId: 101,
    // Streaming cursor visibility (toggled by blink interval)
    cursorVisible: true,
    // Nudge chips (max 2 uncovered topics shown after AI reply)
    nudgeChips: [] as string[],
    coveredTopics: [] as string[],
    dimensions: dimsFromCovered([]),
    coverageTip: '',
    // Voice recording state
    isRecording: false,
    isTranscribing: false,
    voiceLiveCaption: '',
    assistantLine: '',
    immersive: false,
    voicePhase: 'idle' as 'idle' | 'listening' | 'replying',
    voiceBargeArmed: false,
    viewerGender: null as string | null,
    // scroll-into-view anchor (toggled to force re-scroll after each setData)
    scrollAnchor: '',
  },

  // Cancel function for the current onboard-chat stream
  _streamCancel: null as null | (() => void),
  // ID of the AI message bubble being streamed into
  _streamingMsgId: null as number | null,
  // Cursor blink interval handle
  _cursorInterval: null as ReturnType<typeof setInterval> | null,
  // Voice recorder (WechatSI chunked → bubble; RecorderManager fallback)
  _voiceRecorder: null as VoiceRecorder | null,
  _voiceBubbleId: null as number | null,
  _immersive: false,
  _pauseTimer: null as ReturnType<typeof setTimeout> | null,
  _replySpeaker: null as null | ReturnType<typeof createReplySpeaker>,
  _bargeMonitor: null as BargeInMonitor | null,
  _extractionTimers: [] as ReturnType<typeof setTimeout>[],
  _coverageTipTimer: null as ReturnType<typeof setTimeout> | null,
  _skipCoverageTip: true,

  onLoad() {
    this.setData({ userId: store.get('currentUserId') })
    this._ensureVoiceRecorder()
    this._startSession()
    const uid = store.get('currentUserId') as number
    if (uid) {
      getUser(uid)
        .then((u) => this.setData({ viewerGender: u.gender ?? null }))
        .catch(() => { /* ignore */ })
    }
  },

  onShow() {
    const uid = store.get('currentUserId') as number
    if (uid !== this.data.userId) {
      this.setData({ userId: uid })
      this._startSession()
    }
  },

  onUnload() {
    this._immersive = false
    this._clearPauseTimer()
    this._stopReplyAudio()
    this._stopBargeMonitor()
    this._abortStream()
    this._stopCursor()
    this._clearExtractionTimers()
    try { this._voiceRecorder?.cancel() } catch { /* ignore */ }
  },

  // ── Session initialisation ─────────────────────────────────────────────────

  _startSession() {
    this._abortStream()
    const fallbackMsg: Message = {
      id: 0,
      from: 'ai',
      text: '你好，很高兴认识你。我们先从一件简单的事聊起。之后你可以讲讲经历、你需要什么、你平时怎么说话，我也会直接问几个问题把档案补齐。你最近过得怎么样？',
    }
    this.setData({
      messages: [fallbackMsg],
      draft: '',
      isStreaming: false,
      sessionLoading: true,
      sessionId: null,
      canExtract: false,
      messageCount: 0,
      extracting: false,
      extractionStage: 'collecting',
      extractionError: '',
      nudgeChips: [],
      coveredTopics: [],
      dimensions: dimsFromCovered([]),
    })

    getOnboardSession()
      .then((info) => {
        this.setData({
          sessionId: info.session_id,
          messageCount: info.message_count,
          sessionLoading: false,
          coveredTopics: info.covered_topics ?? [],
        })
        this._skipCoverageTip = true
        this._updateNudgeChips(info.covered_topics ?? [])

        // If backend returned full history (session resume), reconstruct all bubbles
        let nextMessages = this.data.messages
        if (info.history && info.history.length > 0) {
          nextMessages = this._historyToMessages(info.history)
        } else if (info.opening_message && info.opening_message !== fallbackMsg.text) {
          nextMessages = [{ id: Date.now(), from: 'ai', text: info.opening_message }]
        }
        this.data.messages = nextMessages
        this.setData({ messages: nextMessages })
        this._refreshArchiveUi(nextMessages)
        this._scrollToBottom()
      })
      .catch((err) => {
        logger.warn('onboarding', `session init failed: ${String(err)}`)
        // Fallback message is already shown; just clear the loading state
        this.setData({ sessionLoading: false })
        this._scrollToBottom()
      })
  },

  _refreshArchiveUi(messages: Message[] = this.data.messages) {
    const mapped = messages.map((message) => ({
      from: message.from,
      text: message.text,
      streaming: message.streaming,
    }))
    const depth = archiveDepthFromMessages(mapped)
    const covered = inferCoveredFromMessages(mapped)
    const users = countUserArchiveMessages(mapped)
    const canExtract = archiveCanExtract(covered, users)
    this.setData({
      canExtract,
      progressPercent: depth.percent,
      detailDone: depth.done,
      detailTotal: depth.total,
      extractLabel: archiveExtractButtonLabel(canExtract, depth),
    })
  },

  // ── Nudge chips ───────────────────────────────────────────────────────────

  _updateNudgeChips(coveredTopics: string[]) {
    const missing = ALL_TOPICS.filter((t) => !coveredTopics.includes(t))
    const chips = missing.slice(0, 2).map((t) => NUDGE_CHIP_MAP[t] ?? t)
    if (!this._skipCoverageTip) {
      const oldSet = new Set(this.data.coveredTopics)
      const newly = ALL_TOPICS.find((k) => coveredTopics.includes(k) && !oldSet.has(k))
      if (newly) {
        const label = TOPIC_LABELS[newly] || newly
        this.setData({ coverageTip: `对你的「${label}」了解增加了` })
        if (this._coverageTipTimer) clearTimeout(this._coverageTipTimer)
        this._coverageTipTimer = setTimeout(() => {
          this.setData({ coverageTip: '' })
          this._coverageTipTimer = null
        }, 2600)
      }
    }
    this._skipCoverageTip = false
    this.setData({
      nudgeChips: chips,
      coveredTopics,
      dimensions: dimsFromCovered(coveredTopics),
    })
  },

  onChipTap(e: WechatMiniprogram.TouchEvent) {
    const text = e.currentTarget.dataset['text'] as string
    if (!text) return
    // Clear chips immediately
    this.setData({ nudgeChips: [], draft: '' })
    // Auto-send as user message
    this._sendMessage(text)
  },

  // ── Input ─────────────────────────────────────────────────────────────────

  onDraftInput(e: WechatMiniprogram.Input) {
    this.setData({ draft: e.detail.value })
  },

  onSend() {
    const text = this.data.draft.trim()
    if (!text || this.data.isStreaming || this.data.extracting || this.data.sessionLoading) return
    this.setData({ draft: '' })
    this._sendMessage(text)
  },

  _sendMessage(text: string, opts?: { reuseVoiceBubble?: boolean }) {
    if (!text || this.data.isStreaming || this.data.extracting || this.data.sessionLoading) return

    const bubbleId = opts?.reuseVoiceBubble ? this._voiceBubbleId : null
    this._voiceBubbleId = null
    const userMsgId = bubbleId ?? Date.now()
    const aiMsgId = userMsgId + 1
    this._streamingMsgId = aiMsgId

    const growth = offerFromGrowthText(text)
    if (growth) {
      try {
        wx.setStorageSync('hx_plan_offer_v1', growth)
      } catch {
        /* ignore */
      }
    }
    const prior = this.data.messages.filter((m) => m.id !== userMsgId)

    this._stopReplyAudio()
    const speaker = this._immersive
      ? createReplySpeaker({ voice: speakerForUserGender(this.data.viewerGender) })
      : null
    this._replySpeaker = speaker
    if (this._immersive) this._startBargeMonitor()

    this.setData({
      messages: [
        ...prior,
        { id: userMsgId, from: 'user', text, streaming: false },
        { id: aiMsgId, from: 'ai', text: '', streaming: true },
      ],
      isStreaming: true,
      nudgeChips: [],
      draft: '',
      voiceLiveCaption: '',
      ...(this._immersive
        ? { voicePhase: 'replying' as const, voiceBargeArmed: true }
        : {}),
    })
    this._startCursor()
    this._scrollToBottom()

    // Abort any previous stream
    this._abortStream()

    this._streamCancel = streamOnboardChat(
      text,
      this.data.sessionId,
      // onDelta
      (chunk) => {
        const msgs = this.data.messages.map((m) =>
          m.id === aiMsgId ? { ...m, text: m.text + chunk } : m
        )
        const ai = msgs.find((m) => m.id === aiMsgId)
        this.setData({
          messages: msgs,
          ...(this._immersive ? { assistantLine: ai?.text || '', voicePhase: 'replying' as const } : {}),
        })
        if (speaker) speaker.push(chunk)
        this._scrollToBottom()
      },
      // onMeta
      (meta: OnboardChatMeta) => {
        this.setData({ messageCount: meta.message_count })
        if (Array.isArray(meta.covered_topics)) {
          this._updateNudgeChips(meta.covered_topics)
        }
      },
      // onDone
      () => {
        const msgs = this.data.messages.map((m) =>
          m.id === aiMsgId ? { ...m, streaming: false } : m
        )
        this.data.messages = msgs
        this.setData({ messages: msgs, isStreaming: false })
        this._refreshArchiveUi(msgs)
        this._streamingMsgId = null
        this._streamCancel = null
        this._stopCursor()
        this._scrollToBottom()
        const finishAndListen = async () => {
          if (speaker && this._replySpeaker === speaker) {
            try {
              await speaker.finish()
            } catch {
              /* ignore */
            }
            if (this._replySpeaker === speaker) this._replySpeaker = null
          }
          this._stopBargeMonitor()
          this.setData({ voicePhase: this._immersive ? 'listening' : 'idle' })
          if (this._immersive) this._resumeImmersiveListen()
        }
        void finishAndListen()
      },
      // onError
      (errMsg) => {
        if (speaker && this._replySpeaker === speaker) {
          speaker.cancel()
          this._replySpeaker = null
        }
        this._stopBargeMonitor()
        const msgs = this.data.messages.map((m) =>
          m.id === aiMsgId
            ? { ...m, text: errMsg || '助手暂时不可用，请稍后再试', streaming: false }
            : m
        )
        this.setData({
          messages: msgs,
          isStreaming: false,
          voicePhase: this._immersive ? 'listening' : 'idle',
          voiceBargeArmed: false,
        })
        this._streamingMsgId = null
        this._streamCancel = null
        this._stopCursor()
        this._scrollToBottom()
        if (this._immersive) this._resumeImmersiveListen()
      },
    )
  },

  _upsertVoiceBubble(text: string, opts?: { streaming?: boolean }) {
    const show = (text || '').trim() || '正在聆听…'
    const streaming = opts?.streaming !== false
    const list = [...this.data.messages]
    const id = this._voiceBubbleId
    if (id != null) {
      const idx = list.findIndex((m) => m.id === id)
      if (idx >= 0) {
        list[idx] = { ...list[idx], text: show, streaming }
        this.setData({ messages: list, voiceLiveCaption: show })
        this._scrollToBottom()
        return
      }
    }
    const newId = Date.now()
    this._voiceBubbleId = newId
    list.push({ id: newId, from: 'user', text: show, streaming })
    this.setData({ messages: list, voiceLiveCaption: show })
    this._scrollToBottom()
  },

  _dropEmptyVoiceBubble() {
    const id = this._voiceBubbleId
    if (id == null) return
    const list = [...this.data.messages]
    const idx = list.findIndex((m) => m.id === id)
    if (idx < 0) return
    const cur = list[idx]
    if (
      cur.from === 'user' &&
      cur.streaming &&
      (!cur.text.trim() || cur.text === '正在聆听…')
    ) {
      list.splice(idx, 1)
      this._voiceBubbleId = null
      this.setData({ messages: list })
    }
  },

  // ── Voice input ───────────────────────────────────────────────────────────

  _ensureVoiceRecorder() {
    if (this._voiceRecorder) return this._voiceRecorder
    this._voiceRecorder = createVoiceRecorder({
      onStart: () => {
        this.setData({ isRecording: true, voiceLiveCaption: '正在聆听…', voicePhase: 'listening' })
        if (!this._immersive) this._upsertVoiceBubble('正在聆听…', { streaming: true })
      },
      onInterim: (text) => {
        const show = text || '正在聆听…'
        this.setData({ isRecording: true, voiceLiveCaption: show, voicePhase: 'listening' })
        if (!this._immersive) this._upsertVoiceBubble(show, { streaming: true })
        this._armPauseSend(show)
      },
      onTranscript: (text) => {
        if (!this._immersive) return
        this._clearPauseTimer()
        this.setData({ isRecording: false, isTranscribing: false, voiceLiveCaption: text, voicePhase: 'replying' })
        this._sendMessage(text, { reuseVoiceBubble: !this._immersive })
      },
      onError: () => {
        this._clearPauseTimer()
        this._dropEmptyVoiceBubble()
        this.setData({ isRecording: false, isTranscribing: false, voiceLiveCaption: '', voicePhase: this._immersive ? 'listening' : 'idle' })
      },
    })
    return this._voiceRecorder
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
        if (!this.data.isStreaming && !this._replySpeaker) return
        this._abortStream()
        this._stopReplyAudio()
        this._stopBargeMonitor()
        this.data.isStreaming = false
        this.setData({ isStreaming: false, voicePhase: 'listening', voiceBargeArmed: false })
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
      if (!this._immersive || !this._voiceRecorder?.isRecording()) return
      this.setData({ voicePhase: 'replying' })
      this._voiceRecorder.stop()
    }, 450)
  },

  _resumeImmersiveListen() {
    if (!this._immersive || this.data.isStreaming || this.data.extracting) return
    this._stopBargeMonitor()
    const recorder = this._ensureVoiceRecorder()
    if (recorder.isRecording()) return
    this.setData({
      voicePhase: 'listening',
      isRecording: true,
      voiceLiveCaption: '正在聆听…',
      assistantLine: '',
      voiceBargeArmed: false,
    })
    recorder.start()
  },

  onVoiceTap() {
    if (this.data.extracting || this.data.sessionLoading) return
    if (!this._immersive) {
      this._immersive = true
      this.setData({ immersive: true, voicePhase: 'listening', voiceLiveCaption: '正在聆听…' })
      this._ensureVoiceRecorder().start()
      return
    }
    if (this.data.isStreaming || this._replySpeaker) {
      this._abortStream()
      this._stopReplyAudio()
      this._stopBargeMonitor()
      this.data.isStreaming = false
      this.setData({ isStreaming: false, voicePhase: 'listening', voiceBargeArmed: false })
      this._resumeImmersiveListen()
      return
    }
    const recorder = this._ensureVoiceRecorder()
    if (this.data.isRecording || recorder.isRecording()) {
      this._clearPauseTimer()
      this.setData({ voicePhase: 'replying' })
      recorder.stop()
      return
    }
    this._resumeImmersiveListen()
  },

  closeImmersive() {
    this._immersive = false
    this._clearPauseTimer()
    this._abortStream()
    this._stopReplyAudio()
    this._stopBargeMonitor()
    try { this._voiceRecorder?.cancel() } catch { /* ignore */ }
    this._dropEmptyVoiceBubble()
    this.setData({
      immersive: false,
      isRecording: false,
      voiceLiveCaption: '',
      voicePhase: 'idle',
      voiceBargeArmed: false,
    })
  },

  // ── Extraction ────────────────────────────────────────────────────────────

  onExtract() {
    if (!this.data.canExtract || this.data.extracting || this.data.isStreaming) return
    this._clearExtractionTimers()
    this.setData({ extracting: true, extractionStage: 'collecting', extractionError: '' })
    this._extractionTimers.push(setTimeout(() => this.setData({ extractionStage: 'extracting' }), 2500))
    this._extractionTimers.push(setTimeout(() => this.setData({ extractionStage: 'preparing' }), 5000))

    // Backend will use Redis session history; placeholder string satisfies schema
    onboardUser('（使用对话记录提炼）')
      .then(() => {
        showSuccess('性格特质提取成功 ✨')
        wx.navigateTo({ url: '/pages/onboarding-review/onboarding-review' })
      })
      .catch((err) => {
        logger.error('onboarding', `extract failed: ${String(err)}`)
        const message = this._friendlyExtractionError(err as Error)
        this.setData({ extractionError: message })
        showError(message)
      })
      .finally(() => {
        this.setData({ extracting: false })
        this._clearExtractionTimers()
      })
  },

  onSkip() {
    wx.navigateBack({ delta: 1 })
  },

  // ── Helpers ───────────────────────────────────────────────────────────────

  _abortStream() {
    if (this._streamCancel) {
      try { this._streamCancel() } catch { /* ignore */ }
      this._streamCancel = null
    }
    this._stopCursor()
  },

  _startCursor() {
    this._stopCursor()
    this._cursorInterval = setInterval(() => {
      this.setData({ cursorVisible: !this.data.cursorVisible })
    }, 450)
  },

  _stopCursor() {
    if (this._cursorInterval !== null) {
      clearInterval(this._cursorInterval)
      this._cursorInterval = null
    }
    this.setData({ cursorVisible: true })
  },

  _clearExtractionTimers() {
    this._extractionTimers.forEach((timer) => clearTimeout(timer))
    this._extractionTimers = []
  },

  _scrollToBottom() {
    // Toggle scrollAnchor between '' and 'msg-bottom' so the scroll-view
    // re-evaluates scroll-into-view every time we want to scroll down.
    // wx.pageScrollTo() doesn't work inside a <scroll-view>.
    setTimeout(() => {
      const current = this.data.scrollAnchor
      // If already 'msg-bottom', briefly clear it first so the binding fires again
      if (current === 'msg-bottom') {
        this.setData({ scrollAnchor: '' }, () => {
          this.setData({ scrollAnchor: 'msg-bottom' })
        })
      } else {
        this.setData({ scrollAnchor: 'msg-bottom' })
      }
    }, 80)
  },

  // Convert backend history array (role/content pairs) to frontend Message objects.
  // Each item gets a stable id derived from its index so wx:key works correctly.
  _historyToMessages(history: OnboardSessionHistoryItem[]): Message[] {
    return history.map((item, idx) => ({
      id: idx + 1,
      from: item.role === 'assistant' ? ('ai' as const) : ('user' as const),
      text: item.content,
      streaming: false,
    }))
  },

  _friendlyExtractionError(error: Error): string {
    if (error instanceof ApiError) {
      if (error.code === 'USER_ONBOARD_AI_UNAVAILABLE') {
        return '助手现在有点忙，特质提炼还没完成。你可以稍等几秒再试。'
      }
      if (error.code === 'USER_ONBOARD_VALIDATION_FAILED') {
        return '现在的信息还不够完整，再多聊一点，我们才能更准确地提炼你的特质。'
      }
      if (error.code === 'ONBOARD_SESSION_UNAVAILABLE') {
        return '当前对话还没准备好，请退出后重新进入或稍后再试。'
      }
    }
    return error.message || '提取失败，请重试'
  },
})
