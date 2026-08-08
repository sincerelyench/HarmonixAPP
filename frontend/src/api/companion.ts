import { useAppStore } from "../store/app";
import { API_BASE_URL, apiRequest } from "./client";

// ── Types ──────────────────────────────────────────────────────────────────────

export interface CompanionChatMeta {
  session_id: string;
  message_count: number;
  covered_topics?: string[];
}

export interface SessionSummary {
  session_id: string;
  title: string;
  preview: string;
  message_count: number;
  updated_at: number;
}

export interface SessionHistory {
  session_id: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  message_count: number;
}

// ── API calls ──────────────────────────────────────────────────────────────────

export function listCompanionSessions(): Promise<SessionSummary[]> {
  return apiRequest<SessionSummary[]>("/companion/sessions");
}

export function getCompanionSession(sessionId: string): Promise<SessionHistory> {
  return apiRequest<SessionHistory>(`/companion/sessions/${sessionId}`);
}

/**
 * Send a message to the companion chat and consume the SSE stream.
 * Calls onDelta for each text chunk, onMeta when session metadata arrives, onDone when done.
 * Returns an AbortController so the caller can abort the stream.
 */
export function streamCompanionChat(
  message: string,
  sessionId: string | null,
  onDelta: (text: string) => void,
  onMeta: (meta: CompanionChatMeta) => void,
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

  fetch(`${API_BASE_URL}/companion/chat`, {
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
              session_id?: string;
              message_count?: number;
            };
            if (event.type === "delta" && event.text) {
              onDelta(event.text);
            } else if (event.type === "meta") {
              onMeta({
                session_id: event.session_id ?? "",
                message_count: event.message_count ?? 0,
              });
            } else if (event.type === "done") {
              onDone();
            } else if (event.type === "error") {
              onError(event.message ?? "AI 暂时不可用");
            }
          } catch {
            // ignore malformed SSE lines
          }
        }
      }
    })
    .catch((err: unknown) => {
      if (err instanceof Error && err.name === "AbortError") return;
      onError("网络连接失败，请检查网络后重试");
    });

  return controller;
}
