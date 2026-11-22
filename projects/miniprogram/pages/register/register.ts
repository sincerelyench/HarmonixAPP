import { register } from '../../api/auth'
import { store } from '../../store/store'
import { toast } from '../../utils/toast'
import { setPrivacyAccepted } from '../../utils/legalContent'
import { CITY_OPTIONS, CITY_OTHER, normalizeCityName } from '../../utils/city'

Page({
  data: {
    email: '',
    password: '',
    cities: [...CITY_OPTIONS, CITY_OTHER],
    cityIndex: 0,
    cityOther: false,
    customCity: '',
    loading: false,
    error: '',
    agreed: false,
  },

  onEmail(e: { detail: { value: string } }) {
    this.setData({ email: e.detail.value })
  },
  onPwd(e: { detail: { value: string } }) {
    this.setData({ password: e.detail.value })
  },

  onCityPick(e: { detail: { value: string } }) {
    const index = Number(e.detail.value)
    const name = this.data.cities[index] || ''
    this.setData({ cityIndex: index, cityOther: name === CITY_OTHER })
  },

  onCustomCity(e: { detail: { value: string } }) {
    this.setData({ customCity: e.detail.value })
  },

  onToggleAgree() {
    this.setData({ agreed: !this.data.agreed })
  },

  openTerms() {
    wx.navigateTo({ url: '/pages/legal/legal?doc=terms' })
  },

  openPrivacy() {
    wx.navigateTo({ url: '/pages/legal/legal?doc=privacy' })
  },

  async onSubmit() {
    if (this.data.loading) return
    if (!this.data.agreed) {
      this.setData({ error: '请先阅读并同意《用户服务协议》和《隐私政策》' })
      return
    }
    const email = this.data.email.trim().toLowerCase()
    const password = this.data.password
    const picked = this.data.cities[this.data.cityIndex] || ''
    const city = normalizeCityName(picked === CITY_OTHER ? this.data.customCity : picked)
    if (!email || !password) {
      this.setData({ error: '请填写邮箱和密码' })
      return
    }
    if (!city) {
      this.setData({ error: '请选择常住城市' })
      return
    }
    if (password.length < 6) {
      this.setData({ error: '密码至少需要 6 个字符' })
      return
    }
    this.setData({ loading: true, error: '' })
    try {
      const res = await register(email, password, city)
      if (!res.session?.user || !res.token) {
        this.setData({ error: '注册成功但未返回令牌，请升级后端 auth' })
        return
      }
      setPrivacyAccepted()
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
