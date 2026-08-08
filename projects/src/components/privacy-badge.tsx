"use client";

import { Eye, Lock } from "lucide-react";

interface PrivacyBadgeProps {
  variant?: "floating" | "inline";
  onClick?: () => void;
}

export function PrivacyBadge({ variant = "floating", onClick }: PrivacyBadgeProps) {
  const baseClass =
    "flex items-center gap-2 text-xs text-muted-foreground transition-colors hover:text-foreground";
  if (variant === "floating") {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cnSafe(
          "fixed bottom-6 left-1/2 z-30 -translate-x-1/2 hp-glass rounded-full px-5 py-2.5",
          baseClass
        )}
        aria-label="隐私与数据"
      >
        <Lock className="h-3.5 w-3.5" />
        <span>你的对话仅你与 AI 可见 · </span>
        <span className="underline-offset-2 hover:underline">数据控制</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className={cnSafe(baseClass, "px-4 py-2 rounded-full border border-border")}
    >
      <Eye className="h-3.5 w-3.5" />
      <span>对话仅你与 AI 可见</span>
    </button>
  );
}

// Local helper - 避免污染 lib/utils 的依赖
function cnSafe(...args: (string | false | undefined | null)[]): string {
  return args.filter(Boolean).join(" ");
}
