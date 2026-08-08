import { store } from '../../store/store'
import { expressInterest, fetchCandidates, type MatchCandidate } from '../../api/match'
import { toast } from '../../utils/toast'

Page({
  data: {
    id: '',
    candidate: null as (MatchCandidate & { initial: string }) | null,
    interestsText: '',
  },

  onLoad(query: Record<string, string | undefined>) {
    const id = query.id || ''
    this.setData({ id })
    void this.load(id)
  },

  async load(id: string) {
    try {
      const res = await fetchCandidates()
      const c = (res.candidates || []).find((x) => x.id === id)
      if (!c) {
        toast('候选人不存在')
        return
      }
      const interests = c.profile?.interests || []
      this.setData({
        candidate: { ...c, initial: (c.nickname || '?').charAt(0) },
        interestsText: interests.join(' · '),
      })
    } catch (e) {
      toast(e instanceof Error ? e.message : '加载失败')
    }
  },

  async onInterest() {
    const user = store.get('user')
    const id = this.data.id
    if (!user || !id) return
    try {
      const res = await expressInterest(user.id, id)
      toast('已表达心动', 'success')
      if (res.isMutual) {
        store.set('hasMutualContact', true)
        wx.switchTab({ url: '/pages/crush/crush' })
      } else {
        wx.switchTab({ url: '/pages/match/match' })
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : '操作失败')
    }
  },
})

