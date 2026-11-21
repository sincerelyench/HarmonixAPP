"use client";

import { cn } from "@/lib/utils";
import { Check } from "lucide-react";

export interface Dimension {
  key: string;
  label: string;
  covered: boolean;
}

interface ConversationProgressProps {
  progress: number; // 0-100
  dimensions: Dimension[];
  /** Finer fraction, e.g. detail probes 3/24. Falls back to covered facets. */
  detailLabel?: string;
  className?: string;
}

export function ConversationProgress({
  progress,
  dimensions,
  detailLabel,
  className,
}: ConversationProgressProps) {
  const coveredCount = dimensions.filter((d) => d.covered).length;
  const totalDimensions = dimensions.length;

  return (
    <div className={cn("space-y-3", className)}>
      {/* Progress Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10px] text-[--text-muted]">
          <span>对话进度</span>
          <span>
            {Math.round(progress)}% · {detailLabel ?? `${coveredCount}/${totalDimensions}`}
          </span>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-white/5">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[--accent-warm] to-[--accent-purple] transition-all duration-500 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Dimension coverage — the progress itself, no extra intro copy */}
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {dimensions.map((dim) => (
          <span
            key={dim.key}
            className={cn(
              "flex items-center gap-1 text-[10px] transition-all duration-300",
              dim.covered ? "text-[--accent-green]" : "text-[--text-muted]/50"
            )}
          >
            {dim.covered && <Check className="h-2.5 w-2.5" />}
            {dim.label}
            {dim.covered && " ✓"}
          </span>
        ))}
      </div>
    </div>
  );
}
