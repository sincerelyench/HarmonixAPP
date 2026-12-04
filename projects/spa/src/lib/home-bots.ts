/**
 * Someone home bot catalog (Grok-style list).
 * Fixed: 合拍/推荐人 · 日记/陪伴 · 完善档案
 * Rest: creatable / deletable.
 */

export type SpaBotKind = "ai" | "route" | "custom";

export type SpaFixedBotId = "recommend" | "diary" | "archive";
export type SpaPresetBotId = "needs" | "gratitude" | "todo";
export type CustomBotId = `custom_${string}`;
export type SpaBotId = SpaFixedBotId | SpaPresetBotId | CustomBotId;

export type SpaBotDef = {
  id: SpaBotId;
  kind: SpaBotKind;
  title: string;
  subtitle: string;
  fixed?: boolean;
  addable?: boolean;
  defaultOn?: boolean;
  pinned?: boolean;
  href?: string;
  requirement?: string;
  systemPrompt?: string;
  opening?: string;
};

export type CustomSpaBot = {
  id: CustomBotId;
  title: string;
  subtitle: string;
  requirement: string;
  systemPrompt: string;
  opening: string;
  createdAt: number;
};

export type SpaBotPrefs = {
  addedIds: SpaBotId[];
  removedIds: SpaBotId[];
  customBots: CustomSpaBot[];
};

export const SPA_HOME_BOTS_KEY = "someone_home_bots";

export const SPA_BOT_CATALOG: SpaBotDef[] = [
  {
    id: "diary",
    kind: "ai",
    title: "日记 · 陪伴",
    subtitle: "说说今天发生了什么——目的就是让我理解你",
    fixed: true,
    pinned: true,
    defaultOn: true,
  },
  {
    id: "recommend",
    kind: "route",
    title: "合拍 · 推荐人",
    subtitle: "理解够深后，按需求推荐合适的人",
    fixed: true,
    pinned: true,
    defaultOn: true,
    href: "/match",
  },
  {
    id: "archive",
    kind: "ai",
    title: "完善档案",
    subtitle: "把你是谁、需要什么说清楚",
    fixed: true,
    pinned: true,
    defaultOn: true,
  },
  {
    id: "needs",
    kind: "ai",
    title: "当下需要",
    subtitle: "压力、缺口、想被谁帮一把",
    addable: true,
    defaultOn: true,
  },
  {
    id: "gratitude",
    kind: "ai",
    title: "感恩与亮点",
    subtitle: "记下值得留住的小事",
    addable: true,
    defaultOn: false,
  },
  {
    id: "todo",
    kind: "ai",
    title: "待办梳理",
    subtitle: "今天做了什么、接下来要做什么",
    addable: true,
    defaultOn: false,
  },
];

export function emptySpaBotPrefs(): SpaBotPrefs {
  return { addedIds: [], removedIds: [], customBots: [] };
}

export function isCustomBotId(id: string): id is CustomBotId {
  return id.startsWith("custom_");
}

export function isFixedSpaBot(id: SpaBotId): boolean {
  return SPA_BOT_CATALOG.some((b) => b.id === id && b.fixed);
}

export function readSpaBotPrefs(): SpaBotPrefs {
  if (typeof window === "undefined") return emptySpaBotPrefs();
  try {
    const raw = localStorage.getItem(SPA_HOME_BOTS_KEY);
    if (!raw) return emptySpaBotPrefs();
    const parsed = JSON.parse(raw) as Partial<SpaBotPrefs>;
    return {
      addedIds: Array.isArray(parsed.addedIds) ? parsed.addedIds : [],
      removedIds: Array.isArray(parsed.removedIds) ? parsed.removedIds : [],
      customBots: Array.isArray(parsed.customBots) ? parsed.customBots : [],
    };
  } catch {
    return emptySpaBotPrefs();
  }
}

export function writeSpaBotPrefs(prefs: SpaBotPrefs): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(SPA_HOME_BOTS_KEY, JSON.stringify(prefs));
}

const BRAND_OPENING_HINT = "目的就是让我理解你。";

export function inventCustomBotLocal(requirement: string): CustomSpaBot {
  const trimmed = requirement.trim() || "新助手";
  const short = trimmed.slice(0, 18);
  const id = `custom_${Date.now().toString(36)}` as CustomBotId;
  return {
    id,
    title: short,
    subtitle: "按你的描述创建的助手",
    requirement: trimmed,
    systemPrompt: `你是 Someone 里的个人助手「${short}」。用户需求：${trimmed}。用中文、温柔、具体地回应；帮助用户被理解；不要打匹配分或改关系状态。`,
    opening: `你好，我是「${short}」。${BRAND_OPENING_HINT}你可以先说说你现在最在意的事。`,
    createdAt: Date.now(),
  };
}

export const BOT_OPENINGS: Record<SpaFixedBotId | SpaPresetBotId, string> = {
  diary:
    "你好，我是你的日记陪伴。目的就是让我理解你——今天发生了什么、有什么压力、需要什么、有没有想感恩的事，都可以慢慢说。了解越深，之后才能按你的需求推荐合适的人。",
  archive:
    "我们来完善档案：你是谁、平时怎样生活、最近真正需要什么人。不急着匹配，先把理解做扎实。",
  recommend:
    "当你愿意让我推荐人时，我会基于已有理解与明确需求，走合拍语义（pending→mutual→heartbeat→closed）。评分与状态不由我决定。",
  needs: "说说你当下的压力或缺口——需要谁帮一把、想找怎样的人一起做事。",
  gratitude: "今天有什么小事值得留住？感恩与亮点也会帮我更懂你。",
  todo: "今天做了什么、还想做什么？我们可以一起理清下一步。",
};

export function visibleSpaBots(prefs: SpaBotPrefs): SpaBotDef[] {
  const removed = new Set(prefs.removedIds);
  const added = new Set(prefs.addedIds);
  const catalog = SPA_BOT_CATALOG.filter((bot) => {
    if (bot.fixed || bot.defaultOn) return !removed.has(bot.id);
    return added.has(bot.id) && !removed.has(bot.id);
  });
  const customs: SpaBotDef[] = prefs.customBots.map((c) => ({
    id: c.id,
    kind: "custom" as const,
    title: c.title,
    subtitle: c.subtitle,
    requirement: c.requirement,
    systemPrompt: c.systemPrompt,
    opening: c.opening,
    addable: true,
  }));
  return [...catalog, ...customs];
}

export function restorableSpaBots(prefs: SpaBotPrefs): SpaBotDef[] {
  const removed = new Set(prefs.removedIds);
  const added = new Set(prefs.addedIds);
  return SPA_BOT_CATALOG.filter((bot) => {
    if (bot.fixed) return false;
    if (!bot.addable) return false;
    if (removed.has(bot.id)) return true;
    if (bot.defaultOn) return false;
    return !added.has(bot.id);
  });
}

export function botTitle(id: SpaBotId, prefs: SpaBotPrefs): string {
  if (isCustomBotId(id)) {
    return prefs.customBots.find((b) => b.id === id)?.title ?? "自定义助手";
  }
  return SPA_BOT_CATALOG.find((b) => b.id === id)?.title ?? String(id);
}

export function botSubtitle(id: SpaBotId, prefs: SpaBotPrefs): string {
  if (isCustomBotId(id)) {
    return prefs.customBots.find((b) => b.id === id)?.subtitle ?? "";
  }
  return SPA_BOT_CATALOG.find((b) => b.id === id)?.subtitle ?? "";
}

export function botOpening(id: SpaBotId, prefs: SpaBotPrefs): string {
  if (isCustomBotId(id)) {
    return (
      prefs.customBots.find((b) => b.id === id)?.opening ??
      "你好，我在这里听你说。"
    );
  }
  return BOT_OPENINGS[id as SpaFixedBotId | SpaPresetBotId] ?? "你好。";
}
