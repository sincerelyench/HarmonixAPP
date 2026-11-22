// pages/intro/intro.ts
// P3: 4-step Intro gate (mirrors frontend/src/pages/Intro.tsx)
// Steps 0-2: philosophy slides. Step 3: profile form + consent modal.
// NO skip button on any step. On consent confirm → write storage → /onboarding.

import { INTRO_STORAGE_KEY } from '../../utils/constants'
import { setPrivacyAccepted } from '../../utils/legalContent'
import { CITY_OPTIONS, CITY_OTHER, normalizeCityName, confirmCityThisLaunch } from '../../utils/city'

const INFO_STEPS = [
  {
    icon: '💔',
    tag: '01 · 婚恋痛点',
    title: '相亲市场的三大困境',
    bullets: [
      '见面聊不深，不知道对方真实的价值观',
      '条件匹配了，相处起来却格格不入',
      '反复相亲消耗，不知道问题出在哪里',
    ],
    hint: '我们从这里出发，帮你真正解决问题',
  },
  {
    icon: '🎯',
    tag: '02 · 预期管理',
    title: '我们能做什么，做不到什么',
    bullets: [
      '✓ 帮你梳理自己——真实的性格、价值观和需求',
      '✓ 找到特质上高度契合的候选人，而不是条件对齐',
      '✗ 无法保证每一对都走到最后',
      '✗ 无法替代真实相处中的双向磨合',
    ],
    hint: '诚实面对，才能找到真正合适的人',
  },
  {
    icon: '🤝',
    tag: '03 · 承诺陪伴',
    title: '合拍陪你走完每一步',
    bullets: [
      '从第一次对话到双方确认心动',
      '全程分析，帮你读懂自己和对方',
      '遇到困惑随时找助手 聊，不是一个人面对',
    ],
    hint: '开始吧，你值得一段真实而深刻的关系',
  },
]

const TOTAL_STEPS = INFO_STEPS.length + 1 // 3 slides + 1 profile form

type Gender = 'male' | 'female'

Page({
  data: {
    step: 0,
    totalSteps: TOTAL_STEPS,
    stepDots: Array.from({ length: TOTAL_STEPS }, (_, i) => i),
    infoSteps: INFO_STEPS,
    current: INFO_STEPS[0],
    isFormStep: false,

    // Step 4 form data
    nickname: '',
    age: '',
    cities: CITY_OPTIONS,
    cityIndex: 0,
    cityPicked: false,
    cityOther: false,
    customCity: '',
    gender: '' as Gender | '',
    genderOptions: [
      { key: 'male', label: '男' },
      { key: 'female', label: '女' },
    ] as { key: Gender; label: string }[],

    // Consent modal
    showConsent: false,
    agreedTerms: false,
    agreedPrivacy: false,
  },

  onLoad() {
    this._updateStep(0)
  },

  _updateStep(step: number) {
    const isFormStep = step === INFO_STEPS.length
    this.setData({
      step,
      current: isFormStep ? null : INFO_STEPS[step],
      isFormStep,
    })
  },

  onNext() {
    const { step } = this.data
    if (step < TOTAL_STEPS - 1) {
      this._updateStep(step + 1)
    }
    // On form step, "下一步" does nothing — CTA is "开始我的故事"
  },

  // Form step: CTA tap opens consent modal (only if nickname is filled)
  onStartStory() {
    const { nickname, saving } = this.data as typeof this.data & { saving?: boolean }
    const picked = this.data.cities[this.data.cityIndex] || ''
    const city = normalizeCityName(picked === CITY_OTHER ? this.data.customCity : picked)
    if (!nickname.trim() || !city || saving) return
    this.setData({ showConsent: true })
  },

  onNicknameInput(e: WechatMiniprogram.Input) {
    this.setData({ nickname: e.detail.value })
  },

  onAgeInput(e: WechatMiniprogram.Input) {
    this.setData({ age: e.detail.value })
  },

  onCityPick(e: { detail: { value: string | number } }) {
    const index = Number(e.detail.value)
    const name = this.data.cities[index] || ''
    this.setData({ cityIndex: index, cityPicked: true, cityOther: name === CITY_OTHER })
  },

  onCustomCity(e: { detail: { value: string } }) {
    this.setData({ customCity: e.detail.value })
  },

  onGenderTap(e: WechatMiniprogram.TouchEvent) {
    const key = e.currentTarget.dataset['key'] as Gender
    this.setData({ gender: key })
  },

  onToggleTerms() {
    this.setData({ agreedTerms: !this.data.agreedTerms })
  },

  onTogglePrivacy() {
    this.setData({ agreedPrivacy: !this.data.agreedPrivacy })
  },

  openTerms() {
    wx.navigateTo({ url: '/pages/legal/legal?doc=terms' })
  },

  openPrivacy() {
    wx.navigateTo({ url: '/pages/legal/legal?doc=privacy' })
  },

  onConsentConfirm() {
    if (!this.data.agreedTerms || !this.data.agreedPrivacy) {
      wx.showToast({ title: '请先阅读并同意协议', icon: 'none' })
      return
    }
    this.setData({ showConsent: false })
    setPrivacyAccepted()
    const app = getApp<IAppOption>()
    app.startLoginAfterConsent()
    this._saveProfileAndNavigate()
  },

  onConsentCancel() {
    this.setData({ showConsent: false })
  },

  async _saveProfileAndNavigate() {
    const { nickname, age, gender } = this.data
    // Wait for login after consent so patchUser has a token
    const app = getApp<IAppOption>()
    await app.waitForLogin()
    // Persist profile + intro_seen stage (best-effort)
    try {
      const { patchUser, patchUserSettings } = require('../../api/user') as typeof import('../../api/user')
      const ageNum = age ? parseInt(age, 10) : undefined
      const picked = this.data.cities[this.data.cityIndex] || ''
      const city = normalizeCityName(picked === CITY_OTHER ? this.data.customCity : picked)
      await patchUser({
        nickname: nickname.trim(),
        ...(gender ? { gender } : {}),
        ...(ageNum && Number.isFinite(ageNum) ? { age: ageNum } : {}),
        ...(city ? { location: city } : {}),
        onboarding_stage: 'intro_seen',
      })
      if (city) confirmCityThisLaunch()
      // Consent modal currently has no photo/avatar toggles in miniprogram UI;
      // keep defaults false until UI ships those switches.
      await patchUserSettings({
        consent_share_photo: false,
        consent_share_avatar: false,
      }).catch(() => undefined)
    } catch {
      // Non-fatal
    }
    wx.setStorageSync(INTRO_STORAGE_KEY, '1')
    wx.redirectTo({ url: '/pages/onboarding/onboarding' })
  },
})
