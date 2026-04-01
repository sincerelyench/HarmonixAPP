// components/match-card/match-card.ts
import { getDisplayName, formatScore, daysRemaining } from '../../utils/format'
import type { MatchItem } from '../../api/match'

Component({
  properties: {
    item: { type: Object, value: null as unknown as MatchItem },
    confirmPending: { type: Boolean, value: false },
  },
  data: {
    name: '',
    scorePct: '--',
    isPending: false,
    isMutual: false,
    isHeartbeat: false,
    deadlineDays: null as number | null,
    deadlineUrgent: false,
    reasons: [] as string[],
  },
  observers: {
    item(item: MatchItem) {
      if (!item) return
      const name = getDisplayName(item.candidate_user_id)
      const scorePct = formatScore(item.score)
      const isPending = item.status === 'pending'
      const isMutual = item.status === 'mutual'
      const isHeartbeat = item.status === 'heartbeat'
      const days = daysRemaining(item.wait_deadline)
      const deadlineUrgent = days != null && days <= 2

      // Parse AI reason text into bullet points
      const reasons: string[] = item.ai_reason_text
        ? item.ai_reason_text
            .split(/[。；\n]/)
            .map((s) => s.trim())
            .filter((s) => s.length > 0)
            .slice(0, 3)
        : []

      this.setData({
        name,
        scorePct,
        isPending,
        isMutual,
        isHeartbeat,
        deadlineDays: days,
        deadlineUrgent,
        reasons,
      })
    },
  },
  methods: {
    onConfirmTap() {
      if (this.data.confirmPending) return
      this.triggerEvent('confirm')
    },
    onSelectTap() {
      this.triggerEvent('select')
    },
  },
})
