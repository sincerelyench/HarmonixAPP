// api/match.ts

import { apiRequest } from './client'

export interface MatchItem {
  id: number
  candidate_user_id: number
  score: number
  status: string
  score_breakdown: Record<string, number>
  ai_reason_text?: string | null
  interest_priority?: number | null
  wait_deadline?: string | null
}

export interface ReceivedInterestItem {
  match_id: number
  requester_user_id: number
  score?: number | null
  ai_reason_text?: string | null
  status: string
  wait_deadline?: string | null
}

export function getMatches(): Promise<{ user_id: number; matches: MatchItem[] }> {
  return apiRequest('/match/')
}

/** "收到的心动" — matches where the other party confirmed interest in me */
export function getReceivedInterests(): Promise<{ user_id: number; received: ReceivedInterestItem[] }> {
  return apiRequest('/match/received-interests')
}

export function confirmMatch(matchId: number): Promise<{ match_id: number; status: string }> {
  return apiRequest(`/match/${matchId}/confirm`, { method: 'POST' })
}

export function updateMatchPriority(
  matchId: number,
  priority: number
): Promise<{ match_id: number; interest_priority: number }> {
  return apiRequest(`/match/${matchId}/priority`, {
    method: 'PATCH',
    data: { priority } as unknown as Record<string, unknown>,
  })
}

export function submitMatchFeedback(
  matchId: number,
  feedbackText: string | null,
  feedbackTags: string[] | null
): Promise<{ match_id: number; feedback_saved: boolean }> {
  return apiRequest(`/match/${matchId}/feedback`, {
    method: 'POST',
    data: { feedback_text: feedbackText, feedback_tags: feedbackTags } as unknown as Record<string, unknown>,
  })
}
