// pages/onboarding-review/onboarding-review.ts
import { store } from '../../store/store'
import { getUser } from '../../api/user'
import type { UserTraitItem } from '../../api/user'
import { showSuccess } from '../../utils/toast'
import { logger } from '../../utils/logger'
import { LAND_COMPANION_KEY } from '../../utils/aiTab'

// ── Enum value → Chinese label ────────────────────────────────────────────────
const ENUM_ZH: Record<string, string> = {
  // attachment_style
  secure:        '安全型依恋',
  anxious:       '焦虑型依恋',
  avoidant:      '回避型依恋',
  disorganized:  '混乱型依恋',
  // communication_style
  direct:        '直接表达',
  indirect:      '含蓄表达',
  expressive:    '情感外露',
  reserved:      '内敛克制',
  // love_language
  words:         '言语肯定',
  acts:          '行动服务',
  gifts:         '礼物',
  time:          '共度时光',
  touch:         '肢体接触',
  // conflict_style
  collaborative: '合作解决',
  accommodating: '顺应包容',
  competitive:   '据理力争',
  // financial_attitude
  saver:         '储蓄型',
  spender:       '消费型',
  balanced:      '均衡型',
  risk_taker:    '冒险型',
  // lifestyle
  adventurous:   '喜欢冒险',
  homebody:      '宅家舒适',
  social:        '社交活跃',
}

// ── Trait key → human-readable Chinese label for numeric traits ───────────────
// These replace the raw "60%" display for float-valued traits.
const NUMERIC_TRAIT_ZH: Record<string, (v: number) => string> = {
  extroversion: (v) => {
    if (v >= 0.7) return '外向开朗'
    if (v >= 0.4) return '内外向均衡'
    return '内向安静'
  },
  marriage_priority: (v) => {
    if (v >= 0.7) return '结婚意愿强烈'
    if (v >= 0.4) return '对婚姻持开放态度'
    return '不急于结婚'
  },
}

// ── Section classification (mirrors frontend logic) ──────────────────────────
const STRENGTH_KEYWORDS  = ['open', 'stable', 'empathy', 'warm', 'flexible', 'curious', 'honest', 'secure', 'trust', 'calm', 'adaptab', 'extroversion', 'communication', 'love_language', 'lifestyle', 'attachment']
const CHALLENGE_KEYWORDS = ['anxious', 'avoidant', 'conflict', 'fearful', 'insecure', 'dismissive', 'dependent', 'impulsive', 'conflict_style', 'financial']
const IDEAL_KEYWORDS     = ['ideal', 'partner', 'want', 'seek', 'prefer', '希望', '期待', '想要', 'family_vision', 'values']

type SectionKey = 'strength' | 'challenge' | 'ideal' | 'priority'

function classifyTrait(key: string): SectionKey {
  const k = key.toLowerCase()
  if (CHALLENGE_KEYWORDS.some((kw) => k.includes(kw))) return 'challenge'
  if (IDEAL_KEYWORDS.some((kw) => k.includes(kw))) return 'ideal'
  if (k.includes('goal') || k.includes('priority') || k.includes('timeline') || k.includes('目标') || k.includes('优先') || k === 'marriage_priority') return 'priority'
  if (STRENGTH_KEYWORDS.some((kw) => k.includes(kw))) return 'strength'
  return 'strength'
}

function getTraitDisplay(t: UserTraitItem): string {
  // 1. Prefer trait_text if available (already Chinese from LLM)
  if (t.trait_text) return t.trait_text

  // 2. Numeric traits: map to descriptive Chinese label instead of raw %
  if (typeof t.trait_value === 'number') {
    const numericFn = NUMERIC_TRAIT_ZH[t.trait_key]
    if (numericFn) return numericFn(t.trait_value)
    // Unknown numeric trait — skip rather than show confusing %
    return ''
  }

  return ''
}

// Translate a display string: if it matches a known English enum value, return Chinese.
// Also handles comma-separated values lists (e.g. trait_text = "trust, honest, growth").
function translateDisplay(display: string): string {
  // Try direct enum lookup first
  const direct = ENUM_ZH[display.trim().toLowerCase()]
  if (direct) return direct

  // Check if it looks like a comma-separated list of values
  if (display.includes(',')) {
    const parts = display.split(',').map((p) => p.trim())
    const translated = parts.map((p) => ENUM_ZH[p.toLowerCase()] ?? p)
    return translated.join('，')
  }

  return display
}

interface SectionItem {
  key: SectionKey
  label: string
  emoji: string
  color: string
  bg: string
  tags: string[]
}

Page({
  data: {
    loading: true,
    sections: [] as SectionItem[],
  },

  onLoad() {
    this._loadTraits()
  },

  _loadTraits() {
    const userId = store.get('currentUserId')
    this.setData({ loading: true })

    getUser(userId)
      .then((profile) => {
        const grouped: Record<SectionKey, string[]> = {
          strength: [], challenge: [], ideal: [], priority: [],
        }

        for (const t of profile.traits) {
          const display = getTraitDisplay(t)
          if (!display) continue
          const section = classifyTrait(t.trait_key)
          grouped[section].push(translateDisplay(display))
        }

        // Ensure at least one placeholder per section
        if (grouped.strength.length === 0)  grouped.strength.push('待补充')
        if (grouped.challenge.length === 0) grouped.challenge.push('待补充')
        if (grouped.ideal.length === 0)     grouped.ideal.push('真诚可靠')
        if (grouped.priority.length === 0)  grouped.priority.push('认真交往')

        const sections: SectionItem[] = [
          { key: 'strength',  label: '你的优势',   emoji: '✨', color: '#16a34a', bg: '#f0fdf4', tags: grouped.strength  },
          { key: 'challenge', label: '需要留意',   emoji: '🔍', color: '#d97706', bg: '#fffbeb', tags: grouped.challenge },
          { key: 'ideal',     label: '理想画像',   emoji: '💫', color: '#8B3A3A', bg: '#fff5f5', tags: grouped.ideal     },
          { key: 'priority',  label: '关系优先级', emoji: '🎯', color: '#6d28d9', bg: '#f5f3ff', tags: grouped.priority  },
        ]

        this.setData({ sections, loading: false })
      })
      .catch((err) => {
        logger.error('onboarding-review', `getUser failed: ${String(err)}`)
        this.setData({ loading: false })
      })
  },

  onTagEdit(e: WechatMiniprogram.TouchEvent) {
    const sectionIdx = e.currentTarget.dataset['sectionIdx'] as number
    const tagIdx = e.currentTarget.dataset['tagIdx'] as number
    const currentValue = this.data.sections[sectionIdx].tags[tagIdx]

    wx.showModal({
      title: '编辑标签',
      editable: true,
      placeholderText: currentValue,
      content: currentValue,
      success: (res) => {
        if (res.confirm && res.content?.trim()) {
          const sections = this.data.sections.map((s, si) => {
            if (si !== sectionIdx) return s
            const tags = [...s.tags]
            tags[tagIdx] = res.content!.trim()
            return { ...s, tags }
          })
          this.setData({ sections })
        }
      },
    })
  },

  onTagRemove(e: WechatMiniprogram.TouchEvent) {
    const sectionIdx = e.currentTarget.dataset['sectionIdx'] as number
    const tagIdx = e.currentTarget.dataset['tagIdx'] as number
    const sections = this.data.sections.map((s, si) => {
      if (si !== sectionIdx) return s
      return { ...s, tags: s.tags.filter((_, i) => i !== tagIdx) }
    })
    this.setData({ sections })
  },

  onAddTag(e: WechatMiniprogram.TouchEvent) {
    const sectionIdx = e.currentTarget.dataset['sectionIdx'] as number
    wx.showModal({
      title: '添加标签',
      editable: true,
      placeholderText: '输入新标签',
      success: (res) => {
        if (res.confirm && res.content?.trim()) {
          const sections = this.data.sections.map((s, si) => {
            if (si !== sectionIdx) return s
            return { ...s, tags: [...s.tags, res.content!.trim()] }
          })
          this.setData({ sections })
        }
      },
    })
  },

  onConfirm() {
    const sections = this.data.sections || []
    const byKey: Record<string, string[]> = {}
    for (const s of sections) {
      byKey[s.key] = (s.tags || []).map((t: string) => t)
    }
    void (async () => {
      try {
        const { patchRelationshipProfile } = require('../../api/user') as typeof import('../../api/user')
        await patchRelationshipProfile({
          self_profile: byKey.strength || [],
          ideal_partner_profile: byKey.ideal || [],
          relationship_priorities: byKey.priority || [],
          growth_plan: byKey.challenge || [],
        })
      } catch {
        // Non-fatal
      }
      showSuccess('档案已确认 ✨')
      wx.setStorageSync(LAND_COMPANION_KEY, '1')
      wx.switchTab({ url: '/pages/discover/discover' })
    })()
  },

  onGoProfile() {
    wx.navigateTo({ url: '/pages/profile/profile' })
  },
})
