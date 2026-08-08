import { login } from '../../api/auth'
import { store } from '../../store/store'
import { hasCompletedOnboarding } from '../../utils/aiTab'
import { HA2_DEMO_LOGIN, HA2_DEMO_PASSWORD } from '../../config'
import { toast } from '../../utils/toast'

Page({
  data: {
    login: '',
    password: '',
    showPwd: false,
    loading: false,
    error: '',
  },

  onShow() {
    const user = store.get('user')
    const token = store.get('token')
    if (token && user) {
      this._goAfterLogin(user)
    }
  },

  onLoginInput(e: { detail: { value: string } }) {
    this.setData({ login: e.detail.value })
  },

  onPwdInput(e: { detail: { value: string } }) {
    this.setData({ password: e.detail.value })
  },

  onDemo() {
    this.setData({ login: HA2_DEMO_LOGIN, password: HA2_DEMO_PASSWORD })
    this.onSubmit()
  },

  async onSubmit() {
    if (this.data.loading) return
    const loginName = this.data.login.trim()
    const password = this.data.password
    if (!loginName || !password) {
      this.setData({ error: '请填写登录名和密码' })
      return
    }
    this.setData({ loading: true, error: '' })
    try {
      const res = await login(loginName, password)
      if (!res.session?.user || !res.token) {
        this.setData({ error: '登录失败：服务未返回会话令牌，请确认后端已部署最新 auth' })
        return
      }
      store.setSession(res.token, res.session.user)
      toast('登录成功', 'success')
      this._goAfterLogin(res.session.user)
    } catch (e) {
      this.setData({ error: e instanceof Error ? e.message : '登录失败' })
    } finally {
      this.setData({ loading: false })
    }
  },

  _goAfterLogin(user: { profile?: Record<string, unknown> | null }) {
    if (hasCompletedOnboarding(user)) {
      wx.switchTab({ url: '/pages/ai/ai' })
    } else {
      wx.redirectTo({ url: '/pages/onboarding/onboarding' })
    }
  },

  goRegister() {
    wx.navigateTo({ url: '/pages/register/register' })
  },
})
