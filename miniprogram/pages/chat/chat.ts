// pages/chat/chat.ts
import { store } from '../../store/store'
import { getMatches } from '../../api/match'
import { sendDemoChat, streamChat } from '../../api/chat'
import type { MatchItem } from '../../api/match'
import { showError } from '../../utils/toast'
import { getDisplayName } from '../../utils/format'
import { logger } from '../../utils/logger'

interface Message {
  id: number
  role: 'user' | 'assistant'
  text: string
  timestamp: string
}

interface ConvItem {
  id: number
  name: string
  pct: number
  status: string
  isActive: boolean
  candidateId: number
}

const COACH_SUGGESTIONS = [
  '询问对方喜欢的书',
  '分享一段旅行故事',
  '聊聊彼此的周末计划',
]

function formatTime(ts: number): string {
  const d = new Date(ts)
  const h = d.getHours().toString().padStart(2, '0')
  const m = d.getMinutes().toString().padStart(2, '0')
  return `${h}:${m}`
}

function storageKey(userId: number, matchId: number): string {
  return `harmonix:chat:${userId}:${matchId}`
}

function loadMessages(userId: number, matchId: number): Message[] {
  const fallback: Message[] = [
    { id: 1, role: 'assistant', text: '你好，我是对方的模拟扮演者。试着给我发条消息吧！', timestamp: formatTime(Date.now()) },
  ]
  const raw = wx.getStorageSync(storageKey(userId, matchId)) as string | undefined
  if (!raw) return fallback
  try {
    const parsed = JSON.parse(raw) as Message[]
    if (Array.isArray(parsed) && parsed.length > 0) return parsed
  } catch { /* ignore */ }
  return fallback
}

function saveMessages(userId: number, matchId: number, msgs: Message[]) {
  wx.setStorageSync(storageKey(userId, matchId), JSON.stringify(msgs))
}

Page({
  data: {
    userId: 101,
    matchId: 1,
    draft: '',
    sending: false,
    messages: [] as Message[],
    conversations: [] as ConvItem[],
    loadingConvs: true,
    showStream: false,
    streamPrompt: '给我一个自然开场白',
    streamingText: '',
    streaming: false,
    coachSuggestions: COACH_SUGGESTIONS,
    scrollToMsg: '',
  },

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  onLoad() {
    const userId = store.get('currentUserId')
    const matchId = store.get('selectedMatchId') ?? 1
    const messages = loadMessages(userId, matchId)
    this.setData({ userId, matchId, messages })
    this._loadConversations()
    this._scrollToBottom()
  },

  onShow() {
    // Logical tab 1 = 合拍/心动 (mutually exclusive with matches)
    const tabBar = this.getTabBar() as unknown as {
      init: (i: number) => void
      setHeartbeat?: (v: boolean) => void
    } | null
    tabBar?.init?.(1)
    // Reload conversations in case a new heartbeat match was added
    this._loadConversations()
  },

  // ── Data ──────────────────────────────────────────────────────────────────

  _loadConversations() {
    this.setData({ loadingConvs: true })
    getMatches()
      .then((data) => {
        const allMatches = data.matches ?? []
        const hasHeartbeat = allMatches.some((m) => m.status === 'heartbeat')
        store.set('hasHeartbeat', hasHeartbeat)
        const tabBar = this.getTabBar() as unknown as { setHeartbeat?: (v: boolean) => void } | null
        tabBar?.setHeartbeat?.(hasHeartbeat)
        if (!hasHeartbeat) {
          this.setData({ loadingConvs: false })
          wx.switchTab({ url: '/pages/matches/matches' })
          return
        }

        const visibleMatches = allMatches.filter((m) => m.status === 'heartbeat')

        let matchId = this.data.matchId
        if (!visibleMatches.some((m) => m.id === matchId) && visibleMatches.length > 0) {
          matchId = visibleMatches[0].id
          store.set('selectedMatchId', matchId)
        }

        const conversations: ConvItem[] = visibleMatches.map((m: MatchItem) => ({
          id: m.id,
          name: getDisplayName(m.candidate_user_id),
          pct: Math.round((m.score ?? 0) * 100),
          status: m.status,
          isActive: m.id === matchId,
          candidateId: m.candidate_user_id,
        }))

        const updates: Record<string, unknown> = {
          conversations,
          loadingConvs: false,
          matchId,
        }

        if (matchId !== this.data.matchId) {
          updates.messages = loadMessages(this.data.userId, matchId)
        }

        this.setData(updates as WechatMiniprogram.Page.DataOption)
        this._scrollToBottom()
      })
      .catch((err) => {
        logger.error('chat', `loadConvs failed: ${String(err)}`)
        this.setData({ loadingConvs: false })
      })
  },

  _scrollToBottom() {
    if (this.data.messages.length === 0) return
    const lastId = this.data.messages[this.data.messages.length - 1].id
    this.setData({ scrollToMsg: `msg-${lastId}` })
  },

  // ── Conversation selector ─────────────────────────────────────────────────

  onSelectConv(e: WechatMiniprogram.TouchEvent) {
    const matchId = e.currentTarget.dataset.matchid as number
    if (matchId === this.data.matchId) return
    store.set('selectedMatchId', matchId)
    const messages = loadMessages(this.data.userId, matchId)
    const conversations = this.data.conversations.map((c) => ({
      ...c,
      isActive: c.id === matchId,
    }))
    this.setData({ matchId, messages, conversations })
    this._scrollToBottom()
  },

  // ── Message send ──────────────────────────────────────────────────────────

  onDraftInput(e: WechatMiniprogram.Input) {
    this.setData({ draft: e.detail.value })
  },

  onSend() {
    if (this.data.conversations.length === 0) return
    const draft = this.data.draft.trim()
    if (!draft || this.data.sending) return

    this.setData({ sending: true, draft: '' })

    const now = Date.now()
    const userMsg: Message = { id: now, role: 'user', text: draft, timestamp: formatTime(now) }
    const pendingMsg: Message = { id: now + 1, role: 'assistant', text: '生成中...', timestamp: '' }
    const msgs = [...this.data.messages, userMsg, pendingMsg]
    this.setData({ messages: msgs })
    this._scrollToBottom()

    sendDemoChat(this.data.matchId, draft)
      .then((resp) => {
        const assistantMsg: Message = {
          id: now + 1,
          role: 'assistant',
          text: resp.text,
          timestamp: formatTime(Date.now()),
        }
        const updated = this.data.messages.map((m) => (m.id === now + 1 ? assistantMsg : m))
        this.setData({ messages: updated })
        saveMessages(this.data.userId, this.data.matchId, updated)
        this._scrollToBottom()
      })
      .catch((err) => {
        showError((err as Error).message || '获取回复失败')
        // Remove pending message
        const updated = this.data.messages.filter((m) => m.id !== now + 1)
        this.setData({ messages: updated })
      })
      .finally(() => {
        this.setData({ sending: false })
      })
  },

  onChipTap(e: WechatMiniprogram.TouchEvent) {
    const text = e.currentTarget.dataset.text as string
    this.setData({ draft: text })
  },

  // ── Empty-state CTAs ──────────────────────────────────────────────────────

  onGoImprove() {
    wx.navigateTo({ url: '/pages/onboarding/onboarding' })
  },

  onGoMatches() {
    wx.switchTab({ url: '/pages/matches/matches' })
  },

  // ── Streaming AI suggestion ───────────────────────────────────────────────

  onStreamToggle() {
    const showing = !this.data.showStream
    if (showing) {
      this.setData({ showStream: true }, () => this._startStream())
    } else {
      this.setData({ showStream: false })
    }
  },

  onStreamPromptInput(e: WechatMiniprogram.Input) {
    this.setData({ streamPrompt: e.detail.value })
  },

  _startStream() {
    if (this.data.streaming) return
    this.setData({ streaming: true, streamingText: '' })

    // Get the streaming-text component and reset it
    const streamComp = this.selectComponent('#streamingText') as {
      appendToken: (t: string) => void
      reset: () => void
    } | null
    streamComp?.reset()

    streamChat(this.data.matchId, this.data.streamPrompt, (token) => {
      streamComp?.appendToken(token)
      this.setData({ streamingText: this.data.streamingText + token })
    })
      .catch((err) => {
        logger.error('chat', `stream failed: ${String(err)}`)
      })
      .finally(() => {
        this.setData({ streaming: false })
      })
  },
})
