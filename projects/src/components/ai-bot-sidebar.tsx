"use client";

import {
  BookUser,
  HeartHandshake,
  HeartPulse,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  TrendingUp,
  UserRound,
} from "lucide-react";
import {
  aiBotSubtitle,
  aiBotTitle,
  type AITabMode,
  type AiBotDef,
  visibleAiBots,
  type VisibleAiBotsOpts,
} from "@/lib/ai-tab";

type AiBotSidebarProps = VisibleAiBotsOpts & {
  gender?: string | null;
  selected: AITabMode;
  onSelect: (mode: AITabMode) => void;
  /** Default true: show labeled nav. Collapsed keeps a left icon rail. */
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
};

const BOT_ICON: Record<AITabMode, typeof UserRound> = {
  archive: BookUser,
  companion: HeartHandshake,
  ideal_girlfriend: Sparkles,
  plan: TrendingUp,
  dating_steward: UserRound,
  message_coach: MessageSquare,
  emotion_care: HeartPulse,
};

/**
 * Left bot picker + right chat (Grokbot-style layout only).
 * Default expanded (labels). Collapsed keeps a left column of small bot avatars —
 * never fully hidden. Reuses ha2 colors — no alternate skin.
 */
export function AiBotSidebar({
  gender,
  selected,
  onSelect,
  archiveComplete,
  planVisible,
  idealReady,
  expanded,
  onExpandedChange,
}: AiBotSidebarProps) {
  const bots = visibleAiBots({ archiveComplete, planVisible, idealReady });

  return (
    <aside
      className={`flex h-full shrink-0 flex-col border-r border-white/5 bg-black/20 transition-[width] duration-200 ease-out ${
        expanded ? "w-[13.5rem]" : "w-[3.25rem]"
      }`}
      aria-label="助手列表"
      data-state={expanded ? "expanded" : "collapsed"}
    >
      <div
        className={`flex shrink-0 items-center pb-2 pt-4 ${
          expanded ? "justify-between gap-2 px-3" : "flex-col gap-2 px-1.5"
        }`}
      >
        {expanded ? (
          <p className="text-[11px] font-medium tracking-wide text-[#9C95A8]">助手</p>
        ) : null}
        <button
          type="button"
          onClick={() => onExpandedChange(!expanded)}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#9C95A8] hover:bg-white/5 hover:text-[#F2EDE5]"
          aria-label={expanded ? "收起助手栏" : "展开助手栏"}
          aria-expanded={expanded}
        >
          {expanded ? (
            <PanelLeftClose className="h-4 w-4" aria-hidden />
          ) : (
            <PanelLeftOpen className="h-4 w-4" aria-hidden />
          )}
        </button>
      </div>
      <nav
        className={`min-h-0 flex-1 overflow-y-auto overscroll-contain hp-scroll-touch pb-4 ${
          expanded ? "space-y-0.5 px-2" : "flex flex-col items-center gap-1.5 px-1"
        }`}
      >
        {bots.map((bot) =>
          expanded ? (
            <BotRow
              key={bot.id}
              bot={bot}
              gender={gender}
              selected={selected === bot.id}
              onSelect={() => onSelect(bot.id)}
            />
          ) : (
            <BotAvatar
              key={bot.id}
              bot={bot}
              gender={gender}
              selected={selected === bot.id}
              onSelect={() => onSelect(bot.id)}
            />
          ),
        )}
      </nav>
    </aside>
  );
}

function BotAvatar({
  bot,
  gender,
  selected,
  onSelect,
}: {
  bot: AiBotDef;
  gender?: string | null;
  selected: boolean;
  onSelect: () => void;
}) {
  const Icon = BOT_ICON[bot.id];
  const title = aiBotTitle(bot.id, gender);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
        selected
          ? "bg-gradient-to-br from-[#F5C9A8] to-[#9B7FE8] text-[#0E0B1A] ring-2 ring-[#F5C9A8]/70 ring-offset-1 ring-offset-[#0E0B1A]"
          : "bg-white/5 text-[#F5C9A8] hover:bg-white/10"
      }`}
      aria-pressed={selected}
      aria-label={title}
      title={title}
    >
      <Icon className="h-4 w-4" aria-hidden />
    </button>
  );
}

function BotRow({
  bot,
  gender,
  selected,
  onSelect,
}: {
  bot: AiBotDef;
  gender?: string | null;
  selected: boolean;
  onSelect: () => void;
}) {
  const Icon = BOT_ICON[bot.id];
  const title = aiBotTitle(bot.id, gender);
  const subtitle = aiBotSubtitle(bot.id, gender) || bot.subtitle;

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
        selected ? "bg-white/[0.08]" : "hover:bg-white/[0.04]"
      }`}
      aria-pressed={selected}
      aria-label={title}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
          selected
            ? "bg-gradient-to-br from-[#F5C9A8] to-[#9B7FE8] text-[#0E0B1A] ring-2 ring-[#F5C9A8]/70 ring-offset-1 ring-offset-[#0E0B1A]"
            : "bg-white/5 text-[#F5C9A8]"
        }`}
      >
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={`block truncate text-[13px] leading-tight ${
            selected ? "font-medium text-[#F2EDE5]" : "text-[#F2EDE5]/90"
          }`}
        >
          {title}
        </span>
        <span className="mt-0.5 block truncate text-[10px] leading-tight text-[#9C95A8]">
          {subtitle}
        </span>
      </span>
    </button>
  );
}
