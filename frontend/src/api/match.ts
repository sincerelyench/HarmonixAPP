import { apiRequest } from "./client";

export type CandidateProfile = {
  nickname?: string | null;
  age?: number | null;
  occupation?: string | null;
  location?: string | null;
  photo_url?: string | null;
  distance_label?: string | null;
  verification_status?: string;
  matched_preferences?: string[];
  risk_flags?: string[];
};

export type MatchItem = {
  id: number;
  candidate_user_id: number;
  score: number;
  status: string;
  score_breakdown: Record<string, number>;
  ai_reason_text?: string | null;
  interest_priority?: number | null;
  wait_deadline?: string | null;
  confirmed_by_me?: boolean;
  declined_by_me?: boolean;
  profile?: CandidateProfile;
  photo_unlocked?: boolean;
};

export type ReceivedInterestItem = {
  match_id: number;
  requester_user_id: number;
  score?: number | null;
  ai_reason_text?: string | null;
  status: string;
  wait_deadline?: string | null;
  profile?: CandidateProfile;
};

export type ExpressedInterestItem = {
  match_id: number;
  target_user_id: number;
  score?: number | null;
  ai_reason_text?: string | null;
  status: string;
  other_confirmed?: boolean;
  other_declined?: boolean;
  seen_by_other?: boolean;
  wait_deadline?: string | null;
  profile?: CandidateProfile;
};

export type BillingStatus = {
  has_active_coverage: boolean;
  active_plan?: string | null;
  active_plan_title?: string | null;
  refund_promise?: boolean;
  refund_status?: string;
  per_action_price_yuan: number;
  payment_label?: string;
  payment_mode?: string;
  unlocked_candidate_ids?: number[];
  extra_match_slots?: number;
  notice?: string | null;
};

export type BillingPlan = {
  code: string;
  price_yuan: number;
  title: string;
  subtitle: string;
  refund_promise: boolean;
  covers_match_use: boolean;
};

export async function getMatches() {
  return apiRequest<{ user_id: number; matches: MatchItem[] }>("/match/");
}

export async function getReceivedInterests() {
  return apiRequest<{ user_id: number; received: ReceivedInterestItem[] }>(
    "/match/received-interests"
  );
}

export async function getExpressedInterests() {
  return apiRequest<{ user_id: number; expressed: ExpressedInterestItem[] }>(
    "/match/expressed-interests"
  );
}

export async function confirmMatch(matchId: number) {
  return apiRequest<{ match_id: number; status: string }>(`/match/${matchId}/confirm`, {
    method: "POST",
  });
}

export async function declineMatch(matchId: number) {
  return apiRequest<{ match_id: number; status: string }>(`/match/${matchId}/decline`, {
    method: "POST",
  });
}

export async function getFeedbackTags() {
  return apiRequest<{ tags: string[] }>("/match/feedback-tags");
}

export async function submitMatchFeedback(
  matchId: number,
  feedbackText: string | null,
  feedbackTags: string[] | null
) {
  return apiRequest<{ match_id: number; feedback_saved: boolean }>(`/match/${matchId}/feedback`, {
    method: "POST",
    body: JSON.stringify({ feedback_text: feedbackText, feedback_tags: feedbackTags }),
  });
}

export async function getMatchPreferences() {
  return apiRequest<Record<string, unknown>>("/match/preferences");
}

export async function patchMatchPreferences(patch: Record<string, unknown>) {
  return apiRequest<Record<string, unknown>>("/match/preferences", {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export async function getBillingStatus() {
  return apiRequest<BillingStatus>("/match/billing/status");
}

export async function getBillingCatalog() {
  return apiRequest<{
    plans: BillingPlan[];
    per_action_price_yuan: number;
    payment_label: string;
    payment_mode: string;
  }>("/match/billing/catalog");
}

export async function purchaseBillingPlan(planCode: "guarantee_3y" | "lifetime") {
  return apiRequest<{ ok: boolean; notice: string; status: BillingStatus }>(
    "/match/billing/purchase-plan",
    {
      method: "POST",
      body: JSON.stringify({ plan_code: planCode, confirm: true }),
    }
  );
}

export async function purchaseBillingAction(
  action: "unlock_photo" | "add_match_slot",
  candidateUserId?: number
) {
  return apiRequest<{
    ok: boolean;
    notice: string;
    photo_unlocked?: boolean;
    status: BillingStatus;
  }>("/match/billing/purchase-action", {
    method: "POST",
    body: JSON.stringify({
      action,
      confirm: true,
      candidate_user_id: candidateUserId ?? null,
    }),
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
