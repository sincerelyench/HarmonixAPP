// components/chat-bubble/chat-bubble.ts
Component({
  properties: {
    role:      { type: String, value: 'assistant' },   // 'user' | 'assistant'
    text:      { type: String, value: '' },
    timestamp: { type: String, value: '' },
  },
  computed: {
    isUser() { return this.properties.role === 'user' },
  },
})
