import { useAppStore } from "../store/app";
import { API_BASE_URL, apiRequest } from "./client";

export type ImprovementFocus = { key: string; title: string; reason: string };

export type ImprovementModule = {
  key: string;
  title: string;
  steps: string[];
  practice?: string;
};

export type ImprovementTask = {
  id: string;
  title: string;
  detail?: string;
  status: "pending" | "done" | string;
  feedback?: string;
  completed_at?: number | null;
};

export type ImprovementProgress = {
  total: number;
  done: number;
  pending: number;
};

export type ImprovementSession = {
  session_id: string;
  phase: string;
  message_count: number;
  proposed_focus: ImprovementFocus[];
  plan_items: string[];
  modules: ImprovementModule[];
  tasks?: ImprovementTask[];
  progress?: ImprovementProgress;
  history: Array<{ role: string; content: string }>;
  opening_message?: string | null;
};

export type ImprovementChatMeta = {
  session_id: string;
  phase: string;
  message_count: number;
  proposed_focus?: ImprovementFocus[];
  plan_items?: string[];
  tasks?: ImprovementTask[];
  progress?: ImprovementProgress;
};

export function getImprovementSession(sessionId?: string | null): Promise<ImprovementSession> {
  const q = sessionId ? `?session_id=${encodeURIComponent(sessionId)}` : "";
  return apiRequest<ImprovementSession>(`/improvement/session${q}`);
}

export function confirmImprovementPlan(
  sessionId: string,
  selectedKeys?: string[] | null,
): Promise<Record<string, unknown>> {
  return apiRequest("/improvement/confirm", {
    method: "POST",
    body: JSON.stringify({
      session_id: sessionId,
      selected_keys: selectedKeys ?? null,
    }),
  });
}

export function updateImprovementTask(
  taskId: string,
  sessionId: string,
  payload: { status?: "pending" | "done"; feedback?: string },
): Promise<{
  session_id: string;
  phase: string;
  tasks: ImprovementTask[];
  progress: ImprovementProgress;
  task: ImprovementTask;
}> {
  return apiRequest(`/improvement/tasks/${encodeURIComponent(taskId)}`, {
    method: "PATCH",
    body: JSON.stringify({
      session_id: sessionId,
      status: payload.status ?? null,
      feedback: payload.feedback ?? null,
    }),
  });
}

export function streamImprovementChat(
  message: string,
  sessionId: string | null,
  onDelta: (text: string) => void,
  onMeta: (meta: ImprovementChatMeta) => void,
  onDone: () => void,
  onError: (msg: string) => void,
): AbortController {
  const controller = new AbortController();
  const token = useAppStore.getState().token;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  fetch(`${API_BASE_URL}/improvement/chat`, {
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
              phase?: string;
              message_count?: number;
              proposed_focus?: ImprovementFocus[];
              plan_items?: string[];
              tasks?: ImprovementTask[];
              progress?: ImprovementProgress;
            };
            if (event.type === "delta" && event.text) onDelta(event.text);
            else if (event.type === "meta") {
              onMeta({
                session_id: event.session_id ?? "",
                phase: event.phase ?? "discover",
                message_count: event.message_count ?? 0,
                proposed_focus: event.proposed_focus,
                plan_items: event.plan_items,
                tasks: event.tasks,
                progress: event.progress,
              });
            } else if (event.type === "done") onDone();
            else if (event.type === "error") onError(event.message ?? "AI 暂时不可用");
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
