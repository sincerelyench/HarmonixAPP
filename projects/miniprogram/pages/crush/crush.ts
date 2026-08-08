import { store } from '../../store/store'
import { fetchCrushes, type CrushItem } from '../../api/match'
import { applyContactTab, refreshContactTab } from '../../utils/tabState'
import { toast } from '../../utils/toast'

const AI_TOOLS = [
  { id: 'love-butler', name: '恋爱全案管家', desc: '约会方案策划' },
  { id: 'emotional-safe', name: '情感资产保险箱', desc: 'TA的偏好记忆库' },
  { id: 'tactical-first-aid', name: '战术急救包', desc: '化解尴尬时刻' },
]

interface ViewCrush extends CrushItem {
  initial: string
  candidate: NonNullable<CrushItem['candidate']>
}

Page({
  data: {
    loading: true,
    crushes: [] as ViewCrush[],
    statusMood: 'Feeling hopeful',
    tools: AI_TOOLS,
  },

  onShow() {
    const user = store.get('user')
    if (!store.get('token') || !user) {
      wx.redirectTo({ url: '/pages/login/login' })
      return
    }
    void this.bootstrap(user.id)
  },

  async bootstrap(userId: string) {
    const hasMutual = await refreshContactTab(this as never, 1)
    if (!hasMutual) {
      wx.switchTab({ url: '/pages/match/match' })
      return
    }
    await this.load(userId)
  },

  async load(userId: string) {
    this.setData({ loading: true })
    try {
      const res = await fetchCrushes(userId)
      const crushes: ViewCrush[] = (res.crushes || []).map((c) => {
        const candidate = c.candidate || { id: '', nickname: '未知', age: 0, bio: '' }
        return {
          ...c,
          candidate,
          initial: (candidate.nickname || '?').charAt(0),
        }
      })
      const hasMutual = crushes.some((c) => c.status === 'mutual')
      applyContactTab(this as never, hasMutual, 1)
      this.setData({ crushes, loading: false })
      if (!hasMutual) {
        wx.switchTab({ url: '/pages/match/match' })
      }
    } catch (e) {
      this.setData({ loading: false })
      toast(e instanceof Error ? e.message : '加载失败')
    }
  },

  goMatch() {
    applyContactTab(this as never, false, 1)
    wx.switchTab({ url: '/pages/match/match' })
  },

  openChat(e: WechatMiniprogram.TouchEvent) {
    const id = String(e.currentTarget.dataset['id'] || '')
    if (!id) return
    wx.navigateTo({ url: `/pages/crush-chat/crush-chat?id=${encodeURIComponent(id)}` })
  },
})
