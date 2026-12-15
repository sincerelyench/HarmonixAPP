"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  BookUser,
  Bot,
  CheckSquare,
  HeartHandshake,
  ListOrdered,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  applyInventedFields,
  botSubtitle,
  botTitle,
  inventCustomBotLocal,
  isCustomBotId,
  isFixedSpaBot,
  restorableSpaBots,
  visibleSpaBots,
  writeSpaBotPrefs,
  type SpaBotDef,
  type SpaBotId,
  type SpaBotPrefs,
} from "@/lib/home-bots";
import { inventBotRemote } from "@/lib/harmonix-api";
import { BRAND_NAME } from "@/lib/brand";

const BOT_ICON: Partial<Record<SpaBotId, typeof Users>> & { custom: typeof Bot } = {
  diary: HeartHandshake,
  recommend: Users,
  archive: BookUser,
  marriage_priority: ListOrdered,
  marriage_story: BookOpen,
  ideal_girlfriend: Sparkles,
  needs: Sparkles,
  gratitude: BookOpen,
  todo: CheckSquare,
  custom: Bot,
};

function iconFor(id: SpaBotId) {
  if (isCustomBotId(id)) return BOT_ICON.custom;
  return BOT_ICON[id] ?? Bot;
}

export type BotAttentionDot = "red" | "yellow";

export type BotListPreview = {
  id: SpaBotId;
  preview?: string;
  timeLabel?: string;
  /** One attention dot per row; red (unread proactive) > yellow (seen, unreplied). */
  statusDot?: BotAttentionDot | null;
};

type Props = {
  prefs: SpaBotPrefs;
  onPrefsChange: (prefs: SpaBotPrefs) => void;
  previews?: BotListPreview[];
  /** archive → home shell after 婚恋档案 onboard */
  revealTier?: import("@/lib/home-bot-unlock").RevealTier;
  /** Prefill 「+」 invent sheet (Focus → bot). */
  intentToCreate?: string | null;
  onIntentConsumed?: () => void;
  onSelect: (bot: SpaBotDef) => void;
  onAvatar: () => void;
};

export function BotListHome({
  prefs,
  onPrefsChange,
  previews = [],
  revealTier = "core",
  intentToCreate = null,
  onIntentConsumed,
  onSelect,
  onAvatar,
}: Props) {
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [plusOpen, setPlusOpen] = useState(false);
  const [requirement, setRequirement] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const intent = intentToCreate?.trim();
    if (!intent) return;
    setRequirement(intent);
    setPlusOpen(true);
    onIntentConsumed?.();
  }, [intentToCreate, onIntentConsumed]);

  const bots = useMemo(() => {
    const list = visibleSpaBots(prefs, { revealTier });
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((bot) => {
      const t = botTitle(bot.id, prefs).toLowerCase();
      const s = botSubtitle(bot.id, prefs).toLowerCase();
      return t.includes(q) || s.includes(q) || (bot.requirement || "").toLowerCase().includes(q);
    });
  }, [prefs, query, revealTier]);

  const restorable = restorableSpaBots(prefs);
  const previewMap = useMemo(() => {
    const map = new Map<SpaBotId, BotListPreview>();
    for (const p of previews) map.set(p.id, p);
    return map;
  }, [previews]);

  function persist(next: SpaBotPrefs) {
    writeSpaBotPrefs(next);
    onPrefsChange(next);
  }

  function removeBot(id: SpaBotId) {
    if (isFixedSpaBot(id)) return;
    if (isCustomBotId(id)) {
      persist({
        ...prefs,
        customBots: prefs.customBots.filter((b) => b.id !== id),
      });
      return;
    }
    persist({
      ...prefs,
      removedIds: Array.from(new Set([...prefs.removedIds, id])),
      addedIds: prefs.addedIds.filter((x) => x !== id),
    });
  }

  function restoreBot(id: SpaBotId) {
    persist({
      ...prefs,
      removedIds: prefs.removedIds.filter((x) => x !== id),
      addedIds: Array.from(new Set([...prefs.addedIds, id])),
    });
  }

  async function createBot() {
    const text = requirement.trim();
    if (!text || creating) return;
    setCreating(true);
    try {
      let bot = inventCustomBotLocal(text);
      const remote = await inventBotRemote(text);
      if (remote.bot) {
        bot = applyInventedFields(bot, remote.bot);
      }
      persist({
        ...prefs,
        customBots: [bot, ...prefs.customBots],
      });
      setRequirement("");
      setPlusOpen(false);
      // Persist + kick off first AI turn with requirement as seed (see bot page ?seed=1).
      onSelect({
        id: bot.id,
        kind: "custom",
        title: bot.title,
        subtitle: bot.subtitle,
        opening: bot.opening,
        systemPrompt: bot.systemPrompt,
        requirement: bot.requirement,
        href: `/bot/${bot.id}?seed=1`,
      });
    } finally {
      setCreating(false);
    }
  }

  /** Grok-like: 婚恋档案 is the primary hero; everything else is nested sub-bots. */
  const primaryBot = bots.find((b) => b.id === "archive") ?? null;
  const subBots = bots.filter((b) => b.id !== "archive");
  const searching = Boolean(query.trim());

  function renderRow(bot: SpaBotDef, variant: "primary" | "sub", index: number) {
    const Icon = iconFor(bot.id);
    const preview = previewMap.get(bot.id);
    const statusDot = preview?.statusDot ?? null;
    const isPrimary = variant === "primary";
    return (
      <li
        key={bot.id}
        className="animate-rise group relative"
        style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
      >
        <button
          type="button"
          onClick={() => onSelect(bot)}
          className={
            isPrimary
              ? "glass-row flex w-full items-center gap-3.5 rounded-2xl px-3.5 py-3.5 text-left ring-1 ring-[var(--accent)]/20 transition"
              : "glass-row flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left opacity-95 transition"
          }
        >
          <span
            className={
              isPrimary
                ? "relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[var(--accent)]/15 text-[var(--accent)] ring-1 ring-[var(--accent)]/30"
                : "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/5 text-[var(--muted-foreground)]"
            }
          >
            <Icon className={isPrimary ? "h-6 w-6" : "h-4 w-4"} />
            {statusDot === "red" ? (
              <span
                className={`absolute rounded-full bg-[#E85D5D] ring-2 ring-[#121826] ${
                  isPrimary
                    ? "right-0.5 top-0.5 h-2.5 w-2.5"
                    : "right-0 top-0 h-2 w-2"
                }`}
                aria-label="未读主动消息"
              />
            ) : statusDot === "yellow" ? (
              <span
                className={`absolute rounded-full bg-[#E8C15D] ring-2 ring-[#121826] ${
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
                    ? "truncate text-[17px] font-semibold tracking-tight"
                    : "truncate text-[14px] font-medium"
                }
              >
                {botTitle(bot.id, prefs)}
              </span>
              {preview?.timeLabel ? (
                <span className="shrink-0 text-[11px] text-[var(--muted-foreground)]">
                  {preview.timeLabel}
                </span>
              ) : null}
            </span>
            <span
              className={
                isPrimary
                  ? "mt-0.5 block truncate text-[13px] text-[var(--muted-foreground)]"
                  : "mt-0.5 block truncate text-[11px] text-[var(--muted-foreground)]"
              }
            >
              {preview?.preview || botSubtitle(bot.id, prefs)}
            </span>
          </span>
        </button>
        {!isFixedSpaBot(bot.id) ? (
          <button
            type="button"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[var(--muted-foreground)] opacity-0 transition group-hover:opacity-100 hover:bg-white/10 hover:text-red-300"
            onClick={(e) => {
              e.stopPropagation();
              removeBot(bot.id);
            }}
            aria-label="删除助手"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        ) : null}
      </li>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header
        className="shrink-0 px-4 pb-3"
        style={{ paddingTop: "calc(0.75rem + env(safe-area-inset-top))" }}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onAvatar}
            className="orb animate-breathe shrink-0"
            aria-label="打开档案"
          />
          <div className="min-w-0 flex-1">
            <h1 className="brand-display text-2xl text-[var(--accent)]">{BRAND_NAME}</h1>
          </div>
          <button
            type="button"
            className="rounded-full p-2 hover:bg-white/10"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="搜索"
          >
            <Search className="h-5 w-5" />
          </button>
          <button
            type="button"
            className="rounded-full bg-[var(--accent)] p-2 text-[var(--accent-foreground)]"
            onClick={() => setPlusOpen(true)}
            aria-label="添加助手"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>
        {searchOpen ? (
          <input
            className="mt-3 w-full rounded-xl border border-[var(--border)] bg-black/20 px-3 py-2 text-sm outline-none focus:border-[var(--ring)]"
            placeholder="搜索助手…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
        ) : null}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-6">
        {bots.length === 0 ? (
          <p className="px-2 py-8 text-center text-sm text-[var(--muted-foreground)]">
            {searching ? "没有匹配的助手" : "暂无可用助手"}
          </p>
        ) : (
          <div className="space-y-1">
            {primaryBot ? (
              <ul className="space-y-2" aria-label="主助手">
                {renderRow(primaryBot, "primary", 0)}
              </ul>
            ) : null}
            {subBots.length > 0 ? (
              <div className={primaryBot ? "mt-3" : undefined}>
                {primaryBot && !searching ? (
                  <div className="mb-1.5 flex items-center gap-2 px-2">
                    <span className="h-px flex-1 bg-white/10" aria-hidden />
                    <span className="shrink-0 text-[11px] font-medium tracking-wide text-[var(--muted-foreground)]">
                      更多助手
                    </span>
                    <span className="h-px flex-1 bg-white/10" aria-hidden />
                  </div>
                ) : null}
                <ul
                  className={`space-y-1.5 ${
                    primaryBot ? "ml-2 border-l border-white/10 pl-2" : ""
                  }`}
                  aria-label="子助手"
                >
                  {subBots.map((bot, i) =>
                    renderRow(bot, "sub", primaryBot ? i + 1 : i),
                  )}
                </ul>
              </div>
            ) : null}
          </div>
        )}
      </div>

      {plusOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-4 sm:items-center">
          <div className="animate-rise w-full max-w-md rounded-2xl border border-[var(--border)] bg-[#121826] p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-medium">添加助手</h2>
              <button type="button" onClick={() => setPlusOpen(false)} aria-label="关闭">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-2 text-sm text-[var(--muted-foreground)]">
              用意图描述新建助手，或添加目录里的理想对象等。默认首页：婚恋档案、合拍·推荐人、日常生活记录。
            </p>
            <textarea
              className="mb-3 h-24 w-full resize-none rounded-xl border border-[var(--border)] bg-black/25 px-3 py-2 text-sm outline-none focus:border-[var(--ring)]"
              placeholder="例如：帮我找周末一起徒步的搭子"
              value={requirement}
              onChange={(e) => setRequirement(e.target.value)}
            />
            <button
              type="button"
              disabled={creating || !requirement.trim()}
              onClick={() => void createBot()}
              className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-2.5 font-medium text-[var(--accent-foreground)] disabled:opacity-50"
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              创建
            </button>
            {restorable.length ? (
              <div>
                <p className="mb-2 text-xs text-[var(--muted-foreground)]">添加目录助手</p>
                <div className="flex flex-wrap gap-2">
                  {restorable.map((bot) => (
                    <button
                      key={bot.id}
                      type="button"
                      className="rounded-lg bg-white/5 px-3 py-1.5 text-sm hover:bg-white/10"
                      onClick={() => restoreBot(bot.id)}
                    >
                      {bot.title}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
