/**
 * ha2 → Harmonix Personal Agent control plane (optional when JWT/session available).
 * Client remains input/display/approvals only; failures fall back to local cache.
 */

import { apiPath } from "@/lib/base-path";

async function postJson(path: string, body: unknown): Promise<{ ok: boolean; data?: unknown }> {
  try {
    const res = await fetch(apiPath(path), {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) return { ok: false };
    return { ok: true, data: await res.json() };
  } catch {
    return { ok: false };
  }
}

/** Prefer Harmonix PA API via Next rewrite if configured; else no-op. */
export async function paControl(body: {
  command: "pause" | "resume" | "approve_action" | "stop_action" | "stop_all";
  action_id?: string;
  note?: string;
}): Promise<void> {
  // ha2 may proxy /api/hx/* or call companion only; control is best-effort.
  await postJson("/api/personal-agent/control", body);
}

export async function paUpsertFocus(body: {
  title: string;
  detail?: string;
  focus_id?: string;
  revision?: string;
  status?: "active" | "paused" | "done";
}): Promise<void> {
  await postJson("/api/personal-agent/focus", body);
}
