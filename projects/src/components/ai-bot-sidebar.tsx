"use client";

import {
  BookUser,
  HeartHandshake,
  HeartPulse,
  MessageSquare,
  PanelLeft,
  Sparkles,
  TrendingUp,
  UserRound,
  X,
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
  /** Mobile drawer open state (ignored on md+ where sidebar is always visible). */
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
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
 * Desktop: fixed vertical sidebar. Mobile: slide-over drawer.
 * Reuses ha2 colors — no alternate skin.
 */
export function AiBotSidebar({
  gender,
  selected,
  onSelect,
  archiveComplete,
  planVisible,
  idealReady,
  mobileOpen,
  onMobileOpenChange,
}: AiBotSidebarProps) {
  const bots = visibleAiBots({ archiveComplete, planVisible, idealReady });

  const pick = (mode: AITabMode) => {
    onSelect(mode);
    onMobileOpenChange(false);
  };

  return (
    <>
      {/* Desktop rail */}
      <aside
        className="hidden h-full w-[13.5rem] shrink-0 flex-col border-r border-white/5 bg-black/20 md:flex"
        aria-label="助手列表"
      >
        <div className="px-4 pb-2 pt-4">
          <p className="text-[11px] font-medium tracking-wide text-[#9C95A8]">助手</p>
        </div>
        <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain hp-scroll-touch px-2 pb-4">
          {bots.map((bot) => (
            <BotRow
              key={bot.id}
              bot={bot}
              gender={gender}
              selected={selected === bot.id}
              onSelect={() => pick(bot.id)}
            />
          ))}
        </nav>
      </aside>

      {/* Mobile overlay + drawer */}
      {mobileOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          aria-label="关闭助手列表"
          onClick={() => onMobileOpenChange(false)}
        />
      ) : null}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[15rem] max-w-[85vw] flex-col border-r border-white/5 bg-[#0E0B1A] transition-transform duration-200 ease-out md:hidden ${
          mobileOpen ? "translate-x-0" : "-translate-x-full pointer-events-none"
        }`}
        aria-label="助手列表"
        aria-hidden={!mobileOpen}
      >
        <div className="flex items-center justify-between px-4 pb-2 pt-4">
          <p className="text-[11px] font-medium tracking-wide text-[#9C95A8]">助手</p>
          <button
            type="button"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#9C95A8] hover:bg-white/5 hover:text-[#F2EDE5]"
            aria-label="关闭"
            onClick={() => onMobileOpenChange(false)}
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain hp-scroll-touch px-2 pb-4">
          {bots.map((bot) => (
            <BotRow
              key={bot.id}
              bot={bot}
              gender={gender}
              selected={selected === bot.id}
              onSelect={() => pick(bot.id)}
            />
          ))}
        </nav>
      </aside>
    </>
  );
}

/** Header control to open the mobile bot drawer. Hidden on md+. */
export function AiBotSidebarToggle({
  onClick,
  label = "选择助手",
}: {
  onClick: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/5 text-[#F5C9A8] md:hidden"
      aria-label={label}
    >
      <PanelLeft className="h-4 w-4" aria-hidden />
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
