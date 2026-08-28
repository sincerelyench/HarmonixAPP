// components/chat-bubble/chat-bubble.ts
Component({
  properties: {
    // user = me; peer = matched person; assistant kept for legacy AI bubbles
    role:      { type: String, value: 'peer' },
    text:      { type: String, value: '' },
    timestamp: { type: String, value: '' },
  },
})
