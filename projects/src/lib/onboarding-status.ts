"use client";

import type { AppUser } from "@/lib/auth-context";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function hasCompletedOnboarding(user: AppUser | null | undefined): boolean {
  if (!user) return false;
  if (!isPlainObject(user.profile)) return false;
  return Object.keys(user.profile).length > 0;
}

export function getPostLoginRoute(user: AppUser | null | undefined): "/" | "/ai" {
  return hasCompletedOnboarding(user) ? "/ai" : "/";
}
