// pages/chat/chat.ts — 心动 tab: real bilateral heartbeat chat + AI sidecar toolbox
import { store } from '../../store/store'
import {
  endHeartbeat,
  listHeartbeatMatches,
  listHeartbeatMessages,
  sendHeartbeatMessage,
  suggestHeartbeatReply,
  type HeartbeatAIIntent,
  type HeartbeatMatchItem,
  type HeartbeatMessageItem,
} from '../../api/heartbeat'
import { showError, showToast } from '../../utils/toast'
import { logger } from '../../utils/logger'

interface Message {
  id: number
  role: 'user' | 'peer'
  text: string
  timestamp: string
  read: boolean
}

interface ConvItem {
  id: number
  name: string
  peerUserId: number
  status: string
  isActive: boolean
  lastMessage: string
}

interface ToolChip {
  id: HeartbeatAIIntent
  label: string
}

interface NextStep {
  id: HeartbeatAIIntent
  label: string
}

const TOOLS: ToolChip[] = [
  { id: 'opening', label: '开场白' },
  { id: 'reply', label: '回复' },
  { id: 'repair', label: '冷场急救' },
  { id: 'date_idea', label: '约会建议' },
  { id: 'relationship_advice', label: '关系推进' },
]

/** Deterministic next-step chips from local message state (AI draft only). */
function buildNextSteps(messages: Message[]): NextStep[] {
  if (messages.length === 0) {
    return [
      { id: 'opening', label: '写开场白' },
      { id: 'date_idea', label: '约会建议' },
    ]
  }
  if (!messages.some((m) => m.role === 'peer')) {
    return [
      { id: 'reply', label: '跟进一句' },
      { id: 'repair', label: '冷场急救' },
    ]
  }
  return [
    { id: 'reply', label: '帮我回复' },
    { id: 'date_idea', label: '约会建议' },
    { id: 'relationship_advice', label: '关系推进' },
  ]
}

function formatTime(iso: string | number): string {
  const d = typeof iso === 'number' ? new Date(iso) : new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const h = d.getHours().toString().padStart(2, '0')
  const m = d.getMinutes().toString().padStart(2, '0')
  return `${h}:${m}`
}

function peerName(match: HeartbeatMatchItem): string {
  const nick = (match.peer_nickname || '').trim()
  return nick || `对象 ${match.peer_user_id}`
}

function mapMessages(items: HeartbeatMessageItem[], userId: number): Message[] {
  return items.map((m) => ({
    id: m.id,
    role: m.sender_user_id === userId ? 'user' : 'peer',
    text: m.content,
    timestamp: formatTime(m.created_at),
    read: Boolean(m.read_at),
  }))
}

Page({
  data: {
    userId: 101,
    matchId: 0,
    draft: '',
    sending: false,
    suggesting: false,
    loadingMsgs: false,
    messages: [] as Message[],
    conversations: [] as ConvItem[],
    loadingConvs: true,
    tools: TOOLS,
    nextSteps: [] as NextStep[],
    statusLine: '',
    activePeerName: '',
    scrollToMsg: '',
  },

  onLoad() {
    const userId = store.get('currentUserId')
    const matchId = store.get('selectedMatchId') ?? 0
    this.setData({ userId, matchId })
  },

  onShow() {
    const tabBar = this.getTabBar() as unknown as {
      init: (i: number) => void
      setHeartbeat?: (v: boolean) => void
    } | null
    tabBar?.init?.(2)
    void this._loadConversations()
  },

  async onEndHeartbeat(e: WechatMiniprogram.TouchEvent) {
    const reason = e.currentTarget.dataset['reason'] === 'exit' ? 'exit' : 'success'
    const matchId = this.data.matchId
    if (!matchId) return
    try {
      await endHeartbeat(matchId, reason)
      showToast(reason === 'success' ? '心动已成功结束' : '已退出心动')
      await this._loadConversations()
    } catch (err) {
      showError(err instanceof Error ? err.message : '结束失败')
    }
  },

  async _loadConversations() {
    this.setData({ loadingConvs: true })
    try {
      const data = await listHeartbeatMatches()
      // Product: only one 心动对象
      const matches = (data.matches ?? []).slice(0, 1)
      const hasHeartbeat = matches.length > 0
      store.set('hasHeartbeat', hasHeartbeat)
      const tabBar = this.getTabBar() as unknown as { setHeartbeat?: (v: boolean) => void } | null
      tabBar?.setHeartbeat?.(hasHeartbeat)

      if (!hasHeartbeat) {
        this.setData({
          loadingConvs: false,
          conversations: [],
          messages: [],
          matchId: 0,
          activePeerName: '',
          statusLine: '',
          nextSteps: [],
        })
        // Keep 心动 tab visible with empty state (temporary dual-tab IA).
        return
      }

      let matchId = this.data.matchId
      if (!matches.some((m) => m.match_id === matchId)) {
        matchId = matches[0].match_id
        store.set('selectedMatchId', matchId)
      }

      const conversations: ConvItem[] = matches.map((m) => ({
        id: m.match_id,
        name: peerName(m),
        peerUserId: m.peer_user_id,
        status: m.status,
        isActive: m.match_id === matchId,
        lastMessage: (m.last_message || '').trim() || '开始你们的专属对话',
      }))

      const active = matches.find((m) => m.match_id === matchId) ?? matches[0]
      this.setData({
        conversations,
        loadingConvs: false,
        matchId,
        userId: store.get('currentUserId'),
        activePeerName: peerName(active),
        statusLine: this._statusLine(active),
      })
      await this._loadMessages(matchId)
    } catch (err) {
      logger.error('chat', `loadConvs failed: ${String(err)}`)
      this.setData({ loadingConvs: false })
      showError((err as Error).message || '加载心动列表失败')
    }
  },

  _statusLine(match: HeartbeatMatchItem): string {
    const preview = (match.last_message || '').trim()
    if (!preview) return '状态：心动中 · 还没有消息，可以从开场白开始'
    return `状态：心动中 · 最近：${preview}`
  },

  async _loadMessages(matchId: number) {
    if (!matchId) return
    this.setData({ loadingMsgs: true })
    try {
      const res = await listHeartbeatMessages(matchId)
      const messages = mapMessages(res.messages ?? [], this.data.userId)
      this.setData({
        messages,
        loadingMsgs: false,
        nextSteps: buildNextSteps(messages),
      })
      this._scrollToBottom()
    } catch (err) {
      logger.error('chat', `loadMsgs failed: ${String(err)}`)
      this.setData({ loadingMsgs: false, messages: [], nextSteps: buildNextSteps([]) })
      showError((err as Error).message || '加载消息失败')
    }
  },

  _scrollToBottom() {
    if (this.data.messages.length === 0) return
    const lastId = this.data.messages[this.data.messages.length - 1].id
    this.setData({ scrollToMsg: `msg-${lastId}` })
  },

  onSelectConv(e: WechatMiniprogram.TouchEvent) {
    const matchId = Number(e.currentTarget.dataset.matchid)
    if (!matchId || matchId === this.data.matchId) return
    store.set('selectedMatchId', matchId)
    const conversations = this.data.conversations.map((c) => ({
      ...c,
      isActive: c.id === matchId,
    }))
    const active = conversations.find((c) => c.id === matchId)
    this.setData({
      matchId,
      conversations,
      draft: '',
      activePeerName: active?.name || '',
      statusLine: active
        ? this._statusLine({
            match_id: active.id,
            peer_user_id: active.peerUserId,
            peer_nickname: active.name,
            status: active.status,
            last_message: active.lastMessage,
            last_message_at: null,
          })
        : '',
    })
    void this._loadMessages(matchId)
  },

  onDraftInput(e: WechatMiniprogram.Input) {
    this.setData({ draft: e.detail.value })
  },

  async onSend() {
    if (this.data.conversations.length === 0 || this.data.sending) return
    const draft = this.data.draft.trim()
    const matchId = this.data.matchId
    if (!draft || !matchId) return

    this.setData({ sending: true, draft: '' })
    try {
      const resp = await sendHeartbeatMessage(matchId, draft)
      const msg = resp.message
      const next: Message = {
        id: msg.id,
        role: 'user',
        text: msg.content,
        timestamp: formatTime(msg.created_at),
        read: Boolean(msg.read_at),
      }
      const messages = [...this.data.messages, next]
      const conversations = this.data.conversations.map((c) =>
        c.id === matchId ? { ...c, lastMessage: msg.content } : c,
      )
      this.setData({
        messages,
        conversations,
        nextSteps: buildNextSteps(messages),
        statusLine: `状态：心动中 · 最近：${msg.content}`,
      })
      this._scrollToBottom()
    } catch (err) {
      this.setData({ draft })
      showError((err as Error).message || '发送失败')
    } finally {
      this.setData({ sending: false })
    }
  },

  async onToolTap(e: WechatMiniprogram.TouchEvent) {
    const intent = e.currentTarget.dataset.intent as HeartbeatAIIntent
    const matchId = this.data.matchId
    if (!intent || !matchId || this.data.suggesting) return

    this.setData({ suggesting: true })
    try {
      const res = await suggestHeartbeatReply(matchId, intent, this.data.draft)
      const suggestion = (res.suggestion || '').trim()
      if (!suggestion) {
        showError('暂时没有建议，请稍后再试')
        return
      }
      // Sidecar only: fill draft, never auto-send / never impersonate peer
      this.setData({ draft: suggestion })
      showToast('已写入草稿，确认后再发送')
    } catch (err) {
      showError((err as Error).message || '建议暂时不可用')
    } finally {
      this.setData({ suggesting: false })
    }
  },

  onGoImprove() {
    wx.switchTab({ url: '/pages/discover/discover' })
  },

  onGoMatches() {
    wx.switchTab({ url: '/pages/matches/matches' })
  },
})
