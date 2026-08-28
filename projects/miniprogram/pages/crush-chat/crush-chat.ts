import { fetchCrushMessages, postCrushMessage } from '../../api/match'
import { streamLlmChat } from '../../api/ai'
import { toast } from '../../utils/toast'

interface ChatMsg {
  id: string
  role: string
  content: string
}

const TOOL_PROMPTS: Record<string, string> = {
  'love-butler': '结合双方兴趣，给一个具体轻量的约会点子，写成可发给对方的一句话。只输出草稿正文。',
  'emotional-safe': '根据对话中对方提到的偏好，写一句自然关心的话。只输出草稿正文。',
  'tactical-first-aid': '当前对话可能冷场，给一条能自然重启交流的话。只输出草稿正文。',
  reply: '基于最近对话，给一条得体、推进关系的中文回复草稿。只输出草稿正文。',
  opening: '写一句自然真诚的开场白，给对方容易回应的话题。只输出草稿正文。',
}

const TOOLS = [
  { id: 'opening', name: '开场白' },
  { id: 'reply', name: '帮我回复' },
  { id: 'love-butler', name: '约会建议' },
  { id: 'emotional-safe', name: '情感记忆' },
  { id: 'tactical-first-aid', name: '冷场急救' },
]

Page({
  data: {
    crushId: '',
    messages: [] as ChatMsg[],
    draft: '',
    scrollInto: '',
    tools: TOOLS,
    suggesting: false,
  },

  onLoad(query: Record<string, string | undefined>) {
    const id = query.id || ''
    const tool = query.tool || ''
    this.setData({ crushId: id })
    void this.load(id).then(() => {
      if (tool) void this.runTool(tool)
    })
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
      this.setData({ draft: content })
      toast(e instanceof Error ? e.message : '发送失败')
    }
  },

  onToolTap(e: WechatMiniprogram.TouchEvent) {
    const id = String(e.currentTarget.dataset['id'] || '')
    if (!id) return
    void this.runTool(id)
  },

  async runTool(toolId: string) {
    if (this.data.suggesting) return
    const prompt = TOOL_PROMPTS[toolId] || TOOL_PROMPTS.reply
    const history = this.data.messages
      .slice(-8)
      .map((m) => `${m.role === 'user' ? '我' : '对方'}: ${m.content}`)
      .join('\n')
    this.setData({ suggesting: true })
    let suggestion = ''
    try {
      await streamLlmChat(
        'companion',
        [
          {
            role: 'user',
            content: `${prompt}\n\n用户当前草稿: ${this.data.draft || '无'}\n最近消息:\n${history || '暂无'}`,
          },
        ],
        (chunk) => {
          suggestion += chunk
          this.setData({ draft: suggestion })
        },
        '你是合拍实验室心动助手。只给用户一条可复制的中文草稿，不要假装成对方，不要自动发送，不要承诺结果。',
      )
      const cleaned = suggestion.trim()
      if (cleaned) {
        this.setData({ draft: cleaned })
        toast('已写入草稿，确认后再发送')
      } else {
        toast('暂时没有建议')
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : '建议暂时不可用')
    } finally {
      this.setData({ suggesting: false })
    }
  },
})
