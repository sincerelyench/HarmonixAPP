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
//   • Voice input: WechatSI live caption when available; else RecorderManager + /ai/speech-to-text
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
import { ApiError, API_BASE_URL } from '../../api/client'
import { showError, showSuccess } from '../../utils/toast'
import { logger } from '../../utils/logger'
import { normalizeAsrTranscript } from '../../utils/asrText'
import {
  isLiveSpeechAvailable,
  startLiveSpeech,
  stopLiveSpeech,
} from '../../utils/liveSpeech'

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

const TOPIC_LABELS: Record<string, string> = {
  work_identity: '工作身份',
  relationship_vision: '关系愿景',
  conflict_approach: '冲突处理',
  lifestyle_values: '生活价值观',
  family_timeline: '家庭时间线',
  self_awareness: '自我觉察',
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
        text: '你好！很高兴认识你。接下来我会围绕工作身份、关系愿景、冲突处理、生活价值观、家庭时间线、自我觉察六个方面了解你——每次只聊一点，不用着急。',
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
    // Voice recording state
    isRecording: false,
    isTranscribing: false,
    voiceLiveCaption: '',
    // scroll-into-view anchor (toggled to force re-scroll after each setData)
    scrollAnchor: '',
  },

  // Cancel function for the current onboard-chat stream
  _streamCancel: null as null | (() => void),
  // ID of the AI message bubble being streamed into
  _streamingMsgId: null as number | null,
  // Cursor blink interval handle
  _cursorInterval: null as ReturnType<typeof setInterval> | null,
  // Voice recorder manager
  _recorderManager: null as WechatMiniprogram.RecorderManager | null,
  // Temp file path from voice recording
  _voiceTempFilePath: null as string | null,
  _usingLiveSpeech: false,
  _liveSpeechCancelled: false,
  _extractionTimers: [] as ReturnType<typeof setTimeout>[],
  _coverageTipTimer: null as ReturnType<typeof setTimeout> | null,
  _skipCoverageTip: true,

  onLoad() {
    this.setData({ userId: store.get('currentUserId') })
    this._initRecorder()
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
    this._usingLiveSpeech = false
    try { stopLiveSpeech() } catch { /* ignore */ }
    try { this._recorderManager?.stop() } catch { /* ignore */ }
  },

  // ── Session initialisation ─────────────────────────────────────────────────

  _startSession() {
    this._abortStream()
    const fallbackMsg: Message = {
      id: 0,
      from: 'ai',
      text: '你好！很高兴认识你。接下来我会围绕工作身份、关系愿景、冲突处理、生活价值观、家庭时间线、自我觉察六个方面了解你——每次只聊一点，不用着急。',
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
    this.setData({ draft: '' })
    this._sendMessage(text)
  },

  _sendMessage(text: string) {
    if (!text || this.data.isStreaming || this.data.extracting || this.data.sessionLoading) return

    const userMsgId = Date.now()
    const aiMsgId = userMsgId + 1
    this._streamingMsgId = aiMsgId

    this.setData({
      messages: [
        ...this.data.messages,
        { id: userMsgId, from: 'user', text },
        { id: aiMsgId, from: 'ai', text: '', streaming: true },
      ],
      isStreaming: true,
      nudgeChips: [],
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
      },
      // onError
      (errMsg) => {
        const msgs = this.data.messages.map((m) =>
          m.id === aiMsgId
            ? { ...m, text: errMsg || 'AI 暂时不可用，请稍后再试', streaming: false }
            : m
        )
        this.setData({ messages: msgs, isStreaming: false })
        this._streamingMsgId = null
        this._streamCancel = null
        this._stopCursor()
        this._scrollToBottom()
      },
    )
  },

  // ── Voice input ───────────────────────────────────────────────────────────

  _initRecorder() {
    const rm = wx.getRecorderManager()
    this._recorderManager = rm

    rm.onStop((res) => {
      if (this._usingLiveSpeech) return
      const filePath = res.tempFilePath
      if (!filePath) {
        this.setData({ isRecording: false, voiceLiveCaption: '' })
        return
      }
      this._voiceTempFilePath = filePath
      this._transcribeVoice(filePath)
    })

    rm.onError((err) => {
      if (this._usingLiveSpeech) return
      logger.warn('onboarding', `recorder error: ${String(err)}`)
      this.setData({ isRecording: false, voiceLiveCaption: '' })
      showError('录音失败，请重试')
    })
  },

  _startLiveOrRecorder() {
    this._liveSpeechCancelled = false
    this.setData({ isRecording: true, voiceLiveCaption: '正在聆听…' })
    if (
      isLiveSpeechAvailable() &&
      startLiveSpeech(
        {
          onInterim: (text) => {
            if (!this.data.isRecording || this._liveSpeechCancelled) return
            this.setData({ voiceLiveCaption: text })
          },
          onFinal: (res) => {
            if (this._liveSpeechCancelled) {
              this._usingLiveSpeech = false
              this.setData({ isRecording: false, voiceLiveCaption: '' })
              return
            }
            this._usingLiveSpeech = false
            this.setData({ isRecording: false })
            const text = normalizeAsrTranscript(res.text || '')
            if (text) {
              this.setData({ draft: text, voiceLiveCaption: '' })
              showSuccess('已转成文字，确认后发送')
              return
            }
            if (res.tempFilePath) {
              this._transcribeVoice(res.tempFilePath)
              return
            }
            this.setData({ voiceLiveCaption: '' })
            showError('没有识别到内容，请再说一次')
          },
          onError: (msg) => {
            this._usingLiveSpeech = false
            this.setData({ isRecording: false, voiceLiveCaption: '' })
            showError(msg || '语音识别失败')
          },
        },
        { duration: 60000 },
      )
    ) {
      this._usingLiveSpeech = true
      return
    }
    this._usingLiveSpeech = false
    this._recorderManager?.start({
      duration: 60000,
      sampleRate: 16000,
      numberOfChannels: 1,
      encodeBitRate: 48000,
      format: 'mp3',
    })
  },

  onVoiceStart() {
    if (this.data.isStreaming || this.data.extracting || this.data.sessionLoading) return
    wx.authorize({
      scope: 'scope.record',
      success: () => this._startLiveOrRecorder(),
      fail: () => this._startLiveOrRecorder(),
    })
  },

  onVoiceEnd() {
    if (!this.data.isRecording) return
    if (this._usingLiveSpeech) {
      stopLiveSpeech()
      return
    }
    this._recorderManager?.stop()
    this.setData({ isRecording: false })
  },

  onVoiceCancel() {
    if (!this.data.isRecording) return
    if (this._usingLiveSpeech) {
      this._liveSpeechCancelled = true
      stopLiveSpeech()
      this._usingLiveSpeech = false
      this.setData({ isRecording: false, voiceLiveCaption: '' })
      return
    }
    this._recorderManager?.stop()
    this._voiceTempFilePath = null
    this.setData({ isRecording: false, voiceLiveCaption: '' })
  },

  _transcribeVoice(filePath: string) {
    this.setData({ isTranscribing: true, voiceLiveCaption: '正在识别…' })
    const token = store.get('token') as string | null
    wx.uploadFile({
      url: `${API_BASE_URL}/ai/speech-to-text`,
      filePath,
      name: 'file',
      header: {
        Authorization: token ? `Bearer ${token}` : '',
      },
      success: (res) => {
        try {
          if (res.statusCode === 401) {
            showError('登录状态失效，请重新进入小程序')
            return
          }
          if (res.statusCode === 503) {
            showError('语音识别暂时不可用，请改用文字')
            return
          }
          if (res.statusCode < 200 || res.statusCode >= 300) {
            showError(`语音识别失败 (${res.statusCode})`)
            return
          }
          const data = JSON.parse(res.data) as { text?: string; error?: string }
          if (data.text) {
            this.setData({ draft: normalizeAsrTranscript(data.text) })
            showSuccess('已转成文字，确认后发送')
          } else {
            showError(data.error || '没有识别到内容，请再说一次')
          }
        } catch {
          showError('识别结果解析失败')
        }
      },
      fail: (err) => {
        showError(err.errMsg || '上传失败')
      },
      complete: () => {
        this.setData({ isTranscribing: false, voiceLiveCaption: '' })
      },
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
        return 'AI 现在有点忙，特质提炼还没完成。你可以稍等几秒再试。'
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
