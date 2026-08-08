import { register } from '../../api/auth'
import { store } from '../../store/store'
import { toast } from '../../utils/toast'

Page({
  data: { email: '', password: '', loading: false, error: '' },

  onEmail(e: { detail: { value: string } }) {
    this.setData({ email: e.detail.value })
  },
  onPwd(e: { detail: { value: string } }) {
    this.setData({ password: e.detail.value })
  },

  async onSubmit() {
    if (this.data.loading) return
    const email = this.data.email.trim().toLowerCase()
    const password = this.data.password
    if (!email || !password) {
      this.setData({ error: '请填写邮箱和密码' })
      return
    }
    if (password.length < 6) {
      this.setData({ error: '密码至少需要 6 个字符' })
      return
    }
    this.setData({ loading: true, error: '' })
    try {
      const res = await register(email, password)
      if (!res.session?.user || !res.token) {
        this.setData({ error: '注册成功但未返回令牌，请升级后端 auth' })
        return
      }
      store.setSession(res.token, res.session.user)
      toast('注册成功', 'success')
      wx.redirectTo({ url: '/pages/onboarding/onboarding' })
    } catch (e) {
      this.setData({ error: e instanceof Error ? e.message : '注册失败' })
    } finally {
      this.setData({ loading: false })
    }
  },

  goLogin() {
    wx.navigateBack()
  },
})
