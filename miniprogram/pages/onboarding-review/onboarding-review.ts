// pages/onboarding-review/onboarding-review.ts
import { store } from '../../store/store'
import { getUser } from '../../api/user'
import type { UserTraitItem } from '../../api/user'
import { logger } from '../../utils/logger'

// ── Section classification (mirrors frontend logic) ──────────────────────────
const STRENGTH_KEYWORDS  = ['open', 'stable', 'empathy', 'warm', 'flexible', 'curious', 'honest', 'secure', 'trust', 'calm', 'adaptab']
const CHALLENGE_KEYWORDS = ['anxious', 'avoidant', 'conflict', 'fearful', 'insecure', 'dismissive', 'dependent', 'impulsive']
const IDEAL_KEYWORDS     = ['ideal', 'partner', 'want', 'seek', 'prefer', '希望', '期待', '想要']

type SectionKey = 'strength' | 'challenge' | 'ideal' | 'priority'

function classifyTrait(key: string): SectionKey {
  const k = key.toLowerCase()
  if (CHALLENGE_KEYWORDS.some((kw) => k.includes(kw))) return 'challenge'
  if (IDEAL_KEYWORDS.some((kw) => k.includes(kw))) return 'ideal'
  if (k.includes('goal') || k.includes('priority') || k.includes('timeline') || k.includes('目标') || k.includes('优先')) return 'priority'
  if (STRENGTH_KEYWORDS.some((kw) => k.includes(kw))) return 'strength'
  return 'strength'
}

function getTraitDisplay(t: UserTraitItem): string {
  if (t.trait_text) return t.trait_text
  if (typeof t.trait_value === 'number') return `${Math.round(t.trait_value * 100)}%`
  return ''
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
          grouped[section].push(display)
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
    wx.switchTab({ url: '/pages/matches/matches' })
  },

  onGoProfile() {
    wx.navigateTo({ url: '/pages/profile/profile' })
  },
})
