import { store } from '../../store/store'
import { expressInterest, fetchCandidates, type MatchCandidate } from '../../api/match'
import { applyContactTab, refreshContactTab } from '../../utils/tabState'
import { toast } from '../../utils/toast'

interface ViewCandidate extends MatchCandidate {
  initial: string
  scoreText: string
}

Page({
  data: {
    loading: true,
    candidates: [] as ViewCandidate[],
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
    const hasMutual = await refreshContactTab(this as never, 1)
    if (hasMutual) {
      wx.switchTab({ url: '/pages/crush/crush' })
      return
    }
    await this.load()
  },

  async load() {
    this.setData({ loading: true })
    try {
      const res = await fetchCandidates()
      const candidates: ViewCandidate[] = (res.candidates || []).map((c) => {
        const score = c.matchScore ?? Math.floor(Math.random() * 30) + 70
        return {
          ...c,
          matchScore: score,
          scoreText: `${score}%`,
          initial: (c.nickname || '?').charAt(0),
        }
      })
      this.setData({ candidates, loading: false })
    } catch (e) {
      this.setData({ loading: false })
      toast(e instanceof Error ? e.message : '加载失败')
    }
  },

  openDetail(e: WechatMiniprogram.TouchEvent) {
    const id = String(e.currentTarget.dataset['id'] || '')
    if (!id) return
    wx.navigateTo({ url: `/pages/match-detail/match-detail?id=${encodeURIComponent(id)}` })
  },

  async onInterest(e: WechatMiniprogram.TouchEvent) {
    const id = String(e.currentTarget.dataset['id'] || '')
    const user = store.get('user')
    if (!id || !user) return
    try {
      const res = await expressInterest(user.id, id)
      toast('已表达心动', 'success')
      if (res.isMutual) {
        applyContactTab(this as never, true, 1)
        wx.switchTab({ url: '/pages/crush/crush' })
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : '操作失败')
    }
  },
})
