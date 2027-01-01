import { BRAND_NAME } from "@/lib/brand";
import { withBasePath } from "@/lib/base-path";

type Props = {
  className?: string;
  /** Compact for tight headers */
  size?: "md" | "sm";
};

/** Top-left brand: VIA butterfly mark + VIA */
export function BrandMark({ className = "", size = "md" }: Props) {
  const logo = size === "sm" ? "h-6" : "h-7";
  const text = size === "sm" ? "text-sm" : "text-[15px]";
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <img
        src={withBasePath("/via/via-dark-small.png")}
        alt=""
        aria-hidden
        className={`${logo} w-auto shrink-0 select-none`}
        style={{ mixBlendMode: "lighten" }}
      />
      <span className={`${text} font-medium tracking-wide text-[var(--ha2-text,#F5F7FF)]`}>
        {BRAND_NAME}
      </span>
    </div>
  );
}
