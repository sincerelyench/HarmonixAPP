import {
  listHarmonyMessages,
  requestHarmonyChat,
  sendHarmonyMessage,
  type HarmonyMessage,
} from '../../api/match'
import { showError } from '../../utils/toast'

Page({
  data: {
    matchId: 0,
    notice: '正在申请聊天…',
    messages: [] as HarmonyMessage[],
    draft: '',
    sending: false,
  },

  onLoad(query: Record<string, string | undefined>) {
    const matchId = Number(query.matchId || 0)
    this.setData({ matchId })
    void this.open(matchId)
  },

  async open(matchId: number) {
    if (!matchId) return
    try {
      const state = await requestHarmonyChat(matchId)
      const listed = await listHarmonyMessages(matchId)
      this.setData({
        notice: state.notice || listed.notice,
        messages: listed.messages || [],
      })
    } catch (e) {
      showError(e instanceof Error ? e.message : '申请失败')
    }
  },

  onDraft(e: WechatMiniprogram.Input) {
    this.setData({ draft: e.detail.value })
  },

  async onSend() {
    const text = this.data.draft.trim()
    if (!text || this.data.sending || !this.data.matchId) return
    this.setData({ sending: true })
    try {
      await sendHarmonyMessage(this.data.matchId, text)
      const listed = await listHarmonyMessages(this.data.matchId)
      this.setData({ draft: '', messages: listed.messages || [], notice: listed.notice })
    } catch (e) {
      showError(e instanceof Error ? e.message : '发送失败')
    } finally {
      this.setData({ sending: false })
    }
  },
})
