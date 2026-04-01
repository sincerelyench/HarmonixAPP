// pages/matches/matches.ts
import { store } from '../../store/store'
import { getMatches, getReceivedInterests, confirmMatch, updateMatchPriority } from '../../api/match'
import type { MatchItem, ReceivedInterestItem } from '../../api/match'
import { showError, showSuccess } from '../../utils/toast'
import { getDisplayName, formatScore, daysRemaining } from '../../utils/format'
import { logger } from '../../utils/logger'

interface ReceivedItemView {
  matchId: number
  requesterId: number
  name: string
  scorePct: string
  aiReasonText: string
  status: string
  deadlineDays: number | null
  deadlineUrgent: boolean
}

Page({
  data: {
    loading: true,
    subTab: 'candidates' as 'candidates' | 'received',
    // Candidates tab
    matches: [] as MatchItem[],
    priorityOrder: [] as number[],
    orderedMatches: [] as MatchItem[],
    confirmPending: false,
    // Received interests tab
    receivedLoading: false,
    receivedItems: [] as ReceivedItemView[],
    receivedCount: 0,
  },

  onLoad() {
    this._loadMatches()
  },

  onShow() {
    // Activate tab bar tab 1 (合拍/Matches)
    const tabBar = this.getTabBar() as unknown as { init: (i: number) => void }
    tabBar?.init?.(1)
    // Refresh when coming back from decision
    this._loadMatches()
  },

  onPullDownRefresh() {
    this._loadMatches().then(() => wx.stopPullDownRefresh())
  },

  _loadMatches(): Promise<void> {
    this.setData({ loading: true })

    return getMatches()
      .then((resp) => {
        const matches = resp.matches
        // Derive hasHeartbeat and persist to store
        const hasHeartbeat = matches.some((m) => m.status === 'heartbeat')
        store.set('hasHeartbeat', hasHeartbeat)

        // Build ordered list
        const currentOrder = this.data.priorityOrder
        const ids = matches.map((m) => m.id)
        const effectiveOrder =
          currentOrder.length === matches.length && currentOrder.every((id) => ids.includes(id))
            ? currentOrder
            : ids

        const orderedMatches = [...matches].sort(
          (a, b) => effectiveOrder.indexOf(a.id) - effectiveOrder.indexOf(b.id)
        )

        this.setData({ matches, orderedMatches, priorityOrder: effectiveOrder, loading: false })
        logger.info('matches', `loaded ${matches.length} matches`)
      })
      .catch((err) => {
        logger.error('matches', `getMatches failed: ${String(err)}`)
        showError((err as Error).message || '加载失败')
        this.setData({ loading: false })
      })
  },

  _loadReceived() {
    this.setData({ receivedLoading: true })
    // NOTE: uses the dedicated received-interests endpoint (not main match list)
    getReceivedInterests()
      .then((resp) => {
        const items: ReceivedItemView[] = resp.received.map((r) => {
          const days = daysRemaining(r.wait_deadline)
          return {
            matchId: r.match_id,
            requesterId: r.requester_user_id,
            name: getDisplayName(r.requester_user_id),
            scorePct: formatScore(r.score),
            aiReasonText: r.ai_reason_text ?? '',
            status: r.status,
            deadlineDays: days,
            deadlineUrgent: days != null && days <= 2,
          }
        })
        this.setData({
          receivedItems: items,
          receivedCount: items.length,
          receivedLoading: false,
        })
      })
      .catch((err) => {
        logger.error('matches', `getReceivedInterests failed: ${String(err)}`)
        this.setData({ receivedLoading: false })
      })
  },

  onSubTabTap(e: WechatMiniprogram.TouchEvent) {
    const tab = e.currentTarget.dataset['tab'] as 'candidates' | 'received'
    this.setData({ subTab: tab })
    if (tab === 'received') {
      this._loadReceived()
    }
  },

  onConfirm(e: WechatMiniprogram.TouchEvent) {
    const matchId = e.currentTarget.dataset['matchId'] as number
    if (this.data.confirmPending) return
    this.setData({ confirmPending: true })
    confirmMatch(matchId)
      .then(() => {
        showSuccess('已确认感兴趣')
        return this._loadMatches()
      })
      .catch((err) => showError((err as Error).message))
      .finally(() => this.setData({ confirmPending: false }))
  },

  onSelectMatch(e: WechatMiniprogram.TouchEvent) {
    const matchId = e.currentTarget.dataset['matchId'] as number
    store.set('selectedMatchId', matchId)
    wx.navigateTo({ url: '/pages/decision/decision' })
  },

  onSelectReceived(e: WechatMiniprogram.TouchEvent) {
    const matchId = e.currentTarget.dataset['matchId'] as number
    store.set('selectedMatchId', matchId)
    wx.navigateTo({ url: '/pages/decision/decision' })
  },

  onMoveUp(e: WechatMiniprogram.TouchEvent) {
    const matchId = e.currentTarget.dataset['matchId'] as number
    const arr = [...this.data.priorityOrder]
    const idx = arr.indexOf(matchId)
    if (idx <= 0) return
    ;[arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]]
    this._applyOrder(arr, matchId, idx)
    updateMatchPriority(matchId, idx).catch(() => { /* fire-and-forget */ })
  },

  onMoveDown(e: WechatMiniprogram.TouchEvent) {
    const matchId = e.currentTarget.dataset['matchId'] as number
    const arr = [...this.data.priorityOrder]
    const idx = arr.indexOf(matchId)
    if (idx < 0 || idx >= arr.length - 1) return
    ;[arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]]
    this._applyOrder(arr, matchId, idx + 2)
    updateMatchPriority(matchId, idx + 2).catch(() => { /* fire-and-forget */ })
  },

  _applyOrder(newOrder: number[], _matchId: number, _newRank: number) {
    const orderedMatches = [...this.data.matches].sort(
      (a, b) => newOrder.indexOf(a.id) - newOrder.indexOf(b.id)
    )
    this.setData({ priorityOrder: newOrder, orderedMatches })
  },
})
