"use client";

import { useState } from "react";
import type { EmptyInsightApiPayload } from "@/lib/match-empty-insight";
import { cn } from "@/lib/utils";

type Props = {
  insight?: EmptyInsightApiPayload | null;
  className?: string;
  onOpenPrefs?: () => void;
  onOpenImprove?: () => void;
};

export function MatchEmptyGuide({
  insight,
  className,
  onOpenPrefs,
  onOpenImprove,
}: Props) {
  const [showReasons, setShowReasons] = useState(false);
  const fitsLabel =
    insight?.fits_you_count_label ||
    (insight?.fits_you_count != null
      ? `有 ${insight.fits_you_count} 个`
      : "暂无法统计");
  const gaps = insight?.gap_reasons?.length
    ? insight.gap_reasons
    : [
        {
          dimension: "了解深度",
          summary: "档案与日常信号还不够，暂无法对照对方条件。",
          from_data: false,
        },
      ];
  const sourceNote = insight?.source_note || "暂无足够数据。";
  const shallow = insight?.understanding_shallow;

  return (
    <div
      className={cn(
        "rounded-2xl border border-white/5 bg-white/[0.02] px-5 py-6 text-left",
        className,
      )}
    >
      <p className="font-serif text-lg text-[--text-main]">暂时没有合拍</p>
      <p className="mt-2 text-sm leading-relaxed text-[--text-muted]">
        不是没有人适合你：有些人和你的单方匹配分很高，但合拍是双向的——你符合
        TA、TA 也符合你，双方都愿意继续，才会出现在这里。
      </p>

      <div className="mt-4 rounded-xl border border-white/8 bg-white/[0.03] px-4 py-3">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm font-medium text-[--text-main]">
            单方符合你要求的人
          </p>
          <p className="text-base font-semibold text-[--accent-warm]">
            {fitsLabel}
          </p>
        </div>
        <p className="mt-1 text-xs text-[--text-muted]">
          单方分数高还不够，还差对方也命中你。
        </p>
      </div>

      <button
        type="button"
        onClick={() => setShowReasons((v) => !v)}
        className="mt-4 flex w-full items-center justify-between rounded-xl border border-white/10 px-3 py-2.5 text-left text-sm text-[--text-main]"
      >
        <span>{showReasons ? "收起原因" : "点击查看为什么还没合拍"}</span>
        <span className="text-xs text-[--text-muted]">
          {showReasons ? "收起" : "展开"}
        </span>
      </button>

      {showReasons ? (
        <div className="mt-2 space-y-2">
          <ul className="space-y-2">
            {gaps.map((g) => (
              <li
                key={`${g.dimension}-${g.summary}`}
                className="rounded-xl bg-white/[0.04] px-3 py-2"
              >
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-[--text-main]">
                    {g.dimension}
                  </span>
                  {!g.from_data ? (
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-[--text-muted]">
                      占位
                    </span>
                  ) : null}
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-[--text-muted]">
                  {g.summary}
                </p>
              </li>
            ))}
          </ul>
          {shallow ? (
            <p className="rounded-xl border border-[#B5A8F7]/20 bg-[#B5A8F7]/10 px-3 py-2 text-xs text-[#F5F7FF]/90">
              系统对你的了解还不够透，多聊聊会让判断更准。
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="mt-5 grid grid-cols-2 gap-2">
        {onOpenPrefs ? (
          <button
            type="button"
            onClick={onOpenPrefs}
            className="rounded-xl border border-white/15 py-2.5 text-sm text-[--text-main]"
          >
            调整我的要求条件
          </button>
        ) : null}
        {onOpenImprove ? (
          <button
            type="button"
            onClick={onOpenImprove}
            className={cn(
              "rounded-xl bg-gradient-to-r from-[--accent-warm] to-[--accent-warm]/80 py-2.5 text-sm font-medium text-[--bg-deep]",
              !onOpenPrefs && "col-span-2",
            )}
          >
            提升自己
          </button>
        ) : null}
      </div>

      <p className="mt-3 text-[10px] leading-relaxed text-[--text-muted]/80">
        {sourceNote}
        {insight?.source === "placeholder" ? " · 占位" : " · 偏好+候选"}
      </p>
    </div>
  );
}
