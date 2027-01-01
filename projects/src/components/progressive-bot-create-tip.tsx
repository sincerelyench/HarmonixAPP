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
          ? "rounded-xl border border-[#B5A8F7]/25 bg-[#B5A8F7]/10 px-3 py-2.5"
          : "mt-2.5 rounded-xl border border-[#B5A8F7]/25 bg-[#B5A8F7]/10 px-3 py-2.5"
      }
      role="status"
    >
      <p className="text-[11px] font-medium text-[#B5A8F7]">
        了解约 {tip.milestone}% · 建议用「{tip.title}」
      </p>
      <p className="mt-1 text-[11px] leading-relaxed text-[#a5adc2]">{tip.body}</p>
      <div className="mt-2.5 flex items-center gap-2">
        <button
          type="button"
          onClick={onCreate}
          className="rounded-full bg-[#B5A8F7] px-3 py-1 text-[11px] font-semibold text-[#080b16]"
        >
          {tip.botId === "ideal_girlfriend" ? `打开「${tip.title}」` : `创建「${tip.title}」`}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-full px-2.5 py-1 text-[11px] text-[#a5adc2] hover:text-[#F5F7FF]"
        >
          稍后再说
        </button>
      </div>
    </div>
  );
}
