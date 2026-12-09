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

/**
 * After login/register: go to Grok bot home.
 * New users land on 婚恋档案 chat via `/ai?onboard=archive` (see home-bot-unlock).
 * Legacy `/` OnboardingFlow remains available for ?redo=1.
 */
export function getPostLoginRoute(
  user: AppUser | null | undefined,
): "/" | "/ai" | "/ai?onboard=archive" {
  if (hasCompletedOnboarding(user)) return "/ai";
  return "/ai?onboard=archive";
}
