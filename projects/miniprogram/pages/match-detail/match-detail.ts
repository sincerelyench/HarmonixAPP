import { store } from '../../store/store'
import {
  expressInterest,
  fetchMatchBundle,
  purchaseAction,
  type MatchItem,
} from '../../api/match'
import { resolveHa2AssetUrl } from '../../config'
import { toast } from '../../utils/toast'
import { scoreKeyLabel, matchStatusLabel } from '../../utils/displayLabels'

const HEARTBEAT_THRESHOLD = 0.8

Page({
  data: {
    id: '',
    row: null as (MatchItem & { name: string; photoUrl: string; unlocked: boolean }) | null,
    interestsText: '',
    priceText: '10',
    payOpen: false,
    paying: false,
    scoreText: '',
    statusText: '',
    breakdown: [] as Array<{ key: string; label: string; pct: string }>,
    checks: [] as Array<{ ok: boolean; label: string }>,
    showConfirm: false,
    showCrushEntry: false,
  },

  onLoad(query: Record<string, string | undefined>) {
    const id = query.id || ''
    this.setData({ id })
    void this.load(id)
  },

  async load(id: string) {
    try {
      const res = await fetchMatchBundle()
      const price = res.billing?.perActionPriceYuan || res.photoUnlock?.priceYuan || 10
      const covered = Boolean(res.billing?.hasActiveCoverage)
      const unlockedIds = res.billing?.unlockedCandidateIds || []
      let row = (res.matches || []).find(
        (x) => String(x.candidate_id || x.candidate_user_id) === id,
      )
      if (!row) {
        const expressed = (res.expressed || []).find((e) => e.target_user_id === id)
        if (expressed) {
          row = {
            id: Number(expressed.match_id) || 0,
            candidate_user_id: expressed.target_user_id,
            candidate_id: expressed.target_user_id,
            score: expressed.score ?? 0,
            status: expressed.status,
            ai_reason_text: expressed.ai_reason_text || '',
            confirmed_by_me: true,
            photo_unlocked: Boolean(expressed.profile?.photo_url),
            profile: expressed.profile,
          }
        }
      }
      if (!row) {
        toast('候选人不存在')
        return
      }
      const name = row.profile?.nickname || '候选人'
      const candId = String(row.candidate_id || row.candidate_user_id)
      const unlocked = Boolean(
        row.photo_unlocked || covered || unlockedIds.includes(candId),
      )
      const preview = unlocked ? row.profile?.photo_url || '' : ''
      const score = row.score || 0
      const eligible = score > HEARTBEAT_THRESHOLD
      const status =
        row.status === 'heartbeat'
          ? '已进入心动'
          : row.status === 'mutual'
            ? eligible
              ? '双向确认 · 可进心动'
              : '双向确认'
            : '待双方确认'
      const breakdown = Object.entries(row.score_breakdown || {})
        .sort((a, b) => b[1] - a[1])
        .map(([key, v]) => ({
          key,
          label: scoreKeyLabel(key),
          pct: `${Math.round(v * 100)}%`,
        }))
      const confirmed = Boolean(row.confirmed_by_me) || row.status === 'mutual' || row.status === 'heartbeat'
      const checks = [
        { ok: eligible, label: `匹配分 > ${Math.round(HEARTBEAT_THRESHOLD * 100)}%` },
        { ok: confirmed, label: '你已确认感兴趣' },
        {
          ok: row.status === 'mutual' || row.status === 'heartbeat',
          label: '对方已确认感兴趣',
        },
      ]
      this.setData({
        priceText: String(price),
        row: {
          ...row,
          name,
          photoUrl: resolveHa2AssetUrl(preview),
          unlocked,
        },
        interestsText: (row.profile?.matched_preferences || []).join(' · '),
        scoreText: `${Math.round(score * 100)}%`,
        statusText: status,
        breakdown,
        checks,
        showConfirm: !confirmed && row.status === 'pending',
        showCrushEntry: row.status === 'mutual' || row.status === 'heartbeat',
      })
    } catch (e) {
      toast(e instanceof Error ? e.message : '加载失败')
    }
  },

  openPay() {
    this.setData({ payOpen: true })
  },
  closePay() {
    if (this.data.paying) return
    this.setData({ payOpen: false })
  },

  async confirmPay() {
    const user = store.get('user')
    const id = this.data.id
    const row = this.data.row
    if (!user || !id || !row) return
    this.setData({ paying: true })
    try {
      await purchaseAction('unlock_photo', user.id, id)
      this.setData({
        paying: false,
        payOpen: false,
        row: { ...row, unlocked: true, photo_unlocked: true },
      })
      toast('演示支付成功，已解锁照片', 'success')
      await this.load(id)
    } catch (e) {
      this.setData({ paying: false })
      toast(e instanceof Error ? e.message : '解锁失败')
    }
  },

  async onInterest() {
    const user = store.get('user')
    const id = this.data.id
    if (!user || !id) return
    try {
      const res = await expressInterest(user.id, id)
      toast('已确认感兴趣', 'success')
      if (res.isMutual) {
        store.set('hasMutualContact', true)
        wx.switchTab({ url: '/pages/crush/crush' })
      } else {
        // iOS DecisionView stays in flow; list refresh via switch back to match
        wx.switchTab({ url: '/pages/match/match' })
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : '操作失败')
    }
  },

  openChat() {
    const id = this.data.id
    const name = this.data.row?.name || ''
    if (!id) return
    wx.navigateTo({
      url: `/pages/harmony-chat/harmony-chat?candidateId=${encodeURIComponent(id)}&name=${encodeURIComponent(name)}`,
    })
  },

  goCrush() {
    wx.switchTab({ url: '/pages/crush/crush' })
  },

  goBackMatch() {
    wx.navigateBack({ fail: () => wx.switchTab({ url: '/pages/match/match' }) })
  },
})
