/** Normalize ASR transcript: drop exact 2× concatenations and consecutive identical phrases. */
export function normalizeAsrTranscript(raw: string): string {
  let text = (raw || '').trim()
  if (!text) return ''

  // Exact half-duplication: "你好世界你好世界" → "你好世界"
  if (text.length >= 4 && text.length % 2 === 0) {
    const half = text.length / 2
    if (text.slice(0, half) === text.slice(half)) {
      text = text.slice(0, half)
    }
  }

  // Consecutive identical space/punct-separated chunks
  const parts = text.split(/(\s+)/)
  const out: string[] = []
  for (const part of parts) {
    if (!part) continue
    if (/^\s+$/.test(part)) {
      out.push(part)
      continue
    }
    if (out.length === 0 || out[out.length - 1] !== part) {
      // Also skip if last non-space equals this part
      let lastContent = ''
      for (let i = out.length - 1; i >= 0; i--) {
        if (!/^\s+$/.test(out[i])) {
          lastContent = out[i]
          break
        }
      }
      if (lastContent === part) continue
      out.push(part)
    }
  }
  return out.join('').trim()
}
