// utils/format.ts — shared formatting helpers

const DEMO_NAMES: Record<number, string> = {
  101: '苏菲亚',
  102: '詹姆斯',
  103: '艾米丽',
  104: '凯文',
  105: '莉莉',
  106: '埃里克',
}

const FALLBACK_NAMES = ['晓雨', '俊杰', '思琪', '浩然', '雨涵']

/** Returns a display name for a user/match ID */
export function getDisplayName(id: number): string {
  return DEMO_NAMES[id] ?? FALLBACK_NAMES[id % FALLBACK_NAMES.length]
}

/** Format a score (0–1) as a percentage string, e.g. "87%" */
export function formatScore(score: number | null | undefined): string {
  if (score == null) return '--'
  return `${Math.round(score * 100)}%`
}

/** Returns days remaining from an ISO deadline string */
export function daysRemaining(deadline: string | null | undefined): number | null {
  if (!deadline) return null
  const ms = new Date(deadline).getTime() - Date.now()
  return Math.ceil(ms / (1000 * 60 * 60 * 24))
}

const TRAIT_KEY_LABELS: Record<string, string> = {
  // Score breakdown keys from match engine
  attachment:          '依恋风格',
  conflict:            '冲突处理',
  financial:           '财务观念',
  extroversion:        '外向程度',
  love_language:       '爱的语言',
  lifestyle:           '生活方式',
  values:              '价值观',
  communication:       '沟通方式',
  // Legacy / alternate keys
  attachment_style:    '依恋风格',
  communication_style: '沟通方式',
  lifestyle_values:    '生活方式',
  family_timeline:     '家庭规划',
  conflict_approach:   '冲突处理',
  openness:            '开放程度',
  emotional_availability: '情感投入',
  relationship_goals:  '关系目标',
}

/** Convert a trait_key like "attachment_style" → "依恋风格" */
export function formatTraitKey(key: string): string {
  return TRAIT_KEY_LABELS[key] ?? key
}

/**
 * Generate initials + a consistent hue for avatar placeholder colors.
 * Returns { initials, hue } where hue is 0–360.
 */
export function avatarMeta(name: string): { initials: string; hue: number } {
  const words = name.trim().split(/\s+/)
  const initials =
    words.length >= 2
      ? (words[0][0] + words[1][0]).toUpperCase()
      : (words[0][0] ?? 'U').toUpperCase()

  // Simple hash of the name string to a hue
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }
  const hue = Math.abs(hash) % 360
  return { initials, hue }
}
