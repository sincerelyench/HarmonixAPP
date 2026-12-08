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
        className={`inline-flex ${box} items-center justify-center rounded-[7px] bg-[#3DDC97] font-semibold leading-none text-[#062218] shadow-[0_0_18px_rgba(61,220,151,0.35)]`}
        aria-hidden
      >
        ∗
      </span>
      <span className={`${text} font-medium tracking-wide text-[#F5F7FF]`}>
        {BRAND_NAME}
      </span>
    </div>
  );
}
