import { requestHarmonyChat, sendHarmonyMessage, type HarmonyChatMessage } from '../../api/match'
import { toast } from '../../utils/toast'

Page({
  data: {
    candidateId: '',
    name: '',
    notice: '正在申请聊天…',
    messages: [] as HarmonyChatMessage[],
    draft: '',
    sending: false,
  },

  onLoad(query: Record<string, string | undefined>) {
    const candidateId = decodeURIComponent(query.candidateId || '')
    const name = decodeURIComponent(query.name || '对方')
    this.setData({ candidateId, name })
    void this.open(candidateId)
  },

  async open(candidateId: string) {
    if (!candidateId) return
    try {
      const res = await requestHarmonyChat(candidateId)
      this.setData({
        notice: res.notice || '已申请聊天。对方还没回复前，这里只有你发出的消息。',
        messages: res.messages || [],
      })
    } catch (e) {
      toast(e instanceof Error ? e.message : '申请失败')
    }
  },

  onDraft(e: WechatMiniprogram.Input) {
    this.setData({ draft: e.detail.value })
  },

  async onSend() {
    const text = this.data.draft.trim()
    if (!text || this.data.sending) return
    this.setData({ sending: true })
    try {
      const res = await sendHarmonyMessage(this.data.candidateId, text)
      this.setData({
        draft: '',
        messages: res.messages || [],
        notice: res.notice || this.data.notice,
      })
    } catch (e) {
      toast(e instanceof Error ? e.message : '发送失败')
    } finally {
      this.setData({ sending: false })
    }
  },
})
