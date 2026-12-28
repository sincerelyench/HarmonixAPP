// pages/matches/matches.ts — iOS-parity 合拍 (候选/已表达/收到的心动) + A/B/C billing
import { store } from '../../store/store'
import { offerFromRejectionReason } from '../../utils/planOffer'
import {
  getMatches,
  getReceivedInterests,
  getExpressedInterests,
  confirmMatch,
  declineMatch,
  updateMatchPriority,
  submitMatchFeedback,
  getBillingStatus,
  getBillingCatalog,
  purchaseBillingPlan,
  purchaseBillingAction,
} from '../../api/match'
import type { MatchItem, ReceivedInterestItem } from '../../api/match'
import { confirmHeartbeat } from '../../api/decision'
import { listHeartbeatMatches } from '../../api/heartbeat'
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

interface ExpressedItemView {
  matchId: number
  name: string
  stateLabel: string
  aiReasonText: string
}

Page({
  data: {
    loading: true,
    subTab: 'candidates' as 'candidates' | 'expressed' | 'received',
    matches: [] as MatchItem[],
    freshMatches: [] as MatchItem[],
    freshCount: 0,
    priorityOrder: [] as number[],
    orderedMatches: [] as MatchItem[],
    confirmPending: false,
    computingMatches: false,
    receivedLoading: false,
    receivedItems: [] as ReceivedItemView[],
    receivedCount: 0,
    expressedItems: [] as ExpressedItemView[],
    expressedCount: 0,
    feedbackSheetVisible: false,
    feedbackMatchId: null as number | null,
    feedbackText: '',
    feedbackSelectedTags: [] as string[],
    feedbackSubmitting: false,
    feedbackTagOptions: [
      '性格不符', '距离太远', '年龄差距大', '价值观不同',
      '兴趣爱好差异', '外貌不符合偏好', '生活方式不同', '暂时不想恋爱',
    ],
    perActionPrice: 10,
    hasCoverage: false,
    billingHint: '按次 ¥10：看照片 / 增加对象（演示支付）',
    plansVisible: false,
    plans: [] as Array<{ code: string; price_yuan: number; title: string; subtitle: string }>,
  },

  _retryTimer: null as ReturnType<typeof setTimeout> | null,
  _retryCount: 0,
  _MAX_RETRIES: 5,
  _RETRY_DELAY_MS: 4000,

  onLoad() {
    this._retryCount = 0
    this._loadMatches()
    this._loadBilling()
  },

  onShow() {
    const tabBar = this.getTabBar() as unknown as {
      init: (i: number) => void
      setHeartbeat?: (v: boolean) => void
    }
    tabBar?.init?.(1)
    this._retryCount = 0
    this._loadMatches()
    this._loadBilling()
    this._loadReceived()
  },

  onUnload() {
    if (this._retryTimer !== null) {
      clearTimeout(this._retryTimer)
      this._retryTimer = null
    }
  },

  onPullDownRefresh() {
    Promise.all([this._loadMatches(), this._loadBilling()]).then(() => wx.stopPullDownRefresh())
  },

  _loadBilling() {
    return Promise.all([getBillingStatus(), getBillingCatalog()])
      .then(([status, catalog]) => {
        const covered = Boolean(status.has_active_coverage)
        const price = status.per_action_price_yuan || catalog.per_action_price_yuan || 10
        this.setData({
          hasCoverage: covered,
          perActionPrice: price,
          billingHint: covered
            ? `${status.active_plan_title || '会员'}已生效${status.refund_promise ? ' · 含退款承诺（演示/待人工）' : ' · 无退款承诺'}`
            : `按次 ¥${price}：看照片 / 增加对象（演示支付）`,
          plans: (catalog.plans || []).filter((p) => p.code !== 'per_action'),
        })
      })
      .catch(() => undefined)
  },

  _loadMatches(): Promise<void> {
    this.setData({ loading: true })
    return getMatches()
      .then((resp) => {
        const matches = resp.matches
        void listHeartbeatMatches()
          .then((hb) => {
            const hasHeartbeat = (hb.matches || []).length > 0
            store.set('hasHeartbeat', hasHeartbeat)
            const tabBar = this.getTabBar() as unknown as {
              setHeartbeat?: (v: boolean) => void
            } | null
            tabBar?.setHeartbeat?.(hasHeartbeat)
            if (hasHeartbeat) wx.switchTab({ url: '/pages/chat/chat' })
          })
          .catch(() => undefined)

        const currentOrder = this.data.priorityOrder
        const ids = matches.map((m) => m.id)
        const effectiveOrder =
          currentOrder.length === matches.length && currentOrder.every((id) => ids.includes(id))
            ? currentOrder
            : ids
        const orderedMatches = [...matches].sort(
          (a, b) => effectiveOrder.indexOf(a.id) - effectiveOrder.indexOf(b.id),
        )
        const freshMatches = orderedMatches.filter((m) => !m.confirmed_by_me && !m.declined_by_me)

        if (matches.length === 0 && this._retryCount < this._MAX_RETRIES) {
          this.setData({
            matches,
            orderedMatches,
            freshMatches,
            freshCount: freshMatches.length,
            priorityOrder: effectiveOrder,
            loading: false,
            computingMatches: true,
          })
          this._scheduleRetry()
        } else {
          this.setData({
            matches,
            orderedMatches,
            freshMatches,
            freshCount: freshMatches.length,
            priorityOrder: effectiveOrder,
            loading: false,
            computingMatches: false,
          })
        }
        const tabBar = this.getTabBar() as unknown as {
          setData?: (d: object) => void
        } | null
        tabBar?.setData?.({ matchCount: matches.length })
        void this._loadExpressed()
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

  _loadExpressed() {
    getExpressedInterests()
      .then((resp) => {
        const items: ExpressedItemView[] = resp.expressed.map((e) => ({
          matchId: e.match_id,
          name: e.profile?.nickname || getDisplayName(e.target_user_id),
          stateLabel: e.other_declined
            ? '已婉拒'
            : e.other_confirmed || e.status === 'mutual' || e.status === 'heartbeat'
              ? '也感兴趣'
              : '等待回应',
          aiReasonText: e.ai_reason_text || '',
          rejectionReason: e.rejection_reason || '',
        }))
        for (const e of resp.expressed) {
          const offer = offerFromRejectionReason(e.rejection_reason || '')
          if (!offer) continue
          try {
            wx.setStorageSync('hx_plan_offer_v1', offer)
          } catch {
            /* ignore */
          }
          break
        }
        this.setData({ expressedItems: items, expressedCount: items.length })
      })
      .catch(() => {
        const fallback = this.data.matches.filter((m) => m.confirmed_by_me)
        this.setData({
          expressedItems: fallback.map((m) => ({
            matchId: m.id,
            name: m.profile?.nickname || getDisplayName(m.candidate_user_id),
            stateLabel: '等待回应',
            aiReasonText: m.ai_reason_text || '',
          })),
          expressedCount: fallback.length,
        })
      })
  },

  _loadReceived() {
    this.setData({ receivedLoading: true })
    getReceivedInterests()
      .then((resp) => {
        const items: ReceivedItemView[] = resp.received.map((r: ReceivedInterestItem) => {
          const days = daysRemaining(r.wait_deadline)
          return {
            matchId: r.match_id,
            requesterId: r.requester_user_id,
            name: r.profile?.nickname || getDisplayName(r.requester_user_id),
            scorePct: formatScore(r.score),
            aiReasonText: r.ai_reason_text ?? '',
            status: r.status,
            deadlineDays: days,
            deadlineUrgent: days != null && days <= 2,
          }
        })
        this.setData({ receivedItems: items, receivedCount: items.length, receivedLoading: false })
      })
      .catch(() => this.setData({ receivedLoading: false }))
  },

  onSubTabTap(e: WechatMiniprogram.TouchEvent) {
    const tab = e.currentTarget.dataset['tab'] as 'candidates' | 'expressed' | 'received'
    this.setData({ subTab: tab })
    if (tab === 'received') this._loadReceived()
    if (tab === 'expressed') this._loadExpressed()
  },

  openPlans() {
    this.setData({ plansVisible: true })
  },
  closePlans() {
    this.setData({ plansVisible: false })
  },

  onBuyPlan(e: WechatMiniprogram.TouchEvent) {
    const code = String(e.currentTarget.dataset['code'] || '')
    if (code !== 'guarantee_3y' && code !== 'lifetime') return
    purchaseBillingPlan(code)
      .then((res) => {
        showSuccess(res.notice || '购买成功')
        this.setData({ plansVisible: false })
        return Promise.all([this._loadBilling(), this._loadMatches()])
      })
      .catch((err) => showError((err as Error).message))
  },

  onChatTap(e: WechatMiniprogram.CustomEvent) {
    const matchId = (e.detail as { matchId?: number }).matchId
    if (!matchId) return
    wx.navigateTo({ url: `/pages/harmony-chat/harmony-chat?matchId=${matchId}` })
  },

  onUnlockTap(e: WechatMiniprogram.CustomEvent) {
    const candidateUserId = (e.detail as { candidateUserId: number }).candidateUserId
    purchaseBillingAction('unlock_photo', candidateUserId)
      .then((res) => {
        showSuccess(res.notice || '已解锁')
        return Promise.all([this._loadBilling(), this._loadMatches()])
      })
      .catch((err) => showError((err as Error).message))
  },

  onAddSlot() {
    purchaseBillingAction('add_match_slot')
      .then((res) => {
        showSuccess(res.notice || '已增加名额')
        return this._loadBilling()
      })
      .catch((err) => showError((err as Error).message))
  },

  onLikeTap(e: WechatMiniprogram.CustomEvent) {
    const matchId = (e.detail as { matchId: number }).matchId
    if (this.data.confirmPending) return
    this.setData({ confirmPending: true })
    confirmMatch(matchId)
      .then(() => {
        showSuccess('已确认感兴趣')
        // iOS: stay on 合拍候选；卡片移出 fresh → 已表达
        return Promise.all([this._loadMatches(), this._loadExpressed()])
      })
      .catch((err) => showError((err as Error).message))
      .finally(() => this.setData({ confirmPending: false }))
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

  onSelectReceived(e: WechatMiniprogram.TouchEvent) {
    const matchId = e.currentTarget.dataset['matchId'] as number
    store.set('selectedMatchId', matchId)
    wx.navigateTo({ url: '/pages/decision/decision' })
  },

  onDeclineReceived(e: WechatMiniprogram.TouchEvent) {
    const matchId = Number(e.currentTarget.dataset['matchId'] || 0)
    if (!matchId) return
    wx.showModal({
      title: '婉拒',
      content: '可以留一句原因，对方会看到。只有能练习的相处方式才会出现提升计划。',
      editable: true,
      placeholderText: '例如：聊天时感觉不太会接话',
      confirmText: '确认婉拒',
      success: (res) => {
        if (!res.confirm) return
        const reason = (res.content || '').trim()
        declineMatch(matchId, reason || null)
          .then(() => {
            showSuccess('已婉拒')
            return this._loadReceived()
          })
          .catch((err) => showError((err as Error).message))
      },
    })
  },

  onSelectExpressed(e: WechatMiniprogram.TouchEvent) {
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
    this._applyOrder(arr)
    updateMatchPriority(matchId, idx).catch(() => undefined)
  },

  onMoveDown(e: WechatMiniprogram.TouchEvent) {
    const matchId = e.currentTarget.dataset['matchId'] as number
    const arr = [...this.data.priorityOrder]
    const idx = arr.indexOf(matchId)
    if (idx < 0 || idx >= arr.length - 1) return
    ;[arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]]
    this._applyOrder(arr)
    updateMatchPriority(matchId, idx + 2).catch(() => undefined)
  },

  _applyOrder(newOrder: number[]) {
    const orderedMatches = [...this.data.matches].sort(
      (a, b) => newOrder.indexOf(a.id) - newOrder.indexOf(b.id),
    )
    const freshMatches = orderedMatches.filter((m) => !m.confirmed_by_me && !m.declined_by_me)
    this.setData({
      priorityOrder: newOrder,
      orderedMatches,
      freshMatches,
      freshCount: freshMatches.length,
    })
  },

  onFeedbackMaskTap() {
    this.setData({ feedbackSheetVisible: false })
  },
  onFeedbackInput(e: WechatMiniprogram.Input) {
    this.setData({ feedbackText: e.detail.value })
  },
  onFeedbackTagTap(e: WechatMiniprogram.TouchEvent) {
    const tag = String(e.currentTarget.dataset['tag'] || '')
    const cur = [...this.data.feedbackSelectedTags]
    const idx = cur.indexOf(tag)
    if (idx >= 0) cur.splice(idx, 1)
    else cur.push(tag)
    this.setData({ feedbackSelectedTags: cur })
  },
  onFeedbackSubmit() {
    const matchId = this.data.feedbackMatchId
    if (!matchId || this.data.feedbackSubmitting) return
    this.setData({ feedbackSubmitting: true })
    submitMatchFeedback(matchId, this.data.feedbackText || null, this.data.feedbackSelectedTags)
      .then(() => {
        showSuccess('已记录反馈')
        this.setData({ feedbackSheetVisible: false })
        return this._loadMatches()
      })
      .catch((err) => showError((err as Error).message))
      .finally(() => this.setData({ feedbackSubmitting: false }))
  },

  onHeartbeatTap(e: WechatMiniprogram.CustomEvent) {
    const matchId = (e.detail as { matchId: number }).matchId
    confirmHeartbeat(matchId)
      .then(() => {
        showSuccess('心动发送成功！')
        return this._loadMatches()
      })
      .catch((err) => showError((err as Error).message || '发送心动失败'))
  },
})
