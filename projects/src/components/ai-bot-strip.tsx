"use client";

import {
  BookUser,
  HeartHandshake,
  HeartPulse,
  MessageSquare,
  Sparkles,
  TrendingUp,
  UserRound,
} from "lucide-react";
import {
  aiBotTitle,
  type AITabMode,
  type AiBotDef,
  visibleAiBots,
  type VisibleAiBotsOpts,
} from "@/lib/ai-tab";

type AiBotStripProps = VisibleAiBotsOpts & {
  gender?: string | null;
  selected: AITabMode;
  onSelect: (mode: AITabMode) => void;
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
 * Horizontal bot picker (Grokbot-style layout only).
 * Reuses ha2 colors from the AI tab — no alternate skin.
 */
export function AiBotStrip({
  gender,
  selected,
  onSelect,
  archiveComplete,
  planVisible,
  idealReady,
}: AiBotStripProps) {
  const bots = visibleAiBots({ archiveComplete, planVisible, idealReady });

  return (
    <div className="shrink-0 px-5 pb-3">
      <div className="flex gap-3 overflow-x-auto overscroll-x-contain hp-scroll-touch hp-no-scrollbar pb-1">
        {bots.map((bot) => (
          <BotChip
            key={bot.id}
            bot={bot}
            gender={gender}
            selected={selected === bot.id}
            onSelect={() => onSelect(bot.id)}
          />
        ))}
      </div>
    </div>
  );
}

function BotChip({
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
      className="flex w-[4.25rem] shrink-0 flex-col items-center gap-1.5"
      aria-pressed={selected}
      aria-label={title}
    >
      <span
        className={`flex h-12 w-12 items-center justify-center rounded-full transition ${
          selected
            ? "bg-gradient-to-br from-[#F5C9A8] to-[#9B7FE8] text-[#0E0B1A] ring-2 ring-[#F5C9A8]/70 ring-offset-2 ring-offset-[#0E0B1A]"
            : "bg-white/5 text-[#F5C9A8]"
        }`}
      >
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <span
        className={`w-full truncate text-center text-[11px] leading-tight ${
          selected ? "font-medium text-[#F2EDE5]" : "text-[#9C95A8]"
        }`}
      >
        {title}
      </span>
    </button>
  );
}
