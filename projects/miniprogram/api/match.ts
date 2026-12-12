import { apiRequest } from './client'

/** iOS-parity MatchItem shape from ha2 `/match/candidates`. */
export interface MatchProfile {
  nickname?: string | null
  age?: number | null
  occupation?: string | null
  location?: string | null
  photo_url?: string | null
  photo_presentation_label?: string | null
  matched_preferences?: string[]
  risk_flags?: string[]
  verification_status?: string
}

export interface MatchItem {
  id: number
  candidate_user_id: string
  candidate_id?: string
  score: number
  status: string
  score_breakdown?: Record<string, number>
  ai_reason_text?: string | null
  confirmed_by_me?: boolean
  declined_by_me?: boolean
  photo_unlocked?: boolean
  photo_preview?: string | null
  profile?: MatchProfile
  bio?: string
}

export interface ExpressedItem {
  match_id: string
  target_user_id: string
  score: number | null
  ai_reason_text: string | null
  status: string
  other_confirmed: boolean
  other_declined: boolean
  seen_by_other: boolean
  rejection_reason?: string | null
  profile: { nickname: string; age: number | null; photo_url: string | null }
}

export interface BillingStatus {
  hasActiveCoverage: boolean
  activePlanTitle?: string | null
  refundPromise?: boolean
  perActionPriceYuan: number
  paymentLabel?: string
  notice?: string
  extraMatchSlots?: number
  unlockedCandidateIds?: string[]
}

export interface BillingPlan {
  code: string
  priceYuan: number
  title: string
  subtitle: string
  refundPromise: boolean
}

export interface ReceivedItem {
  match_id: string
  requester_user_id: string
  score: number
  status: string
  ai_reason_text: string
  wait_deadline?: string | null
  profile: {
    nickname: string
    age?: number | null
    occupation?: string | null
    location?: string | null
    matched_preferences?: string[]
    risk_flags?: string[]
  }
}

export interface EmptyInsightPayload {
  fits_you_count: number
  fits_you_count_label: string
  gap_reasons: Array<{
    dimension: string
    summary: string
    from_data: boolean
  }>
  understanding_shallow: boolean
  source: 'preferences+candidates' | 'placeholder'
  source_note: string
}

export function fetchMatchBundle() {
  return apiRequest<{
    matches: MatchItem[]
    expressed?: ExpressedItem[]
    received?: ReceivedItem[]
    feedback_tags?: string[]
    billing?: BillingStatus
    photoUnlock?: { priceYuan: number; label?: string }
    source?: string
  }>('/match/candidates')
}

export function fetchEmptyInsight() {
  return apiRequest<EmptyInsightPayload>('/match/empty-insight')
}

export function fetchReceived() {
  return apiRequest<{ received: ReceivedItem[] }>('/match/received')
}

export function declineReceived(matchId: string, reason?: string | null) {
  return apiRequest<{ match_id: string; status: string; received?: ReceivedItem[]; notice?: string }>(
    '/match/received',
    {
      method: 'POST',
      data: { matchId, action: 'decline', reason: reason || null },
    },
  )
}

export function submitMatchFeedback(payload: {
  matchId: number | string
  candidateId?: string
  text?: string | null
  tags?: string[] | null
}) {
  return apiRequest<{ match_id: number | string; feedback_saved: boolean; notice?: string }>(
    '/match/feedback',
    {
      method: 'POST',
      data: payload,
    },
  )
}

export function fetchBilling() {
  return apiRequest<{
    status: BillingStatus
    plans: BillingPlan[]
    perActionPriceYuan?: number
  }>('/match/billing')
}

export function purchasePlan(planCode: 'guarantee_3y' | 'lifetime', userId: string) {
  return apiRequest<{ ok: boolean; notice?: string; status: BillingStatus }>('/match/billing', {
    method: 'POST',
    data: { kind: 'plan', planCode, confirm: true, userId },
  })
}

export function purchaseAction(
  action: 'unlock_photo' | 'add_match_slot',
  userId: string,
  candidateId?: string,
) {
  return apiRequest<{ ok: boolean; notice?: string; status: BillingStatus; photoUnlocked?: boolean }>(
    '/match/billing',
    {
      method: 'POST',
      data: {
        kind: 'action',
        action,
        confirm: true,
        userId,
        candidateId: candidateId || undefined,
      },
    },
  )
}

/** @deprecated Prefer purchaseAction('unlock_photo'). */
export function unlockCandidatePhoto(userId: string, candidateId: string) {
  return purchaseAction('unlock_photo', userId, candidateId)
}

export interface CrushItem {
  id: string
  match_id: string
  status: string
  candidate?: {
    id: string
    nickname: string
    age: number
    bio: string
  }
  created_at: string
}

export function fetchCrushes(userId: string) {
  return apiRequest<{ crushes: CrushItem[] }>(`/crush?userId=${encodeURIComponent(userId)}`)
}

export function endCrush(userId: string, reason: 'success' | 'exit') {
  return apiRequest<{ status: string; harmony_tab_visible?: boolean }>('/crush', {
    method: 'POST',
    data: { userId, action: 'end', reason },
  })
}

export function requestHarmonyChat(candidateId: string) {
  return apiRequest<{ notice?: string; messages?: HarmonyChatMessage[]; status?: string }>(
    '/match/chat',
    { method: 'POST', data: { candidateId, action: 'request' } },
  )
}

export function sendHarmonyMessage(candidateId: string, content: string) {
  return apiRequest<{ notice?: string; messages?: HarmonyChatMessage[]; error?: string }>(
    '/match/chat',
    { method: 'POST', data: { candidateId, action: 'send', content } },
  )
}

export interface HarmonyChatMessage {
  id: string
  content: string
  created_at: string
}

export function expressInterest(userId: string, candidateId: string) {
  return apiRequest<{ crush?: CrushItem; isMutual?: boolean }>('/crush', {
    method: 'POST',
    data: { userId, candidateId, action: 'interested' },
  })
}

export function fetchCrushMessages(crushId: string) {
  return apiRequest<{ messages: Array<Record<string, unknown>> }>(
    `/crush/conversation?crushId=${encodeURIComponent(crushId)}`,
  )
}

export function postCrushMessage(crushId: string, content: string, role: 'user' | 'assistant' = 'user') {
  return apiRequest<{ message: Record<string, unknown> }>('/crush/conversation', {
    method: 'POST',
    data: { crushId, role, content },
  })
}

export function fetchProfile(userId?: string) {
  const q = userId ? `?userId=${encodeURIComponent(userId)}` : ''
  return apiRequest<{ user: Record<string, unknown> }>(`/profile${q}`)
}

export function updateProfile(payload: Record<string, unknown>) {
  return apiRequest<{ user: Record<string, unknown> }>('/profile', {
    method: 'POST',
    data: payload,
  })
}
