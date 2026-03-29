import { apiRequest, API_BASE_URL } from "./client";

export async function suggestChat(match_id: number, user_id: number, user_message: string) {
  return apiRequest<{ suggestion: string; context_message_count: number }>("/chat/suggest", {
    method: "POST",
    body: JSON.stringify({ match_id, user_id, user_message })
  });
}

export function chatStreamUrl(matchId: number, userId: number, prompt: string) {
  const query = new URLSearchParams({
    match_id: String(matchId),
    user_id: String(userId),
    prompt
  }).toString();
  return `${API_BASE_URL}/chat/stream?${query}`;
}
