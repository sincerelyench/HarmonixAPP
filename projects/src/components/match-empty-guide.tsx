"use client";

import type { EmptyInsightApiPayload } from "@/lib/match-empty-insight";
import { MATCH_EMPTY_COPY } from "@/lib/match-empty-insight";
import { cn } from "@/lib/utils";

type Props = {
  insight?: EmptyInsightApiPayload | null;
  className?: string;
  onOpenPrefs?: () => void;
  onOpenPlans?: () => void;
};

export function MatchEmptyGuide({
  insight,
  className,
  onOpenPrefs,
  onOpenPlans,
}: Props) {
  const copy = insight?.copy || MATCH_EMPTY_COPY;
  const fitsLabel =
    insight?.fits_you_count_label ||
    (insight?.fits_you_count != null
      ? `有 ${insight.fits_you_count} 个`
      : "暂无法统计（占位）");
  const gaps = insight?.gap_reasons?.length
    ? insight.gap_reasons
    : [
        {
          dimension: "对方偏好",
          summary: "暂无足够数据（占位）。",
          from_data: false,
        },
      ];
  const sourceNote =
    insight?.source_note ||
    "暂无足够偏好/对方条件数据，人数与原因均为诚实占位。";
  const shallow = insight?.understanding_shallow;

  return (
    <div
      className={cn(
        "rounded-2xl border border-white/5 bg-white/[0.02] px-5 py-6 text-left",
        className,
      )}
    >
      <p className="font-serif text-lg text-[--text-main]">{copy.headline}</p>
      <p className="mt-2 text-sm leading-relaxed text-[--text-muted]">{copy.intro}</p>

      {shallow ? (
        <p className="mt-3 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-xs text-amber-100/90">
          当前对你的了解可能还不够透。多写日记、完善档案后，双向判断会更稳。
        </p>
      ) : null}

      <div className="mt-5">
        <p className="text-xs font-medium uppercase tracking-wide text-[--text-muted]">
          {copy.whyEmptyTitle}
        </p>
        <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-sm text-[--text-main]/90">
          {copy.whyEmpty.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
      </div>

      <div className="mt-5 rounded-xl border border-white/8 bg-white/[0.03] p-4">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm font-medium text-[--text-main]">{copy.fitsYouTitle}</p>
          <p className="text-base font-semibold text-[--accent-warm]">{fitsLabel}</p>
        </div>
        <p className="mt-1 text-xs text-[--text-muted]">{copy.fitsYouPayHint}</p>
        {onOpenPlans ? (
          <button
            type="button"
            onClick={onOpenPlans}
            className="mt-3 w-full rounded-xl border border-[--accent-warm]/35 py-2 text-sm text-[--accent-warm]"
          >
            付费查看大概有谁（演示）
          </button>
        ) : null}
      </div>

      <div className="mt-4">
        <p className="text-sm font-medium text-[--text-main]">{copy.gapTitle}</p>
        <p className="mt-1 text-xs text-[--text-muted]">{copy.gapPayHint}</p>
        <ul className="mt-3 space-y-2">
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
        {onOpenPlans ? (
          <button
            type="button"
            onClick={onOpenPlans}
            className="mt-3 w-full rounded-xl border border-white/12 py-2 text-xs text-[--text-muted]"
          >
            付费看每人详情（演示）
          </button>
        ) : null}
      </div>

      <div className="mt-5">
        <p className="text-xs font-medium uppercase tracking-wide text-[--text-muted]">
          {copy.whatNextTitle}
        </p>
        <ul className="mt-2 space-y-2">
          {copy.whatNext.map((step) => (
            <li key={step.title} className="text-sm text-[--text-main]/90">
              <span className="font-medium">{step.title}</span>
              {step.paid ? (
                <span className="ml-1.5 rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] text-[--accent-warm]">
                  付费
                </span>
              ) : null}
              <span className="mt-0.5 block text-xs text-[--text-muted]">
                {step.body}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {onOpenPrefs ? (
        <button
          type="button"
          onClick={onOpenPrefs}
          className="mt-4 w-full rounded-xl border border-white/15 py-2.5 text-sm text-[--accent-warm]"
        >
          调整匹配偏好
        </button>
      ) : (
        <p className="mt-4 text-xs text-[--text-muted]">{copy.relaxHint}</p>
      )}

      <p className="mt-4 text-[10px] leading-relaxed text-[--text-muted]/80">
        {sourceNote}
        {insight?.source === "placeholder" ? " · 数据来源：占位" : " · 数据来源：偏好+候选"}
      </p>
    </div>
  );
}
