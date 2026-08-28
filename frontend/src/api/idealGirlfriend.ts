import { useAppStore } from "../store/app";
import { API_BASE_URL, ApiError, apiRequest } from "./client";

export type IdealGirlfriendPortrait = {
  self_profile: string[];
  ideal_partner_profile: string[];
  relationship_priorities: string[];
  trait_highlights: string[];
  source?: string;
};

export type IdealGirlfriendProfile = {
  user_id: number;
  description: string;
  personality_tags: string[];
  personality_text: string;
  photo_url: string | null;
  ready: boolean;
  updated_at?: string | null;
  portrait?: IdealGirlfriendPortrait;
  suggested_personality_tags?: string[];
  suggested_personality_text?: string;
  suggested_description?: string;
  effective_personality_tags?: string[];
  effective_personality_text?: string;
  effective_description?: string;
  personality_from_portrait?: boolean;
};

export type IdealGirlfriendSession = {
  session_id: string;
  message_count: number;
  history: Array<{ role: string; content: string }>;
  opening_message?: string | null;
  profile_ready: boolean;
  photo_url?: string | null;
};

export type IdealGirlfriendChatMeta = {
  session_id: string;
  message_count: number;
};

export function getIdealGirlfriendProfile(): Promise<IdealGirlfriendProfile> {
  return apiRequest<IdealGirlfriendProfile>("/ideal-girlfriend/profile");
}

export function putIdealGirlfriendProfile(payload: {
  description: string;
  personality_tags: string[];
  personality_text: string;
  photo_url?: string | null;
  apply_portrait?: boolean;
}): Promise<IdealGirlfriendProfile> {
  return apiRequest<IdealGirlfriendProfile>("/ideal-girlfriend/profile", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function getIdealGirlfriendSession(
  sessionId?: string | null,
): Promise<IdealGirlfriendSession> {
  const q = sessionId ? `?session_id=${encodeURIComponent(sessionId)}` : "";
  return apiRequest<IdealGirlfriendSession>(`/ideal-girlfriend/session${q}`);
}

export async function uploadIdealGirlfriendPhoto(file: File): Promise<{
  photo_url: string;
  profile: IdealGirlfriendProfile;
}> {
  const token = useAppStore.getState().token;
  const form = new FormData();
  form.append("file", file);
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/ideal-girlfriend/photo`, {
    method: "POST",
    headers,
    body: form,
  });
  if (!res.ok) {
    const raw = await res.text();
    let payload: { detail?: { message?: string } | string } | null = null;
    try {
      payload = JSON.parse(raw) as { detail?: { message?: string } | string };
    } catch {
      payload = null;
    }
    const message =
      typeof payload?.detail === "string"
        ? payload.detail
        : payload?.detail && typeof payload.detail === "object"
          ? payload.detail.message
          : raw;
    throw new ApiError(res.status, { message: message || "照片上传失败" }, raw);
  }
  return (await res.json()) as { photo_url: string; profile: IdealGirlfriendProfile };
}

export function deleteIdealGirlfriendPhoto(): Promise<IdealGirlfriendProfile> {
  return apiRequest<IdealGirlfriendProfile>("/ideal-girlfriend/photo", {
    method: "DELETE",
  });
}

export function streamIdealGirlfriendChat(
  message: string,
  sessionId: string | null,
  onDelta: (text: string) => void,
  onMeta: (meta: IdealGirlfriendChatMeta) => void,
  onDone: () => void,
  onError: (msg: string) => void,
): AbortController {
  const controller = new AbortController();
  const token = useAppStore.getState().token;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  fetch(`${API_BASE_URL}/ideal-girlfriend/chat`, {
    method: "POST",
    headers,
    body: JSON.stringify({ message, session_id: sessionId }),
    signal: controller.signal,
  })
    .then(async (res) => {
      if (!res.ok) {
        onError(`请求失败 (${res.status})`);
        return;
      }
      const reader = res.body?.getReader();
      if (!reader) {
        onError("无法读取响应流");
        return;
      }
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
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
              session_id?: string;
              message_count?: number;
            };
            if (event.type === "delta" && event.text) onDelta(event.text);
            else if (event.type === "meta") {
              onMeta({
                session_id: event.session_id ?? "",
                message_count: event.message_count ?? 0,
              });
            } else if (event.type === "done") onDone();
            else if (event.type === "error") onError(event.message ?? "助手暂时不可用");
          } catch {
            /* ignore malformed SSE */
          }
        }
      }
      onDone();
    })
    .catch((err: unknown) => {
      if (err instanceof Error && err.name === "AbortError") return;
      onError("网络连接失败，请检查网络后重试");
    });

  return controller;
}
