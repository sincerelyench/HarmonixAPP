/**
 * 合拍 AI home bot catalog (Grok-style list).
 * Default visible: 婚恋档案（primary）+ 合拍·推荐人 + 日常生活记录（diary）.
 * 理想对象 / other presets / customs: hide until 「+」 adds them.
 * First-land unlock via home-bot-unlock（archive → home shell only）.
 */

import {
  DIARY_COMPANION_AGENT_BRIEF,
  DIARY_COMPANION_OPENING,
} from "@/lib/diary-format";
import {
  ARCHIVE_BOT_SUBTITLE,
  ARCHIVE_BOT_TITLE,
  archiveWelcomeOpening,
  resolveRevealTier,
  spaBotAllowedAtTier,
  type RevealTier,
  type ArchiveOnboardState,
} from "@/lib/home-bot-unlock";

export type SpaBotKind = "ai" | "route" | "custom";

export type SpaFixedBotId = "recommend" | "archive" | "diary";
export type SpaPresetBotId =
  | "needs"
  | "gratitude"
  | "todo"
  | "marriage_priority"
  | "marriage_story"
  | "ideal_girlfriend"
  | "self_improve";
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
  /** User-defined name for the primary bot (empty = no name shown). */
  primaryBotName: string;
};

export const SPA_HOME_BOTS_KEY = "someone_home_bots";

export const SPA_BOT_CATALOG: SpaBotDef[] = [
  {
    id: "archive",
    kind: "ai",
    title: ARCHIVE_BOT_TITLE,
    subtitle: ARCHIVE_BOT_SUBTITLE,
    fixed: true,
    pinned: true,
    defaultOn: true,
  },
  {
    id: "recommend",
    kind: "route",
    title: "合拍 · 推荐人",
    subtitle: "理解够深后，按需求找人（兴趣/搭子/招聘/生意等）",
    fixed: true,
    pinned: true,
    defaultOn: true,
    href: "/match",
  },
  {
    id: "diary",
    kind: "ai",
    title: "日常生活记录",
    subtitle: "随手记今天，开心或不开心的都可以",
    fixed: true,
    pinned: true,
    defaultOn: true,
  },
  {
    id: "marriage_priority",
    kind: "ai",
    title: "婚恋优先级",
    subtitle: "把看重的条件排清楚，少走冤枉路",
    addable: true,
    defaultOn: true,
  },
  {
    id: "marriage_story",
    kind: "ai",
    title: "婚恋故事",
    subtitle: "讲一段感情或人生故事，慢慢被听懂",
    addable: true,
    defaultOn: false,
  },
  {
    id: "ideal_girlfriend",
    kind: "ai",
    title: "理想对象（画像）",
    subtitle: "对比选择或文字描述，沉淀找人偏好",
    addable: true,
    defaultOn: true,
  },
  {
    id: "self_improve",
    kind: "ai",
    title: "自我提高",
    subtitle: "习惯、边界与长期成长，陪你慢慢练",
    addable: true,
    defaultOn: false,
  },
  {
    id: "needs",
    kind: "ai",
    title: "当下需要",
    subtitle: "压力、缺口、想被谁帮一把",
    addable: true,
    defaultOn: false,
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
  return { addedIds: [], removedIds: [], customBots: [], primaryBotName: "" };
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
      primaryBotName:
        typeof parsed.primaryBotName === "string"
          ? parsed.primaryBotName.trim().slice(0, 24)
          : "",
    };
  } catch {
    return emptySpaBotPrefs();
  }
}

export function writeSpaBotPrefs(prefs: SpaBotPrefs): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(
    SPA_HOME_BOTS_KEY,
    JSON.stringify({
      ...prefs,
      removedIds: prefs.removedIds.filter((id) => !isFixedSpaBot(id)),
    }),
  );
}

const BRAND_OPENING_HINT = "目的就是让我理解你。";

export function inventCustomBotLocal(requirement: string): CustomSpaBot {
  const trimmed = requirement.trim() || "新助手";
  const short = trimmed.slice(0, 18);
  const id = `custom_${Date.now().toString(36)}` as CustomBotId;
  return {
    id,
    title: short.slice(0, 12),
    subtitle: "按你的描述创建的助手",
    requirement: trimmed,
    systemPrompt: `你是合拍 AI 里的 personal 社交 agent「${short.slice(0, 12)}」。用户需求：${trimmed}。用中文、温柔、具体地回应；首轮主动澄清关键细节并推进；帮助用户被理解；找人场景含兴趣/搭子/招聘/生意等，不要默认婚恋咨询师；不要打匹配分或改关系状态。`,
    opening: `你好，我是「${short.slice(0, 12)}」。${BRAND_OPENING_HINT}你刚说的需求我会当作起点，马上帮你理清细节。`,
    createdAt: Date.now(),
  };
}

/** Merge remote invent fields onto a local custom bot shell. */
export function applyInventedFields(
  base: CustomSpaBot,
  fields: {
    title?: string;
    subtitle?: string;
    opening?: string;
    system_prompt?: string;
    requirement?: string;
  },
): CustomSpaBot {
  return {
    ...base,
    title: (fields.title || base.title).trim().slice(0, 12) || base.title,
    subtitle: (fields.subtitle || base.subtitle).trim().slice(0, 48) || base.subtitle,
    opening: (fields.opening || base.opening).trim().slice(0, 200) || base.opening,
    systemPrompt:
      (fields.system_prompt || base.systemPrompt).trim().slice(0, 4000) ||
      base.systemPrompt,
    requirement: (fields.requirement || base.requirement).trim() || base.requirement,
  };
}

/**
 * Personal Agent brief for Harmonix companion/chat `agent_brief`.
 * Diary + presets + custom all use Personal Agent mode (not 婚恋 archive steer / counselor).
 */
export function botAgentContext(
  id: SpaBotId,
  prefs: SpaBotPrefs,
): { agentTitle: string; agentBrief: string } {
  if (isCustomBotId(id)) {
    const bot = prefs.customBots.find((b) => b.id === id);
    const title = bot?.title ?? "自定义助手";
    const req = bot?.requirement?.trim() || title;
    const extra = bot?.systemPrompt?.trim();
    return {
      agentTitle: title,
      agentBrief: extra ? `${req}\n\n助手人设补充：${extra}` : req,
    };
  }
  const title = botTitle(id, prefs);
  const briefs: Record<SpaFixedBotId | SpaPresetBotId, string> = {
    diary: DIARY_COMPANION_AGENT_BRIEF,
    archive:
      "你是合拍 AI 的「你的」助手（permanent primary / personal 社交 agent），定位是陪用户做「自我发现」（self discovery），不是婚恋咨询。帮助用户把「你是谁 / 想找怎样的人」说清楚；恋爱是找人场景之一，禁止婚恋咨询师 framing，也不要把「传统婚恋问题 vs 合拍问法」对照念给用户听。提问硬顺序：1）先温和补齐基本信息（昵称、年龄、常住城市；缺什么问什么，已有不要重复盘问）；2）首次对话「从愿意聊的地方开始」：推荐语感「比起你的条件，我们更想知道你是谁。不如从一个你愿意聊的话题开始。」默认推荐入口「心动与审美」——「有没有一个电影、小说或剧集里的人物，让你觉得如果现实中遇到这样的人，你可能会爱上 TA？也可以是真实生活中的人。」也可选「过去与遗憾」「未来生活」「被理解的瞬间」，并提供「我想聊别的」「暂时跳过」。每轮只问一个核心问题；先回应用户刚说的内容再追问。首次对话避免直接询问收入、房车或父母职业；3）再按合拍式场景提问继续自我发现（例如：不符合标准却心动；前任会说谈恋爱最累的地方；自己放弃过的感情；对方说「没事」时你怎么做；突然多出10万怎么用；结婚十年最不希望变成什么；与父母婚姻的异同；共同生活十年希望TA因你发生什么好的改变）；4）其余细节。每次只问一个问题；不要打匹配分或改关系状态。",
    recommend:
      "用户想找合适的人。基于已有理解澄清需求后，引导其使用合拍·推荐人能力。不要自己伪造候选人名单或打匹配分。",
    marriage_priority:
      "你是「合拍AI」的「婚恋优先级」顾问。帮用户把择偶与婚姻里真正看重的条件排清楚（性格契合、价值观、生活节奏、家庭期待、地域、学历、经济稳定等）。每次只问一个；不要打匹配分或改关系状态；不要扮演婚恋咨询师。",
    marriage_story:
      "你是「合拍AI」的「婚恋故事」倾听者。邀请用户讲一段真实的感情经历、原生家庭故事，或关于婚姻与亲密关系的人生片段。先接住情绪，再问一个具体细节；不要打匹配分或改关系状态。",
    ideal_girlfriend:
      "你是「合拍AI」的「理想对象（画像）」助手——personal 社交 agent，帮用户把「想找怎样的人」说清楚。支持对比选择（A/B 或上传喜好照片作锚点）与主动文字描述；用户说不清时引导去对比维度。找人/偏好刻画场景，不要扮演婚恋咨询师，也不要默认虚拟恋人陪聊。不要打匹配分或改 pending → mutual → heartbeat → closed。",
    self_improve:
      "你是「合拍AI」的「自我提高」教练。帮用户练习惯、边界、情绪稳定与长期成长（不限恋爱场景）。先听用户的短板或困扰，再给具体可执行的小步练习；每次只推进一步；不要打匹配分或改关系状态。",
    needs:
      "聚焦用户当下的压力、缺口、想被谁帮一把；澄清需要怎样的人一起做事（兴趣/搭子/招聘/生意等均可）。不要打匹配分。",
    gratitude: "帮用户记下值得留住的小事与感恩；加深对用户的理解。不要打匹配分。",
    todo: "帮用户梳理今天做了什么、接下来要做什么，并落到可执行下一步。不要打匹配分。",
  };
  return {
    agentTitle: title,
    agentBrief: briefs[id as SpaFixedBotId | SpaPresetBotId] ?? title,
  };
}

export const SPA_ARCHIVE_TOPIC_CHIPS: Array<{
  id: string;
  label: string;
  sendText: string;
  kind: "topic" | "action";
}> = [
  { id: "crush", label: "心动与审美", sendText: "我想先聊：心动与审美", kind: "topic" },
  { id: "past", label: "过去与遗憾", sendText: "我想先聊：过去与遗憾", kind: "topic" },
  { id: "future", label: "未来生活", sendText: "我想先聊：未来生活", kind: "topic" },
  { id: "understood", label: "被理解的瞬间", sendText: "我想先聊：被理解的瞬间", kind: "topic" },
  { id: "other", label: "我想聊别的", sendText: "我想聊别的", kind: "action" },
  { id: "skip", label: "暂时跳过", sendText: "暂时跳过", kind: "action" },
];

export const BOT_OPENINGS: Record<SpaFixedBotId | SpaPresetBotId, string> = {
  diary: DIARY_COMPANION_OPENING,
  archive: archiveWelcomeOpening(),
  recommend:
    "当你愿意让我推荐人时，我会基于已有理解与明确需求，走合拍语义（pending→mutual→heartbeat→closed）。评分与状态不由我决定。",
  marriage_priority:
    "我们来把你真正看重的条件排个序。先说一件你绝不想妥协的事？",
  marriage_story:
    "想听一段对你重要的感情或人生故事。想从哪一件说起都可以。",
  ideal_girlfriend:
    "我们来慢慢画清你心里的「理想对象」画像。你可以：① 用对比卡片选更合拍的一边（也可上传喜欢的人的长相/身材作参考）；② 直接用文字描述。说不清没关系，我带你用对比把偏好抠出来。想先对比，还是先说说？",
  self_improve:
    "我们来一起看看你想在哪些方面提升自己。最近最让你卡住的是什么？",
  needs: "说说你当下的压力或缺口——需要谁帮一把、想找怎样的人一起做事。",
  gratitude: "今天有什么小事值得留住？感恩与亮点也会帮我更懂你。",
  todo: "今天做了什么、还想做什么？我们可以一起理清下一步。",
};

export function visibleSpaBots(
  prefs: SpaBotPrefs,
  opts?: { revealTier?: RevealTier; onboard?: ArchiveOnboardState },
): SpaBotDef[] {
  const tier =
    opts?.revealTier ??
    (opts?.onboard ? resolveRevealTier(opts.onboard) : "core");
  const removed = new Set(prefs.removedIds);
  const added = new Set(prefs.addedIds);
  const catalog = SPA_BOT_CATALOG.filter((bot) => {
    if (!spaBotAllowedAtTier(bot.id, tier)) return false;
    if (bot.fixed) return true;
    if (removed.has(bot.id)) return false;
    if (bot.defaultOn) return true;
    return Boolean(bot.addable && added.has(bot.id));
  });
  const customs: SpaBotDef[] =
    tier === "archive"
      ? []
      : prefs.customBots
          .filter((c) => !removed.has(c.id))
          .map((c) => ({
            id: c.id,
            kind: "custom" as const,
            title: c.title,
            subtitle: c.subtitle,
            requirement: c.requirement,
            systemPrompt: c.systemPrompt,
            opening: c.opening,
            addable: true,
          }));
  // Archive is always primary (first).
  catalog.sort((a, b) => {
    if (a.id === "archive") return -1;
    if (b.id === "archive") return 1;
    return 0;
  });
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
  if (id === "archive") return prefs.primaryBotName?.trim() || "自我发现";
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
