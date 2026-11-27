"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  BookUser,
  HeartHandshake,
  HeartPulse,
  ListOrdered,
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
  X,
} from "lucide-react";
import {
  addableHomeBots,
  homeBotSubtitle,
  homeBotTitle,
  isFixedHomeBot,
  isHomeAiBot,
  type HomeBotDef,
  type HomeBotId,
  type HomeBotPrefs,
  visibleHomeBots,
  writeHomeBotPrefs,
} from "@/lib/home-bots";
import type { AITabMode } from "@/lib/ai-tab";
import { useAuth } from "@/lib/auth-context";

const BOT_ICON: Record<HomeBotId, typeof UserRound> = {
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
};

export type BotListPreview = {
  id: HomeBotId;
  preview?: string;
  timeLabel?: string;
  unread?: boolean;
};

type BotListHomeProps = {
  archiveComplete: boolean;
  planVisible: boolean;
  idealReady: boolean;
  heartbeatActive: boolean;
  prefs: HomeBotPrefs;
  onPrefsChange: (prefs: HomeBotPrefs) => void;
  previews?: BotListPreview[];
  onSelectAi: (mode: AITabMode) => void;
  onSelectRoute: (href: string) => void;
};

/**
 * Grok-style vertical bot list — main ha2 surface after onboarding.
 * Top-left avatar → 档案建设; top-right search + plus.
 */
export function BotListHome({
  archiveComplete,
  planVisible,
  idealReady,
  heartbeatActive,
  prefs,
  onPrefsChange,
  previews = [],
  onSelectAi,
  onSelectRoute,
}: BotListHomeProps) {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [plusOpen, setPlusOpen] = useState(false);

  const visibilityOpts = {
    archiveComplete,
    planVisible,
    idealReady,
    heartbeatActive,
    addedIds: prefs.addedIds,
    removedIds: prefs.removedIds,
  };

  const bots = useMemo(() => {
    const list = visibleHomeBots(visibilityOpts);
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((bot) => {
      const title = homeBotTitle(bot.id, user?.gender).toLowerCase();
      const sub = homeBotSubtitle(bot.id, user?.gender).toLowerCase();
      return title.includes(q) || sub.includes(q);
    });
  }, [
    archiveComplete,
    planVisible,
    idealReady,
    heartbeatActive,
    prefs.addedIds,
    prefs.removedIds,
    query,
    user?.gender,
  ]);

  const addable = addableHomeBots(visibilityOpts);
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

  function addBot(id: HomeBotId) {
    const next: HomeBotPrefs = {
      addedIds: [...new Set([...prefs.addedIds, id])],
      removedIds: prefs.removedIds.filter((x) => x !== id),
    };
    writeHomeBotPrefs(next);
    onPrefsChange(next);
    setPlusOpen(false);
  }

  function removeBot(id: HomeBotId) {
    if (isFixedHomeBot(id)) return;
    const def = bots.find((b) => b.id === id);
    if (!def?.addable) return;
    const next: HomeBotPrefs = {
      addedIds: prefs.addedIds.filter((x) => x !== id),
      removedIds: [...new Set([...prefs.removedIds, id])],
    };
    writeHomeBotPrefs(next);
    onPrefsChange(next);
  }

  function onRowClick(bot: HomeBotDef) {
    if (bot.kind === "route" && bot.href) {
      onSelectRoute(bot.href);
      return;
    }
    if (isHomeAiBot(bot.id)) onSelectAi(bot.id);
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
              <p className="truncate text-base font-medium text-[#F2EDE5]">合拍实验室</p>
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
            onClick={() => setPlusOpen(true)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#F5C9A8] hover:bg-white/5"
            aria-label="添加助手"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>
      </header>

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
            {query.trim() ? "没有匹配的助手" : "暂无可用助手"}
          </p>
        ) : (
          <ul className="space-y-0.5">
            {bots.map((bot) => {
              const Icon = BOT_ICON[bot.id];
              const title = homeBotTitle(bot.id, user?.gender);
              const meta = previewMap.get(bot.id);
              const preview =
                meta?.preview?.trim() ||
                homeBotSubtitle(bot.id, user?.gender) ||
                bot.subtitle;
              const timeLabel = meta?.timeLabel;
              const unread = Boolean(meta?.unread);

              return (
                <li key={bot.id}>
                  <button
                    type="button"
                    onClick={() => onRowClick(bot)}
                    onContextMenu={(e) => {
                      if (bot.fixed || !bot.addable) return;
                      e.preventDefault();
                      removeBot(bot.id);
                    }}
                    className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition hover:bg-white/[0.04] active:bg-white/[0.06]"
                    aria-label={title}
                  >
                    <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/5 text-[#F5C9A8]">
                      <Icon className="h-5 w-5" aria-hidden />
                      {unread ? (
                        <span className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full bg-[#F5C9A8] ring-2 ring-[#0E0B1A]" />
                      ) : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[15px] font-medium text-[#F2EDE5]">
                          {title}
                        </span>
                        {timeLabel ? (
                          <span className="shrink-0 text-[11px] text-[#6B6578]">
                            {timeLabel}
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block truncate text-[12px] leading-snug text-[#9C95A8]">
                        {preview}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </nav>

      {plusOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="添加助手"
          onClick={() => setPlusOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl border border-white/10 bg-[#1A1430] p-5 sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-medium text-[#F2EDE5]">添加助手</h2>
              <button
                type="button"
                onClick={() => setPlusOpen(false)}
                className="text-[#9C95A8] hover:text-[#F2EDE5]"
                aria-label="关闭"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {addable.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#9C95A8]">
                可添加的助手都已在列表里。长按可选助手可移出。
              </p>
            ) : (
              <ul className="space-y-1">
                {addable.map((bot) => {
                  const Icon = BOT_ICON[bot.id];
                  const title = homeBotTitle(bot.id, user?.gender);
                  const sub = homeBotSubtitle(bot.id, user?.gender) || bot.subtitle;
                  return (
                    <li key={bot.id}>
                      <button
                        type="button"
                        onClick={() => addBot(bot.id)}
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
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
