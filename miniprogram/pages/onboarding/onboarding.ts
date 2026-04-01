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
//
// LLM boundary preserved: no scoring/ranking logic here.

import { store } from '../../store/store'
import {
  onboardUser,
  getOnboardSession,
  streamOnboardChat,
  type OnboardChatMeta,
} from '../../api/user'
import { ApiError } from '../../api/client'
import { showError, showSuccess } from '../../utils/toast'
import { logger } from '../../utils/logger'

interface Message {
  id: number
  from: 'ai' | 'user'
  text: string
  streaming?: boolean
}

Page({
  data: {
    messages: [] as Message[],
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
  },

  // Active wx.request task for the current stream (used to abort on user switch)
  _streamTask: null as WechatMiniprogram.RequestTask | null,
  // ID of the AI message bubble being streamed into
  _streamingMsgId: null as number | null,
  // Cursor blink interval handle
  _cursorInterval: null as ReturnType<typeof setInterval> | null,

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
  },

  // ── Session initialisation ─────────────────────────────────────────────────

  _startSession() {
    this._abortStream()
    this.setData({
      messages: [],
      draft: '',
      isStreaming: false,
      sessionLoading: true,
      sessionId: null,
      canExtract: false,
      messageCount: 0,
      extracting: false,
    })

    getOnboardSession()
      .then((info) => {
        this.setData({
          sessionId: info.session_id,
          canExtract: info.can_extract,
          messageCount: info.message_count,
          sessionLoading: false,
        })
        if (info.opening_message) {
          this.setData({
            messages: [{ id: Date.now(), from: 'ai', text: info.opening_message }],
          })
        }
        this._scrollToBottom()
      })
      .catch((err) => {
        logger.warn('onboarding', `session init failed: ${String(err)}`)
        // Graceful static fallback — does not block flow
        this.setData({
          sessionLoading: false,
          messages: [
            {
              id: Date.now(),
              from: 'ai',
              text: '你好！很高兴认识你，随便聊聊就好 — 你可以和我说说你自己，或者你在感情上的想法。',
            },
          ],
        })
        this._scrollToBottom()
      })
  },

  // ── Input ─────────────────────────────────────────────────────────────────

  onDraftInput(e: WechatMiniprogram.Input) {
    this.setData({ draft: e.detail.value })
  },

  onSend() {
    const text = this.data.draft.trim()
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
      draft: '',
      isStreaming: true,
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
    // Short delay to let setData render first
    setTimeout(() => {
      wx.pageScrollTo({ scrollTop: 99999, duration: 150 })
    }, 80)
  },
})
