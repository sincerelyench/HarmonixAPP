"use client";

import { apiPath } from "@/lib/base-path";

/** Fetch whether user has any mutual crush (ha2 local crush status). */
export async function fetchHasMutualContact(userId: string): Promise<boolean> {
  try {
    const res = await fetch(apiPath(`/api/crush?userId=${userId}`));
    if (!res.ok) return false;
    const data = (await res.json()) as { crushes?: Array<{ status?: string }> };
    return (data.crushes || []).some((c) => c.status === "mutual");
  } catch {
    return false;
  }
}

/**
 * @deprecated ha2 web main UI is the Grok-style bot list (no bottom tabs).
 * Kept as a no-op so stray imports do not crash.
 */
export function BottomNav() {
  return null;
}
