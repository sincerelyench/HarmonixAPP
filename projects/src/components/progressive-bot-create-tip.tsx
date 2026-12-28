"use client";

import type { ProgressiveBotTip } from "@/lib/progressive-bot-tips";

type Props = {
  tip: ProgressiveBotTip;
  onCreate: () => void;
  onDismiss: () => void;
  compact?: boolean;
};

/**
 * Soft prompt to create a related archive bot at 25/50/75% understanding.
 */
export function ProgressiveBotCreateTip({
  tip,
  onCreate,
  onDismiss,
  compact = false,
}: Props) {
  return (
    <div
      className={
        compact
          ? "rounded-xl border border-[#F5C9A8]/25 bg-[#F5C9A8]/10 px-3 py-2.5"
          : "mt-2.5 rounded-xl border border-[#F5C9A8]/25 bg-[#F5C9A8]/10 px-3 py-2.5"
      }
      role="status"
    >
      <p className="text-[11px] font-medium text-[#F5C9A8]">
        了解约 {tip.milestone}% · 建议用「{tip.title}」
      </p>
      <p className="mt-1 text-[11px] leading-relaxed text-[#C8BFD6]">{tip.body}</p>
      <div className="mt-2.5 flex items-center gap-2">
        <button
          type="button"
          onClick={onCreate}
          className="rounded-full bg-[#F5C9A8] px-3 py-1 text-[11px] font-semibold text-[#0E0B1A]"
        >
          {tip.botId === "ideal_girlfriend" ? `打开「${tip.title}」` : `创建「${tip.title}」`}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-full px-2.5 py-1 text-[11px] text-[#9C95A8] hover:text-[#F2EDE5]"
        >
          稍后再说
        </button>
      </div>
    </div>
  );
}
