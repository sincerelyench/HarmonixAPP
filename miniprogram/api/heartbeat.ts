// api/heartbeat.ts — bilateral heartbeat chat + AI sidecar suggestions
import { apiRequest } from './client'

export type HeartbeatAIIntent =
  | 'opening'
  | 'reply'
  | 'repair'
  | 'check_in'
  | 'date_idea'
  | 'relationship_advice'

export interface HeartbeatMatchItem {
  match_id: number
  peer_user_id: number
  peer_nickname: string | null
  status: string
  last_message: string | null
  last_message_at: string | null
}

export interface HeartbeatMatchListResponse {
  user_id: number
  matches: HeartbeatMatchItem[]
}

export interface HeartbeatMessageItem {
  id: number
  match_id: number
  sender_user_id: number
  content: string
  created_at: string
  read_at: string | null
}

export interface HeartbeatMessageListResponse {
  match_id: number
  messages: HeartbeatMessageItem[]
}

export interface HeartbeatMessageResponse {
  message: HeartbeatMessageItem
}

export interface HeartbeatAISuggestionResponse {
  match_id: number
  intent: string
  suggestion: string
  source: string
}

export function endHeartbeat(
  matchId: number,
  reason: 'success' | 'exit',
): Promise<{ match_id: number; status: string; close_reason: string; harmony_tab_visible: boolean }> {
  return apiRequest(`/heartbeat/${matchId}/end`, {
    method: 'POST',
    data: { reason },
  })
}

export function listHeartbeatMatches(): Promise<HeartbeatMatchListResponse> {
  return apiRequest<HeartbeatMatchListResponse>('/heartbeat/matches', { method: 'GET' })
}

export function listHeartbeatMessages(matchId: number): Promise<HeartbeatMessageListResponse> {
  return apiRequest<HeartbeatMessageListResponse>(`/heartbeat/${matchId}/messages`, {
    method: 'GET',
  })
}

export function sendHeartbeatMessage(
  matchId: number,
  content: string,
): Promise<HeartbeatMessageResponse> {
  return apiRequest<HeartbeatMessageResponse>(`/heartbeat/${matchId}/messages`, {
    method: 'POST',
    data: { content },
  })
}

export function suggestHeartbeatReply(
  matchId: number,
  intent: HeartbeatAIIntent,
  draft?: string,
): Promise<HeartbeatAISuggestionResponse> {
  return apiRequest<HeartbeatAISuggestionResponse>(`/heartbeat/${matchId}/ai-suggestions`, {
    method: 'POST',
    data: {
      intent,
      draft: draft?.trim() ? draft.trim() : undefined,
    },
  })
}
