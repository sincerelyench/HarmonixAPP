// api/user.ts

import { apiRequest, API_BASE_URL } from './client'
import { store } from '../store/store'
import { logger } from '../utils/logger'

export interface UserTraitItem {
  trait_key: string
  trait_value?: number | null
  trait_text?: string | null
  confidence?: number | null
}

export interface UserProfile {
  id: number
  nickname?: string | null
  gender?: string | null
  age?: number | null
  location?: string | null
  onboarding_stage: string
  traits: UserTraitItem[]
}

export interface OnboardSessionInfo {
  session_id: string
  opening_message: string
  covered_topics: string[]
  can_extract: boolean
  phase: string
  message_count: number
}

export interface OnboardChatMeta {
  covered_topics: string[]
  can_extract: boolean
  phase: string
  message_count: number
}

export function onboardUser(chat_history: string): Promise<{
  user_id: number
  onboarding_stage: string
  traits: UserTraitItem[]
}> {
  return apiRequest('/user/onboard', {
    method: 'POST',
    data: { chat_history } as unknown as Record<string, unknown>,
  })
}

export function getOnboardSession(): Promise<OnboardSessionInfo> {
  return apiRequest<OnboardSessionInfo>('/user/onboard-session')
}

/**
 * Send a message to the onboarding chat and consume the SSE stream via
 * wx.request with enableChunked:true (WeChat has no EventSource).
 *
 * SSE event types from backend:
 *   {"type":"delta","text":"..."}
 *   {"type":"meta","covered_topics":[...],"can_extract":bool,"phase":"...","message_count":N}
 *   {"type":"done"}
 *   {"type":"error","message":"..."}
 */
export function streamOnboardChat(
  message: string,
  sessionId: string | null,
  onDelta: (text: string) => void,
  onMeta: (meta: OnboardChatMeta) => void,
  onDone: () => void,
  onError: (msg: string) => void,
): WechatMiniprogram.RequestTask {
  const token = store.get('token') as string | undefined
  const authHeader: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}

  const url = `${API_BASE_URL}/user/onboard-chat`
  logger.debug('api', `STREAM POST /user/onboard-chat`)

  let buffer = ''

  const task = wx.request({
    url,
    method: 'POST',
    data: { message, session_id: sessionId },
    header: {
      'Content-Type': 'application/json',
      ...authHeader,
    },
    enableChunked: true,
    responseType: 'text',
    success(res) {
      if (res.statusCode < 200 || res.statusCode >= 300) {
        onError(`请求失败 (${res.statusCode})`)
        return
      }
      onDone()
    },
    fail(err) {
      logger.error('api', `onboard-chat stream error: ${err.errMsg}`)
      onError('网络连接失败，请稍后再试')
    },
  })

  task.onChunkReceived((res) => {
    const chunk = arrayBufferToString(res.data)
    buffer += chunk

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
          covered_topics?: string[]
          can_extract?: boolean
          phase?: string
          message_count?: number
        }
        if (event.type === 'delta' && event.text) {
          onDelta(event.text)
        } else if (event.type === 'meta') {
          onMeta({
            covered_topics: event.covered_topics ?? [],
            can_extract: event.can_extract ?? false,
            phase: event.phase ?? 'rapport',
            message_count: event.message_count ?? 0,
          })
        } else if (event.type === 'done') {
          onDone()
        } else if (event.type === 'error') {
          onError(event.message ?? '未知错误')
        }
      } catch {
        // Ignore malformed SSE lines
      }
    }
  })

  return task
}

function arrayBufferToString(buffer: ArrayBuffer): string {
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder('utf-8').decode(buffer)
  }
  const bytes = new Uint8Array(buffer)
  let str = ''
  for (let i = 0; i < bytes.length; i++) {
    str += String.fromCharCode(bytes[i])
  }
  return str
}

export function getUser(userId?: number): Promise<UserProfile> {
  const path = userId != null ? `/user/${userId}` : '/user/me'
  return apiRequest<UserProfile>(path)
}

export function patchUser(
  payload: Partial<Pick<UserProfile, 'nickname' | 'gender' | 'age' | 'location'>>
): Promise<UserProfile> {
  return apiRequest<UserProfile>('/user/me', {
    method: 'PATCH',
    data: payload as unknown as Record<string, unknown>,
  })
}
