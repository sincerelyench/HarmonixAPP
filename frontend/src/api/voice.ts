import { useAppStore } from "../store/app";
import { API_BASE_URL, apiRequest } from "./client";

export type VoiceMode = "companion" | "listening_record" | "onboarding";

export type VoiceSessionOpen = {
  session_id: string;
  mode: string;
  conversation_context?: {
    session_id?: string;
    opening_message?: string;
    covered_topics?: string[];
    can_extract?: boolean;
    phase?: string;
    message_count?: number;
  } | null;
};

export function openVoiceSession(mode: VoiceMode): Promise<VoiceSessionOpen> {
  return apiRequest<VoiceSessionOpen>("/voice/session/open", {
    method: "POST",
    body: JSON.stringify({ mode }),
  });
}

export function finalizeVoiceSession(sessionId: string, reason = "user_ended"): Promise<unknown> {
  return apiRequest("/voice/session/finalize", {
    method: "POST",
    body: JSON.stringify({ session_id: sessionId, reason }),
  });
}

/**
 * Stream an AI reply for a voice text turn (SSE).
 * Used by web listening / companion voice when Doubao realtime WS is unavailable.
 */
export function streamVoiceTextTurn(
  sessionId: string,
  text: string,
  onDelta: (chunk: string) => void,
  onDone: () => void,
  onError: (msg: string) => void,
  onMeta?: (meta: { covered_topics?: string[]; can_extract?: boolean }) => void,
): AbortController {
  const controller = new AbortController();
  const token = useAppStore.getState().token;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  fetch(`${API_BASE_URL}/voice/text-turn`, {
    method: "POST",
    headers,
    body: JSON.stringify({ session_id: sessionId, text }),
    signal: controller.signal,
  })
    .then(async (res) => {
      if (!res.ok) {
        onError(`语音回合失败 (${res.status})`);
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
              delta?: string;
              covered_topics?: string[];
              onboarding_meta?: { covered_topics?: string[]; can_extract?: boolean };
            };
            if ((event.type === "delta" || event.type === "text") && (event.text || event.delta)) {
              onDelta(event.text || event.delta || "");
            } else if (event.type === "meta") {
              const covered =
                event.covered_topics ?? event.onboarding_meta?.covered_topics;
              onMeta?.({
                covered_topics: covered,
                can_extract: event.onboarding_meta?.can_extract,
              });
            } else if (event.type === "done") onDone();
            else if (event.type === "error") onError(event.message ?? "AI 暂时不可用");
          } catch {
            /* ignore */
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
