import { apiRequest } from "./client";

export type DecisionResponse = {
  match_id: number;
  status: string;
  eligible_for_heartbeat: boolean;
  rule_checks: Record<string, boolean>;
  // B3: Real numeric trait scores returned from the backend.
  score?: number | null;
  score_breakdown?: Record<string, number> | null;
  explanation: {
    why_compatible: string;
    growth_areas: string[];
    risk_flags: string[];
  };
};

export async function getDecision(matchId: number) {
  return apiRequest<DecisionResponse>(`/decision/${matchId}`);
}

export async function confirmHeartbeat(matchId: number, userId: number) {
  return apiRequest<{ match_id: number; status: string; confirmed_user_ids: number[] }>(`/decision/${matchId}/heartbeat`, {
    method: "POST",
    body: JSON.stringify({ user_id: userId })
  });
}
