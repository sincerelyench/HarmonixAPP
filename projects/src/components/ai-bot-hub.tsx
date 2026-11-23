"use client";

import {
  HeartHandshake,
  MessageCircle,
  Sparkles,
  UserRound,
  TrendingUp,
  CalendarHeart,
  PenLine,
  Leaf,
} from "lucide-react";
import {
  aiBotSubtitle,
  aiBotTitle,
  type AITabMode,
  type AiBotDef,
  visibleAiBots,
} from "@/lib/ai-tab";

type AiBotHubProps = {
  gender?: string | null;
  nickname?: string | null;
  planVisible: boolean;
  suggestedMode: AITabMode;
  archiveProgress?: number;
  archiveDetailLabel?: string;
  onOpenBot: (mode: AITabMode) => void;
};

function botIcon(mode: AITabMode) {
  const cls = "h-5 w-5 text-[#F5C9A8]";
  switch (mode) {
    case "archive":
      return <Sparkles className={cls} />;
    case "companion":
      return <MessageCircle className={cls} />;
    case "ideal_girlfriend":
      return <UserRound className={cls} />;
    case "plan":
      return <TrendingUp className={cls} />;
    case "dating_steward":
      return <CalendarHeart className={cls} />;
    case "message_coach":
      return <PenLine className={cls} />;
    case "emotion_care":
      return <Leaf className={cls} />;
    default:
      return <HeartHandshake className={cls} />;
  }
}

export function AiBotHub({
  gender,
  nickname,
  planVisible,
  suggestedMode,
  archiveProgress = 0,
  archiveDetailLabel = "0/24",
  onOpenBot,
}: AiBotHubProps) {
  const bots = visibleAiBots(planVisible);
  const main = bots.find((b) => b.kind === "main");
  const subs = bots.filter((b) => b.kind === "sub");
  const greet = (nickname || "").trim();

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain hp-scroll-touch px-6 pb-28">
      <header className="pt-2 pb-4">
        <div className="flex items-baseline gap-3">
          <h1 className="font-serif text-2xl font-medium text-[--text-main]">专属AI</h1>
          <span className="rounded-full bg-[#F5C9A8]/15 px-2 py-0.5 text-[10px] font-semibold text-[#F5C9A8]">
            助手
          </span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-[--text-muted]">
          {greet
            ? `${greet}，点进一个助手开始聊。合拍与心动仍在底栏。`
            : "点进一个助手开始聊。合拍与心动仍在底栏。"}
        </p>
      </header>

      <div className="space-y-3">
        {main ? (
          <BotBlock
            bot={main}
            gender={gender}
            suggested={suggestedMode === main.id}
            emphasize
            progress={
              archiveProgress > 0 || archiveDetailLabel !== "0/24"
                ? { percent: archiveProgress, label: archiveDetailLabel }
                : null
            }
            onOpen={() => onOpenBot(main.id)}
          />
        ) : null}

        {subs.length > 0 ? (
          <p className="mb-1 pt-3 text-sm font-medium text-[--text-muted]">更多助手</p>
        ) : null}

        {subs.map((bot) => (
          <BotBlock
            key={bot.id}
            bot={bot}
            gender={gender}
            suggested={suggestedMode === bot.id}
            onOpen={() => onOpenBot(bot.id)}
          />
        ))}
      </div>
    </div>
  );
}

function BotBlock({
  bot,
  gender,
  suggested,
  emphasize = false,
  progress = null,
  onOpen,
}: {
  bot: AiBotDef;
  gender?: string | null;
  suggested: boolean;
  emphasize?: boolean;
  progress?: { percent: number; label: string } | null;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`flex w-full cursor-pointer items-center gap-4 rounded-2xl border border-white/5 bg-white/[0.02] p-4 text-left transition hover:border-white/10 hover:bg-white/[0.04] ${
        emphasize ? "ring-1 ring-[#F5C9A8]/20" : ""
      }`}
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10">
        {botIcon(bot.id)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="truncate font-serif text-base text-[--text-main]">
            {aiBotTitle(bot.id, gender)}
          </h3>
          {suggested ? (
            <span className="shrink-0 rounded-full bg-[#7DD3C0]/15 px-1.5 py-0.5 text-[10px] text-[#7DD3C0]">
              建议
            </span>
          ) : null}
        </div>
        <p className="mt-0.5 text-xs text-[--text-muted]">{aiBotSubtitle(bot.id, gender)}</p>
        {progress ? (
          <div className="mt-2">
            <div className="flex items-center justify-between text-[10px] text-[#6B6578]">
              <span>了解进度</span>
              <span>
                {progress.percent}% · {progress.label}
              </span>
            </div>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#F5C9A8] to-[#9B7FE8] transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(0, progress.percent))}%` }}
              />
            </div>
          </div>
        ) : null}
      </div>
      <div className="text-[--text-muted]" aria-hidden>
        →
      </div>
    </button>
  );
}
