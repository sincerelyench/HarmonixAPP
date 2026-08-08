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

export async function getMatches() {
  return apiRequest<{ user_id: number; matches: MatchItem[] }>("/match/");
}

// P1-6: Fetch matches where the other party has already confirmed interest.
export async function getReceivedInterests() {
  return apiRequest<{ user_id: number; received: ReceivedInterestItem[] }>(
    "/match/received-interests"
  );
}

export async function confirmMatch(matchId: number) {
  return apiRequest<{ match_id: number; status: string }>(`/match/${matchId}/confirm`, {
    method: "POST",
  });
}

export async function requestVerification(matchId: number) {
  return apiRequest<{
    match_id: number;
    requested_by: number;
    target_user_id: number;
    message: string;
  }>(`/match/${matchId}/request-verification`, {
    method: "POST",
  });
}

export async function updateMatchPriority(matchId: number, priority: number) {
  return apiRequest<{ match_id: number; interest_priority: number }>(
    `/match/${matchId}/priority`,
    {
      method: "PATCH",
      body: JSON.stringify({ priority }),
    }
  );
}

export async function submitMatchFeedback(
  matchId: number,
  feedbackText: string | null,
  feedbackTags: string[] | null
) {
  return apiRequest<{ match_id: number; feedback_saved: boolean }>(
    `/match/${matchId}/feedback`,
    {
      method: "POST",
      body: JSON.stringify({ feedback_text: feedbackText, feedback_tags: feedbackTags }),
    }
  );
}
