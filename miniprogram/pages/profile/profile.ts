// pages/profile/profile.ts
import { store } from '../../store/store'
import { getUser, patchUser } from '../../api/user'
import type { UserProfile, UserTraitItem } from '../../api/user'
import { apiRequest } from '../../api/client'
import { logger } from '../../utils/logger'
import { getDisplayName, formatTraitKey } from '../../utils/format'
import { showError, showSuccess } from '../../utils/toast'
import { CITY_OPTIONS, CITY_OTHER, normalizeCityName } from '../../utils/city'
interface VerifyDoc { doc_type: string; status: string; reviewer_note?: string | null }

interface TraitBar { label: string; value: number }
interface PersonalityTag { text: string }
interface DocEntry {
  icon: string
  label: string
  hint: string
  doc_type: string
  status: string   // 'approved' | 'pending' | 'none'
}

const TRAIT_LABEL_MAP: Record<string, Record<string, string>> = {
  attachment_style: { secure: '安全型依恋', anxious: '焦虑型依恋', avoidant: '回避型依恋', disorganized: '混乱型依恋' },
  communication_style: { direct: '直接沟通', indirect: '含蓄表达', expressive: '表达型', reserved: '内敛型' },
  love_language: { words: '言语肯定', acts: '服务行为', gifts: '礼物', time: '陪伴时光', touch: '身体接触' },
  conflict_style: { collaborative: '协作解决', avoidant: '回避冲突', competitive: '竞争型', accommodating: '顺应型' },
  lifestyle: { adventurous: '探险型', homebody: '居家型', balanced: '平衡型', social: '社交型' },
}

const DOC_META: Record<string, { label: string; icon: string; hint: string }> = {
  photo:   { label: '真实照片', icon: '📸', hint: '提升匹配率 +35%' },
  degree:  { label: '学历证书', icon: '🎓', hint: '学历认证' },
  salary:  { label: '收入证明', icon: '💼', hint: '财务透明' },
  video:   { label: '视频验证', icon: '🎥', hint: '真实身份' },
  id_card: { label: '身份证',   icon: '🪪', hint: '实名认证' },
}

const DOC_TYPE_ORDER = ['photo', 'degree', 'salary', 'video', 'id_card'] as const

const RELATIONSHIP_GOALS = ['寻求婚姻', '认真交往', '慢慢了解', '友谊优先']

function buildPersonalityTags(traits: UserTraitItem[]): PersonalityTag[] {
  const out: PersonalityTag[] = []
  for (const t of traits) {
    const map = TRAIT_LABEL_MAP[t.trait_key]
    if (map && t.trait_text && map[t.trait_text]) out.push({ text: map[t.trait_text] })
    if (out.length >= 3) break
  }
  return out
}

function buildTraitBars(traits: UserTraitItem[]): TraitBar[] {
  return traits
    .filter((t) => typeof t.trait_value === 'number' && (t.trait_value as number) >= 0 && (t.trait_value as number) <= 1)
    .slice(0, 4)
    .map((t) => ({ label: formatTraitKey(t.trait_key), value: t.trait_value as number }))
}

function buildTextTags(traits: UserTraitItem[]): string[] {
  return traits
    .filter((t) => t.trait_text && !t.trait_value)
    .slice(0, 6)
    .map((t) => t.trait_text as string)
}

function buildDocEntries(docs: VerifyDoc[]): DocEntry[] {
  const byType: Record<string, VerifyDoc> = {}
  for (const d of docs) byType[d.doc_type] = d

  return DOC_TYPE_ORDER.map((t) => {
    const meta = DOC_META[t]
    const existing = byType[t]
    return {
      icon: meta.icon,
      label: meta.label,
      hint: meta.hint,
      doc_type: t,
      status: existing ? existing.status : 'none',
    }
  })
}

Page({
  data: {
    loading: true,
    error: '',
    userId: 101,
    displayName: '',
    age: 28,
    location: '',
    onboardingStage: '',
    traitBars: [] as TraitBar[],
    personalityTags: [] as PersonalityTag[],
    textTags: [] as string[],
    aiPortraitText: '',
    cities: CITY_OPTIONS,
    cityIndex: 0,
    cityOther: false,
    customCity: '',
    selectedGoal: 0,
    goals: RELATIONSHIP_GOALS,
    docEntries: [] as DocEntry[],
    approvedCount: 0,
    pendingCount: 0,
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
    Promise.all([
      getUser(userId),
      apiRequest<{ user_id: number; documents: VerifyDoc[] }>('/verify/status'),
    ])
      .then(([profile, verifyData]: [UserProfile, { user_id: number; documents: VerifyDoc[] }]) => {
        const traits = profile.traits ?? []
        const traitBars = buildTraitBars(traits)
        const personalityTags = buildPersonalityTags(traits)
        const textTags = buildTextTags(traits)
        const aiPortraitText = profile.personality_portrait
          || '建档、日常陪伴和档案里还没有足够的原话。你开口之后，这里会按已经聊过的内容和档案里理解到的话写成人格画像，而不是只放标签。'
        const savedCity = profile.location || ''
        const known = CITY_OPTIONS.indexOf(savedCity)

        const docs = verifyData.documents ?? []
        const docEntries = buildDocEntries(docs)
        const approvedCount = docs.filter((d) => d.status === 'approved').length
        const pendingCount  = docs.filter((d) => d.status === 'pending').length

        this.setData({
          loading: false,
          displayName: profile.nickname || this.data.displayName,
          age: profile.age ?? 28,
          location: profile.location || '未填写',
          onboardingStage: profile.onboarding_stage,
          traitBars,
          personalityTags,
          textTags,
          aiPortraitText,
          cityIndex: known >= 0 ? known : CITY_OPTIONS.indexOf(CITY_OTHER),
          cityOther: known < 0 && !!savedCity,
          customCity: known < 0 ? savedCity : '',
          docEntries,
          approvedCount,
          pendingCount,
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

  onUploadTap(e: WechatMiniprogram.TouchEvent) {
    const docType = e.currentTarget.dataset.doctype as string
    wx.navigateTo({ url: `/pages/verify/verify?docType=${docType}` })
  },
})
