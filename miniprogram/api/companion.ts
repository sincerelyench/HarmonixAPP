// api/companion.ts — Companion chat API (mirrors frontend/src/api/companion.ts)
// WeChat does NOT support EventSource. We use wx.request with enableChunked:true
// to consume the SSE stream from POST /companion/chat.

import { apiRequest, API_BASE_URL, createUtf8StreamDecoder } from './client'
import { store } from '../store/store'
import { logger } from '../utils/logger'

// ── Types ──────────────────────────────────────────────────────────────────────

export interface CompanionChatMeta {
  session_id: string
  message_count: number
  covered_topics?: string[]
}

export interface SessionSummary {
  session_id: string
  title: string
  preview: string
  message_count: number
  updated_at: number
}

export interface SessionHistory {
  session_id: string
  history: Array<{ role: 'user' | 'assistant'; content: string }>
  message_count: number
}

// ── REST calls ─────────────────────────────────────────────────────────────────

export function listCompanionSessions(): Promise<SessionSummary[]> {
  const userId = store.get('currentUserId')
  return apiRequest<SessionSummary[]>(`/companion/sessions?user_id=${userId}`)
}

export function getCompanionSession(sessionId: string): Promise<SessionHistory> {
  return apiRequest<SessionHistory>(`/companion/sessions/${sessionId}`)
}

// ── Streaming chat ─────────────────────────────────────────────────────────────
// Returns a cancel function. Caller increments its own abort counter to ignore
// callbacks from superseded streams (wx.request has no AbortController).

export function streamCompanionChat(
  message: string,
  sessionId: string | null,
  onDelta: (text: string) => void,
  onMeta: (meta: CompanionChatMeta) => void,
  onDone: () => void,
  onError: (msg: string) => void,
): () => void {
  const token = store.get('token')
  const userId = store.get('currentUserId')
  const authHeader: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}

  const url = `${API_BASE_URL}/companion/chat`
  const body: Record<string, unknown> = { user_id: userId, message }
  if (sessionId) body.session_id = sessionId

  let cancelled = false
  let buffer = ''
  const utf8 = createUtf8StreamDecoder()

  logger.debug('companion', `stream POST /companion/chat session=${sessionId ?? 'new'}`)

  const requestTask = wx.request({
    url,
    method: 'POST',
    data: body,
    header: {
      'Content-Type': 'application/json',
      ...authHeader,
    },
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
        logger.error('companion', `stream error: ${err.errMsg}`)
        onError('网络连接失败，请检查网络后重试')
      }
    },
  })

  requestTask.onChunkReceived((res) => {
    if (cancelled) return

    // Decode ArrayBuffer → UTF-8 string (stream-safe across chunks)
    buffer += utf8.decode(res.data)

    // Parse SSE lines: "data: <json>\n\n"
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
          session_id?: string
          message_count?: number
        }
        if (event.type === 'delta' && event.text) {
          onDelta(event.text)
        } else if (event.type === 'meta') {
          onMeta({
            session_id: event.session_id ?? '',
            message_count: event.message_count ?? 0,
          })
        } else if (event.type === 'done') {
          // success() callback will fire onDone; also fire here to be safe
          onDone()
          cancelled = true
        } else if (event.type === 'error') {
          onError(event.message ?? 'AI 暂时不可用')
          cancelled = true
        }
      } catch {
        // Ignore malformed SSE lines
      }
    }
  })

  return () => {
    cancelled = true
    try { requestTask.abort() } catch { /* ignore */ }
  }
}
