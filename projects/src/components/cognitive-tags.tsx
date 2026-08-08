"use client";

import { Sparkles, X, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export type CognitiveDimension = "self" | "ideal" | "priority" | "improvement";

export interface CognitiveCard {
  dimension: CognitiveDimension;
  title: string;
  tags: string[];
  detail?: string;
}

const DIMENSION_LABELS: Record<CognitiveDimension, string> = {
  self: "对你的了解",
  ideal: "你的理想对象画像",
  priority: "婚恋优先级和提升计划",
  improvement: "吸引力提升建议",
};

const DIMENSION_COLORS: Record<CognitiveDimension, string> = {
  self: "from-primary/30 to-primary/5 border-primary/30",
  ideal: "from-secondary/40 to-secondary/5 border-secondary/40",
  priority: "from-accent/40 to-accent/5 border-accent/40",
  improvement: "from-chart-4/30 to-chart-4/5 border-chart-4/30",
};

interface CognitiveTagsProps {
  cards: CognitiveCard[];
  onDismiss?: (dim: CognitiveDimension) => void;
  onExpandToggled?: (dim: CognitiveDimension, expanded: boolean) => void;
  highlightedDims?: Set<CognitiveDimension>;
  className?: string;
}

export function CognitiveTags({
  cards,
  onDismiss,
  onExpandToggled,
  highlightedDims,
  className,
}: CognitiveTagsProps) {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {cards.map((c) => (
        <CognitiveItem
          key={c.dimension}
          card={c}
          onDismiss={onDismiss}
          onExpandToggled={onExpandToggled}
          highlighted={highlightedDims?.has(c.dimension) ?? true}
        />
      ))}
    </div>
  );
}

function CognitiveItem({
  card,
  onDismiss,
  onExpandToggled,
  highlighted,
}: {
  card: CognitiveCard;
  onDismiss?: (dim: CognitiveDimension) => void;
  onExpandToggled?: (dim: CognitiveDimension, expanded: boolean) => void;
  highlighted?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div
      className={cn(
        "group hp-glass rounded-2xl border bg-gradient-to-br p-4 transition-all duration-300 ease-out",
        DIMENSION_COLORS[card.dimension],
        highlighted ? "hp-rise-in shadow-[0_12px_40px_rgba(245,201,168,0.18)]" : "opacity-0 -translate-y-2 pointer-events-none"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <Sparkles className="mt-0.5 h-4 w-4 text-primary" />
          <div>
            <p className="text-xs font-medium text-foreground/90">
              {DIMENSION_LABELS[card.dimension]}
            </p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">
              AI 对你的认知增加了
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setExpanded((v) => {
                const next = !v;
                onExpandToggled?.(card.dimension, next);
                return next;
              });
            }}
            className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"
            aria-label={expanded ? "收起" : "展开"}
          >
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
          {onDismiss && (
            <button
              type="button"
              onClick={() => onDismiss(card.dimension)}
              className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"
              aria-label="关闭"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {card.tags.slice(0, expanded ? undefined : 3).map((tag, i) => (
          <span
            key={`${card.dimension}-${i}`}
            className="inline-flex items-center rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-foreground/80"
          >
            {tag}
          </span>
        ))}
        {!expanded && card.tags.length > 3 && (
          <span className="inline-flex items-center rounded-full bg-white/5 px-2.5 py-1 text-[11px] text-muted-foreground">
            +{card.tags.length - 3}
          </span>
        )}
      </div>
      {expanded && card.detail && (
        <p className="mt-3 border-t border-white/5 pt-3 text-xs leading-relaxed text-muted-foreground">
          {card.detail}
        </p>
      )}
    </div>
  );
}
