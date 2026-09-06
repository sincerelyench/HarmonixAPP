import { API_BASE_URL, LOCAL_API_BASE, PRODUCTION_API_BASE } from '../../config'
import { toast } from '../../utils/toast'

const STORAGE_KEY = 'ha2_api_base'

Page({
  data: {
    apiBase: API_BASE_URL,
  },

  onShow() {
    try {
      const override = wx.getStorageSync(STORAGE_KEY)
      this.setData({
        apiBase: typeof override === 'string' && override ? override : API_BASE_URL,
      })
    } catch {
      this.setData({ apiBase: API_BASE_URL })
    }
  },

  onBase(e: { detail: { value: string } }) {
    this.setData({ apiBase: e.detail.value })
  },

  saveBase() {
    const v = this.data.apiBase.trim().replace(/\/+$/, '')
    if (!v.startsWith('http')) {
      toast('请输入以 http 开头的地址')
      return
    }
    wx.setStorageSync(STORAGE_KEY, v)
    toast('已保存，请重新编译小程序后生效', 'success')
  },

  resetBase() {
    wx.removeStorageSync(STORAGE_KEY)
    this.setData({ apiBase: PRODUCTION_API_BASE })
    toast(`已恢复默认 ${PRODUCTION_API_BASE}`)
  },

  useDeployed() {
    wx.setStorageSync(STORAGE_KEY, PRODUCTION_API_BASE)
    this.setData({ apiBase: PRODUCTION_API_BASE })
    toast('已切换到已部署后端，请重新编译后生效', 'success')
  },

  useLocal() {
    wx.setStorageSync(STORAGE_KEY, LOCAL_API_BASE)
    this.setData({ apiBase: LOCAL_API_BASE })
    toast('已切换到本机，请重新编译后生效', 'success')
  },

  openTerms() {
    wx.navigateTo({ url: '/pages/legal/legal?doc=terms' })
  },

  openPrivacy() {
    wx.navigateTo({ url: '/pages/legal/legal?doc=privacy' })
  },
})
