import { apiRequest } from "./client";

export type MatchItem = {
  id: number;
  candidate_user_id: number;
  score: number;
  status: string;
  score_breakdown: Record<string, number>;
  ai_reason_text?: string | null;
  // P1-5: priority ordering and wait deadline
  interest_priority?: number | null;
  wait_deadline?: string | null;
};

export type ReceivedInterestItem = {
  match_id: number;
  requester_user_id: number;
  score?: number | null;
  ai_reason_text?: string | null;
  status: string;
  wait_deadline?: string | null;
};

export async function getMatches(userId: number) {
  return apiRequest<{ user_id: number; matches: MatchItem[] }>(`/match/${userId}`);
}

// P1-6: Fetch matches where the other party has already confirmed interest.
export async function getReceivedInterests(userId: number) {
  return apiRequest<{ user_id: number; received: ReceivedInterestItem[] }>(
    `/match/${userId}/received-interests`
  );
}

// B2: Backend MatchConfirmRequest requires user_id in the POST body.
export async function confirmMatch(matchId: number, userId: number) {
  return apiRequest<{ match_id: number; status: string }>(`/match/${matchId}/confirm`, {
    method: "POST",
    body: JSON.stringify({ user_id: userId }),
  });
}
