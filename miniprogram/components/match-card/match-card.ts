// components/match-card/match-card.ts
import { getDisplayName, formatScore, daysRemaining } from '../../utils/format'
import type { MatchItem } from '../../api/match'

const candidateNames = ['晓雨', '俊杰', '思琪', '浩然', '雨涵', '子轩', '梦婷', '嘉辉', '诗涵', '宇航']
const locations = ['上海', '北京', '广州', '深圳', '杭州']

function getLocation(id: number): string {
  return locations[id % locations.length]
}

function getAge(id: number): number {
  return 25 + (id % 12)
}

Component({
  properties: {
    item: { type: Object, value: null as unknown as MatchItem },
    confirmPending: { type: Boolean, value: false },
  },
  data: {
    name: '',
    age: 0,
    location: '',
    scorePct: '--',
    isMutual: false,
    isHeartbeat: false,
    aiReason: '',
  },
  observers: {
    item(item: MatchItem) {
      if (!item) return
      const name = getDisplayName(item.candidate_user_id)
      const age = getAge(item.candidate_user_id)
      const location = getLocation(item.candidate_user_id)
      const scorePct = formatScore(item.score)
      const isMutual = item.status === 'mutual'
      const isHeartbeat = item.status === 'heartbeat'
      const aiReason = item.ai_reason_text || ''

      this.setData({
        name,
        age,
        location,
        scorePct,
        isMutual,
        isHeartbeat,
        aiReason,
      })
    },
  },
  methods: {
    onLikeTap() {
      this.triggerEvent('like', { matchId: this.data.item?.id })
    },
    onPassTap() {
      this.triggerEvent('pass', { matchId: this.data.item?.id })
    },
    onSelectTap() {
      this.triggerEvent('select')
    },
    onFeedbackTap() {
      this.triggerEvent('feedback', { matchId: this.data.item?.id })
    },
    onHeartbeatTap() {
      if (!this.data.isMutual && !this.data.isHeartbeat) return
      this.triggerEvent('heartbeat', { matchId: this.data.item?.id })
    },
  },
})