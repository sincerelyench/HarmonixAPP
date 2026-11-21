// api/match.ts — Harmonix FastAPI match + billing (iOS parity)

import { apiRequest } from './client'

export interface CandidateProfile {
  nickname?: string | null
  age?: number | null
  occupation?: string | null
  location?: string | null
  photo_url?: string | null
  photo_presentation?: string | null
  photo_presentation_label?: string | null
  distance_label?: string | null
  verification_status?: string
  matched_preferences?: string[]
  risk_flags?: string[]
}

export interface MatchItem {
  id: number
  candidate_user_id: number
  score: number
  status: string
  score_breakdown: Record<string, number>
  ai_reason_text?: string | null
  interest_priority?: number | null
  wait_deadline?: string | null
  confirmed_by_me?: boolean
  declined_by_me?: boolean
  profile?: CandidateProfile
  photo_unlocked?: boolean
}

export interface ReceivedInterestItem {
  match_id: number
  requester_user_id: number
  score?: number | null
  ai_reason_text?: string | null
  status: string
  wait_deadline?: string | null
  profile?: CandidateProfile
}

export interface ExpressedInterestItem {
  match_id: number
  target_user_id: number
  score?: number | null
  ai_reason_text?: string | null
  status: string
  other_confirmed?: boolean
  other_declined?: boolean
  seen_by_other?: boolean
  rejection_reason?: string | null
  profile?: CandidateProfile
}

export interface BillingStatus {
  has_active_coverage: boolean
  active_plan?: string | null
  active_plan_title?: string | null
  refund_promise?: boolean
  per_action_price_yuan: number
  payment_label?: string
  notice?: string | null
}

export function getMatches(): Promise<{ user_id: number; matches: MatchItem[] }> {
  return apiRequest('/match/')
}

export function getReceivedInterests(): Promise<{ user_id: number; received: ReceivedInterestItem[] }> {
  return apiRequest('/match/received-interests')
}

export function getExpressedInterests(): Promise<{ user_id: number; expressed: ExpressedInterestItem[] }> {
  return apiRequest('/match/expressed-interests')
}

export function confirmMatch(matchId: number): Promise<{ match_id: number; status: string }> {
  return apiRequest(`/match/${matchId}/confirm`, { method: 'POST' })
}

export function declineMatch(
  matchId: number,
  reason?: string | null,
): Promise<{ match_id: number; status: string }> {
  return apiRequest(`/match/${matchId}/decline`, {
    method: 'POST',
    data: reason ? ({ reason } as unknown as Record<string, unknown>) : undefined,
  })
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

export function getBillingStatus(): Promise<BillingStatus> {
  return apiRequest('/match/billing/status')
}

export function getBillingCatalog(): Promise<{
  plans: Array<{
    code: string
    price_yuan: number
    title: string
    subtitle: string
    refund_promise: boolean
  }>
  per_action_price_yuan: number
  payment_label: string
}> {
  return apiRequest('/match/billing/catalog')
}

export function purchaseBillingPlan(planCode: 'guarantee_3y' | 'lifetime') {
  return apiRequest<{ ok: boolean; notice: string; status: BillingStatus }>(
    '/match/billing/purchase-plan',
    { method: 'POST', data: { plan_code: planCode, confirm: true } },
  )
}

export interface HarmonyMessage {
  id: number
  match_id: number
  sender_user_id: number
  content: string
  created_at: string
}

export function requestHarmonyChat(matchId: number) {
  return apiRequest<{
    match_id: number
    status: string
    chat_open: boolean
    notice: string
  }>(`/match/${matchId}/chat-request`, { method: 'POST' })
}

export function listHarmonyMessages(matchId: number) {
  return apiRequest<{ match_id: number; messages: HarmonyMessage[]; notice: string }>(
    `/match/${matchId}/harmony-messages`,
  )
}

export function sendHarmonyMessage(matchId: number, content: string) {
  return apiRequest<HarmonyMessage>(`/match/${matchId}/harmony-messages`, {
    method: 'POST',
    data: { content },
  })
}

export function purchaseBillingAction(
  action: 'unlock_photo' | 'add_match_slot',
  candidateUserId?: number,
) {
  return apiRequest<{ ok: boolean; notice: string; status: BillingStatus }>(
    '/match/billing/purchase-action',
    {
      method: 'POST',
      data: {
        action,
        confirm: true,
        candidate_user_id: candidateUserId ?? null,
      } as unknown as Record<string, unknown>,
    },
  )
}
