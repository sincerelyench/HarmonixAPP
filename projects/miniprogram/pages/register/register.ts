import { register } from '../../api/auth'
import { store } from '../../store/store'
import { toast } from '../../utils/toast'
import { setPrivacyAccepted } from '../../utils/legalContent'
import {
  PROVINCE_NAMES,
  cascadeColumns,
  citiesForProvince,
  normalizeCityName,
} from '../../utils/city'

Page({
  data: {
    email: '',
    password: '',
    provinceIndex: 0,
    cityIndex: 0,
    cascadeRange: cascadeColumns(0) as string[][],
    city: '',
    cityLabel: '请选择省 / 市',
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

  onCityColumnChange(e: { detail: { column: number; value: number } }) {
    const { column, value } = e.detail
    if (column === 0) {
      this.setData({
        provinceIndex: value,
        cityIndex: 0,
        cascadeRange: cascadeColumns(value),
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

  async onSubmit() {
    if (this.data.loading) return
    if (!this.data.agreed) {
      this.setData({ error: '请先阅读并同意《用户服务协议》和《隐私政策》' })
      return
    }
    const email = this.data.email.trim().toLowerCase()
    const password = this.data.password
    const city = this._cityName()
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
