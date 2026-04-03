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
//   • Voice input: real wx.getRecorderManager, uploads to /api/v1/ai/speech-to-text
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

interface Message {
  id: number
  from: 'ai' | 'user'
  text: string
  streaming?: boolean
}

// All 8 onboarding topics — must match backend covered_topics keys
const ALL_TOPICS = [
  'personality',
  'values',
  'lifestyle',
  'relationship_goals',
  'communication',
  'family',
  'career',
  'hobbies',
]

// Nudge chip text for each missing topic
const NUDGE_CHIP_MAP: Record<string, string> = {
  personality: '聊聊我的性格特点',
  values: '分享我的价值观',
  lifestyle: '说说我的生活方式',
  relationship_goals: '聊聊我对感情的期待',
  communication: '说说我的沟通风格',
  family: '聊聊家庭和成长背景',
  career: '分享我的职业规划',
  hobbies: '说说我的兴趣爱好',
}

Page({
  data: {
    messages: [
      {
        id: 0,
        from: 'ai' as const,
        text: '你好！很高兴认识你，随便聊聊就好 — 你可以和我说说你自己，或者你在感情上的想法。',
      },
    ] as Message[],
    draft: '',
    isStreaming: false,
    sessionLoading: true,
    sessionId: null as string | null,
    canExtract: false,
    messageCount: 0,
    extracting: false,
    userId: 101,
    // Streaming cursor visibility (toggled by blink interval)
    cursorVisible: true,
    // Nudge chips (max 2 uncovered topics shown after AI reply)
    nudgeChips: [] as string[],
    coveredTopics: [] as string[],
    // Voice recording state
    isRecording: false,
    isTranscribing: false,
    // scroll-into-view anchor (toggled to force re-scroll after each setData)
    scrollAnchor: '',
  },

  // Active wx.request task for the current stream (used to abort on user switch)
  _streamTask: null as WechatMiniprogram.RequestTask | null,
  // ID of the AI message bubble being streamed into
  _streamingMsgId: null as number | null,
  // Cursor blink interval handle
  _cursorInterval: null as ReturnType<typeof setInterval> | null,
  // Voice recorder manager
  _recorderManager: null as WechatMiniprogram.RecorderManager | null,
  // Temp file path from voice recording
  _voiceTempFilePath: null as string | null,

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
    // Stop any ongoing recording
    try { this._recorderManager?.stop() } catch { /* ignore */ }
  },

  // ── Session initialisation ─────────────────────────────────────────────────

  _startSession() {
    this._abortStream()
    const fallbackMsg: Message = {
      id: 0,
      from: 'ai',
      text: '你好！很高兴认识你，随便聊聊就好 — 你可以和我说说你自己，或者你在感情上的想法。',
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
      nudgeChips: [],
      coveredTopics: [],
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
    this.setData({ nudgeChips: chips, coveredTopics })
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

    this._streamTask = streamOnboardChat(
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
        this._streamTask = null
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
        this._streamTask = null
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
      const filePath = res.tempFilePath
      if (!filePath) {
        this.setData({ isRecording: false })
        return
      }
      this._voiceTempFilePath = filePath
      this._transcribeVoice(filePath)
    })

    rm.onError((err) => {
      logger.warn('onboarding', `recorder error: ${String(err)}`)
      this.setData({ isRecording: false })
      showError('录音失败，请重试')
    })
  },

  onVoiceStart() {
    if (this.data.isStreaming || this.data.extracting || this.data.sessionLoading) return
    wx.authorize({ scope: 'scope.record' })
      .catch(() => {/* already authorized or will prompt */})
      .finally(() => {
        this._recorderManager?.start({
          duration: 60000,
          sampleRate: 16000,
          numberOfChannels: 1,
          encodeBitRate: 48000,
          format: 'mp3',
        })
        this.setData({ isRecording: true })
      })
  },

  onVoiceEnd() {
    if (!this.data.isRecording) return
    this._recorderManager?.stop()
    this.setData({ isRecording: false })
  },

  onVoiceCancel() {
    if (!this.data.isRecording) return
    this._recorderManager?.stop()
    this._voiceTempFilePath = null
    this.setData({ isRecording: false })
  },

  _transcribeVoice(filePath: string) {
    this.setData({ isTranscribing: true })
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
          const data = JSON.parse(res.data) as { text?: string; error?: string }
          if (data.text) {
            this.setData({ draft: data.text })
          } else {
            showError(data.error || '语音识别失败，请重试')
          }
        } catch {
          showError('语音识别失败，请重试')
        }
      },
      fail: () => {
        showError('语音识别失败，请检查网络')
      },
      complete: () => {
        this.setData({ isTranscribing: false })
      },
    })
  },

  // ── Extraction ────────────────────────────────────────────────────────────

  onExtract() {
    if (!this.data.canExtract || this.data.extracting || this.data.isStreaming) return
    this.setData({ extracting: true })

    // Backend will use Redis session history; placeholder string satisfies schema
    onboardUser('（使用对话记录提炼）')
      .then(() => {
        showSuccess('性格特质提取成功 ✨')
        wx.navigateTo({ url: '/pages/onboarding-review/onboarding-review' })
      })
      .catch((err) => {
        logger.error('onboarding', `extract failed: ${String(err)}`)
        if (err instanceof ApiError && err.code === 'USER_ONBOARD_AI_UNAVAILABLE') {
          showError('AI 正在忙，请稍后再试')
        } else {
          showError((err as Error).message || '提取失败，请重试')
        }
      })
      .finally(() => {
        this.setData({ extracting: false })
      })
  },

  onSkip() {
    wx.navigateBack({ delta: 1 })
  },

  // ── Helpers ───────────────────────────────────────────────────────────────

  _abortStream() {
    if (this._streamTask) {
      try { this._streamTask.abort() } catch { /* ignore */ }
      this._streamTask = null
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
})
