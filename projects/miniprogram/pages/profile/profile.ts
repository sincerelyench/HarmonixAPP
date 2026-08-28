import { logout } from '../../api/auth'
import { store } from '../../store/store'
import { API_BASE_URL } from '../../config'
import { refreshContactTab } from '../../utils/tabState'
import { toast } from '../../utils/toast'

Page({
  data: {
    nickname: '用户',
    email: '',
    ageText: '',
    initial: '合',
    apiBase: API_BASE_URL,
  },

  onShow() {
    this.getTabBar?.()?.init?.(3)
    void refreshContactTab(this as never, 3)
    const user = store.get('user')
    if (!store.get('token') || !user) {
      wx.redirectTo({ url: '/pages/login/login' })
      return
    }
    const nickname = user.nickname || user.email || '用户'
    this.setData({
      nickname,
      email: user.email,
      ageText: user.age ? `${user.age}岁` : '',
      initial: nickname.charAt(0),
      apiBase: API_BASE_URL,
    })
  },

  goSettings() {
    wx.navigateTo({ url: '/pages/settings/settings' })
  },

  goOnboarding() {
    wx.navigateTo({ url: '/pages/onboarding/onboarding' })
  },

  goLegal(e: { currentTarget: { dataset: { doc?: string } } }) {
    const doc = e.currentTarget.dataset.doc || 'privacy'
    wx.navigateTo({ url: `/pages/legal/legal?doc=${doc}` })
  },

  async onLogout() {
    try {
      await logout()
    } catch {
      // ignore
    }
    store.clear()
    toast('已退出')
    wx.reLaunch({ url: '/pages/login/login' })
  },
})
