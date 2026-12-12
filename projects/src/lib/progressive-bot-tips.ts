/**
 * As 婚恋档案 understanding grows (~25 / 50 / 75%), tip the user to create
 * related specialty bots. Wired to archive progress % (n/24 probes).
 * Does not change match scoring or relationship status.
 */

export type ProgressiveTipMilestone = 25 | 50 | 75;

export type ProgressiveCatalogBotId =
  | "marriage_priority"
  | "marriage_story"
  | "ideal_girlfriend";

export type ProgressiveBotTip = {
  milestone: ProgressiveTipMilestone;
  botId: ProgressiveCatalogBotId;
  title: string;
  body: string;
  inventRequirement: string;
};

/** Ordered: show the earliest unmet tip once percent crosses its threshold. */
export const PROGRESSIVE_BOT_TIPS: readonly ProgressiveBotTip[] = [
  {
    milestone: 25,
    botId: "marriage_priority",
    title: "婚恋优先级",
    body: "对你的了解大约到四分之一了。可以建一个「婚恋优先级」助手，把你真正看重的条件排清楚。",
    inventRequirement:
      "帮我梳理婚恋优先级：性格契合、价值观、生活节奏、家庭期待、地域、学历等怎么排",
  },
  {
    milestone: 50,
    botId: "marriage_story",
    title: "婚恋故事",
    body: "了解过半了。可以建一个「婚恋故事」助手，专门听你讲感情与人生片段。",
    inventRequirement:
      "我想有一个婚恋故事助手：听我讲感情经历、原生家庭或亲密关系里的人生片段",
  },
  {
    milestone: 75,
    botId: "ideal_girlfriend",
    title: "理想对象（画像）",
    body: "了解已较深。首页默认有「理想对象（画像）」：可用对比选择或文字描述继续完善找人偏好。",
    inventRequirement:
      "打开理想对象（画像）：用对比卡片或文字描述，把我想找的人的偏好沉淀下来（不是打匹配分）",
  },
] as const;

export type ProgressiveTipState = {
  /** Milestones the user dismissed without creating */
  dismissed: ProgressiveTipMilestone[];
  /** Bot ids created (or restored) via this tip flow */
  created: ProgressiveCatalogBotId[];
};

const STORAGE_KEY = "ha2_progressive_bot_tips_v1";
const PROGRESS_CACHE_KEY = "ha2_archive_progress_v1";

export function emptyProgressiveTipState(): ProgressiveTipState {
  return { dismissed: [], created: [] };
}

function asMilestone(n: unknown): ProgressiveTipMilestone | null {
  if (n === 25 || n === 50 || n === 75) return n;
  return null;
}

function asCatalogBotId(id: unknown): ProgressiveCatalogBotId | null {
  if (
    id === "marriage_priority" ||
    id === "marriage_story" ||
    id === "ideal_girlfriend"
  ) {
    return id;
  }
  return null;
}

export function normalizeProgressiveTipState(raw: unknown): ProgressiveTipState {
  if (!raw || typeof raw !== "object") return emptyProgressiveTipState();
  const row = raw as Partial<ProgressiveTipState>;
  const dismissed = Array.isArray(row.dismissed)
    ? row.dismissed
        .map(asMilestone)
        .filter((m): m is ProgressiveTipMilestone => m != null)
    : [];
  const created = Array.isArray(row.created)
    ? row.created
        .map(asCatalogBotId)
        .filter((id): id is ProgressiveCatalogBotId => id != null)
    : [];
  return {
    dismissed: [...new Set(dismissed)],
    created: [...new Set(created)],
  };
}

export function readProgressiveTipState(): ProgressiveTipState {
  if (typeof window === "undefined") return emptyProgressiveTipState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyProgressiveTipState();
    return normalizeProgressiveTipState(JSON.parse(raw));
  } catch {
    return emptyProgressiveTipState();
  }
}

export function writeProgressiveTipState(state: ProgressiveTipState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        dismissed: state.dismissed,
        created: state.created,
      }),
    );
  } catch {
    /* ignore quota */
  }
}

/** Cache last archive % so home can surface a pending tip after leaving chat. */
export function writeCachedArchiveProgress(percent: number): void {
  if (typeof window === "undefined") return;
  const p = Math.max(0, Math.min(100, Math.round(percent)));
  try {
    localStorage.setItem(PROGRESS_CACHE_KEY, JSON.stringify({ percent: p }));
  } catch {
    /* ignore */
  }
}

export function readCachedArchiveProgress(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = localStorage.getItem(PROGRESS_CACHE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { percent?: unknown };
    const p = typeof parsed.percent === "number" ? parsed.percent : 0;
    if (!Number.isFinite(p)) return 0;
    return Math.max(0, Math.min(100, Math.round(p)));
  } catch {
    return 0;
  }
}

export function dismissProgressiveTip(
  state: ProgressiveTipState,
  milestone: ProgressiveTipMilestone,
): ProgressiveTipState {
  return {
    ...state,
    dismissed: [...new Set([...state.dismissed, milestone])],
  };
}

export function markProgressiveBotCreated(
  state: ProgressiveTipState,
  botId: ProgressiveCatalogBotId,
): ProgressiveTipState {
  const tip = PROGRESSIVE_BOT_TIPS.find((t) => t.botId === botId);
  return {
    dismissed: tip
      ? [...new Set([...state.dismissed, tip.milestone])]
      : state.dismissed,
    created: [...new Set([...state.created, botId])],
  };
}

/**
 * Earliest tip whose milestone ≤ percent, not dismissed, and bot not already on list.
 * `hasBot` should be true when the catalog bot is already visible (in addedIds / not removed).
 */
export function resolveProgressiveBotTip(
  percent: number,
  opts: {
    hasBot: (botId: ProgressiveCatalogBotId) => boolean;
    state?: ProgressiveTipState;
  },
): ProgressiveBotTip | null {
  const p = Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0;
  const state = opts.state ?? emptyProgressiveTipState();
  const dismissed = new Set(state.dismissed);
  const created = new Set(state.created);

  for (const tip of PROGRESSIVE_BOT_TIPS) {
    if (p < tip.milestone) return null;
    if (dismissed.has(tip.milestone)) continue;
    if (created.has(tip.botId) || opts.hasBot(tip.botId)) continue;
    return tip;
  }
  return null;
}

/** Catalog bots that ship defaultOn — treat as already present unless removed. */
const DEFAULT_ON_PROGRESSIVE_BOTS: ReadonlySet<ProgressiveCatalogBotId> = new Set([
  "ideal_girlfriend",
]);

/** Whether a home-prefs snapshot already includes this catalog bot. */
export function homePrefsHasProgressiveBot(
  botId: ProgressiveCatalogBotId,
  prefs: { addedIds?: string[]; removedIds?: string[] },
): boolean {
  const removed = new Set(prefs.removedIds ?? []);
  if (removed.has(botId)) return false;
  if (DEFAULT_ON_PROGRESSIVE_BOTS.has(botId)) return true;
  return (prefs.addedIds ?? []).includes(botId);
}
