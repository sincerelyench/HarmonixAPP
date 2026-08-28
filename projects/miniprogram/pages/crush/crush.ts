import { store } from '../../store/store'
import { fetchCrushes, type CrushItem } from '../../api/match'
import { applyContactTab, refreshContactTab } from '../../utils/tabState'
import { toast } from '../../utils/toast'

const AI_TOOLS = [
  { id: 'love-butler', name: '恋爱全案管家', desc: '个性化约见方案' },
  { id: 'emotional-safe', name: '情感资产保险箱', desc: 'TA的偏好记忆库' },
  { id: 'tactical-first-aid', name: '挽回和急救', desc: '化解尴尬时刻' },
  { id: 'opening', name: '开场白 / 帮我回复', desc: '聊天中的 助手辅助草稿' },
]

interface ViewCrush extends CrushItem {
  initial: string
  candidate: NonNullable<CrushItem['candidate']>
}

Page({
  data: {
    loading: true,
    crushes: [] as ViewCrush[],
    statusMood: '满怀希望',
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
    await refreshContactTab(this as never, 2)
    await this.load(userId)
  },

  async load(userId: string) {
    this.setData({ loading: true })
    try {
      const res = await fetchCrushes(userId)
      const crushes: ViewCrush[] = (res.crushes || [])
        .filter((c) => c.status === 'mutual')
        .slice(0, 1)
        .map((c) => {
        const candidate = c.candidate || { id: '', nickname: '未知', age: 0, bio: '' }
        return {
          ...c,
          candidate,
          initial: (candidate.nickname || '?').charAt(0),
        }
      })
      const hasMutual = crushes.length > 0
      applyContactTab(this as never, hasMutual, 2)
      this.setData({ crushes, loading: false })
    } catch (e) {
      this.setData({ loading: false })
      toast(e instanceof Error ? e.message : '加载失败')
    }
  },

  goMatch() {
    wx.switchTab({ url: '/pages/match/match' })
  },

  openChat(e: WechatMiniprogram.TouchEvent) {
    const id = String(e.currentTarget.dataset['id'] || '')
    if (!id) return
    wx.navigateTo({ url: `/pages/crush-chat/crush-chat?id=${encodeURIComponent(id)}` })
  },

  openTool(e: WechatMiniprogram.TouchEvent) {
    const toolId = String(e.currentTarget.dataset['id'] || '')
    const first = this.data.crushes[0]
    if (!first) {
      toast('先在合拍里确认一位心动对象')
      return
    }
    const q = toolId ? `&tool=${encodeURIComponent(toolId)}` : ''
    wx.navigateTo({
      url: `/pages/crush-chat/crush-chat?id=${encodeURIComponent(first.id)}${q}`,
    })
  },
})
