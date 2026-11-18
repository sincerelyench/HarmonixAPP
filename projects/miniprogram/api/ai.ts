import { apiRequest, streamChat } from './client'
import type { AITabMode } from '../utils/aiTab'
import { MODE_SYSTEM_PROMPTS } from '../utils/aiTab'

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
}

export function streamLlmChat(
  mode: AITabMode,
  messages: ChatMessage[],
  onChunk: (content: string) => void,
  systemOverride?: string,
) {
  return streamChat(
    '/llm/chat',
    {
      system: systemOverride ?? MODE_SYSTEM_PROMPTS[mode],
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    },
    onChunk,
  )
}

export function asrFromBase64(base64Data: string, format: 'mp3' | 'm4a' | 'wav' = 'mp3') {
  return apiRequest<{ text?: string; error?: string; duration?: number | null }>('/asr', {
    method: 'POST',
    data: { base64Data, format },
  })
}

export function saveOnboarding(payload: Record<string, unknown>) {
  return apiRequest<{ id?: string; ok?: boolean }>('/onboarding/save', {
    method: 'POST',
    data: payload,
  })
}

export function getLatestOnboarding() {
  return apiRequest<{
    session: {
      id?: string
      nickname?: string | null
      age?: number | null
      gender?: string | null
      status?: string
      messages?: Array<{ role?: string; content?: string }>
      profile?: Record<string, unknown> | null
    } | null
  }>('/onboarding/save?latest=1')
}

export function llmSummary(payload: Record<string, unknown>) {
  return apiRequest<Record<string, unknown>>('/llm/summary', {
    method: 'POST',
    data: payload,
  })
}
