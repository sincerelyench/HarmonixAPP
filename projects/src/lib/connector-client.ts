/**
 * Client helpers for connectors + memory (ha2 web).
 * All memories/connectors are display/input only; server is authoritative.
 */

import { apiPath } from "@/lib/base-path";
import {
  extractConversationMemories,
  type ExtractedMemory,
} from "@/lib/connector-memory";
import type {
  ConnectorId,
  ConnectorRegion,
  ConnectorRequest,
  ConnectorView,
  MemoryItem,
  MemoryKind,
  MemorySource,
} from "@/lib/connectors";

export type ConnectorOverview = {
  region: ConnectorRegion;
  regions: Record<ConnectorRegion, string>;
  connectors: ConnectorView[];
  pending: ConnectorRequest[];
  memoryCounts: Record<MemorySource, number>;
  privacyNote: string;
  boundary: { title: string; body: string };
};

export type MemoryListResponse = {
  items: MemoryItem[];
  counts: Record<MemorySource, number>;
  brief: string;
  boundary: { title: string; body: string };
};

async function requestJson<T>(
  path: string,
  init?: RequestInit & { timeoutMs?: number },
): Promise<{ ok: boolean; data?: T; error?: string }> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), init?.timeoutMs ?? 8000);
    try {
      const res = await fetch(apiPath(path), {
        credentials: "include",
        ...init,
        signal: controller.signal,
      });
      const data = (await res.json().catch(() => null)) as
        | (T & { error?: string })
        | null;
      if (!res.ok) return { ok: false, error: data?.error || "请求失败" };
      return { ok: true, data: data ?? undefined };
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return { ok: false, error: "网络异常" };
  }
}

export async function fetchConnectorOverview(): Promise<ConnectorOverview | null> {
  const res = await requestJson<ConnectorOverview>("/api/connectors");
  return res.ok && res.data ? res.data : null;
}

export async function updateConnectorRegion(
  region: ConnectorRegion,
): Promise<{ ok: boolean; error?: string }> {
  const res = await requestJson<{ region: ConnectorRegion }>("/api/connectors", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ region }),
  });
  return { ok: res.ok, error: res.error };
}

export async function requestConnectorScope(
  connectorId: ConnectorId,
  scopeId: string,
  reason?: string,
): Promise<{ request: ConnectorRequest | null; error?: string }> {
  const res = await requestJson<{ request: ConnectorRequest | null }>(
    "/api/connectors/request",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ connectorId, scopeId, reason }),
    },
  );
  if (!res.ok) return { request: null, error: res.error };
  return { request: res.data?.request ?? null };
}

export async function requestConnectorFromText(
  text: string,
): Promise<ConnectorRequest | null> {
  const res = await requestJson<{ request: ConnectorRequest | null }>(
    "/api/connectors/request",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      timeoutMs: 4000,
    },
  );
  return res.ok ? res.data?.request ?? null : null;
}

export async function decideConnectorScope(
  connectorId: ConnectorId,
  scopeId: string,
  decision: "grant" | "deny" | "revoke",
): Promise<{ ok: boolean; removedMemory?: number; note?: string; error?: string }> {
  const res = await requestJson<{
    removedMemory?: number;
    note?: string;
  }>("/api/connectors/decide", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ connectorId, scopeId, decision }),
  });
  return {
    ok: res.ok,
    removedMemory: res.data?.removedMemory,
    note: res.data?.note,
    error: res.error,
  };
}

export async function fetchMemories(): Promise<MemoryListResponse | null> {
  const res = await requestJson<MemoryListResponse>("/api/memory");
  return res.ok && res.data ? res.data : null;
}

/** Chat context injection: returns the deterministic memory brief (or ""). */
export async function fetchMemoryBrief(): Promise<string> {
  const res = await requestJson<{ brief?: string }>("/api/memory", {
    timeoutMs: 2000,
  });
  return res.ok && typeof res.data?.brief === "string" ? res.data.brief : "";
}

export async function addManualMemory(
  kind: MemoryKind,
  content: string,
): Promise<{ ok: boolean; error?: string }> {
  const res = await requestJson("/api/memory", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, content, source: "manual" }),
  });
  return { ok: res.ok, error: res.error };
}

export async function deleteMemory(
  by: { id: string } | { source: MemorySource | "all" },
): Promise<{ ok: boolean; removed?: number; error?: string }> {
  const param =
    "id" in by
      ? `id=${encodeURIComponent(by.id)}`
      : `source=${encodeURIComponent(by.source)}`;
  const res = await requestJson<{ removed?: number }>(`/api/memory?${param}`, {
    method: "DELETE",
  });
  return { ok: res.ok, removed: res.data?.removed, error: res.error };
}

/**
 * Daily conversation memory path: deterministic extraction from the user's
 * own sentence → server memory list (source = conversation).
 */
export async function rememberConversationItems(text: string): Promise<number> {
  const items: ExtractedMemory[] = extractConversationMemories(text);
  if (!items.length) return 0;
  const res = await requestJson<{ inserted?: number }>("/api/memory", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items, source: "conversation" }),
  });
  return res.ok ? res.data?.inserted ?? 0 : 0;
}
