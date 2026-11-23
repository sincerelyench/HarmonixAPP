// components/match-card/match-card.ts — iOS-parity info card + photo paywall
import { getDisplayName, formatScore } from '../../utils/format'
import type { MatchItem } from '../../api/match'

Component({
  properties: {
    item: { type: Object, value: null as unknown as MatchItem },
    confirmPending: { type: Boolean, value: false },
    index: { type: Number, value: 0 },
    perActionPrice: { type: Number, value: 10 },
    hasCoverage: { type: Boolean, value: false },
  },
  data: {
    name: '',
    meta: '',
    scorePct: '--',
    rankText: '#1',
    aiReason: '',
    prefs: [] as string[],
    photoUnlocked: false,
    photoUrl: '',
    photoLabel: '',
    applyLabel: '申请看照片 · ¥10',
  },
  observers: {
    'item, perActionPrice, hasCoverage'(item: MatchItem, price: number, covered: boolean) {
      if (!item) return
      const profile = item.profile
      const name = profile?.nickname || getDisplayName(item.candidate_user_id)
      const bits: string[] = []
      if (profile?.age) bits.push(`${profile.age}岁`)
      if (profile?.occupation) bits.push(profile.occupation)
      if (profile?.location) bits.push(profile.location)
      const unlocked = Boolean(item.photo_unlocked || covered)
      this.setData({
        name,
        meta: bits.join(' · '),
        scorePct: formatScore(item.score),
        rankText: `#${(this.properties.index || 0) + 1}`,
        aiReason: item.ai_reason_text || '',
        prefs: (profile?.matched_preferences || []).slice(0, 4),
        photoUnlocked: unlocked,
        photoUrl: unlocked ? (profile?.photo_url || '') : '',
        photoLabel: profile?.photo_presentation_label
          || (profile?.photo_presentation ? '已确认无美颜，与真人一致' : ''),
        applyLabel: `申请看照片 · ¥${Number(price || 10)}（演示支付）`,
      })
    },
  },
  methods: {
    onConfirmTap() {
      this.triggerEvent('like', { matchId: this.data.item?.id })
    },
    onFeedbackTap() {
      this.triggerEvent('feedback', { matchId: this.data.item?.id })
    },
    onSelectTap() {
      this.triggerEvent('select')
    },
    onChatTap() {
      this.triggerEvent('chat', { matchId: this.data.item?.id })
    },
    onUnlockTap() {
      this.triggerEvent('unlock', {
        matchId: this.data.item?.id,
        candidateUserId: this.data.item?.candidate_user_id,
      })
    },
  },
})
