import { apiRequest } from "./client";

export type HeartbeatAIIntent =
  | "opening"
  | "reply"
  | "repair"
  | "check_in"
  | "date_idea"
  | "relationship_advice";

export type HeartbeatMatchItem = {
  match_id: number;
  peer_user_id: number;
  peer_nickname: string | null;
  status: string;
  last_message: string | null;
  last_message_at: string | null;
};

export type HeartbeatMatchListResponse = {
  user_id: number;
  matches: HeartbeatMatchItem[];
};

export type HeartbeatMessageItem = {
  id: number;
  match_id: number;
  sender_user_id: number;
  content: string;
  created_at: string;
  read_at: string | null;
};

export type HeartbeatMessageListResponse = {
  match_id: number;
  messages: HeartbeatMessageItem[];
};

export type HeartbeatMessageResponse = {
  message: HeartbeatMessageItem;
};

export type HeartbeatAISuggestionResponse = {
  match_id: number;
  intent: string;
  suggestion: string;
  source: string;
};

export function listHeartbeatMatches() {
  return apiRequest<HeartbeatMatchListResponse>("/heartbeat/matches");
}

export function listHeartbeatMessages(matchId: number) {
  return apiRequest<HeartbeatMessageListResponse>(`/heartbeat/${matchId}/messages`);
}

export function sendHeartbeatMessage(matchId: number, content: string) {
  return apiRequest<HeartbeatMessageResponse>(`/heartbeat/${matchId}/messages`, {
    method: "POST",
    body: JSON.stringify({ content }),
  });
}

export function suggestHeartbeatReply(
  matchId: number,
  intent: HeartbeatAIIntent,
  draft?: string
) {
  return apiRequest<HeartbeatAISuggestionResponse>(`/heartbeat/${matchId}/ai-suggestions`, {
    method: "POST",
    body: JSON.stringify({
      intent,
      draft: draft?.trim() ? draft.trim() : undefined,
    }),
  });
}
