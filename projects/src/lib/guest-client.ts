"use client";

import { useEffect } from "react";
import { useAuth, type AppUser } from "@/lib/auth-context";
import { apiPath } from "@/lib/base-path";

let inflight: Promise<AppUser | null> | null = null;

/**
 * Ensure a pre-registration guest session exists. Idempotent and shared across
 * concurrent callers on the same page.
 */
export async function ensureGuestSession(): Promise<AppUser | null> {
  if (typeof window === "undefined") return null;
  if (inflight) return inflight;
  const pending = (async () => {
    try {
      const res = await fetch(apiPath("/api/auth/guest"), {
        method: "POST",
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { session?: { user?: AppUser } | null };
      return data.session?.user ?? null;
    } catch {
      return null;
    }
  })();
  inflight = pending;
  try {
    return await pending;
  } finally {
    if (inflight === pending) inflight = null;
  }
}

/** Auto-start a guest session on product pages for first-time unregistered visitors. */
export function useEnsureGuestSession(): void {
  const { user, isLoading, refreshSession } = useAuth();
  useEffect(() => {
    if (isLoading || user) return;
    let cancelled = false;
    void ensureGuestSession().then((guest) => {
      if (cancelled || !guest) return;
      void refreshSession();
    });
    return () => {
      cancelled = true;
    };
  }, [isLoading, user, refreshSession]);
}

/** Copy per-user localStorage entries from a guest id to the newly registered/logged-in id. */
export function migrateGuestLocalState(
  guestId: string | null | undefined,
  nextId: string | null | undefined,
): void {
  if (typeof window === "undefined" || !guestId || !nextId || guestId === nextId) return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.includes(guestId)) keys.push(key);
    }
    for (const key of keys) {
      const value = window.localStorage.getItem(key);
      if (value == null) continue;
      const nextKey = key.split(guestId).join(nextId);
      if (nextKey !== key && window.localStorage.getItem(nextKey) == null) {
        window.localStorage.setItem(nextKey, value);
      }
    }
  } catch {
    /* ignore quota / disabled storage */
  }
}
