/**
 * ha2 web 主界面 bot 列表（Grok 式）。
 * 固定不可删：合拍、心动、完善档案、陪伴。
 * 其余预设（含理想对象 / 婚恋优先级 / 婚恋故事）可删可建；+ 可再添加。
 */

import {
  aiBotSubtitle,
  aiBotTitle,
  type AITabMode,
  type AiBotVisibility,
  type VisibleAiBotsOpts,
  visibleAiBots,
} from "@/lib/ai-tab";

export type HomeBotKind = "ai" | "route";

/** Route bots live beside AI modes in the same list. */
export type HomeRouteBotId = "match" | "crush";

export type HomeBotId = AITabMode | HomeRouteBotId;

export type HomeBotDef = {
  id: HomeBotId;
  kind: HomeBotKind;
  title: string;
  subtitle: string;
  visibility: AiBotVisibility | "always" | "heartbeat_hide_match";
  /** Featured / pinned near top of the list */
  pinned?: boolean;
  /**
   * Fixed bots cannot be removed from the list (合拍 / 心动 / 完善档案 / 陪伴).
   * Custom-bot work (HX-48) should honor this flag.
   */
  fixed?: boolean;
  /** Shown in the + picker; user can opt-in / long-press remove */
  addable?: boolean;
  /** Default in list without + */
  defaultOn?: boolean;
  href?: string;
};

export const HOME_ADDED_BOTS_KEY = "ha2_home_added_bots";

/** Core + optional catalog for the Grok-style home list. */
export const HOME_BOT_CATALOG: HomeBotDef[] = [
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
    visibility: "always",
    pinned: true,
    fixed: true,
    defaultOn: true,
    href: "/crush",
  },
  {
    id: "archive",
    kind: "ai",
    title: "完善档案",
    subtitle: "建档、画像与持续理解你是谁",
    visibility: "always",
    pinned: true,
    fixed: true,
    defaultOn: true,
  },
  {
    id: "companion",
    kind: "ai",
    title: "陪伴",
    subtitle: "日常心事、感情与经历，轻轻陪着聊",
    visibility: "archive_complete",
    fixed: true,
    defaultOn: true,
  },
  {
    id: "ideal_girlfriend",
    kind: "ai",
    title: "理想对象",
    subtitle: "按理想画像演练相处与沟通",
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
    defaultOn: true,
  },
  {
    id: "plan",
    kind: "ai",
    title: "吸引力提升",
    subtitle: "围绕你说的短板或可练习的拒绝理由",
    visibility: "plan_offer",
    addable: true,
    defaultOn: true,
  },
  {
    id: "self_improve",
    kind: "ai",
    title: "自我提高",
    subtitle: "习惯、边界与长期成长，陪你慢慢练",
    visibility: "always",
    addable: true,
    defaultOn: true,
  },
  {
    id: "dating_steward",
    kind: "ai",
    title: "恋爱管家",
    subtitle: "约会节奏、见面准备与相处流程提醒",
    visibility: "always",
    addable: true,
    defaultOn: true,
  },
  {
    id: "message_coach",
    kind: "ai",
    title: "表达助手",
    subtitle: "起草消息、换个说法，不替你发",
    visibility: "always",
    addable: true,
    defaultOn: true,
  },
  {
    id: "emotion_care",
    kind: "ai",
    title: "情绪疏导",
    subtitle: "婚恋焦虑时先稳住情绪，再慢慢想",
    visibility: "always",
    addable: true,
    defaultOn: true,
  },
];

export type VisibleHomeBotsOpts = VisibleAiBotsOpts & {
  /** Active mutual heartbeat → hide 合拍 bot (same rule as old tab). */
  heartbeatActive?: boolean;
  /** Extra bot ids the user added via + */
  addedIds?: HomeBotId[];
  /** Bot ids the user removed from the list */
  removedIds?: HomeBotId[];
};

function passesVisibility(
  bot: HomeBotDef,
  opts: VisibleHomeBotsOpts,
): boolean {
  if (bot.visibility === "heartbeat_hide_match") {
    return !opts.heartbeatActive;
  }
  if (bot.kind === "ai") {
    return visibleAiBots(opts).some((b) => b.id === bot.id) || bot.id === "self_improve";
  }
  return true;
}

export function isFixedHomeBot(id: HomeBotId): boolean {
  return Boolean(HOME_BOT_CATALOG.find((b) => b.id === id)?.fixed);
}

export function homeBotTitle(id: HomeBotId, gender?: string | null): string {
  if (id === "match" || id === "crush") {
    return HOME_BOT_CATALOG.find((b) => b.id === id)?.title ?? id;
  }
  return aiBotTitle(id, gender);
}

export function homeBotSubtitle(id: HomeBotId, gender?: string | null): string {
  if (id === "match" || id === "crush" || id === "self_improve") {
    return HOME_BOT_CATALOG.find((b) => b.id === id)?.subtitle ?? "";
  }
  return aiBotSubtitle(id, gender);
}

export function isHomeRouteBot(id: HomeBotId): id is HomeRouteBotId {
  return id === "match" || id === "crush";
}

export function isHomeAiBot(id: HomeBotId): id is AITabMode {
  return !isHomeRouteBot(id);
}

/** Bots currently shown on the home list. */
export function visibleHomeBots(opts: VisibleHomeBotsOpts): HomeBotDef[] {
  const removed = new Set(opts.removedIds ?? []);
  const added = new Set(opts.addedIds ?? []);

  return HOME_BOT_CATALOG.filter((bot) => {
    if (!passesVisibility(bot, opts)) return false;
    // Fixed bots ignore removedIds
    if (bot.fixed) return true;
    if (removed.has(bot.id)) return false;
    if (bot.defaultOn) return true;
    if (bot.addable && added.has(bot.id)) return true;
    return false;
  });
}

/** Optional bots not yet on the list (for the + sheet). */
export function addableHomeBots(opts: VisibleHomeBotsOpts): HomeBotDef[] {
  const onList = new Set(visibleHomeBots(opts).map((b) => b.id));
  return HOME_BOT_CATALOG.filter((bot) => {
    if (bot.fixed) return false;
    if (!bot.addable) return false;
    if (onList.has(bot.id)) return false;
    return passesVisibility(bot, opts);
  });
}

export type HomeBotPrefs = {
  addedIds: HomeBotId[];
  removedIds: HomeBotId[];
};

export function readHomeBotPrefs(): HomeBotPrefs {
  if (typeof window === "undefined") return { addedIds: [], removedIds: [] };
  try {
    const raw = localStorage.getItem(HOME_ADDED_BOTS_KEY);
    if (!raw) return { addedIds: [], removedIds: [] };
    const parsed = JSON.parse(raw) as Partial<HomeBotPrefs>;
    return {
      addedIds: Array.isArray(parsed.addedIds)
        ? (parsed.addedIds.filter(Boolean) as HomeBotId[])
        : [],
      removedIds: Array.isArray(parsed.removedIds)
        ? (parsed.removedIds.filter(Boolean) as HomeBotId[])
        : [],
    };
  } catch {
    return { addedIds: [], removedIds: [] };
  }
}

export function writeHomeBotPrefs(prefs: HomeBotPrefs): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(HOME_ADDED_BOTS_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore quota */
  }
}
