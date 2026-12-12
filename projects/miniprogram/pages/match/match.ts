import { store } from '../../store/store'
import {
  declineReceived,
  expressInterest,
  fetchBilling,
  fetchEmptyInsight,
  fetchMatchBundle,
  fetchReceived,
  purchaseAction,
  purchasePlan,
  submitMatchFeedback,
  updateProfile,
  type EmptyInsightPayload,
  type ExpressedItem,
  type MatchItem,
  type ReceivedItem,
} from '../../api/match'
import { resolveHa2AssetUrl } from '../../config'
import { applyContactTab, refreshContactTab } from '../../utils/tabState'
import { toast } from '../../utils/toast'
import { offerFromRejectionReason } from '../../utils/planOffer'

type SubTab = 'candidates' | 'expressed' | 'received'

interface ViewCandidate {
  id: number
  candidateId: string
  name: string
  ageText: string
  metaText: string
  scoreText: string
  rankText: string
  reason: string
  prefs: string[]
  unlocked: boolean
  photoUrl: string
  photoLabel: string
  applyLabel: string
  confirming: boolean
}

interface ViewExpressed {
  matchId: string
  candidateId: string
  name: string
  stateLabel: string
  scoreText: string
  seenText: string
  reason: string
  rejectionReason: string
}

interface ViewReceived {
  matchId: string
  requesterId: string
  name: string
  metaText: string
  scoreText: string
  reason: string
  declining: boolean
}

const DEFAULT_FEEDBACK_TAGS = [
  '性格不符',
  '距离太远',
  '年龄差距大',
  '价值观不同',
  '兴趣爱好差异',
  '外貌不符合偏好',
  '生活方式不同',
  '暂时不想恋爱',
]

Page({
  data: {
    loading: true,
    subTab: 'candidates' as SubTab,
    fresh: [] as ViewCandidate[],
    expressed: [] as ViewExpressed[],
    received: [] as ViewReceived[],
    freshCount: 0,
    expressedCount: 0,
    receivedCount: 0,
    priceYuan: 10,
    hasCoverage: false,
    billingHint: '按次 ¥10：看照片 / 增加对象（演示支付）',
    plansVisible: false,
    plans: [] as Array<{ code: string; priceYuan: number; title: string; subtitle: string }>,
    payOpen: false,
    paying: false,
    payNickname: '',
    payCandidateId: '',
    feedbackVisible: false,
    feedbackMatchId: null as number | null,
    feedbackCandidateId: '',
    feedbackText: '',
    feedbackTags: DEFAULT_FEEDBACK_TAGS,
    feedbackSelectedTags: [] as string[],
    feedbackSubmitting: false,
    emptyIntro:
      '合拍只推荐双向都够匹配的人：你符合对方，对方也符合你。达不到这个门槛，就不会推。',
    emptyFitsLabel: '暂无法统计（占位）',
    emptyGaps: [] as Array<{ dimension: string; summary: string; placeholder: boolean }>,
    emptySourceNote: '暂无足够偏好/对方条件数据，人数与原因均为诚实占位。',
    emptyShallow: true,
  },

  onShow() {
    const token = store.get('token')
    if (!token) {
      wx.redirectTo({ url: '/pages/login/login' })
      return
    }
    void this.bootstrap()
  },

  async bootstrap() {
    const inHeartbeat = await refreshContactTab(this as never, 1)
    if (inHeartbeat) {
      wx.switchTab({ url: '/pages/crush/crush' })
      return
    }
    await this.load()
  },

  async load() {
    this.setData({ loading: true })
    try {
      const [bundle, billing, insight] = await Promise.all([
        fetchMatchBundle(),
        fetchBilling().catch(() => null),
        fetchEmptyInsight().catch(() => null as EmptyInsightPayload | null),
      ])
      const status = billing?.status || bundle.billing
      const price =
        status?.perActionPriceYuan ??
        billing?.perActionPriceYuan ??
        bundle.photoUnlock?.priceYuan ??
        10
      const covered = Boolean(status?.hasActiveCoverage)
      const unlockedIds = status?.unlockedCandidateIds || []
      const matches = (bundle.matches || []).filter(
        (m) => !m.confirmed_by_me && !m.declined_by_me,
      )
      const fresh: ViewCandidate[] = matches.map((m, i) =>
        this.toViewCandidate(m, i, price, covered, unlockedIds),
      )
      const expressedApi = bundle.expressed || []
      for (const row of expressedApi) {
        const offer = offerFromRejectionReason(row.rejection_reason || '')
        if (!offer) continue
        const user = store.get('user')
        if (user) {
          store.set('user', {
            ...user,
            profile: { ...(user.profile || {}), plan_offer: offer },
          })
        }
        void updateProfile({ profile: { plan_offer: offer } }).catch(() => undefined)
        break
      }
      const expressed: ViewExpressed[] =
        expressedApi.length > 0
          ? expressedApi.map((e) => this.toViewExpressed(e))
          : (bundle.matches || [])
              .filter((m) => m.confirmed_by_me)
              .map((m) => ({
                matchId: String(m.id),
                candidateId: m.candidate_id || String(m.candidate_user_id),
                name: m.profile?.nickname || '候选人',
                stateLabel: '等待回应',
                scoreText: `匹配 ${Math.round(m.score * 100)}%`,
                seenText: '等待对方查看',
                reason: m.ai_reason_text || '',
                rejectionReason: '',
              }))
      const receivedRaw = Array.isArray(bundle.received) ? bundle.received : []
      const received = receivedRaw.map((r) => this.toViewReceived(r))
      const tags =
        Array.isArray(bundle.feedback_tags) && bundle.feedback_tags.length
          ? bundle.feedback_tags
          : DEFAULT_FEEDBACK_TAGS

      const gaps = (insight?.gap_reasons || []).map((g) => ({
        dimension: g.dimension,
        summary: g.summary,
        placeholder: !g.from_data,
      }))
      this.setData({
        loading: false,
        fresh,
        expressed,
        received,
        freshCount: fresh.length,
        expressedCount: expressed.length,
        receivedCount: received.length,
        priceYuan: price,
        hasCoverage: covered,
        feedbackTags: tags,
        billingHint: covered
          ? `${status?.activePlanTitle || '会员'}已生效${
              status?.refundPromise ? ' · 含退款承诺（演示/待人工）' : ' · 无退款承诺'
            }`
          : `按次 ¥${price}：看照片 / 增加对象（演示支付）`,
        plans: (billing?.plans || []).filter((p) => p.code !== 'per_action'),
        emptyFitsLabel: insight?.fits_you_count_label || '暂无法统计（占位）',
        emptyGaps:
          gaps.length > 0
            ? gaps
            : [
                {
                  dimension: '对方偏好',
                  summary: '暂无足够数据（占位）。',
                  placeholder: true,
                },
              ],
        emptySourceNote:
          insight?.source_note ||
          '暂无足够偏好/对方条件数据，人数与原因均为诚实占位。',
        emptyShallow: insight?.understanding_shallow ?? true,
      })
    } catch (e) {
      this.setData({ loading: false })
      toast(e instanceof Error ? e.message : '加载失败')
    }
  },

  toViewCandidate(
    m: MatchItem,
    index: number,
    price: number,
    covered: boolean,
    unlockedIds: string[] = [],
  ): ViewCandidate {
    const candId = m.candidate_id || String(m.candidate_user_id)
    const unlocked = Boolean(m.photo_unlocked || covered || unlockedIds.includes(candId))
    const name = m.profile?.nickname || '候选人'
    const bits: string[] = []
    if (m.profile?.age != null) bits.push(`${m.profile.age}岁`)
    if (m.profile?.occupation) bits.push(m.profile.occupation)
    if (m.profile?.location) bits.push(m.profile.location)
    return {
      id: m.id,
      candidateId: candId,
      name,
      ageText: m.profile?.age != null ? `${m.profile.age}岁` : '',
      metaText: bits.join(' · '),
      scoreText: `匹配 ${Math.round(m.score * 100)}%`,
      rankText: `意向顺位 #${index + 1}`,
      reason: m.ai_reason_text || '',
      prefs: (m.profile?.matched_preferences || []).slice(0, 4),
      unlocked,
      photoUrl: unlocked ? resolveHa2AssetUrl(m.profile?.photo_url || '') : '',
      photoLabel: m.profile?.photo_presentation_label || '',
      applyLabel: `申请看照片 · ¥${price}（演示支付）`,
      confirming: false,
    }
  },

  toViewExpressed(e: ExpressedItem): ViewExpressed {
    return {
      matchId: e.match_id,
      candidateId: e.target_user_id,
      name: e.profile?.nickname || '候选人',
      stateLabel: e.other_declined
        ? '已婉拒'
        : e.other_confirmed || e.status === 'mutual' || e.status === 'heartbeat'
          ? '也感兴趣'
          : '等待回应',
      scoreText: e.score != null ? `匹配 ${Math.round(e.score * 100)}%` : '',
      seenText: e.seen_by_other ? '对方已查看' : '等待对方查看',
      reason: e.ai_reason_text || '',
      rejectionReason: e.rejection_reason || '',
    }
  },

  toViewReceived(r: ReceivedItem): ViewReceived {
    const bits: string[] = []
    if (r.profile?.age != null) bits.push(`${r.profile.age}岁`)
    if (r.profile?.occupation) bits.push(r.profile.occupation)
    if (r.profile?.location) bits.push(r.profile.location)
    return {
      matchId: r.match_id,
      requesterId: r.requester_user_id,
      name: r.profile?.nickname || '用户',
      metaText: bits.join(' · '),
      scoreText: `匹配 ${Math.round(r.score * 100)}%`,
      reason: r.ai_reason_text || '',
      declining: false,
    }
  },

  onSubTab(e: WechatMiniprogram.TouchEvent) {
    const tab = String(e.currentTarget.dataset['tab'] || '') as SubTab
    if (!tab) return
    this.setData({ subTab: tab })
    if (tab === 'received') void this.loadReceived()
    if (tab === 'expressed') void this.load()
  },

  async loadReceived() {
    try {
      const res = await fetchReceived()
      const received = (res.received || []).map((r) => this.toViewReceived(r))
      this.setData({ received, receivedCount: received.length })
    } catch {
      // keep list from bundle
    }
  },

  openDetail(e: WechatMiniprogram.TouchEvent) {
    const id = String(e.currentTarget.dataset['id'] || '')
    if (!id) return
    wx.navigateTo({ url: `/pages/match-detail/match-detail?id=${encodeURIComponent(id)}` })
  },

  openPlans() {
    this.setData({ plansVisible: true })
  },
  closePlans() {
    if (this.data.paying) return
    this.setData({ plansVisible: false })
  },

  async onBuyPlan(e: WechatMiniprogram.TouchEvent) {
    const code = String(e.currentTarget.dataset['code'] || '')
    const user = store.get('user')
    if (!user || (code !== 'guarantee_3y' && code !== 'lifetime')) return
    this.setData({ paying: true })
    try {
      const res = await purchasePlan(code, user.id)
      toast(res.notice || '购买成功', 'success')
      this.setData({ plansVisible: false, paying: false })
      await this.load()
    } catch (err) {
      this.setData({ paying: false })
      toast(err instanceof Error ? err.message : '购买失败')
    }
  },

  openPay(e: WechatMiniprogram.TouchEvent) {
    const id = String(e.currentTarget.dataset['id'] || '')
    const nickname = String(e.currentTarget.dataset['nickname'] || '')
    if (!id) return
    this.setData({
      payOpen: true,
      payCandidateId: id,
      payNickname: nickname || '候选人',
    })
  },

  closePay() {
    if (this.data.paying) return
    this.setData({ payOpen: false, payCandidateId: '', payNickname: '' })
  },

  async confirmPay() {
    const user = store.get('user')
    const candidateId = this.data.payCandidateId
    if (!user || !candidateId) return
    this.setData({ paying: true })
    try {
      await purchaseAction('unlock_photo', user.id, candidateId)
      this.setData({ paying: false, payOpen: false, payCandidateId: '', payNickname: '' })
      toast('演示支付成功，已解锁照片', 'success')
      await this.load()
    } catch (err) {
      this.setData({ paying: false })
      toast(err instanceof Error ? err.message : '解锁失败')
    }
  },

  async onAddSlot() {
    const user = store.get('user')
    if (!user) return
    try {
      const res = await purchaseAction('add_match_slot', user.id)
      toast(res.notice || '已增加名额', 'success')
      await this.load()
    } catch (err) {
      toast(err instanceof Error ? err.message : '操作失败')
    }
  },

  onChat(e: WechatMiniprogram.TouchEvent) {
    const id = String(e.currentTarget.dataset['id'] || '')
    const name = String(e.currentTarget.dataset['nickname'] || '')
    if (!id) return
    wx.navigateTo({
      url: `/pages/harmony-chat/harmony-chat?candidateId=${encodeURIComponent(id)}&name=${encodeURIComponent(name)}`,
    })
  },

  async onInterest(e: WechatMiniprogram.TouchEvent) {
    const id = String(e.currentTarget.dataset['id'] || '')
    const user = store.get('user')
    if (!id || !user) return
    try {
      const res = await expressInterest(user.id, id)
      toast('已确认感兴趣', 'success')
      if (res.isMutual) {
        applyContactTab(this as never, true)
        wx.switchTab({ url: '/pages/crush/crush' })
        return
      }
      // iOS: stay on 合拍候选；卡片移入「已表达」
      await this.load()
    } catch (err) {
      toast(err instanceof Error ? err.message : '操作失败')
    }
  },

  openFeedback(e: WechatMiniprogram.TouchEvent) {
    const matchId = Number(e.currentTarget.dataset['matchId'] || 0)
    const candidateId = String(e.currentTarget.dataset['id'] || '')
    if (!matchId && !candidateId) return
    this.setData({
      feedbackVisible: true,
      feedbackMatchId: matchId || null,
      feedbackCandidateId: candidateId,
      feedbackText: '',
      feedbackSelectedTags: [],
      feedbackSubmitting: false,
    })
  },

  closeFeedback() {
    if (this.data.feedbackSubmitting) return
    this.setData({ feedbackVisible: false })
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

  async onFeedbackSubmit() {
    if (this.data.feedbackSubmitting) return
    this.setData({ feedbackSubmitting: true })
    try {
      await submitMatchFeedback({
        matchId: this.data.feedbackMatchId || this.data.feedbackCandidateId,
        candidateId: this.data.feedbackCandidateId || undefined,
        text: this.data.feedbackText.trim() || null,
        tags: this.data.feedbackSelectedTags.length
          ? this.data.feedbackSelectedTags
          : null,
      })
      toast('反馈已提交，谢谢你', 'success')
      this.setData({ feedbackVisible: false, feedbackSubmitting: false })
    } catch (err) {
      this.setData({ feedbackSubmitting: false })
      toast(err instanceof Error ? err.message : '提交失败')
    }
  },

  async onDeclineReceived(e: WechatMiniprogram.TouchEvent) {
    const matchId = String(e.currentTarget.dataset['matchId'] || '')
    if (!matchId) return
    const modal = await new Promise<WechatMiniprogram.ShowModalSuccessCallbackResult>((resolve) => {
      wx.showModal({
        title: '婉拒',
        content: '可以留一句原因，对方会看到。只有能练习的相处方式才会出现提升计划。',
        editable: true,
        placeholderText: '例如：聊天时感觉不太会接话',
        confirmText: '确认婉拒',
        success: resolve,
        fail: () => resolve({ confirm: false, cancel: true }),
      })
    })
    if (!modal.confirm) return
    const reason = (modal.content || '').trim()
    const list = this.data.received.map((r) =>
      r.matchId === matchId ? { ...r, declining: true } : r,
    )
    this.setData({ received: list })
    try {
      const res = await declineReceived(matchId, reason)
      const received = (res.received || []).map((r) => this.toViewReceived(r))
      this.setData({ received, receivedCount: received.length })
      toast(res.notice || '已婉拒', 'success')
    } catch (err) {
      this.setData({
        received: this.data.received.map((r) =>
          r.matchId === matchId ? { ...r, declining: false } : r,
        ),
      })
      toast(err instanceof Error ? err.message : '操作失败')
    }
  },
})
