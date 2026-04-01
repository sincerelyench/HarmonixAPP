// components/streaming-text/streaming-text.ts
// Renders a token-by-token SSE text stream.
// Parent calls `appendToken(token)` to add text, `reset()` to clear.
Component({
  properties: {
    visible: { type: Boolean, value: false },
  },
  data: {
    text: '',
  },
  methods: {
    appendToken(token: string) {
      this.setData({ text: this.data.text + token })
    },
    reset() {
      this.setData({ text: '' })
    },
    getText(): string {
      return this.data.text
    },
  },
})
