// pages/discover/discover.ts
import { store } from '../../store/store'
import { getLlmHealth } from '../../api/system'
import { logger } from '../../utils/logger'

const COACH_TIPS = [
  {
    icon: '💬',
    title: '完成 AI 对话档案',
    desc: '告诉 Harmonix AI 你的经历和目标，获得专属建议',
    action: '开始对话',
    route: '/pages/welcome/welcome',
  },
  {
    icon: '🔍',
    title: '查看为你精选的合拍对象',
    desc: 'AI 基于你的特质，找到最契合的候选人',
    action: '去看看',
    route: '/pages/matches/matches',
  },
  {
    icon: '✅',
    title: '完善真实性认证',
    desc: '上传认证资料，让对方更信任你',
    action: '去认证',
    route: '/pages/verify/verify',
  },
]

Page({
  data: {
    userId: 101,
    llmStatus: 'AI检查中' as string,
    llmStatusColor: '#94a3b8',
    llmStatusHint: '',
    coachTips: COACH_TIPS,
    // Dev quick-user switcher
    quickUsers: [
      { id: 101, label: '苏菲亚' },
      { id: 102, label: '詹姆斯' },
      { id: 103, label: '艾米丽' },
      { id: 104, label: '凯文' },
      { id: 105, label: '莉莉' },
    ],
    customUserId: '',
  },

  onLoad() {
    this.setData({ userId: store.get('currentUserId') })
    this._checkLlmHealth()
  },

  onShow() {
    // Sync user id in case it changed
    this.setData({ userId: store.get('currentUserId') })
    // Activate tab bar tab 0 (AI/Discover)
    const tabBar = this.getTabBar() as unknown as { init: (i: number) => void }
    tabBar?.init?.(0)
  },

  _checkLlmHealth() {
    getLlmHealth()
      .then((h) => {
        let label: string
        let color: string
        let hint: string
        const provider = h.provider ?? 'qwen'
        if (h.responses_api.ok) {
          label = 'AI可用'; color = '#16a34a'
          hint = `${provider} Responses 正常 (${h.model})`
        } else if (h.chat_completions.ok) {
          label = 'AI兼容模式'; color = '#f59e0b'
          hint = `${provider} Chat Completions 可用 (${h.model})`
        } else {
          label = 'AI不可用'; color = '#ef4444'
          hint = `${provider} 模型不可用: ${h.model}`
        }
        this.setData({ llmStatus: label, llmStatusColor: color, llmStatusHint: hint })
      })
      .catch(() => {
        this.setData({ llmStatus: 'AI不可用', llmStatusColor: '#ef4444', llmStatusHint: '健康检查失败' })
      })
  },

  onCoachTipTap(e: WechatMiniprogram.TouchEvent) {
    const route = e.currentTarget.dataset['route'] as string
    wx.navigateTo({ url: route }).catch(() => {
      wx.switchTab({ url: route })
    })
  },

  onStartTap() {
    wx.navigateTo({ url: '/pages/welcome/welcome' })
  },

  // ── Dev quick-user switcher ─────────────────────────────────────────────────
  onQuickUserTap(e: WechatMiniprogram.TouchEvent) {
    const id = e.currentTarget.dataset['id'] as number
    this._loginAsUser(id)
  },

  onCustomUserInput(e: WechatMiniprogram.Input) {
    this.setData({ customUserId: e.detail.value })
  },

  onCustomUserSwitch() {
    const id = parseInt(this.data.customUserId, 10)
    if (!isFinite(id) || id <= 0) return
    this._loginAsUser(id)
    this.setData({ customUserId: '' })
  },

  _loginAsUser(id: number) {
    const { wxLogin } = require('../../api/auth') as typeof import('../../api/auth')
    wxLogin(String(id))
      .then((resp) => {
        store.switchUser(resp.user_id, resp.access_token)
        this.setData({ userId: resp.user_id })
        logger.info('discover', `switched to user ${resp.user_id}`)
      })
      .catch(() => {
        // Fallback: set without token
        store.switchUser(id, null)
        this.setData({ userId: id })
      })
  },
})
