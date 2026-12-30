import { BRAND_NAME } from "@/lib/brand";

type Props = {
  className?: string;
  /** Compact for tight headers */
  size?: "md" | "sm";
};

/** Top-left brand: green square + asterisk + 合拍 AI */
export function BrandMark({ className = "", size = "md" }: Props) {
  const box = size === "sm" ? "h-7 w-7 text-sm" : "h-8 w-8 text-base";
  const text = size === "sm" ? "text-sm" : "text-[15px]";
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <span
        className={`inline-flex ${box} items-center justify-center rounded-[7px] bg-[var(--ha2-brand)] font-semibold leading-none text-[var(--ha2-brand-ink)] shadow-[0_0_18px_var(--ha2-brand-glow)]`}
        aria-hidden
      >
        ∗
      </span>
      <span className={`${text} font-medium tracking-wide text-[var(--ha2-text,#F5F7FF)]`}>
        {BRAND_NAME}
      </span>
    </div>
  );
}
