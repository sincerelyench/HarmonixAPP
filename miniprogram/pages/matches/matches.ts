// pages/matches/matches.ts
import { store } from '../../store/store'
import { getMatches, getReceivedInterests, confirmMatch, updateMatchPriority, submitMatchFeedback } from '../../api/match'
import type { MatchItem, ReceivedInterestItem } from '../../api/match'
import { confirmHeartbeat } from '../../api/decision'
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
    // Empty state while backend is still computing matches
    computingMatches: false,
    // Received interests tab
    receivedLoading: false,
    receivedItems: [] as ReceivedItemView[],
    receivedCount: 0,
    // Feedback sheet
    feedbackSheetVisible: false,
    feedbackMatchId: null as number | null,
    feedbackText: '',
    feedbackSelectedTags: [] as string[],
    feedbackSubmitting: false,
    feedbackTagOptions: [
      '性格不符', '距离太远', '年龄差距大', '价值观不同',
      '兴趣爱好差异', '外貌不符合偏好', '生活方式不同', '暂时不想恋爱',
    ],
  },

  // Retry handle for match polling
  _retryTimer: null as ReturnType<typeof setTimeout> | null,
  _retryCount: 0,
  _MAX_RETRIES: 5,
  _RETRY_DELAY_MS: 4000,

  onLoad() {
    this._retryCount = 0
    this._loadMatches()
  },

  onShow() {
    // Logical tab 1 = 合拍/心动 (mutually exclusive)
    const tabBar = this.getTabBar() as unknown as {
      init: (i: number) => void
      setHeartbeat?: (v: boolean) => void
    }
    tabBar?.init?.(1)
    // Refresh when coming back from decision
    this._retryCount = 0
    this._loadMatches()
  },

  onUnload() {
    if (this._retryTimer !== null) {
      clearTimeout(this._retryTimer)
      this._retryTimer = null
    }
  },

  onPullDownRefresh() {
    this._loadMatches().then(() => wx.stopPullDownRefresh())
  },

  _loadMatches(): Promise<void> {
    this.setData({ loading: true })

    return getMatches()
      .then((resp) => {
        const matches = resp.matches
        // Derive hasHeartbeat and sync mutually exclusive middle tab
        const hasHeartbeat = matches.some((m) => m.status === 'heartbeat')
        store.set('hasHeartbeat', hasHeartbeat)
        const tabBar = this.getTabBar() as unknown as {
          setHeartbeat?: (v: boolean) => void
          setData?: (d: object) => void
        }
        tabBar?.setHeartbeat?.(hasHeartbeat)
        if (hasHeartbeat) {
          this.setData({ loading: false, computingMatches: false })
          wx.switchTab({ url: '/pages/chat/chat' })
          return
        }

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

        if (matches.length === 0 && this._retryCount < this._MAX_RETRIES) {
          // Backend may still be computing — show a "computing" state and retry
          this.setData({ matches, orderedMatches, priorityOrder: effectiveOrder, loading: false, computingMatches: true })
          this._scheduleRetry()
        } else {
          this.setData({ matches, orderedMatches, priorityOrder: effectiveOrder, loading: false, computingMatches: false })
        }

        tabBar?.setData?.({ matchCount: matches.length })
        logger.info('matches', `loaded ${matches.length} matches (retry ${this._retryCount})`)
      })
      .catch((err) => {
        logger.error('matches', `getMatches failed: ${String(err)}`)
        showError((err as Error).message || '加载失败')
        this.setData({ loading: false, computingMatches: false })
      })
  },

  _scheduleRetry() {
    if (this._retryTimer !== null) clearTimeout(this._retryTimer)
    this._retryCount += 1
    this._retryTimer = setTimeout(() => {
      this._retryTimer = null
      this._loadMatches()
    }, this._RETRY_DELAY_MS)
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

  // Tinder style card events
  onLikeTap(e: WechatMiniprogram.CustomEvent) {
    const matchId = (e.detail as { matchId: number }).matchId
    confirmMatch(matchId)
      .then(() => {
        showSuccess('已喜欢')
        this._loadMatches()
      })
      .catch((err) => showError((err as Error).message))
  },

  onPassTap(e: WechatMiniprogram.CustomEvent) {
    const matchId = (e.detail as { matchId: number }).matchId
    showSuccess('已跳过')
    logger.info('matches', `pass match ${matchId}`)
  },

  onSelectTap(e: WechatMiniprogram.TouchEvent) {
    const matchId = e.currentTarget.dataset['matchId'] as number
    store.set('selectedMatchId', matchId)
    wx.navigateTo({ url: '/pages/decision/decision' })
  },

  onFeedbackTap(e: WechatMiniprogram.CustomEvent) {
    const matchId = (e.detail as { matchId: number }).matchId
    this.setData({
      feedbackSheetVisible: true,
      feedbackMatchId: matchId,
      feedbackText: '',
      feedbackSelectedTags: [],
      feedbackSubmitting: false,
    })
  },

  onHeartbeatTap(e: WechatMiniprogram.CustomEvent) {
    const matchId = (e.detail as { matchId: number }).matchId
    confirmHeartbeat(matchId)
      .then(() => {
        showSuccess('心动发送成功！')
        return this._loadMatches()
      })
      .catch((err) => {
        showError((err as Error).message || '发送心动失败')
      })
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

  onMatchHeartbeat(e: WechatMiniprogram.CustomEvent) {
    const matchId = (e.detail as { matchId: number }).matchId
    confirmHeartbeat(matchId)
      .then(() => {
        showSuccess('心动发送成功！')
        return this._loadMatches()
      })
      .catch((err) => {
        showError((err as Error).message || '发送心动失败')
      })
  },

  // ── Feedback sheet ──────────────────────────────────────────────────────────
  onMatchFeedback(e: WechatMiniprogram.CustomEvent) {
    const matchId = (e.detail as { matchId: number }).matchId
    this.setData({
      feedbackSheetVisible: true,
      feedbackMatchId: matchId,
      feedbackText: '',
      feedbackSelectedTags: [],
      feedbackSubmitting: false,
    })
  },

  onFeedbackMaskTap() {
    if (!this.data.feedbackSubmitting) {
      this.setData({ feedbackSheetVisible: false })
    }
  },

  onFeedbackTagTap(e: WechatMiniprogram.TouchEvent) {
    const tag = e.currentTarget.dataset['tag'] as string
    const current = [...this.data.feedbackSelectedTags]
    const idx = current.indexOf(tag)
    if (idx === -1) {
      current.push(tag)
    } else {
      current.splice(idx, 1)
    }
    this.setData({ feedbackSelectedTags: current })
  },

  onFeedbackTextInput(e: WechatMiniprogram.Input) {
    this.setData({ feedbackText: e.detail.value })
  },

  onFeedbackCancel() {
    this.setData({ feedbackSheetVisible: false })
  },

  onFeedbackSubmit() {
    if (this.data.feedbackSubmitting) return
    const { feedbackMatchId, feedbackText, feedbackSelectedTags } = this.data
    if (!feedbackMatchId) return
    const text = feedbackText.trim() || null
    const tags = feedbackSelectedTags.length > 0 ? feedbackSelectedTags : null
    this.setData({ feedbackSubmitting: true })
    submitMatchFeedback(feedbackMatchId, text, tags)
      .then(() => {
        showSuccess('感谢你的反馈')
        this.setData({ feedbackSheetVisible: false })
      })
      .catch((err) => {
        logger.error('matches', `submitFeedback failed: ${String(err)}`)
        showError('提交失败，请重试')
      })
      .finally(() => this.setData({ feedbackSubmitting: false }))
  },
})
