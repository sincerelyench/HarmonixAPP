// api/voice.ts — voice session open / text-turn / finalize (no Doubao realtime WS on mini program)

import { apiRequest, API_BASE_URL, createUtf8StreamDecoder } from './client'
import { store } from '../store/store'
import { logger } from '../utils/logger'

export type VoiceMode = 'companion' | 'listening_record' | 'onboarding'

export interface VoiceSessionOpen {
  session_id: string
  mode: string
  conversation_context?: {
    opening_message?: string
    covered_topics?: string[]
    can_extract?: boolean
  } | null
}

export function openVoiceSession(mode: VoiceMode): Promise<VoiceSessionOpen> {
  return apiRequest<VoiceSessionOpen>('/voice/session/open', {
    method: 'POST',
    data: { mode } as unknown as Record<string, unknown>,
  })
}

export function finalizeVoiceSession(sessionId: string, reason = 'user_ended'): Promise<unknown> {
  return apiRequest('/voice/session/finalize', {
    method: 'POST',
    data: { session_id: sessionId, reason } as unknown as Record<string, unknown>,
  })
}

export function streamVoiceTextTurn(
  sessionId: string,
  text: string,
  onDelta: (chunk: string) => void,
  onDone: () => void,
  onError: (msg: string) => void,
  onMeta?: (meta: { covered_topics?: string[] }) => void,
): () => void {
  const token = store.get('token')
  const authHeader: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}
  let cancelled = false
  let buffer = ''
  const utf8 = createUtf8StreamDecoder()

  logger.debug('voice', `stream POST /voice/text-turn session=${sessionId}`)

  const requestTask = wx.request({
    url: `${API_BASE_URL}/voice/text-turn`,
    method: 'POST',
    data: { session_id: sessionId, text },
    header: { 'Content-Type': 'application/json', ...authHeader },
    enableChunked: true,
    responseType: 'arraybuffer',
    success() {
      if (!cancelled) {
        buffer += utf8.flush()
        onDone()
      }
    },
    fail(err) {
      if (!cancelled) {
        logger.error('voice', `text-turn error: ${err.errMsg}`)
        onError('网络连接失败，请检查网络后重试')
      }
    },
  })

  requestTask.onChunkReceived((res) => {
    if (cancelled) return
    buffer += utf8.decode(res.data)
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed.startsWith('data:')) continue
      const raw = trimmed.slice(5).trim()
      if (!raw) continue
      try {
        const event = JSON.parse(raw) as {
          type: string
          text?: string
          message?: string
          delta?: string
          covered_topics?: string[]
          onboarding_meta?: { covered_topics?: string[] }
        }
        if ((event.type === 'delta' || event.type === 'text') && (event.text || event.delta)) {
          onDelta(event.text || event.delta || '')
        } else if (event.type === 'meta') {
          onMeta?.({
            covered_topics: event.covered_topics ?? event.onboarding_meta?.covered_topics,
          })
        } else if (event.type === 'done') {
          onDone()
          cancelled = true
        } else if (event.type === 'error') {
          onError(event.message ?? 'AI 暂时不可用')
          cancelled = true
        }
      } catch {
        /* ignore */
      }
    }
  })

  return () => {
    cancelled = true
    try { requestTask.abort() } catch { /* ignore */ }
  }
}
