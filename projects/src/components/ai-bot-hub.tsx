"use client";

import { ChevronRight } from "lucide-react";
import { AIAura } from "@/components/aura";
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
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain hp-scroll-touch px-5 pb-28">
      <div className="hp-fade-in pt-1">
        <p className="text-[11px] tracking-[0.08em] text-[#9C95A8]">
          {greet ? `${greet}，需要哪一位助手` : "需要哪一位助手"}
        </p>
        <h1 className="mt-1 font-serif text-2xl font-medium tracking-[0.02em] text-[#F2EDE5]">
          专属助手
        </h1>
        <p className="mt-2 max-w-[22rem] text-sm leading-relaxed text-[#9C95A8]">
          一位主助手帮你被理解；下面是婚恋路上按需点开的子助手。
        </p>
      </div>

      {main ? (
        <button
          type="button"
          onClick={() => onOpenBot(main.id)}
          className="hp-rise-in mt-6 w-full rounded-[1.75rem] border border-white/10 bg-white/[0.05] px-5 py-6 text-left backdrop-blur-md transition hover:border-[#F5C9A8]/35 hover:bg-white/[0.07]"
        >
          <div className="flex flex-col items-center text-center">
            <AIAura size={120} state="idle" className="!mb-3" />
            <p className="text-[10px] tracking-[0.14em] text-[#F5C9A8]/90">主助手</p>
            <h2 className="mt-1 font-serif text-xl font-medium text-[#F2EDE5]">
              {aiBotTitle(main.id, gender)}
            </h2>
            <p className="mt-2 max-w-[18rem] text-sm leading-relaxed text-[#9C95A8]">
              {aiBotSubtitle(main.id, gender)}
            </p>
            {archiveProgress > 0 || archiveDetailLabel !== "0/24" ? (
              <div className="mt-4 w-full max-w-[16rem]">
                <div className="flex items-center justify-between text-[10px] text-[#9C95A8]">
                  <span>了解进度</span>
                  <span>
                    {archiveProgress}% · {archiveDetailLabel}
                  </span>
                </div>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#F5C9A8] to-[#9B7FE8] transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, archiveProgress))}%` }}
                  />
                </div>
              </div>
            ) : null}
            <span className="mt-5 inline-flex items-center gap-1 rounded-full bg-[#F5C9A8] px-4 py-2 text-xs font-medium text-[#0E0B1A]">
              进入对话
              <ChevronRight className="h-3.5 w-3.5" />
            </span>
            {suggestedMode === main.id ? (
              <span className="mt-2 text-[10px] text-[#7DD3C0]">建议从这里开始</span>
            ) : null}
          </div>
        </button>
      ) : null}

      <div className="mt-8">
        <p className="text-[11px] tracking-[0.08em] text-[#9C95A8]">子助手</p>
        <ul className="mt-3 space-y-2">
          {subs.map((bot, index) => (
            <SubBotRow
              key={bot.id}
              bot={bot}
              gender={gender}
              suggested={suggestedMode === bot.id}
              delayMs={80 + index * 40}
              onOpen={() => onOpenBot(bot.id)}
            />
          ))}
        </ul>
      </div>
    </div>
  );
}

function SubBotRow({
  bot,
  gender,
  suggested,
  delayMs,
  onOpen,
}: {
  bot: AiBotDef;
  gender?: string | null;
  suggested: boolean;
  delayMs: number;
  onOpen: () => void;
}) {
  return (
    <li
      className="hp-rise-in"
      style={{ animationDelay: `${delayMs}ms` }}
    >
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-center gap-3 rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-3.5 text-left transition hover:border-white/15 hover:bg-white/[0.07]"
      >
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
          style={{
            background:
              bot.id === "plan"
                ? "linear-gradient(135deg, rgba(125,211,192,0.35), rgba(245,201,168,0.25))"
                : bot.id === "ideal_girlfriend"
                  ? "linear-gradient(135deg, rgba(245,201,168,0.45), rgba(155,127,232,0.35))"
                  : "linear-gradient(135deg, rgba(155,127,232,0.35), rgba(245,201,168,0.2))",
          }}
          aria-hidden
        >
          <span className="h-2.5 w-2.5 rounded-full bg-[#F5C9A8]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-sm font-medium text-[#F2EDE5]">
              {aiBotTitle(bot.id, gender)}
            </span>
            {suggested ? (
              <span className="shrink-0 text-[10px] text-[#7DD3C0]">建议</span>
            ) : null}
          </span>
          <span className="mt-0.5 block truncate text-[11px] leading-snug text-[#9C95A8]">
            {aiBotSubtitle(bot.id, gender)}
          </span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-[#9C95A8]" />
      </button>
    </li>
  );
}
