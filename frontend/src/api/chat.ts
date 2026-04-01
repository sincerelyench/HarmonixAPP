import { apiRequest, buildStreamUrl } from "./client";

export async function suggestChat(match_id: number, user_message: string) {
  return apiRequest<{ suggestion: string; context_message_count: number }>("/chat/suggest", {
    method: "POST",
    body: JSON.stringify({ match_id, user_message }),
  });
}

export function chatStreamUrl(matchId: number, prompt: string) {
  return buildStreamUrl("/chat/stream", { match_id: matchId, prompt });
}
