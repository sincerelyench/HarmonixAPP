// pages/profile/profile.ts
import { store } from '../../store/store'
import { getUser, patchUser } from '../../api/user'
import type { UserProfile } from '../../api/user'
import { logger } from '../../utils/logger'
import { getDisplayName } from '../../utils/format'
import { showError, showSuccess } from '../../utils/toast'
import { CITY_OPTIONS, CITY_OTHER, normalizeCityName } from '../../utils/city'
const RELATIONSHIP_GOALS = ['寻求婚姻', '认真交往', '慢慢了解', '友谊优先']

Page({
  data: {
    loading: true,
    error: '',
    userId: 101,
    displayName: '',
    age: 28,
    location: '',
    onboardingStage: '',
    aiPortraitText: '',
    cities: CITY_OPTIONS,
    cityIndex: 0,
    cityOther: false,
    customCity: '',
    selectedGoal: 0,
    goals: RELATIONSHIP_GOALS,
  },

  onLoad() {
    const userId = store.get('currentUserId')
    const rawName = getDisplayName(userId)
    // getDisplayName returns the raw userId as a string when no nickname is stored.
    // Show a friendly placeholder instead of a bare number.
    const displayName = rawName && !/^\d+$/.test(rawName) ? rawName : '我的主页'
    this.setData({ userId, displayName })
    this._loadAll()
  },

  onShow() {
    const tabBar = this.getTabBar() as unknown as { init: (i: number) => void } | null
    tabBar?.init?.(3)
    this._loadAll()
  },

  onPullDownRefresh() {
    this._loadAll()
  },

  _loadAll() {
    this.setData({ loading: true, error: '' })
    const userId = this.data.userId
    getUser(userId)
      .then((profile: UserProfile) => {
        const aiPortraitText = profile.personality_portrait
          || '建档、日常陪伴和档案里还没有足够的原话。你开口之后，这里会按已经聊过的内容和档案里理解到的话写成人格画像，而不是只放标签。'
        const savedCity = profile.location || ''
        const known = CITY_OPTIONS.indexOf(savedCity)

        this.setData({
          loading: false,
          displayName: profile.nickname || this.data.displayName,
          age: profile.age ?? 28,
          location: profile.location || '未填写',
          onboardingStage: profile.onboarding_stage,
          aiPortraitText,
          cityIndex: known >= 0 ? known : CITY_OPTIONS.indexOf(CITY_OTHER),
          cityOther: known < 0 && !!savedCity,
          customCity: known < 0 ? savedCity : '',
        })
      })
      .catch((err) => {
        logger.error('profile', `load failed: ${String(err)}`)
        this.setData({ loading: false, error: (err as Error).message || '加载失败' })
      })
      .finally(() => {
        wx.stopPullDownRefresh()
      })
  },

  onGoalTap(e: WechatMiniprogram.TouchEvent) {
    const idx = e.currentTarget.dataset.index as number
    this.setData({ selectedGoal: idx })
    const goalText = RELATIONSHIP_GOALS[idx]
    if (!goalText) return
    showSuccess(`已选择：${goalText}`)
    // TODO: persist goal to backend when PATCH /user/me gains a relationship_goal field.
    logger.info('profile', `goal selected: ${goalText}`)
  },

  onCityPick(e: { detail: { value: string | number } }) {
    const index = Number(e.detail.value)
    const name = CITY_OPTIONS[index] || ''
    this.setData({ cityIndex: index, cityOther: name === CITY_OTHER })
  },

  onCustomCity(e: { detail: { value: string } }) {
    this.setData({ customCity: e.detail.value })
  },

  onSaveCity() {
    const picked = CITY_OPTIONS[this.data.cityIndex] || ''
    const city = normalizeCityName(picked === CITY_OTHER ? this.data.customCity : picked)
    if (!city) {
      showError('请选择常住城市')
      return
    }
    patchUser({ location: city })
      .then(() => showSuccess('常住城市已保存'))
      .catch((err) => showError((err as Error).message || '城市没有保存'))
  },

  onVerifyTap() {
    wx.navigateTo({ url: '/pages/verify/verify' })
  },

  onLegalTap(e: WechatMiniprogram.TouchEvent) {
    const doc = (e.currentTarget.dataset.doc as string) || 'privacy'
    wx.navigateTo({ url: `/pages/legal/legal?doc=${doc}` })
  },
})
