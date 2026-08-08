import { apiRequest } from './client'

export interface MatchCandidate {
  id: string
  nickname: string
  age: number
  gender: string
  bio: string
  profile?: {
    appearance?: string
    income?: string
    personality?: string
    values?: string
    interests?: string[]
  }
  matchScore?: number
  scoreText?: string
}

export function fetchCandidates() {
  return apiRequest<{ candidates: MatchCandidate[] }>('/match/candidates')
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
  // Prefer POST: WeChat mini program JSON body is more reliable than PUT on some bases.
  return apiRequest<{ user: Record<string, unknown> }>('/profile', {
    method: 'POST',
    data: payload,
  })
}
