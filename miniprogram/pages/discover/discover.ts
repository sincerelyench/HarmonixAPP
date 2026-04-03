// pages/discover/discover.ts — P3 rewrite
// New layout: hero greeting + fake input bar (opens chat overlay) + topic cards
// + history panel + quick-jump buttons.
// Old P2 content (daily-question, emotion chips, progress card) removed.

import { store } from '../../store/store'
import { getDiscoverTopics } from '../../api/ai'
import { listCompanionSessions, getCompanionSession, streamCompanionChat } from '../../api/companion'
import { logger } from '../../utils/logger'
import { showError } from '../../utils/toast'
import { getLlmHealth } from '../../api/system'
import { INTRO_STORAGE_KEY } from '../../utils/constants'
import type { DiscoverTopic } from '../../api/ai'
import type { SessionSummary, SessionHistory } from '../../api/companion'

type ChatMessage = { id: number; from: 'ai' | 'user'; text: string; streaming: boolean }

// Fallback topics shown when the API is unavailable
const FALLBACK_TOPICS: DiscoverTopic[] = [
  { id: 'f1', text: '我在感情里最害怕什么？', prompt: '帮我聊聊我在感情里最深的恐惧' },
  { id: 'f2', text: '什么样的相处方式让我最舒服？', prompt: '帮我探索让我感到舒适的相处模式' },
  { id: 'f3', text: '我理想中的另一半是什么样的？', prompt: '帮我梳理我对理想伴侣的真实期待' },
]

function timeGreeting(): string {
  const h = new Date().getHours()
  if (h < 6) return '夜深了，还没睡'
  if (h < 12) return '早上好'
  if (h < 14) return '中午好'
  if (h < 18) return '下午好'
  if (h < 22) return '晚上好'
  return '夜深了'
}

function todayLabel(): string {
  const d = new Date()
  return `${d.getMonth() + 1}/${String(d.getDate()).padStart(2, '0')}`
}

Page({
  data: {
    userId: 0,
    greeting: '',
    todayLabel: '',
    statusBarHeight: 44,   // px — overwritten in onLoad via wx.getWindowInfo()
    navBarHeight: 88,      // px — statusBarHeight + 44 (nav bar row height)

    // AI status
    llmStatus: 'AI检查中' as string,
    llmStatusColor: '#94a3b8',

    // Topics
    topics: [] as DiscoverTopic[],
    topicsLoading: true,

    // Chat overlay state
    chatOpen: false,
    chatMessages: [] as ChatMessage[],
    chatDraft: '',
    chatStreaming: false,
    chatSessionId: null as string | null,
    chatHasHistory: false,
    chatScrollAnchor: '',

    // History panel
    historyOpen: false,
    sessions: [] as SessionSummary[],
    sessionsLoaded: false,
  },

  // AbortController equivalent: we use a flag to ignore in-flight stream callbacks
  _streamAbortId: 0,

  onLoad() {
    const info = wx.getWindowInfo()
    const sbh = info.statusBarHeight ?? 44
    this.setData({
      userId: store.get('currentUserId'),
      greeting: timeGreeting(),
      todayLabel: todayLabel(),
      statusBarHeight: sbh,
      navBarHeight: sbh + 44,
    })
    this._checkOnboardingGate()
  },

  onShow() {
    this.setData({ userId: store.get('currentUserId') })
    const tabBar = this.getTabBar() as unknown as { init: (i: number) => void }
    tabBar?.init?.(0)
  },

  _checkOnboardingGate() {
    // P3 IntroGate: if harmonix_intro_seen is absent, navigate to /intro (forced, no skip).
    // Must use wx.reLaunch — wx.redirectTo is forbidden on tabBar pages and silently fails.
    const seen = wx.getStorageSync(INTRO_STORAGE_KEY) as string
    if (!seen) {
      logger.info('discover', 'intro not seen, redirecting to /intro')
      wx.reLaunch({ url: '/pages/intro/intro' })
      return
    }
    // Already seen intro — load page content
    this._loadDiscoverContent()
  },

  _loadDiscoverContent() {
    this._checkLlmHealth()
    this._loadTopics()
  },

  _checkLlmHealth() {
    getLlmHealth()
      .then((h) => {
        let label: string
        let color: string
        if (h.responses_api.ok) {
          label = 'AI可用'; color = '#16a34a'
        } else if (h.chat_completions.ok) {
          label = 'AI兼容模式'; color = '#f59e0b'
        } else {
          label = 'AI不可用'; color = '#ef4444'
        }
        this.setData({ llmStatus: label, llmStatusColor: color })
      })
      .catch(() => {
        this.setData({ llmStatus: 'AI不可用', llmStatusColor: '#ef4444' })
      })
  },

  _loadTopics() {
    this.setData({ topicsLoading: true })
    getDiscoverTopics()
      .then((resp) => {
        const topics = (resp.topics && resp.topics.length > 0) ? resp.topics : FALLBACK_TOPICS
        this.setData({ topics, topicsLoading: false })
      })
      .catch((err) => {
        logger.warn('discover', `topics load failed: ${String(err)}`)
        // Always show fallback so the card is never empty
        this.setData({ topics: FALLBACK_TOPICS, topicsLoading: false })
      })
  },

  // ── Chat overlay ─────────────────────────────────────────────────────────────

  /** Trigger scroll-view to jump to bottom by toggling chatScrollAnchor. */
  _scrollToBottom() {
    // Set to anchor id, then clear on next tick so the binding fires again next time.
    this.setData({ chatScrollAnchor: 'chat-bottom' })
    setTimeout(() => this.setData({ chatScrollAnchor: '' }), 50)
  },

  onHeroBarTap() {
    this._openChat('')
  },

  onTopicTap(e: WechatMiniprogram.TouchEvent) {
    const prompt = e.currentTarget.dataset['prompt'] as string
    this._openChatAndSend(prompt ?? '')
  },

  _openChat(initialDraft: string) {
    this.setData({
      chatOpen: true,
      chatDraft: initialDraft,
    })
  },

  /** Open chat overlay and immediately fire the message — used by topic taps. */
  _openChatAndSend(text: string) {
    if (!text) {
      this._openChat('')
      return
    }
    this.setData({ chatOpen: true, chatDraft: '' }, () => {
      this._sendMessage(text)
    })
  },

  onChatClose() {
    this._streamAbortId++ // abort any in-flight stream
    this.setData({ chatOpen: false, chatStreaming: false })
  },

  onChatDraftInput(e: WechatMiniprogram.Input) {
    this.setData({ chatDraft: e.detail.value })
  },

  onChatSend() {
    const { chatDraft, chatStreaming } = this.data
    const text = chatDraft.trim()
    if (!text || chatStreaming) return
    this._sendMessage(text)
  },

  _sendMessage(text: string) {
    const userMsgId = Date.now()
    const aiMsgId = userMsgId + 1
    const myAbortId = ++this._streamAbortId

    const messages: ChatMessage[] = [
      ...this.data.chatMessages,
      { id: userMsgId, from: 'user', text, streaming: false },
      { id: aiMsgId, from: 'ai', text: '', streaming: true },
    ]

    this.setData({
      chatMessages: messages,
      chatDraft: '',
      chatStreaming: true,
      chatHasHistory: true,
    })
    this._scrollToBottom()

    const sessionId = this.data.chatSessionId

    streamCompanionChat(
      text,
      sessionId,
      // onDelta
      (chunk: string) => {
        if (this._streamAbortId !== myAbortId) return
        const msgs = this.data.chatMessages.map((m: ChatMessage) =>
          m.id === aiMsgId ? { ...m, text: m.text + chunk } : m
        )
        this.setData({ chatMessages: msgs })
        this._scrollToBottom()
      },
      // onMeta
      (meta: { session_id: string }) => {
        if (this._streamAbortId !== myAbortId) return
        this.setData({ chatSessionId: meta.session_id, sessionsLoaded: false })
      },
      // onDone
      () => {
        if (this._streamAbortId !== myAbortId) return
        const msgs = this.data.chatMessages.map((m: ChatMessage) =>
          m.id === aiMsgId ? { ...m, streaming: false } : m
        )
        this.setData({ chatStreaming: false, chatMessages: msgs })
        this._scrollToBottom()
      },
      // onError
      (errMsg: string) => {
        if (this._streamAbortId !== myAbortId) return
        const msgs = this.data.chatMessages.map((m: ChatMessage) =>
          m.id === aiMsgId ? { ...m, text: errMsg, streaming: false } : m
        )
        this.setData({ chatStreaming: false, chatMessages: msgs })
      },
    )
  },

  onNewSession() {
    this._streamAbortId++
    this.setData({
      chatMessages: [],
      chatDraft: '',
      chatStreaming: false,
      chatSessionId: null,
      chatHasHistory: false,
    })
  },

  // ── History panel ─────────────────────────────────────────────────────────────

  onHistoryOpen() {
    if (!this.data.sessionsLoaded) {
      listCompanionSessions()
        .then((list) => {
          this.setData({ sessions: list, sessionsLoaded: true })
        })
        .catch((err) => {
          logger.warn('discover', `sessions load failed: ${String(err)}`)
          this.setData({ sessionsLoaded: true })
        })
    }
    this.setData({ historyOpen: true })
  },

  onHistoryClose() {
    this.setData({ historyOpen: false })
  },

  onSessionSelect(e: WechatMiniprogram.TouchEvent) {
    const sid = e.currentTarget.dataset['sid'] as string
    this._streamAbortId++
    this.setData({
      historyOpen: false,
      chatOpen: true,
      chatSessionId: sid,
      chatMessages: [],
      chatStreaming: false,
    })
    getCompanionSession(sid)
      .then((data: SessionHistory) => {
        const msgs: ChatMessage[] = data.history.map((h, i) => ({
          id: i,
          from: h.role === 'assistant' ? 'ai' : 'user',
          text: h.content,
          streaming: false,
        }))
        this.setData({ chatMessages: msgs, chatHasHistory: msgs.length > 0 })
        this._scrollToBottom()
      })
      .catch(() => {
        this.setData({
          chatMessages: [{ id: Date.now(), from: 'ai', text: '加载历史失败，可以重新开始聊。', streaming: false }],
        })
      })
  },

  // ── Quick-jump buttons ────────────────────────────────────────────────────────

  onGoOnboarding() {
    wx.navigateTo({ url: '/pages/onboarding/onboarding' })
  },

  onGoMatches() {
    wx.switchTab({ url: '/pages/matches/matches' }).catch(() => {
      wx.navigateTo({ url: '/pages/matches/matches' })
    })
  },
})
