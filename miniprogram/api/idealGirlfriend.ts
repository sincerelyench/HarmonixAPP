// api/idealGirlfriend.ts — virtual ideal partner (portrait-grounded personality)

import { apiRequest, API_BASE_URL, createUtf8StreamDecoder } from './client'
import { store } from '../store/store'
import { logger } from '../utils/logger'

export type IdealGirlfriendPortrait = {
  self_profile: string[]
  ideal_partner_profile: string[]
  relationship_priorities: string[]
  trait_highlights: string[]
  source?: string
}

export type IdealGirlfriendProfile = {
  user_id: number
  description: string
  personality_tags: string[]
  personality_text: string
  photo_url: string | null
  ready: boolean
  portrait?: IdealGirlfriendPortrait
  suggested_personality_tags?: string[]
  suggested_personality_text?: string
  suggested_description?: string
  effective_personality_tags?: string[]
  effective_personality_text?: string
  effective_description?: string
  personality_from_portrait?: boolean
}

export type IdealGirlfriendSession = {
  session_id: string
  message_count: number
  history: Array<{ role: string; content: string }>
  opening_message?: string | null
  profile_ready: boolean
  photo_url?: string | null
}

export type IdealGirlfriendChatMeta = {
  session_id: string
  message_count: number
}

export function getIdealGirlfriendProfile(): Promise<IdealGirlfriendProfile> {
  return apiRequest<IdealGirlfriendProfile>('/ideal-girlfriend/profile')
}

export function putIdealGirlfriendProfile(payload: {
  description: string
  personality_tags: string[]
  personality_text: string
  photo_url?: string | null
  apply_portrait?: boolean
}): Promise<IdealGirlfriendProfile> {
  return apiRequest<IdealGirlfriendProfile>('/ideal-girlfriend/profile', {
    method: 'PUT',
    data: payload as unknown as Record<string, unknown>,
  })
}

export function getIdealGirlfriendSession(
  sessionId?: string | null,
): Promise<IdealGirlfriendSession> {
  const q = sessionId ? `?session_id=${encodeURIComponent(sessionId)}` : ''
  return apiRequest<IdealGirlfriendSession>(`/ideal-girlfriend/session${q}`)
}

export function uploadIdealGirlfriendPhoto(
  tempFilePath: string,
): Promise<{ photo_url: string; profile: IdealGirlfriendProfile }> {
  return new Promise((resolve, reject) => {
    const token = store.get('token')
    wx.uploadFile({
      url: `${API_BASE_URL}/ideal-girlfriend/photo`,
      filePath: tempFilePath,
      name: 'file',
      header: token ? { Authorization: `Bearer ${token}` } : {},
      success: (res) => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(`照片上传失败 (${res.statusCode})`))
          return
        }
        try {
          resolve(JSON.parse(res.data as string))
        } catch {
          reject(new Error('照片上传响应解析失败'))
        }
      },
      fail: (err) => reject(new Error(err.errMsg || '照片上传失败')),
    })
  })
}

export function deleteIdealGirlfriendPhoto(): Promise<IdealGirlfriendProfile> {
  return apiRequest<IdealGirlfriendProfile>('/ideal-girlfriend/photo', {
    method: 'DELETE',
  })
}

export function streamIdealGirlfriendChat(
  message: string,
  sessionId: string | null,
  onDelta: (text: string) => void,
  onMeta: (meta: IdealGirlfriendChatMeta) => void,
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

  logger.debug('ideal_gf', `stream POST /ideal-girlfriend/chat session=${sessionId ?? 'new'}`)

  const requestTask = wx.request({
    url: `${API_BASE_URL}/ideal-girlfriend/chat`,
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
        logger.error('ideal_gf', `stream error: ${err.errMsg}`)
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
          message_count?: number
        }
        if (event.type === 'delta' && event.text) onDelta(event.text)
        else if (event.type === 'meta') {
          onMeta({
            session_id: event.session_id ?? '',
            message_count: event.message_count ?? 0,
          })
        } else if (event.type === 'done') {
          onDone()
          cancelled = true
        } else if (event.type === 'error') {
          onError(event.message ?? '助手暂时不可用')
          cancelled = true
        }
      } catch {
        /* ignore */
      }
    }
  })

  return () => {
    cancelled = true
    try {
      requestTask.abort()
    } catch {
      /* ignore */
    }
  }
}
