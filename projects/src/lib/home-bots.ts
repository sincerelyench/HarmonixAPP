/**
 * ha2 web 主界面 bot 列表（Grok 式）。
 * 默认可见：婚恋档案（permanent primary）+ 合拍 + 日常生活记录（companion+diary）；
 * 心动仅在有 heartbeat 时显示。理想对象与其余预设默认隐藏，经「+」添加。
 * First-land unlock via home-bot-unlock（archive → home shell only）.
 */

import {
  aiBotSubtitle,
  aiBotTitle,
  type AITabMode,
  type AiBotVisibility,
  type VisibleAiBotsOpts,
  visibleAiBots,
} from "@/lib/ai-tab";
import {
  ARCHIVE_BOT_SUBTITLE,
  ARCHIVE_BOT_TITLE,
  ha2BotAllowedAtTier,
  resolveRevealTier,
  type ArchiveOnboardState,
  type RevealTier,
} from "@/lib/home-bot-unlock";

export type HomeBotKind = "ai" | "route" | "custom";

/** Route bots live beside AI modes in the same list. */
export type HomeRouteBotId = "match" | "crush";

export type CustomBotId = `custom_${string}`;

export type HomeBotId = AITabMode | HomeRouteBotId | CustomBotId;

export type HomeBotDef = {
  id: HomeBotId;
  kind: HomeBotKind;
  title: string;
  subtitle: string;
  visibility: AiBotVisibility | "always" | "heartbeat_hide_match" | "heartbeat_only";
  /** Featured / pinned near top of the list */
  pinned?: boolean;
  /** 婚恋档案 / 合拍 / 心动 / 日常生活记录 — cannot delete when shown */
  fixed?: boolean;
  /** Shown in the + restore list when removed; long-press / trash delete */
  addable?: boolean;
  /** Default in list without + */
  defaultOn?: boolean;
  href?: string;
  /** Custom bot only */
  requirement?: string;
  systemPrompt?: string;
  opening?: string;
};

/** User-created bot persisted in localStorage + profile.home_bots */
export type CustomHomeBot = {
  id: CustomBotId;
  title: string;
  subtitle: string;
  requirement: string;
  systemPrompt: string;
  opening: string;
  createdAt: number;
};

export const HOME_ADDED_BOTS_KEY = "ha2_home_added_bots";

/** Core catalog. Fixed shell: archive / match / crush / companion. Archive is primary. */
export const HOME_BOT_CATALOG: HomeBotDef[] = [
  {
    id: "archive",
    kind: "ai",
    title: ARCHIVE_BOT_TITLE,
    subtitle: ARCHIVE_BOT_SUBTITLE,
    visibility: "always",
    pinned: true,
    fixed: true,
    defaultOn: true,
  },
  {
    id: "match",
    kind: "route",
    title: "合拍",
    subtitle: "候选、已表达与收到的心动",
    visibility: "heartbeat_hide_match",
    pinned: true,
    fixed: true,
    defaultOn: true,
    href: "/match",
  },
  {
    id: "crush",
    kind: "route",
    title: "心动",
    subtitle: "双方确认后的专属对话空间",
    visibility: "heartbeat_only",
    pinned: true,
    fixed: true,
    defaultOn: true,
    href: "/crush",
  },
  {
    id: "companion",
    kind: "ai",
    title: "日常生活记录",
    subtitle: "随手记今天，开心或不开心的都可以",
    visibility: "always",
    pinned: true,
    fixed: true,
    defaultOn: true,
  },
  {
    id: "ideal_girlfriend",
    kind: "ai",
    title: "理想对象（画像）",
    subtitle: "对比选择或文字描述，沉淀找人偏好",
    visibility: "always",
    addable: true,
    defaultOn: true,
  },
  {
    id: "marriage_priority",
    kind: "ai",
    title: "婚恋优先级",
    subtitle: "把看重的条件排清楚，少走冤枉路",
    visibility: "always",
    addable: true,
    defaultOn: true,
  },
  {
    id: "marriage_story",
    kind: "ai",
    title: "婚恋故事",
    subtitle: "讲一段感情或人生故事，慢慢被听懂",
    visibility: "always",
    addable: true,
    defaultOn: false,
  },
  {
    id: "plan",
    kind: "ai",
    title: "吸引力提升",
    subtitle: "围绕你说的短板或可练习的拒绝理由",
    visibility: "plan_offer",
    addable: true,
    defaultOn: false,
  },
  {
    id: "self_improve",
    kind: "ai",
    title: "自我提高",
    subtitle: "习惯、边界与长期成长，陪你慢慢练",
    visibility: "always",
    addable: true,
    defaultOn: false,
  },
  {
    id: "dating_steward",
    kind: "ai",
    title: "关系管家",
    subtitle: "相处节奏、见面准备与下一步提醒（通用社交）",
    visibility: "always",
    addable: true,
    defaultOn: false,
  },
  {
    id: "message_coach",
    kind: "ai",
    title: "表达助手",
    subtitle: "起草消息、换个说法，不替你发",
    visibility: "always",
    addable: true,
    defaultOn: false,
  },
  {
    id: "emotion_care",
    kind: "ai",
    title: "情绪疏导",
    subtitle: "关系或日常压力大时先稳住情绪，再慢慢想",
    visibility: "always",
    addable: true,
    defaultOn: false,
  },
];

export const FIXED_HOME_BOT_IDS: HomeBotId[] = [
  "archive",
  "match",
  "crush",
  "companion",
];

export type VisibleHomeBotsOpts = VisibleAiBotsOpts & {
  /** Active mutual heartbeat → hide 合拍 bot (same rule as old tab). */
  heartbeatActive?: boolean;
  /** Extra bot ids the user added via + (restore catalog) */
  addedIds?: HomeBotId[];
  /** Bot ids the user removed from the list */
  removedIds?: HomeBotId[];
  /** User-created bots */
  customBots?: CustomHomeBot[];
};

function passesVisibility(
  bot: HomeBotDef,
  opts: VisibleHomeBotsOpts,
): boolean {
  if (bot.visibility === "heartbeat_hide_match") {
    return !opts.heartbeatActive;
  }
  if (bot.visibility === "heartbeat_only") {
    return Boolean(opts.heartbeatActive);
  }
  if (bot.kind === "ai") {
    // Home catalog "always" overrides AI_BOT_CATALOG gates (e.g. companion addable before archive_complete).
    if (bot.visibility === "always") return true;
    return visibleAiBots(opts).some((b) => b.id === bot.id) || bot.id === "self_improve";
  }
  return true;
}

export function isCustomBotId(id: string): id is CustomBotId {
  return id.startsWith("custom_");
}

export function isFixedHomeBot(id: HomeBotId): boolean {
  return (
    FIXED_HOME_BOT_IDS.includes(id) ||
    Boolean(HOME_BOT_CATALOG.find((b) => b.id === id)?.fixed)
  );
}

export function homeBotTitle(
  id: HomeBotId,
  gender?: string | null,
  custom?: CustomHomeBot[],
): string {
  if (isCustomBotId(id)) {
    return custom?.find((b) => b.id === id)?.title ?? "自定义助手";
  }
  if (id === "match" || id === "crush") {
    return HOME_BOT_CATALOG.find((b) => b.id === id)?.title ?? id;
  }
  return aiBotTitle(id, gender);
}

export function homeBotSubtitle(
  id: HomeBotId,
  gender?: string | null,
  custom?: CustomHomeBot[],
): string {
  if (isCustomBotId(id)) {
    return custom?.find((b) => b.id === id)?.subtitle ?? "";
  }
  if (id === "match" || id === "crush" || id === "self_improve") {
    return HOME_BOT_CATALOG.find((b) => b.id === id)?.subtitle ?? "";
  }
  return aiBotSubtitle(id, gender);
}

export function isHomeRouteBot(id: HomeBotId): id is HomeRouteBotId {
  return id === "match" || id === "crush";
}

export function isHomeAiBot(id: HomeBotId): id is AITabMode {
  return !isHomeRouteBot(id) && !isCustomBotId(id);
}

export function isHomeChatBot(id: HomeBotId): boolean {
  return !isHomeRouteBot(id);
}

function customToDef(bot: CustomHomeBot): HomeBotDef {
  return {
    id: bot.id,
    kind: "custom",
    title: bot.title,
    subtitle: bot.subtitle,
    visibility: "always",
    defaultOn: true,
    requirement: bot.requirement,
    systemPrompt: bot.systemPrompt,
    opening: bot.opening,
  };
}

export type VisibleHomeBotsOptsWithReveal = VisibleHomeBotsOpts & {
  revealTier?: RevealTier;
  onboard?: ArchiveOnboardState;
};

/** Bots currently shown on the home list. Archive stays primary (first). */
export function visibleHomeBots(opts: VisibleHomeBotsOptsWithReveal): HomeBotDef[] {
  const removed = new Set(opts.removedIds ?? []);
  const added = new Set(opts.addedIds ?? []);
  const tier =
    opts.revealTier ??
    (opts.onboard ? resolveRevealTier(opts.onboard) : "core");

  const catalog = HOME_BOT_CATALOG.filter((bot) => {
    if (!ha2BotAllowedAtTier(bot.id, tier)) return false;
    if (!passesVisibility(bot, opts)) return false;
    // Fixed shell bots ignore removedIds (crush still gated by heartbeat_only).
    if (bot.fixed) return true;
    if (removed.has(bot.id)) return false;
    if (bot.defaultOn) return true;
    if (bot.addable && added.has(bot.id)) return true;
    return false;
  });

  // Permanent primary: 婚恋档案 first.
  catalog.sort((a, b) => {
    if (a.id === "archive") return -1;
    if (b.id === "archive") return 1;
    return 0;
  });

  const customs =
    tier === "archive"
      ? []
      : (opts.customBots ?? [])
          .filter((b) => !removed.has(b.id))
          .map(customToDef);

  return [...catalog, ...customs];
}

/**
 * Catalog bots not currently on the list that can be added via 「+」
 * (removed defaults, or never-on presets like 理想对象 / 婚恋优先级).
 */
export function restorableHomeBots(opts: VisibleHomeBotsOpts): HomeBotDef[] {
  const removed = new Set(opts.removedIds ?? []);
  const added = new Set(opts.addedIds ?? []);
  return HOME_BOT_CATALOG.filter((bot) => {
    if (bot.fixed) return false;
    if (!bot.addable) return false;
    if (!passesVisibility(bot, opts)) return false;
    if (removed.has(bot.id)) return true;
    if (bot.defaultOn) return false;
    return !added.has(bot.id);
  });
}

/** @deprecated Prefer describe-to-create; kept for restore list. */
export function addableHomeBots(opts: VisibleHomeBotsOpts): HomeBotDef[] {
  return restorableHomeBots(opts);
}

export type HomeBotPrefs = {
  addedIds: HomeBotId[];
  removedIds: HomeBotId[];
  customBots: CustomHomeBot[];
  /** User-defined name for the primary bot (empty = no name shown). */
  primaryBotName: string;
};

export function emptyHomeBotPrefs(): HomeBotPrefs {
  return { addedIds: [], removedIds: [], customBots: [], primaryBotName: "" };
}

function asCustomBot(raw: unknown): CustomHomeBot | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const id = typeof row.id === "string" ? row.id : "";
  if (!isCustomBotId(id)) return null;
  const title = typeof row.title === "string" ? row.title.trim() : "";
  const requirement =
    typeof row.requirement === "string" ? row.requirement.trim() : "";
  if (!title || !requirement) return null;
  return {
    id,
    title: title.slice(0, 24),
    subtitle:
      typeof row.subtitle === "string" && row.subtitle.trim()
        ? row.subtitle.trim().slice(0, 60)
        : requirement.slice(0, 40),
    requirement: requirement.slice(0, 500),
    systemPrompt:
      typeof row.systemPrompt === "string" && row.systemPrompt.trim()
        ? row.systemPrompt.trim().slice(0, 4000)
        : buildCustomBotSystemPrompt(title, requirement),
    opening:
      typeof row.opening === "string" && row.opening.trim()
        ? row.opening.trim().slice(0, 200)
        : buildCustomBotOpening(title, requirement),
    createdAt:
      typeof row.createdAt === "number" && Number.isFinite(row.createdAt)
        ? row.createdAt
        : Date.now(),
  };
}

export function normalizeHomeBotPrefs(raw: unknown): HomeBotPrefs {
  if (!raw || typeof raw !== "object") return emptyHomeBotPrefs();
  const parsed = raw as Partial<HomeBotPrefs> & { home_bots?: unknown };
  const source =
    parsed.home_bots && typeof parsed.home_bots === "object"
      ? (parsed.home_bots as Partial<HomeBotPrefs>)
      : parsed;
  const addedIds = Array.isArray(source.addedIds)
    ? (source.addedIds.filter((x): x is HomeBotId => typeof x === "string") as HomeBotId[])
    : [];
  const removedIds = Array.isArray(source.removedIds)
    ? (source.removedIds.filter(
        (x): x is HomeBotId => typeof x === "string" && !isFixedHomeBot(x as HomeBotId),
      ) as HomeBotId[])
    : [];
  const customBots = Array.isArray(source.customBots)
    ? source.customBots.map(asCustomBot).filter((b): b is CustomHomeBot => Boolean(b))
    : [];
  const primaryBotName =
    typeof source.primaryBotName === "string"
      ? source.primaryBotName.trim().slice(0, 24)
      : "";
  return { addedIds, removedIds, customBots, primaryBotName };
}

export function readHomeBotPrefs(): HomeBotPrefs {
  if (typeof window === "undefined") return emptyHomeBotPrefs();
  try {
    const raw = localStorage.getItem(HOME_ADDED_BOTS_KEY);
    if (!raw) return emptyHomeBotPrefs();
    return normalizeHomeBotPrefs(JSON.parse(raw));
  } catch {
    return emptyHomeBotPrefs();
  }
}

export function writeHomeBotPrefs(prefs: HomeBotPrefs): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      HOME_ADDED_BOTS_KEY,
      JSON.stringify({
        addedIds: prefs.addedIds,
        removedIds: prefs.removedIds.filter((id) => !isFixedHomeBot(id)),
        customBots: prefs.customBots,
        primaryBotName: prefs.primaryBotName,
      }),
    );
  } catch {
    /* ignore quota */
  }
}

/** Merge profile.home_bots (durable) over localStorage cache. */
export function mergeHomeBotPrefs(
  local: HomeBotPrefs,
  profile: Record<string, unknown> | null | undefined,
): HomeBotPrefs {
  const rawHomeBots =
    profile?.home_bots && typeof profile.home_bots === "object"
      ? (profile.home_bots as Record<string, unknown>)
      : null;
  const profileHasName = Boolean(
    rawHomeBots &&
      Object.prototype.hasOwnProperty.call(rawHomeBots, "primaryBotName"),
  );
  const fromProfile = normalizeHomeBotPrefs(profile?.home_bots ?? null);
  const hasProfile =
    fromProfile.customBots.length > 0 ||
    fromProfile.removedIds.length > 0 ||
    fromProfile.addedIds.length > 0 ||
    profileHasName;
  if (!hasProfile) return local;
  // Prefer profile for durability; keep any local-only customs not yet synced.
  const profileIds = new Set(fromProfile.customBots.map((b) => b.id));
  const localOnly = local.customBots.filter((b) => !profileIds.has(b.id));
  return {
    addedIds: [...new Set([...fromProfile.addedIds, ...local.addedIds])],
    removedIds: [
      ...new Set(
        [...fromProfile.removedIds, ...local.removedIds].filter(
          (id) => !isFixedHomeBot(id),
        ),
      ),
    ],
    customBots: [...fromProfile.customBots, ...localOnly],
    primaryBotName: profileHasName
      ? fromProfile.primaryBotName
      : local.primaryBotName,
  };
}

export function newCustomBotId(): CustomBotId {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 12)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `custom_${rand}`;
}

/** Short title from free-form requirement (no LLM). */
export function deriveCustomBotTitle(requirement: string): string {
  const text = requirement.trim().replace(/\s+/g, " ");
  if (!text) return "自定义助手";
  const firstClause = text.split(/[，。,.!?！？；;：:\n]/)[0]?.trim() || text;
  if (firstClause.length <= 12) return firstClause;
  return `${firstClause.slice(0, 11)}…`;
}

export function buildCustomBotSystemPrompt(title: string, requirement: string): string {
  return `你是「合拍AI」里用户自定义的助手「${title}」。
用户创建你时描述的需求：${requirement.trim()}

请按该需求提供陪伴、建议或演练；语气温和、具体、可执行。
规则：
1. 只做对话建议与解释，不要对合拍候选人打分/排名。
2. 不要改 pending → mutual → heartbeat → closed，也不要承诺匹配结果。
3. 回复简洁，每次不超过 4 句；每次最多问 1 个问题。
4. 不要假装已替用户发出消息，不要冒充真实对象。`;
}

export function buildCustomBotOpening(title: string, requirement: string): string {
  const hint = requirement.trim().slice(0, 36);
  return `你好，我是「${title}」。你希望我帮你处理「${hint}${requirement.trim().length > 36 ? "…" : ""}」。想从哪一件开始？`;
}

/** Local invent — always works; API may polish with LLM. */
export function inventCustomBotLocal(requirement: string): CustomHomeBot {
  const req = requirement.trim().slice(0, 500);
  const title = deriveCustomBotTitle(req);
  const subtitle = req.slice(0, 48);
  return {
    id: newCustomBotId(),
    title,
    subtitle,
    requirement: req,
    systemPrompt: buildCustomBotSystemPrompt(title, req),
    opening: buildCustomBotOpening(title, req),
    createdAt: Date.now(),
  };
}
