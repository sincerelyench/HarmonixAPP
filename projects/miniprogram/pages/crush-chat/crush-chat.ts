import { fetchCrushMessages, postCrushMessage } from '../../api/match'
import { toast } from '../../utils/toast'

interface ChatMsg {
  id: string
  role: string
  content: string
}

Page({
  data: {
    crushId: '',
    messages: [] as ChatMsg[],
    draft: '',
    scrollInto: '',
  },

  onLoad(query: Record<string, string | undefined>) {
    const id = query.id || ''
    this.setData({ crushId: id })
    void this.load(id)
  },

  async load(crushId: string) {
    if (!crushId) return
    try {
      const res = await fetchCrushMessages(crushId)
      const messages: ChatMsg[] = (res.messages || []).map((m, i) => ({
        id: String(m.id ?? i),
        role: String(m.role ?? 'assistant'),
        content: String(m.content ?? ''),
      }))
      this.setData({
        messages,
        scrollInto: messages.length ? `m${messages.length - 1}` : '',
      })
    } catch (e) {
      toast(e instanceof Error ? e.message : '加载失败')
    }
  },

  onDraft(e: { detail: { value: string } }) {
    this.setData({ draft: e.detail.value })
  },

  async send() {
    const content = this.data.draft.trim()
    const crushId = this.data.crushId
    if (!content || !crushId) return
    this.setData({ draft: '' })
    try {
      const res = await postCrushMessage(crushId, content, 'user')
      const msg = res.message
      const next = [
        ...this.data.messages,
        {
          id: String(msg.id ?? Date.now()),
          role: String(msg.role ?? 'user'),
          content: String(msg.content ?? content),
        },
      ]
      this.setData({ messages: next, scrollInto: `m${next.length - 1}` })
    } catch (e) {
      toast(e instanceof Error ? e.message : '发送失败')
    }
  },
})
