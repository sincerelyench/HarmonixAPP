"use client";

import type { EmptyInsightApiPayload } from "@/lib/match-empty-insight";
import { MATCH_EMPTY_COPY } from "@/lib/match-empty-insight";

type Props = {
  insight?: EmptyInsightApiPayload | null;
  className?: string;
  onOpenPlans?: () => void;
};

export function MatchEmptyGuide({ insight, className, onOpenPlans }: Props) {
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
      className={`rounded-2xl border border-[var(--border)] bg-white/[0.03] px-4 py-5 text-left ${className || ""}`}
    >
      <p className="font-medium text-[var(--foreground)]">{copy.headline}</p>
      <p className="mt-2 text-sm leading-relaxed text-[var(--muted-foreground)]">
        {copy.intro}
      </p>

      {shallow ? (
        <p className="mt-3 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-100/90">
          当前对你的了解可能还不够透。多写日记、完善档案后，双向判断会更稳。
        </p>
      ) : null}

      <div className="mt-4">
        <p className="text-xs font-medium text-[var(--muted-foreground)]">
          {copy.whyEmptyTitle}
        </p>
        <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-sm text-[var(--foreground)]/90">
          {copy.whyEmpty.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
      </div>

      <div className="mt-4 rounded-xl border border-[var(--border)] bg-white/[0.04] p-3">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm font-medium">{copy.fitsYouTitle}</p>
          <p className="text-base font-semibold text-[var(--teal)]">{fitsLabel}</p>
        </div>
        <p className="mt-1 text-xs text-[var(--muted-foreground)]">
          {copy.fitsYouPayHint}
        </p>
        {onOpenPlans ? (
          <button
            type="button"
            onClick={onOpenPlans}
            className="mt-3 w-full rounded-xl border border-[var(--teal)]/35 py-2 text-sm text-[var(--teal)]"
          >
            付费查看大概有谁（演示）
          </button>
        ) : null}
      </div>

      <div className="mt-4">
        <p className="text-sm font-medium">{copy.gapTitle}</p>
        <p className="mt-1 text-xs text-[var(--muted-foreground)]">{copy.gapPayHint}</p>
        <ul className="mt-3 space-y-2">
          {gaps.map((g) => (
            <li
              key={`${g.dimension}-${g.summary}`}
              className="rounded-xl bg-white/[0.04] px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{g.dimension}</span>
                {!g.from_data ? (
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-[var(--muted-foreground)]">
                    占位
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-[var(--muted-foreground)]">
                {g.summary}
              </p>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4">
        <p className="text-xs font-medium text-[var(--muted-foreground)]">
          {copy.whatNextTitle}
        </p>
        <ul className="mt-2 space-y-2">
          {copy.whatNext.map((step) => (
            <li key={step.title} className="text-sm">
              <span className="font-medium">{step.title}</span>
              {step.paid ? (
                <span className="ml-1.5 rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] text-[var(--teal)]">
                  付费
                </span>
              ) : null}
              <span className="mt-0.5 block text-xs text-[var(--muted-foreground)]">
                {step.body}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-4 text-xs text-[var(--muted-foreground)]">{copy.relaxHint}</p>
      <p className="mt-3 text-[10px] leading-relaxed text-[var(--muted-foreground)]/80">
        {sourceNote}
        {insight?.source === "placeholder" ? " · 数据来源：占位" : " · 数据来源：偏好+候选"}
      </p>
    </div>
  );
}
