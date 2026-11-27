import { login } from '../../api/auth'
import { store } from '../../store/store'
import { hasCompletedOnboarding } from '../../utils/aiTab'
import { HA2_DEMO_LOGIN, HA2_DEMO_PASSWORD } from '../../config'
import { toast } from '../../utils/toast'
import { isPrivacyAccepted, setPrivacyAccepted } from '../../utils/legalContent'
import {
  PROVINCE_NAMES,
  cascadeColumns,
  citiesForProvince,
  normalizeCityName,
} from '../../utils/city'

Page({
  data: {
    login: '',
    password: '',
    provinceIndex: 0,
    cityIndex: 0,
    cascadeRange: cascadeColumns(0) as string[][],
    city: '',
    cityLabel: '请选择省 / 市',
    showPwd: false,
    loading: false,
    error: '',
    agreed: false,
  },

  onShow() {
    const user = store.get('user')
    const token = store.get('token')
    if (token && user && isPrivacyAccepted()) {
      this._goAfterLogin(user)
    }
  },

  onLoginInput(e: { detail: { value: string } }) {
    this.setData({ login: e.detail.value })
  },

  onPwdInput(e: { detail: { value: string } }) {
    this.setData({ password: e.detail.value })
  },

  onCityColumnChange(e: { detail: { column: number; value: number } }) {
    const { column, value } = e.detail
    if (column === 0) {
      const range = cascadeColumns(value)
      this.setData({
        provinceIndex: value,
        cityIndex: 0,
        cascadeRange: range,
      })
    } else {
      this.setData({ cityIndex: value })
    }
  },

  onCityPick(e: { detail: { value: number[] } }) {
    const [pIdx, cIdx] = e.detail.value
    const province = PROVINCE_NAMES[pIdx] || ''
    const cities = citiesForProvince(province)
    const city = normalizeCityName(cities[cIdx] || '')
    this.setData({
      provinceIndex: pIdx,
      cityIndex: cIdx,
      cascadeRange: cascadeColumns(pIdx),
      city,
      cityLabel: city ? `${province} · ${city}` : '请选择省 / 市',
    })
  },

  _cityName() {
    return normalizeCityName(this.data.city)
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

  onDemo() {
    if (!this.data.agreed) {
      this.setData({ error: '请先阅读并同意《用户服务协议》和《隐私政策》' })
      return
    }
    this.setData({ login: HA2_DEMO_LOGIN, password: HA2_DEMO_PASSWORD })
    this.onSubmit()
  },

  async onSubmit() {
    if (this.data.loading) return
    if (!this.data.agreed) {
      this.setData({ error: '请先阅读并同意《用户服务协议》和《隐私政策》' })
      return
    }
    const loginName = this.data.login.trim()
    const password = this.data.password
    const city = this._cityName()
    if (!loginName || !password) {
      this.setData({ error: '请填写登录名和密码' })
      return
    }
    if (!city) {
      this.setData({ error: '请选择常住城市' })
      return
    }
    this.setData({ loading: true, error: '' })
    try {
      const res = await login(loginName, password, city)
      if (!res.session?.user || !res.token) {
        this.setData({ error: '登录失败：服务未返回会话令牌，请确认后端已部署最新 auth' })
        return
      }
      setPrivacyAccepted()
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
