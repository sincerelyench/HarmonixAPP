import { API_BASE_URL, apiRequest } from "./client";
import { useAppStore } from "../store/app";

export type UserTraitItem = {
  trait_key: string;
  trait_value?: number | null;
  trait_text?: string | null;
  confidence?: number | null;
};

export type UserProfile = {
  id: number;
  nickname?: string | null;
  gender?: string | null;
  age?: number | null;
  location?: string | null;
  onboarding_stage: string;
  traits: UserTraitItem[];
};

export type OnboardSessionInfo = {
  session_id: string;
  opening_message: string;
  covered_topics: string[];
  insights?: string[];
  can_extract: boolean;
  phase: string;
  message_count: number;
  history?: OnboardSessionHistoryItem[];
};

export type OnboardSessionHistoryItem = {
  role: "assistant" | "user";
  content: string;
};

export type OnboardChatMeta = {
  covered_topics: string[];
  insights?: string[];
  can_extract: boolean;
  phase: string;
  message_count: number;
};

export async function onboardUser(chat_history: string) {
  return apiRequest<{ user_id: number; onboarding_stage: string; traits: UserTraitItem[] }>("/user/onboard", {
    method: "POST",
    body: JSON.stringify({ chat_history })
  });
}

export async function getOnboardSession(): Promise<OnboardSessionInfo> {
  return apiRequest<OnboardSessionInfo>("/user/onboard-session");
}

/**
 * Send a message to the onboarding chat and consume the SSE stream.
 * Calls onDelta for each text chunk, onMeta when the meta event arrives, onDone when done.
 * Returns a controller so the caller can abort the stream.
 */
export function streamOnboardChat(
  message: string,
  sessionId: string | null,
  onDelta: (text: string) => void,
  onMeta: (meta: OnboardChatMeta) => void,
  onDone: () => void,
  onError: (msg: string) => void,
): AbortController {
  const controller = new AbortController();
  const token = useAppStore.getState().token;

  const body = JSON.stringify({ message, session_id: sessionId });
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  fetch(`${API_BASE_URL}/user/onboard-chat`, {
    method: "POST",
    headers,
    body,
    signal: controller.signal,
  })
    .then(async (res) => {
      if (!res.ok) {
        onError(`请求失败 (${res.status})`);
        return;
      }
      const reader = res.body?.getReader();
      if (!reader) { onError("无法读取响应流"); return; }

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        // Process complete SSE lines
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const raw = line.slice(6).trim();
          if (!raw) continue;
          try {
            const event = JSON.parse(raw) as {
              type: string;
              text?: string;
              message?: string;
              covered_topics?: string[];
              insights?: string[];
              can_extract?: boolean;
              phase?: string;
              message_count?: number;
            };
            if (event.type === "delta" && event.text) {
              onDelta(event.text);
            } else if (event.type === "meta") {
              onMeta({
                covered_topics: event.covered_topics ?? [],
                insights: event.insights ?? [],
                can_extract: event.can_extract ?? false,
                phase: event.phase ?? "rapport",
                message_count: event.message_count ?? 0,
              });
            } else if (event.type === "done") {
              onDone();
            } else if (event.type === "error") {
              onError(event.message ?? "未知错误");
            }
          } catch {
            // Ignore malformed SSE lines
          }
        }
      }
      onDone();
    })
    .catch((err) => {
      if ((err as Error).name !== "AbortError") {
        onError("网络连接失败，请稍后再试");
      }
    });

  return controller;
}

export async function getUser(userId?: number) {
  const path = userId != null ? `/user/${userId}` : "/user/me";
  return apiRequest<UserProfile>(path);
}

export async function patchUser(
  payload: Partial<
    Pick<UserProfile, "nickname" | "gender" | "age" | "location"> & {
      onboarding_stage?: "intro_seen";
    }
  >
) {
  return apiRequest<UserProfile>("/user/me", {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
}

export type RelationshipProfile = {
  self_profile: string[];
  ideal_partner_profile: string[];
  relationship_priorities: string[];
  growth_plan: string[];
};

export function getRelationshipProfile(): Promise<RelationshipProfile> {
  return apiRequest<RelationshipProfile>("/user/relationship-profile");
}

export function patchRelationshipProfile(
  payload: Partial<RelationshipProfile>
): Promise<RelationshipProfile> {
  return apiRequest<RelationshipProfile>("/user/relationship-profile", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function patchUserSettings(payload: {
  consent_share_photo?: boolean;
  consent_share_avatar?: boolean;
  notify_new_match?: boolean;
  notify_message?: boolean;
  notify_system?: boolean;
  privacy_discoverable?: boolean;
  privacy_show_avatar_to_unmatched?: boolean;
  privacy_show_online_status?: boolean;
}) {
  return apiRequest("/user/settings", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}
