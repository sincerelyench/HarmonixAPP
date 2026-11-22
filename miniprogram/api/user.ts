// api/user.ts

import { apiRequest, API_BASE_URL, createUtf8StreamDecoder } from './client'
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
  personality_portrait?: string | null
}

export interface OnboardSessionHistoryItem {
  role: 'assistant' | 'user'
  content: string
}

export interface OnboardSessionInfo {
  session_id: string
  opening_message: string
  covered_topics: string[]
  can_extract: boolean
  phase: string
  message_count: number
  history: OnboardSessionHistoryItem[]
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
/**
 * Send a message to onboard-chat and consume SSE via enableChunked.
 * Returns a cancel function (abort + ignore further callbacks).
 */
export function streamOnboardChat(
  message: string,
  sessionId: string | null,
  onDelta: (text: string) => void,
  onMeta: (meta: OnboardChatMeta) => void,
  onDone: () => void,
  onError: (msg: string) => void,
): () => void {
  const token = store.get('token') as string | undefined
  const authHeader: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}

  const url = `${API_BASE_URL}/user/onboard-chat`
  logger.debug('api', `STREAM POST /user/onboard-chat`)

  let cancelled = false
  let buffer = ''
  const utf8 = createUtf8StreamDecoder()

  const task = wx.request({
    url,
    method: 'POST',
    data: { message, session_id: sessionId },
    header: {
      'Content-Type': 'application/json',
      ...authHeader,
    },
    enableChunked: true,
    responseType: 'arraybuffer',
    success(res) {
      if (cancelled) return
      buffer += utf8.flush()
      if (res.statusCode < 200 || res.statusCode >= 300) {
        onError(`请求失败 (${res.statusCode})`)
        return
      }
      onDone()
    },
    fail(err) {
      if (cancelled) return
      logger.error('api', `onboard-chat stream error: ${err.errMsg}`)
      onError('网络连接失败，请稍后再试')
    },
  })

  task.onChunkReceived((res) => {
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
          cancelled = true
        } else if (event.type === 'error') {
          onError(event.message ?? '未知错误')
          cancelled = true
        }
      } catch {
        // Ignore malformed SSE lines
      }
    }
  })

  return () => {
    cancelled = true
    try { task.abort() } catch { /* ignore */ }
  }
}

export function getUser(userId?: number): Promise<UserProfile> {
  const path = userId != null ? `/user/${userId}` : '/user/me'
  return apiRequest<UserProfile>(path)
}

export function patchUser(
  payload: Partial<Pick<UserProfile, 'nickname' | 'gender' | 'age' | 'location'>> & {
    onboarding_stage?: 'intro_seen'
  }
): Promise<UserProfile> {
  return apiRequest<UserProfile>('/user/me', {
    method: 'PATCH',
    data: payload as unknown as Record<string, unknown>,
  })
}

export interface RelationshipProfile {
  self_profile: string[]
  ideal_partner_profile: string[]
  relationship_priorities: string[]
  growth_plan: string[]
}

export function getRelationshipProfile(): Promise<RelationshipProfile> {
  return apiRequest<RelationshipProfile>('/user/relationship-profile')
}

export function patchRelationshipProfile(
  payload: Partial<RelationshipProfile>
): Promise<RelationshipProfile> {
  return apiRequest<RelationshipProfile>('/user/relationship-profile', {
    method: 'PATCH',
    data: payload as unknown as Record<string, unknown>,
  })
}

export function patchUserSettings(payload: {
  consent_share_photo?: boolean
  consent_share_avatar?: boolean
}): Promise<unknown> {
  return apiRequest('/user/settings', {
    method: 'PATCH',
    data: payload as unknown as Record<string, unknown>,
  })
}
