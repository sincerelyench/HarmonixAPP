// api/chat.ts
import { apiRequest, streamRequest } from './client'

export interface SuggestResponse {
  suggestion: string
  context_message_count: number
}

export interface SendDemoResponse {
  text: string
}

export function suggestChat(match_id: number, user_message: string): Promise<SuggestResponse> {
  return apiRequest<SuggestResponse>('/chat/suggest', {
    method: 'POST',
    data: { match_id, user_message } as unknown as Record<string, unknown>,
  })
}

export function sendDemoChat(match_id: number, text: string): Promise<SendDemoResponse> {
  return apiRequest<SendDemoResponse>('/chat/send-demo', {
    method: 'POST',
    data: { match_id, text } as unknown as Record<string, unknown>,
  })
}

/**
 * Stream an AI-generated opening line via SSE.
 * Each token is delivered to `onChunk`; the returned Promise resolves when the
 * stream ends and rejects on network failure.
 */
export function streamChat(
  match_id: number,
  prompt: string,
  onChunk: (token: string) => void
): Promise<void> {
  return streamRequest('/chat/stream', { match_id, prompt }, onChunk)
}
