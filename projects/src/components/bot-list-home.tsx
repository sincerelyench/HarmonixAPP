"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BookUser,
  Bot,
  HeartHandshake,
  HeartPulse,
  ListOrdered,
  Loader2,
  MessageSquare,
  Plus,
  Search,
  Sparkles,
  TrendingUp,
  UserRound,
  Users,
  Heart,
  BookOpen,
  Sprout,
  Trash2,
  X,
} from "lucide-react";
import {
  homeBotSubtitle,
  homeBotTitle,
  inventCustomBotLocal,
  isCustomBotId,
  isFixedHomeBot,
  isHomeAiBot,
  restorableHomeBots,
  type CustomHomeBot,
  type HomeBotDef,
  type HomeBotId,
  type HomeBotPrefs,
  visibleHomeBots,
  writeHomeBotPrefs,
} from "@/lib/home-bots";
import type { AITabMode } from "@/lib/ai-tab";
import { useAuth } from "@/lib/auth-context";
import { apiPath } from "@/lib/base-path";
import { FocusStrip } from "@/components/personal-agent-panel";
import { ProgressiveBotCreateTip } from "@/components/progressive-bot-create-tip";
import {
  emptyPersonalAgentState,
  readPersonalAgentState,
  type PersonalAgentState,
} from "@/lib/personal-agent";
import {
  dismissProgressiveTip,
  emptyProgressiveTipState,
  homePrefsHasProgressiveBot,
  markProgressiveBotCreated,
  readCachedArchiveProgress,
  readProgressiveTipState,
  resolveProgressiveBotTip,
  writeProgressiveTipState,
  type ProgressiveBotTip,
  type ProgressiveTipState,
} from "@/lib/progressive-bot-tips";

const BOT_ICON: Partial<Record<HomeBotId, typeof UserRound>> & {
  custom: typeof Bot;
} = {
  match: Users,
  crush: Heart,
  archive: BookUser,
  companion: HeartHandshake,
  ideal_girlfriend: Sparkles,
  marriage_priority: ListOrdered,
  marriage_story: BookOpen,
  plan: TrendingUp,
  self_improve: Sprout,
  dating_steward: UserRound,
  message_coach: MessageSquare,
  emotion_care: HeartPulse,
  custom: Bot,
};

function iconFor(id: HomeBotId) {
  if (isCustomBotId(id)) return BOT_ICON.custom;
  return BOT_ICON[id] ?? Bot;
}

export type BotAttentionDot = "red" | "yellow";

export type BotListPreview = {
  id: HomeBotId;
  preview?: string;
  timeLabel?: string;
  /** @deprecated use statusDot — kept for transitional callers */
  unread?: boolean;
  /** One attention dot per row; red (unread proactive) > yellow (seen, unreplied). */
  statusDot?: BotAttentionDot | null;
};

type BotListHomeProps = {
  archiveComplete: boolean;
  planVisible: boolean;
  idealReady: boolean;
  heartbeatActive: boolean;
  prefs: HomeBotPrefs;
  onPrefsChange: (prefs: HomeBotPrefs) => void;
  /** Gradual unlock after 婚恋档案 onboard (default full for legacy). */
  revealTier?: import("@/lib/home-bot-unlock").RevealTier;
  previews?: BotListPreview[];
  onSelectAi: (mode: AITabMode) => void;
  onSelectCustom: (bot: CustomHomeBot) => void;
  onSelectRoute: (href: string) => void;
};

/**
 * Grok-style vertical bot list — main ha2 surface after onboarding.
 * Default: 婚恋档案 + 合拍; 心动 only with heartbeat; others via Focus / 「+」.
 */
export function BotListHome({
  archiveComplete,
  planVisible,
  idealReady,
  heartbeatActive,
  prefs,
  onPrefsChange,
  revealTier = "core",
  previews = [],
  onSelectAi,
  onSelectCustom,
  onSelectRoute,
}: BotListHomeProps) {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [plusOpen, setPlusOpen] = useState(false);
  const [requirement, setRequirement] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [pa, setPa] = useState<PersonalAgentState>(emptyPersonalAgentState());
  const [tipState, setTipState] = useState<ProgressiveTipState>(() =>
    emptyProgressiveTipState(),
  );
  const [homeTip, setHomeTip] = useState<ProgressiveBotTip | null>(null);

  useEffect(() => {
    setPa(readPersonalAgentState());
    setTipState(readProgressiveTipState());
  }, []);

  useEffect(() => {
    const percent = readCachedArchiveProgress();
    setHomeTip(
      resolveProgressiveBotTip(percent, {
        state: tipState,
        hasBot: (botId) => homePrefsHasProgressiveBot(botId, prefs),
      }),
    );
  }, [tipState, prefs]);

  function openPlusWithIntent(intent?: string) {
    setCreateError(null);
    if (intent?.trim()) setRequirement(intent.trim());
    setPlusOpen(true);
  }

  function commitTipState(next: ProgressiveTipState) {
    writeProgressiveTipState(next);
    setTipState(next);
  }

  function createFromProgressiveTip(tip: ProgressiveBotTip) {
    restoreBot(tip.botId);
    commitTipState(markProgressiveBotCreated(tipState, tip.botId));
    if (isHomeAiBot(tip.botId)) onSelectAi(tip.botId);
  }

  const visibilityOpts = {
    archiveComplete,
    planVisible,
    idealReady,
    heartbeatActive,
    addedIds: prefs.addedIds,
    removedIds: prefs.removedIds,
    customBots: prefs.customBots,
    revealTier,
  };

  const bots = useMemo(() => {
    const list = visibleHomeBots(visibilityOpts);
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((bot) => {
      const title = homeBotTitle(bot.id, user?.gender, prefs.customBots).toLowerCase();
      const sub = homeBotSubtitle(bot.id, user?.gender, prefs.customBots).toLowerCase();
      const req = (bot.requirement || "").toLowerCase();
      return title.includes(q) || sub.includes(q) || req.includes(q);
    });
  }, [
    archiveComplete,
    planVisible,
    idealReady,
    heartbeatActive,
    prefs.addedIds,
    prefs.removedIds,
    prefs.customBots,
    revealTier,
    query,
    user?.gender,
  ]);

  const restorable = restorableHomeBots(visibilityOpts);
  const previewMap = useMemo(() => {
    const map = new Map<HomeBotId, BotListPreview>();
    for (const p of previews) map.set(p.id, p);
    return map;
  }, [previews]);

  const nickname = user?.nickname?.trim() || "我";
  const avatarLetter = nickname[0] || "我";
  const avatarColor =
    user?.gender === "female"
      ? "from-[#F5C9A8] to-[#9B7FE8]"
      : "from-[#7DD3C0] to-[#9B7FE8]";

  function commitPrefs(next: HomeBotPrefs) {
    writeHomeBotPrefs(next);
    onPrefsChange(next);
  }

  function restoreBot(id: HomeBotId) {
    if (isFixedHomeBot(id)) return;
    const next: HomeBotPrefs = {
      ...prefs,
      addedIds: [...new Set([...prefs.addedIds, id])],
      removedIds: prefs.removedIds.filter((x) => x !== id),
    };
    commitPrefs(next);
    setPlusOpen(false);
  }

  function removeBot(id: HomeBotId) {
    if (isFixedHomeBot(id)) return;
    if (isCustomBotId(id)) {
      const next: HomeBotPrefs = {
        ...prefs,
        customBots: prefs.customBots.filter((b) => b.id !== id),
        removedIds: prefs.removedIds.filter((x) => x !== id),
        addedIds: prefs.addedIds.filter((x) => x !== id),
      };
      commitPrefs(next);
      return;
    }
    const next: HomeBotPrefs = {
      ...prefs,
      addedIds: prefs.addedIds.filter((x) => x !== id),
      removedIds: [...new Set([...prefs.removedIds, id])],
    };
    commitPrefs(next);
  }

  async function createFromRequirement() {
    const text = requirement.trim();
    if (text.length < 2 || creating) return;
    setCreating(true);
    setCreateError(null);
    let bot: CustomHomeBot = inventCustomBotLocal(text);
    try {
      const res = await fetch(apiPath("/api/bots/invent"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requirement: text }),
      });
      if (res.ok) {
        const data = (await res.json()) as { bot?: CustomHomeBot };
        if (data.bot?.id && data.bot.title) bot = data.bot;
      }
    } catch {
      /* local invent already set */
    }
    const next: HomeBotPrefs = {
      ...prefs,
      customBots: [...prefs.customBots.filter((b) => b.id !== bot.id), bot],
    };
    commitPrefs(next);
    setRequirement("");
    setCreating(false);
    setPlusOpen(false);
    onSelectCustom(bot);
  }

  function onRowClick(bot: HomeBotDef) {
    if (bot.kind === "route" && bot.href) {
      onSelectRoute(bot.href);
      return;
    }
    if (bot.kind === "custom" && isCustomBotId(bot.id)) {
      const custom = prefs.customBots.find((b) => b.id === bot.id);
      if (custom) onSelectCustom(custom);
      return;
    }
    if (isHomeAiBot(bot.id)) onSelectAi(bot.id);
  }

  /** Grok-like: 婚恋档案 is the primary hero; everything else is a nested sub-bot. */
  const primaryBot = bots.find((b) => b.id === "archive") ?? null;
  const subBots = bots.filter((b) => b.id !== "archive");
  const searching = Boolean(query.trim());

  function renderBotRow(bot: HomeBotDef, variant: "primary" | "sub") {
    const Icon = iconFor(bot.id);
    const title = homeBotTitle(bot.id, user?.gender, prefs.customBots);
    const meta = previewMap.get(bot.id);
    const preview =
      meta?.preview?.trim() ||
      homeBotSubtitle(bot.id, user?.gender, prefs.customBots) ||
      bot.subtitle;
    const timeLabel = meta?.timeLabel;
    const statusDot =
      meta?.statusDot ?? (meta?.unread ? ("red" as const) : null);
    const canDelete = !isFixedHomeBot(bot.id);
    const isPrimary = variant === "primary";

    return (
      <li key={bot.id} className="group relative">
        <button
          type="button"
          onClick={() => onRowClick(bot)}
          onContextMenu={(e) => {
            if (!canDelete) return;
            e.preventDefault();
            removeBot(bot.id);
          }}
          className={
            isPrimary
              ? "flex w-full items-center gap-3.5 rounded-2xl bg-white/[0.045] px-3.5 py-3.5 text-left ring-1 ring-white/[0.06] transition hover:bg-white/[0.07] active:bg-white/[0.09]"
              : "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left transition hover:bg-white/[0.04] active:bg-white/[0.06]"
          }
          aria-label={title}
        >
          <span
            className={
              isPrimary
                ? "relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#F5C9A8]/25 to-[#9B7FE8]/20 text-[#F5C9A8] ring-1 ring-[#F5C9A8]/25"
                : "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/5 text-[#C8BFD6]"
            }
          >
            <Icon className={isPrimary ? "h-6 w-6" : "h-4 w-4"} aria-hidden />
            {statusDot === "red" ? (
              <span
                className={`absolute rounded-full bg-[#E85D5D] ring-2 ring-[#0E0B1A] ${
                  isPrimary
                    ? "right-0.5 top-0.5 h-2.5 w-2.5"
                    : "right-0 top-0 h-2 w-2"
                }`}
                aria-label="未读主动消息"
              />
            ) : statusDot === "yellow" ? (
              <span
                className={`absolute rounded-full bg-[#E8C15D] ring-2 ring-[#0E0B1A] ${
                  isPrimary
                    ? "right-0.5 top-0.5 h-2.5 w-2.5"
                    : "right-0 top-0 h-2 w-2"
                }`}
                aria-label="已读待回复"
              />
            ) : null}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-2">
              <span
                className={
                  isPrimary
                    ? "truncate text-[17px] font-semibold tracking-tight text-[#F2EDE5]"
                    : "truncate text-[14px] font-medium text-[#E4DFD6]"
                }
              >
                {title}
              </span>
              {timeLabel ? (
                <span className="shrink-0 text-[11px] text-[#6B6578]">
                  {timeLabel}
                </span>
              ) : null}
            </span>
            <span
              className={
                isPrimary
                  ? "mt-0.5 block truncate text-[13px] leading-snug text-[#B5ADC4]"
                  : "mt-0.5 block truncate text-[11px] leading-snug text-[#8A8498]"
              }
            >
              {preview}
            </span>
          </span>
        </button>
        {canDelete ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              removeBot(bot.id);
            }}
            className="absolute right-2 top-1/2 z-10 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[#9C95A8] hover:bg-white/10 hover:text-[#F2EDE5] group-hover:inline-flex"
            aria-label={`删除 ${title}`}
            title="删除助手"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        ) : null}
      </li>
    );
  }

  return (
    <div className="flex h-full min-h-0 w-full max-w-md flex-col sm:mx-auto sm:border-x sm:border-white/5">
      <header
        className="flex shrink-0 items-center gap-3 px-4 pb-3"
        style={{
          paddingTop:
            "calc(0.75rem + var(--ha2-safe-top, env(safe-area-inset-top, 0px)))",
        }}
      >
        <Link
          href="/profile"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-sm font-medium text-white ring-1 ring-white/10 ${avatarColor}`}
          aria-label="档案建设"
          title="档案建设"
        >
          {avatarLetter}
        </Link>
        <div className="min-w-0 flex-1">
          {searchOpen ? (
            <div className="flex items-center gap-2 rounded-full bg-white/[0.06] px-3 py-2">
              <Search className="h-4 w-4 shrink-0 text-[#9C95A8]" aria-hidden />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索助手…"
                className="min-w-0 flex-1 bg-transparent text-sm text-[#F2EDE5] outline-none placeholder:text-[#9C95A8]"
                aria-label="搜索助手"
              />
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSearchOpen(false);
                }}
                className="text-[#9C95A8] hover:text-[#F2EDE5]"
                aria-label="关闭搜索"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div>
              <p className="truncate text-base font-medium text-[#F2EDE5]">合拍AI</p>
              <p className="truncate text-[11px] text-[#9C95A8]">点选一位助手开始</p>
            </div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {!searchOpen ? (
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#9C95A8] hover:bg-white/5 hover:text-[#F2EDE5]"
              aria-label="搜索"
            >
              <Search className="h-5 w-5" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => openPlusWithIntent()}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#F5C9A8] hover:bg-white/5"
            aria-label="新建助手"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>
      </header>

      <div className="shrink-0 px-3 pb-2">
        <FocusStrip
          state={pa}
          onChange={setPa}
          onOpenProfile={() => {
            window.location.href = apiPath("/settings");
          }}
          onMakeBot={openPlusWithIntent}
        />
        {homeTip ? (
          <div className="mt-2">
            <ProgressiveBotCreateTip
              tip={homeTip}
              compact
              onCreate={() => createFromProgressiveTip(homeTip)}
              onDismiss={() =>
                commitTipState(dismissProgressiveTip(tipState, homeTip.milestone))
              }
            />
          </div>
        ) : null}
      </div>

      <nav
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain hp-scroll-touch px-2 pb-8"
        style={{
          paddingBottom:
            "calc(1.5rem + var(--ha2-safe-bottom, env(safe-area-inset-bottom, 0px)))",
        }}
        aria-label="助手列表"
      >
        {bots.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-[#9C95A8]">
            {searching ? "没有匹配的助手" : "暂无可用助手"}
          </p>
        ) : (
          <div className="space-y-1">
            {primaryBot ? (
              <ul className="space-y-0.5" aria-label="主助手">
                {renderBotRow(primaryBot, "primary")}
              </ul>
            ) : null}

            {subBots.length > 0 ? (
              <div className={primaryBot ? "mt-3" : undefined}>
                {primaryBot && !searching ? (
                  <div className="mb-1.5 flex items-center gap-2 px-3">
                    <span className="h-px flex-1 bg-white/[0.06]" aria-hidden />
                    <span className="shrink-0 text-[11px] font-medium tracking-wide text-[#6B6578]">
                      更多助手
                    </span>
                    <span className="h-px flex-1 bg-white/[0.06]" aria-hidden />
                  </div>
                ) : null}
                <ul
                  className={`space-y-0.5 ${primaryBot ? "ml-2 border-l border-white/[0.06] pl-2" : ""}`}
                  aria-label="子助手"
                >
                  {subBots.map((bot) => renderBotRow(bot, "sub"))}
                </ul>
              </div>
            ) : null}
          </div>
        )}
      </nav>

      {plusOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="新建助手"
          onClick={() => !creating && setPlusOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl border border-white/10 bg-[#1A1430] p-5 sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-medium text-[#F2EDE5]">新建助手</h2>
              <button
                type="button"
                onClick={() => !creating && setPlusOpen(false)}
                className="text-[#9C95A8] hover:text-[#F2EDE5]"
                aria-label="关闭"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-3 text-[12px] leading-relaxed text-[#9C95A8]">
              用一句话描述你需要的帮助，或从下方恢复目录助手。默认首页：婚恋档案、合拍、日常生活记录；心动有状态时才出现。
            </p>
            <textarea
              value={requirement}
              onChange={(e) => setRequirement(e.target.value)}
              rows={4}
              maxLength={500}
              placeholder="例如：帮我练习怎么委婉拒绝不合适的约会邀请…"
              className="w-full resize-none rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm text-[#F2EDE5] outline-none placeholder:text-[#6B6578] focus:border-[#F5C9A8]/40"
              disabled={creating}
              aria-label="助手需求描述"
            />
            {createError ? (
              <p className="mt-2 text-[12px] text-[#E8A0A0]">{createError}</p>
            ) : null}
            <button
              type="button"
              disabled={requirement.trim().length < 2 || creating}
              onClick={() => void createFromRequirement()}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#F5C9A8] to-[#E8B88A] px-4 py-2.5 text-sm font-medium text-[#0E0B1A] disabled:opacity-40"
            >
              {creating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  创建中…
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  创建并打开
                </>
              )}
            </button>

            {restorable.length > 0 ? (
              <div className="mt-5 border-t border-white/10 pt-4">
                <p className="mb-2 text-[11px] text-[#9C95A8]">添加目录助手</p>
                <ul className="space-y-1">
                  {restorable.map((bot) => {
                    const Icon = iconFor(bot.id);
                    const title = homeBotTitle(bot.id, user?.gender, prefs.customBots);
                    const sub =
                      homeBotSubtitle(bot.id, user?.gender, prefs.customBots) || bot.subtitle;
                    return (
                      <li key={bot.id}>
                        <button
                          type="button"
                          onClick={() => restoreBot(bot.id)}
                          className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-white/[0.05]"
                        >
                          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/5 text-[#F5C9A8]">
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm text-[#F2EDE5]">{title}</span>
                            <span className="block truncate text-[11px] text-[#9C95A8]">
                              {sub}
                            </span>
                          </span>
                          <Plus className="h-4 w-4 shrink-0 text-[#F5C9A8]" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
