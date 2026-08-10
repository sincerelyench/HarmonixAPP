// api/improvement.ts — attraction & relationship improvement coach

import { apiRequest, API_BASE_URL, createUtf8StreamDecoder } from './client'
import { store } from '../store/store'
import { logger } from '../utils/logger'

export interface ImprovementFocus {
  key: string
  title: string
  reason: string
}

export interface ImprovementTask {
  id: string
  title: string
  detail?: string
  status: string
  feedback?: string
  completed_at?: number | null
}

export interface ImprovementProgress {
  total: number
  done: number
  pending: number
}

export interface ImprovementSession {
  session_id: string
  phase: string
  message_count: number
  proposed_focus: ImprovementFocus[]
  plan_items: string[]
  modules: Array<Record<string, unknown>>
  tasks?: ImprovementTask[]
  progress?: ImprovementProgress
  history: Array<{ role: string; content: string }>
  opening_message?: string | null
}

export interface ImprovementChatMeta {
  session_id: string
  phase: string
  message_count: number
  proposed_focus?: ImprovementFocus[]
  plan_items?: string[]
  tasks?: ImprovementTask[]
  progress?: ImprovementProgress
}

export function getImprovementSession(sessionId?: string | null): Promise<ImprovementSession> {
  const q = sessionId ? `?session_id=${encodeURIComponent(sessionId)}` : ''
  return apiRequest<ImprovementSession>(`/improvement/session${q}`)
}

export function confirmImprovementPlan(
  sessionId: string,
  selectedKeys?: string[] | null,
): Promise<Record<string, unknown>> {
  return apiRequest('/improvement/confirm', {
    method: 'POST',
    data: {
      session_id: sessionId,
      selected_keys: selectedKeys ?? null,
    } as unknown as Record<string, unknown>,
  })
}

export function updateImprovementTask(
  taskId: string,
  sessionId: string,
  payload: { status?: 'pending' | 'done'; feedback?: string },
): Promise<{
  session_id: string
  phase: string
  tasks: ImprovementTask[]
  progress: ImprovementProgress
  task: ImprovementTask
}> {
  return apiRequest(`/improvement/tasks/${encodeURIComponent(taskId)}`, {
    method: 'PATCH',
    data: {
      session_id: sessionId,
      status: payload.status ?? null,
      feedback: payload.feedback ?? null,
    } as unknown as Record<string, unknown>,
  })
}

export function streamImprovementChat(
  message: string,
  sessionId: string | null,
  onDelta: (text: string) => void,
  onMeta: (meta: ImprovementChatMeta) => void,
  onDone: () => void,
  onError: (msg: string) => void,
): () => void {
  const token = store.get('token')
  const authHeader: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}
  const body: Record<string, unknown> = { message }
  if (sessionId) body.session_id = sessionId

  let cancelled = false
  let buffer = ''
  const utf8 = createUtf8StreamDecoder()

  logger.debug('improvement', `stream POST /improvement/chat session=${sessionId ?? 'new'}`)

  const requestTask = wx.request({
    url: `${API_BASE_URL}/improvement/chat`,
    method: 'POST',
    data: body,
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
        logger.error('improvement', `stream error: ${err.errMsg}`)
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
          session_id?: string
          phase?: string
          message_count?: number
          proposed_focus?: ImprovementFocus[]
          plan_items?: string[]
          tasks?: ImprovementTask[]
          progress?: ImprovementProgress
        }
        if (event.type === 'delta' && event.text) onDelta(event.text)
        else if (event.type === 'meta') {
          onMeta({
            session_id: event.session_id ?? '',
            phase: event.phase ?? 'discover',
            message_count: event.message_count ?? 0,
            proposed_focus: event.proposed_focus,
            plan_items: event.plan_items,
            tasks: event.tasks,
            progress: event.progress,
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
