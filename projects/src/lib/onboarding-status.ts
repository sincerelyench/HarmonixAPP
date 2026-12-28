import type { AppUser } from "@/lib/auth-context";

export const IMMERSIVE_ONBOARDING_DONE_KEY = "ha2_onboarding_v11_done_v1";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function hasCompletedOnboarding(user: AppUser | null | undefined): boolean {
  if (!user) return false;
  if (!isPlainObject(user.profile)) return false;
  return Object.keys(user.profile).length > 0;
}

/**
 * First-run immersive onboarding (婚恋档案机器人) completion marker.
 * Stored server-side on `ha2_users.profile.onboarding_v11_completed_at`
 * (the local marker is only a fallback for flaky writes).
 */
export function hasCompletedImmersiveOnboarding(
  user: AppUser | null | undefined,
): boolean {
  if (user && isPlainObject(user.profile)) {
    const completedAt = user.profile.onboarding_v11_completed_at;
    if (typeof completedAt === "string" && completedAt.trim()) return true;
  }
  if (user && typeof window !== "undefined") {
    try {
      const key = `${IMMERSIVE_ONBOARDING_DONE_KEY}:${user.id}`;
      if (window.localStorage.getItem(key) === "1") return true;
    } catch {
      /* ignore storage errors */
    }
  }
  return false;
}

/**
 * After login/register:
 * - First login: immersive 婚恋档案 chat at `/onboarding` before main UI.
 * - Completed first-run: main AI tab, or legacy archive chat when profile is empty.
 */
export function getPostLoginRoute(
  user: AppUser | null | undefined,
): "/onboarding" | "/ai" | "/ai?onboard=archive" {
  if (!hasCompletedImmersiveOnboarding(user)) return "/onboarding";
  if (hasCompletedOnboarding(user)) return "/ai";
  return "/ai?onboard=archive";
}

/**
 * Landing after finishing onboarding (or registering from a guest session):
 * open the 自我发现 bot chat directly and continue the onboarding transcript,
 * instead of showing the bot list home.
 */
export function getOnboardingContinueRoute(
  user: AppUser | null | undefined,
): "/onboarding" | "/ai?mode=archive" | "/ai?onboard=archive" {
  if (!hasCompletedImmersiveOnboarding(user)) return "/onboarding";
  if (!hasCompletedOnboarding(user)) return "/ai?onboard=archive";
  return "/ai?mode=archive";
}
