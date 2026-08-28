// pages/decision/decision.ts
import { store } from '../../store/store'
import { getDecision, confirmHeartbeat } from '../../api/decision'
import { getMatches } from '../../api/match'
import type { DecisionResponse } from '../../api/decision'
import { showError, showSuccess } from '../../utils/toast'
import { getDisplayName, formatScore, formatTraitKey } from '../../utils/format'
import { logger } from '../../utils/logger'

interface TraitBar { label: string; value: number }

Page({
  data: {
    loading: true,
    error: '',
    decision: null as DecisionResponse | null,
    name: '',
    candidateUserId: null as number | null,
    matchId: 1,
    userId: 101,
    traitBars: [] as TraitBar[],
    isHeartbeat: false,
    isMutual: false,
    scoreText: '',
    statusText: '',
    heartbeatBtnText: '继续深入了解，心动条件尚未满足',
    heartbeatPending: false,
    // Celebration overlay
    showCelebration: false,
    celebrationVisible: false,
    celebScore: '',
    myName: '',
    partnerName: '',
  },

  onLoad() {
    const matchId = store.get('selectedMatchId') ?? 1
    const userId = store.get('currentUserId')
    this.setData({ matchId, userId })
    this._loadMatchMeta()
    this._loadDecision()
  },

  onShow() {
    logger.debug('decision', `matchId=${this.data.matchId}`)
  },

  _loadMatchMeta() {
    getMatches()
      .then((resp) => {
        const found = (resp.matches ?? []).find((m) => m.id === this.data.matchId)
        if (!found) return
        this.setData({
          candidateUserId: found.candidate_user_id,
          name: getDisplayName(found.candidate_user_id),
        })
      })
      .catch(() => {
        // Non-fatal: UI falls back to generic display name
      })
  },

  _loadDecision() {
    this.setData({ loading: true, error: '' })
    getDecision(this.data.matchId)
      .then((data) => {
        const traitBars = this._buildTraitBars(data.score_breakdown)
        const isHeartbeat = data.status === 'heartbeat'
        const isMutual = data.status === 'mutual'
        const fallbackId = this.data.candidateUserId ?? this.data.matchId
        const name = this.data.name || getDisplayName(fallbackId)

        let statusText: string
        if (isHeartbeat) {
          statusText = '❤️ 专属心动伴侣'
        } else if (isMutual) {
          statusText = '✓ 双方互感兴趣，可发心动'
        } else if (data.eligible_for_heartbeat) {
          statusText = '✓ 可以发送心动'
        } else {
          statusText = '尚未满足发心动条件'
        }

        this.setData({
          decision: data,
          loading: false,
          traitBars,
          isHeartbeat,
          isMutual,
          name,
          scoreText: formatScore(data.score),
          statusText,
          heartbeatBtnText: data.eligible_for_heartbeat
            ? (isMutual ? '确认心动，开始专属旅程 💌' : '发送心动 💌')
            : '继续深入了解，心动条件尚未满足',
        })
      })
      .catch((err) => {
        logger.error('decision', `getDecision failed: ${String(err)}`)
        this.setData({ loading: false, error: (err as Error).message || '加载失败' })
      })
  },

  _buildTraitBars(breakdown: Record<string, number> | null | undefined): TraitBar[] {
    if (!breakdown) return []
    return Object.entries(breakdown)
      .filter(([, v]) => typeof v === 'number' && v >= 0 && v <= 1)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 4)
      .map(([k, v]) => ({ label: formatTraitKey(k), value: v }))
  },

  onHeartbeatTap() {
    if (this.data.heartbeatPending || !this.data.decision?.eligible_for_heartbeat) return
    this.setData({ heartbeatPending: true, heartbeatBtnText: '发送中...' })

    confirmHeartbeat(this.data.matchId)
      .then((resp) => {
        if (resp.status === 'heartbeat') {
          // Both sides confirmed — show celebration
          const score = this.data.decision?.score
          this.setData({
            showCelebration: true,
            celebScore: score != null ? formatScore(score) : '',
            myName: getDisplayName(this.data.userId),
            partnerName: getDisplayName(this.data.candidateUserId ?? this.data.matchId),
          })
          // Trigger fade-in
          setTimeout(() => {
            this.setData({ celebrationVisible: true })
          }, 60)
          // Update store
          store.set('hasHeartbeat', true)
          // Prefer updating any open tab-bar instance when returning to main shell
          try {
            const pages = getCurrentPages()
            const top = pages[pages.length - 1] as { getTabBar?: () => { setHeartbeat?: (v: boolean) => void } }
            top?.getTabBar?.()?.setHeartbeat?.(true)
          } catch { /* ignore */ }
        } else {
          showSuccess('心动已发送，等待对方确认 💌')
        }
        // Reload decision data
        return this._loadDecision()
      })
      .catch((err) => {
        showError((err as Error).message || '发送失败')
      })
      .finally(() => {
        this.setData({ heartbeatPending: false })
      })
  },

  onDismissCelebration() {
    this.setData({ showCelebration: false, celebrationVisible: false })
    // Land on dedicated 心动 tab after both-side confirm.
    wx.switchTab({ url: '/pages/chat/chat' })
  },

  onEnterHeartbeatTap() {
    store.set('hasHeartbeat', true)
    wx.switchTab({ url: '/pages/chat/chat' })
  },

  onAiChatTap() {
    wx.switchTab({ url: '/pages/discover/discover' })
  },
})
