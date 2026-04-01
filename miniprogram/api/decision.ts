// api/decision.ts

import { apiRequest } from './client'

export interface DecisionResponse {
  match_id: number
  status: string
  eligible_for_heartbeat: boolean
  rule_checks: Record<string, boolean>
  score?: number | null
  score_breakdown?: Record<string, number> | null
  explanation: {
    why_compatible: string
    growth_areas: string[]
    risk_flags: string[]
  }
}

export function getDecision(matchId: number): Promise<DecisionResponse> {
  return apiRequest<DecisionResponse>(`/decision/${matchId}`)
}

export function confirmHeartbeat(matchId: number): Promise<{
  match_id: number
  status: string
  confirmed_user_ids: number[]
}> {
  return apiRequest(`/decision/${matchId}/heartbeat`, { method: 'POST' })
}
