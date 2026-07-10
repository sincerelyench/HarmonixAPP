import { useAppStore } from "../store/app";

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "/ha/api/v1";

export type ApiErrorPayload = {
  code?: string;
  message?: string;
  request_id?: string;
  details?: unknown;
};

export class ApiError extends Error {
  status: number;
  code?: string;
  requestId?: string;
  details?: unknown;

  constructor(status: number, payload: ApiErrorPayload | null, fallbackText: string) {
    const fallback = fallbackText || `API ${status} error`;
    const message = payload?.message ?? fallback;
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = payload?.code;
    this.requestId = payload?.request_id;
    this.details = payload?.details;
  }
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const token = useAppStore.getState().token;
  const authHeader: Record<string, string> = token
    ? { Authorization: `Bearer ${token}` }
    : {};

  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...authHeader,
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    const raw = await response.text();
    let payload: ApiErrorPayload | null = null;

    if (raw) {
      try {
        const parsed = JSON.parse(raw) as { detail?: ApiErrorPayload | string };
        if (typeof parsed?.detail === "string") {
          payload = { message: parsed.detail };
        } else if (parsed?.detail && typeof parsed.detail === "object") {
          payload = parsed.detail;
        }
      } catch {
        payload = null;
      }
    }

    throw new ApiError(response.status, payload, raw);
  }

  if (response.status === 204) {
    return {} as T;
  }

  return (await response.json()) as T;
}

/** Build a URL for EventSource (GET /chat/stream) with the JWT token as query param. */
export function buildStreamUrl(path: string, params: Record<string, string | number>): string {
  const token = useAppStore.getState().token ?? "";
  const qs = new URLSearchParams({
    ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
    token,
  });
  return `${API_BASE_URL}${path}?${qs.toString()}`;
}
