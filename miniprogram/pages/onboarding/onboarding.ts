// pages/onboarding/onboarding.ts
//
// Counsellor-paced onboarding — mirrors frontend/src/pages/Onboarding.tsx.
//
// Architecture:
//   • onLoad / onShow: GET /user/onboard-session → personalised opening (LLM)
//   • Each user message: POST /user/onboard-chat → SSE stream via enableChunked
//   • Topic tracking & canExtract gate: driven by backend meta events
//   • Extract button: calls existing POST /user/onboard (backend uses Redis session history)
//   • Session persisted in Redis (24h); resumable on page re-load
//   • Nudge chips: computed from covered_topics gap; max 2 shown after AI reply
//   • Input is text, or 对话: one spoken turn, then the assistant answers aloud.
//
// LLM boundary preserved: no scoring/ranking logic here.

import { store } from '../../store/store'
import {
  onboardUser,
  getOnboardSession,
  streamOnboardChat,
  type OnboardChatMeta,
  type OnboardSessionHistoryItem,
} from '../../api/user'
import { ApiError } from '../../api/client'
import { showError, showSuccess } from '../../utils/toast'
import { logger } from '../../utils/logger'
import { speechToTextFromFile } from '../../api/ai'
import { normalizeAsrTranscript } from '../../utils/asrText'
import { recordOneTake } from '../../utils/talkRecorder'
import { playReply, stopSpeaking } from '../../utils/speak'
import { speakerForUserGender } from '../../utils/ttsSpeaker'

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
  work_identity: '我最近的工作和生活节奏',
  relationship_vision: '我期待怎样的亲密关系',
  conflict_approach: '我遇到分歧时怎么处理',
  lifestyle_values: '我的生活方式和核心价值观',
  family_timeline: '我对婚姻和家庭的时间期待',
  self_awareness: '我对自己性格的认识',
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
        text: '你好！很高兴认识你。接下来我会围绕工作与日常、理想关系、处理矛盾、生活方式与价值观、家庭与婚姻期待、自我认识六个方面了解你——每次只聊一点，不用着急。',
      },
    ] as Message[],
    draft: '',
    isStreaming: false,
    sessionLoading: true,
    sessionId: null as string | null,
    canExtract: false,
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
    inputKind: 'text' as 'text' | 'talk',
    talkPhase: 'idle' as 'idle' | 'listening' | 'thinking' | 'speaking',
    // scroll-into-view anchor (toggled to force re-scroll after each setData)
    scrollAnchor: '',
  },

  // Cancel function for the current onboard-chat stream
  _streamCancel: null as null | (() => void),
  // ID of the AI message bubble being streamed into
  _streamingMsgId: null as number | null,
  // Cursor blink interval handle
  _cursorInterval: null as ReturnType<typeof setInterval> | null,
  _talkTake: null as ReturnType<typeof recordOneTake> | null,
  _speakReply: false,
  _extractionTimers: [] as ReturnType<typeof setTimeout>[],
  _coverageTipTimer: null as ReturnType<typeof setTimeout> | null,
  _skipCoverageTip: true,

  onLoad() {
    this.setData({ userId: store.get('currentUserId') })
    this._startSession()
  },

  onShow() {
    const uid = store.get('currentUserId') as number
    if (uid !== this.data.userId) {
      this.setData({ userId: uid })
      this._startSession()
    }
  },

  onUnload() {
    this._abortStream()
    this._stopCursor()
    this._clearExtractionTimers()
    try { this._talkTake?.cancel() } catch { /* ignore */ }
    stopSpeaking()
  },

  // ── Session initialisation ─────────────────────────────────────────────────

  _startSession() {
    this._abortStream()
    const fallbackMsg: Message = {
      id: 0,
      from: 'ai',
      text: '你好！很高兴认识你。接下来我会围绕工作与日常、理想关系、处理矛盾、生活方式与价值观、家庭与婚姻期待、自我认识六个方面了解你——每次只聊一点，不用着急。',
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
          canExtract: info.can_extract,
          messageCount: info.message_count,
          sessionLoading: false,
          coveredTopics: info.covered_topics ?? [],
        })
        this._skipCoverageTip = true
        this._updateNudgeChips(info.covered_topics ?? [])

        // If backend returned full history (session resume), reconstruct all bubbles
        if (info.history && info.history.length > 0) {
          const restored = this._historyToMessages(info.history)
          this.setData({ messages: restored })
        } else if (info.opening_message && info.opening_message !== fallbackMsg.text) {
          // Brand-new session with a personalised opening
          this.setData({
            messages: [{ id: Date.now(), from: 'ai', text: info.opening_message }],
          })
        }
        this._scrollToBottom()
      })
      .catch((err) => {
        logger.warn('onboarding', `session init failed: ${String(err)}`)
        // Fallback message is already shown; just clear the loading state
        this.setData({ sessionLoading: false })
        this._scrollToBottom()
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
    this._speakReply = false
    stopSpeaking()
    this.setData({ draft: '' })
    this._sendMessage(text)
  },

  onEnterTalk() {
    if (this.data.isStreaming || this.data.extracting) return
    stopSpeaking()
    this.setData({ inputKind: 'talk', talkPhase: 'idle', draft: '' })
  },

  onLeaveTalk() {
    try { this._talkTake?.cancel() } catch { /* ignore */ }
    this._talkTake = null
    stopSpeaking()
    this._speakReply = false
    this.setData({ inputKind: 'text', talkPhase: 'idle' })
  },

  onTalkStart() {
    if (this.data.isStreaming || this.data.extracting || this.data.sessionLoading) return
    if (this.data.talkPhase === 'thinking' || this.data.talkPhase === 'speaking') return
    stopSpeaking()
    const take = recordOneTake()
    this._talkTake = take
    this.setData({ talkPhase: 'listening' })
    try {
      take.start()
    } catch {
      this._talkTake = null
      this.setData({ talkPhase: 'idle' })
      showError('需要麦克风才能对话')
    }
  },

  onTalkEnd() {
    const take = this._talkTake
    if (!take || this.data.talkPhase !== 'listening') return
    this._talkTake = null
    this.setData({ talkPhase: 'thinking' })
    void take.stop().then(async (path) => {
      try {
        const heard = normalizeAsrTranscript(await speechToTextFromFile(path))
        if (!heard) {
          showError('没有听清，再按住说一次')
          this.setData({ talkPhase: 'idle' })
          return
        }
        this._speakReply = true
        this._sendMessage(heard)
      } catch (err) {
        showError(err instanceof Error ? err.message : '没有听清，再按住说一次')
        this.setData({ talkPhase: 'idle' })
      }
    }).catch((err: Error) => {
      showError(err.message || '没有录到声音')
      this.setData({ talkPhase: 'idle' })
    })
  },

  onTalkCancel() {
    try { this._talkTake?.cancel() } catch { /* ignore */ }
    this._talkTake = null
    if (this.data.talkPhase === 'listening') this.setData({ talkPhase: 'idle' })
  },

  _sendMessage(text: string) {
    if (!text || this.data.isStreaming || this.data.extracting || this.data.sessionLoading) return

    const userMsgId = Date.now()
    const aiMsgId = userMsgId + 1
    this._streamingMsgId = aiMsgId

    this.setData({
      messages: [
        ...this.data.messages,
        { id: userMsgId, from: 'user', text, streaming: false },
        { id: aiMsgId, from: 'ai', text: '', streaming: true },
      ],
      isStreaming: true,
      nudgeChips: [],
      draft: '',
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
        this.setData({ messages: msgs })
        this._scrollToBottom()
      },
      // onMeta
      (meta: OnboardChatMeta) => {
        this.setData({
          canExtract: meta.can_extract,
          messageCount: meta.message_count,
        })
        if (Array.isArray(meta.covered_topics)) {
          this._updateNudgeChips(meta.covered_topics)
        }
      },
      // onDone
      () => {
        const msgs = this.data.messages.map((m) =>
          m.id === aiMsgId ? { ...m, streaming: false } : m
        )
        this.setData({ messages: msgs, isStreaming: false })
        this._streamingMsgId = null
        this._streamCancel = null
        this._stopCursor()
        this._scrollToBottom()
        if (this._speakReply && this.data.inputKind === 'talk') {
          const reply = msgs.find((m) => m.id === aiMsgId)?.text || ''
          void this._playAssistant(reply)
        }
      },
      // onError
      (errMsg) => {
        const msgs = this.data.messages.map((m) =>
          m.id === aiMsgId
            ? { ...m, text: errMsg || '助手暂时不可用，请稍后再试', streaming: false }
            : m
        )
        this.setData({
          messages: msgs,
          isStreaming: false,
          talkPhase: this.data.inputKind === 'talk' ? 'idle' : this.data.talkPhase,
        })
        this._streamingMsgId = null
        this._streamCancel = null
        this._stopCursor()
        this._scrollToBottom()
      },
    )
  },

  async _playAssistant(text: string) {
    if (!text.trim()) {
      this.setData({ talkPhase: 'idle' })
      return
    }
    this.setData({ talkPhase: 'speaking' })
    try {
      await playReply(text, speakerForUserGender(null))
    } catch (err) {
      showError(err instanceof Error ? err.message : '这次没能发出声音，文字已经在上面')
    } finally {
      if (this.data.inputKind === 'talk' && this.data.talkPhase === 'speaking') {
        this.setData({ talkPhase: 'idle' })
      }
    }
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
