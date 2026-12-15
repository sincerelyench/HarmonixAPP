/**
 * Post-register / first-entry: land on 婚恋档案, then show a simple home shell.
 * Default home: 婚恋档案 + 合拍 + 日常生活记录. 心动 / other bots are not
 * time-unlocked — they appear via heartbeat state or Focus / 「+」 intent.
 * Client-local unlock state; does not change match scoring or relationship status.
 */

export type RevealTier = "archive" | "core" | "companion" | "full";

export type ArchiveOnboardState = {
  /** Finished or skipped first archive landing */
  done: boolean;
  /** First time user reached bot-list home after archive onboard */
  homeAt: number | null;
  /** User turns in archive (helps auto-complete onboard) */
  archiveUserTurns: number;
};

const STORAGE_KEY = "ha2_archive_onboard_v1";

/** @deprecated No longer used for auto-reveal; kept for call-site compatibility. */
export const COMPANION_REVEAL_MS = 45_000;
/** @deprecated No longer used for auto-reveal; kept for call-site compatibility. */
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

/** Existing users with a completed profile should not be trapped in first-land. */
export function migrateArchiveOnboardIfNeeded(hasDurableProfile: boolean): ArchiveOnboardState {
  const state = readArchiveOnboardState();
  if (state.done) return state;
  if (!hasDurableProfile) return state;
  const next: ArchiveOnboardState = {
    done: true,
    homeAt: state.homeAt ?? Date.now(),
    archiveUserTurns: Math.max(state.archiveUserTurns, 2),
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
 * Home shell unlock only:
 * - archive: only 婚恋档案 (forced chat / pre-home)
 * - core(+): home list may show 合拍 + 日常生活记录 + user-added bots / 心动-by-state
 *
 * companion / full are retained as aliases of core so old callers don't break;
 * they no longer auto-surface specialty presets (ideal / priority / story).
 */
export function resolveRevealTier(
  state: ArchiveOnboardState,
  _now = Date.now(),
): RevealTier {
  if (!state.done) return "archive";
  return "core";
}

/** Ids always allowed once past archive onboard (shell). Others need + / Focus invent. */
const HA2_SHELL_IDS = new Set(["archive", "match", "crush", "companion"]);

export function ha2BotAllowedAtTier(botId: string, tier: RevealTier): boolean {
  if (tier === "archive") return botId === "archive";
  // Past first-land: catalog + customs may appear; visibility still gated by
  // defaultOn / addedIds / heartbeat in visibleHomeBots.
  if (botId.startsWith("custom_")) return true;
  if (HA2_SHELL_IDS.has(botId)) return true;
  return true;
}

export const ARCHIVE_BOT_TITLE = "婚恋档案";

export const ARCHIVE_BOT_SUBTITLE =
  "自我发现：先认识你是谁、想找怎样的人——不是婚恋咨询";

/** Warm first landing; self-discovery framing (not 婚恋咨询师). */
export function archiveWelcomeOpening(nickname?: string | null): string {
  const name = (nickname || "").trim();
  if (name) {
    return `你好 ${name}。比起你的条件，我们更想知道你是谁。不如从一个你愿意聊的话题开始。很多人会从「心动与审美」聊起，你也可以选更想聊的话题，或说「我想聊别的」「暂时跳过」。`;
  }
  return `欢迎你，我是你的合拍 AI——陪你做自我发现的 personal 社交 agent。

在这里我们可以慢慢聊：你是谁、最近的生活、以及你想遇见怎样的人（恋爱只是找人场景之一）。不着急匹配，也不扮演咨询师。

想先告诉我你的昵称和年龄吗？认识你之后，我们会从一个你愿意聊的话题开始（默认推荐「心动与审美」）。随时可以点「先去主页」跳过。`;
}
