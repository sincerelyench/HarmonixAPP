// pages/welcome/welcome.ts
import { store } from '../../store/store'
import { patchUser } from '../../api/user'
import { showError } from '../../utils/toast'
import { logger } from '../../utils/logger'

type Gender = 'male' | 'female' | 'other'

Page({
  data: {
    nickname: '',
    age: '',
    gender: '' as Gender | '',
    saving: false,
    showSafety: false,
    consentDone: false,
    showConsent: true,

    // UI helpers
    genderOptions: [
      { key: 'female', label: '女' },
      { key: 'male',   label: '男' },
      { key: 'other',  label: '其他' },
    ] as { key: Gender; label: string }[],
  },

  onLoad() {
    // Show consent modal on first load
    this.setData({ showConsent: true })
  },

  onShow() {
    logger.debug('welcome', 'onShow')
  },

  onNicknameInput(e: WechatMiniprogram.Input) {
    this.setData({ nickname: e.detail.value })
  },

  onAgeInput(e: WechatMiniprogram.Input) {
    this.setData({ age: e.detail.value })
  },

  onGenderTap(e: WechatMiniprogram.TouchEvent) {
    const key = e.currentTarget.dataset['key'] as Gender
    this.setData({ gender: key })
  },

  onToggleSafety() {
    this.setData({ showSafety: !this.data.showSafety })
  },

  onConsentConfirm() {
    this.setData({ showConsent: false, consentDone: true })
  },

  async _saveAndNavigate(dest: string) {
    const { nickname, age, gender } = this.data
    if (!nickname.trim() || !age.trim() || !gender) return
    const ageNum = parseInt(age, 10)
    if (!Number.isFinite(ageNum) || ageNum < 18 || ageNum > 99) {
      showError('年龄需在 18-99 岁之间')
      return
    }
    this.setData({ saving: true })
    try {
      await patchUser({
        nickname: nickname.trim(),
        gender,
        age: ageNum,
      })
    } catch (err) {
      // Non-fatal
      logger.warn('welcome', `patchUser failed: ${String(err)}`)
    } finally {
      this.setData({ saving: false })
    }
    wx.navigateTo({ url: dest })
  },

  onStartStory() {
    const { nickname, age, gender, saving, showConsent } = this.data
    const canProceed = nickname.trim().length > 0 && age.trim().length > 0 && gender !== ''
    if (showConsent || !canProceed || saving) return
    this._saveAndNavigate('/pages/onboarding/onboarding')
  },

  onViewMatches() {
    const { nickname, age, gender, saving, showConsent } = this.data
    const canProceed = nickname.trim().length > 0 && age.trim().length > 0 && gender !== ''
    if (showConsent || !canProceed || saving) return
    this._saveAndNavigate('/pages/matches/matches').then(() => {
      // switchTab after navigateTo fails is expected for tab pages
    }).catch(() => {
      wx.switchTab({ url: '/pages/matches/matches' })
    })
  },

  onSkip() {
    wx.navigateBack({ delta: 1 })
  },
})
