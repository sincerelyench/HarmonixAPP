/**
 * Post-register / first-entry: land on 婚恋档案, then gradually reveal other bots.
 * Client-local unlock state; does not change match scoring or relationship status.
 */

export type RevealTier = "archive" | "core" | "companion" | "full";

export type ArchiveOnboardState = {
  /** Finished or skipped first archive landing */
  done: boolean;
  /** First time user reached bot-list home after archive onboard */
  homeAt: number | null;
  /** User turns in archive (helps auto-advance reveal) */
  archiveUserTurns: number;
};

const STORAGE_KEY = "spa_archive_onboard_v1";

/** Delay before 陪伴加日记 appears after arriving home */
export const COMPANION_REVEAL_MS = 45_000;
/** Delay before remaining default bots appear */
export const FULL_REVEAL_MS = 120_000;

export function emptyArchiveOnboardState(): ArchiveOnboardState {
  return { done: false, homeAt: null, archiveUserTurns: 0 };
}

export function readArchiveOnboardState(): ArchiveOnboardState {
  if (typeof window === "undefined") return emptyArchiveOnboardState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyArchiveOnboardState();
    const parsed = JSON.parse(raw) as Partial<ArchiveOnboardState>;
    return {
      done: Boolean(parsed.done),
      homeAt:
        typeof parsed.homeAt === "number" && Number.isFinite(parsed.homeAt)
          ? parsed.homeAt
          : null,
      archiveUserTurns:
        typeof parsed.archiveUserTurns === "number" &&
        Number.isFinite(parsed.archiveUserTurns)
          ? Math.max(0, Math.floor(parsed.archiveUserTurns))
          : 0,
    };
  } catch {
    return emptyArchiveOnboardState();
  }
}

export function writeArchiveOnboardState(state: ArchiveOnboardState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore quota */
  }
}

/** Existing users with any durable profile should not be trapped in first-land. */
export function migrateArchiveOnboardIfNeeded(hasDurableProfile: boolean): ArchiveOnboardState {
  const state = readArchiveOnboardState();
  if (state.done) return state;
  if (!hasDurableProfile) return state;
  // Backdate homeAt so reveal tier is immediately "full".
  const next: ArchiveOnboardState = {
    done: true,
    homeAt: state.homeAt ?? Date.now() - FULL_REVEAL_MS,
    archiveUserTurns: Math.max(state.archiveUserTurns, 4),
  };
  writeArchiveOnboardState(next);
  return next;
}

export function shouldForceArchiveOnboard(state: ArchiveOnboardState): boolean {
  return !state.done;
}

export function completeArchiveOnboard(opts?: {
  archiveUserTurns?: number;
  at?: number;
}): ArchiveOnboardState {
  const prev = readArchiveOnboardState();
  const at = opts?.at ?? Date.now();
  const next: ArchiveOnboardState = {
    done: true,
    homeAt: prev.homeAt ?? at,
    archiveUserTurns: Math.max(
      prev.archiveUserTurns,
      opts?.archiveUserTurns ?? prev.archiveUserTurns,
    ),
  };
  writeArchiveOnboardState(next);
  return next;
}

export function recordArchiveUserTurn(): ArchiveOnboardState {
  const prev = readArchiveOnboardState();
  const next: ArchiveOnboardState = {
    ...prev,
    archiveUserTurns: prev.archiveUserTurns + 1,
  };
  // After some understanding, auto-complete onboard so home can unlock.
  if (!next.done && next.archiveUserTurns >= 2) {
    next.done = true;
    next.homeAt = next.homeAt ?? Date.now();
  }
  writeArchiveOnboardState(next);
  return next;
}

export function markHomeArrived(at = Date.now()): ArchiveOnboardState {
  const prev = readArchiveOnboardState();
  if (!prev.done) return prev;
  if (prev.homeAt != null) return prev;
  const next: ArchiveOnboardState = { ...prev, homeAt: at };
  writeArchiveOnboardState(next);
  return next;
}

/**
 * Gradual reveal:
 * - archive: only 婚恋档案 (forced chat / pre-home)
 * - core: + 合拍·推荐人 (right after skip/complete)
 * - companion: + 陪伴加日记
 * - full: remaining default bots
 */
export function resolveRevealTier(
  state: ArchiveOnboardState,
  now = Date.now(),
): RevealTier {
  if (!state.done) return "archive";
  const homeAt = state.homeAt ?? now;
  const elapsed = Math.max(0, now - homeAt);
  const turns = state.archiveUserTurns;

  if (elapsed >= FULL_REVEAL_MS || turns >= 4) return "full";
  if (elapsed >= COMPANION_REVEAL_MS || turns >= 2) return "companion";
  return "core";
}

/** Spa bot ids unlocked at each tier (fixed + defaultOn presets). */
const SPA_TIER_IDS: Record<RevealTier, ReadonlySet<string>> = {
  archive: new Set(["archive"]),
  core: new Set(["archive", "recommend"]),
  companion: new Set(["archive", "recommend", "diary"]),
  full: new Set(["archive", "recommend", "diary", "needs", "gratitude", "todo"]),
};

export function spaBotAllowedAtTier(botId: string, tier: RevealTier): boolean {
  if (botId.startsWith("custom_")) return tier === "full";
  const allowed = SPA_TIER_IDS[tier];
  if (tier === "full") return true;
  return allowed.has(botId);
}

export const ARCHIVE_BOT_TITLE = "婚恋档案";

export const ARCHIVE_BOT_SUBTITLE =
  "先认识你是谁、想找怎样的人——找人场景之一，不是婚恋咨询";

/** Warm first landing; personal agent framing (not 婚恋咨询师). */
export function archiveWelcomeOpening(nickname?: string | null): string {
  const name = (nickname || "").trim();
  if (name) {
    return `你好 ${name}。我想先听一件对你重要的事——有没有一段让你特别难忘、甚至刻骨铭心的感情经历？有的话简单讲讲就好，没有也可以直说。`;
  }
  return `欢迎你，我是你的合拍 AI 档案助手。

在这里我们可以慢慢聊：你是谁、最近的生活、以及你想遇见怎样的人（恋爱只是找人场景之一）。不着急匹配，也不扮演咨询师——先把理解做扎实。

想先告诉我你的昵称和年龄吗？认识你之后，我会先请你讲一段难忘的感情故事（如果有），再聊生活习惯和其他。随时可以点「先去主页」跳过。`;
}
