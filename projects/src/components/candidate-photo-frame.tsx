"use client";

import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  photos: string[];
  nickname: string;
  unlocked: boolean;
  priceYuan: number;
  className?: string;
  /** list = small circle; card = large square; detail = hero */
  variant?: "list" | "card" | "detail";
  onApply?: () => void;
};

export function CandidatePhotoFrame({
  photos,
  nickname,
  unlocked,
  priceYuan,
  className,
  variant = "list",
  onApply,
}: Props) {
  const src = photos[0];
  const sizeClass =
    variant === "detail"
      ? "h-56 w-full rounded-2xl"
      : variant === "card"
        ? "h-40 w-full rounded-2xl"
        : "h-14 w-14 rounded-full";

  return (
    <div className={cn("relative overflow-hidden bg-white/[0.04]", sizeClass, className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={unlocked ? `${nickname}的照片` : `${nickname}的照片（已隐藏）`}
          className={cn(
            "h-full w-full object-cover transition-[filter] duration-500",
            unlocked ? "blur-0" : "scale-110 blur-xl",
          )}
          draggable={false}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-lg font-medium text-[--accent-warm]">
          {nickname.charAt(0)}
        </div>
      )}

      {!unlocked && (
        <div
          className={cn(
            "absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/45",
            variant === "list" && "px-1",
          )}
        >
          <Lock
            className={cn(
              "text-[--accent-warm]",
              variant === "list" ? "h-3.5 w-3.5" : "h-5 w-5",
            )}
          />
          {variant !== "list" && (
            <span className="text-[10px] text-white/80">照片已隐藏</span>
          )}
        </div>
      )}

      {!unlocked && onApply && variant !== "list" && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onApply();
          }}
          className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/20 bg-black/55 px-3 py-1.5 text-xs text-[--text-main] backdrop-blur-md transition hover:bg-black/70"
        >
          申请看照片 · ¥{priceYuan.toFixed(1)}
        </button>
      )}
    </div>
  );
}
