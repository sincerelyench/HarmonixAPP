"use client";

/**
 * AIAura - 合拍实验室的 AI 头像
 * 不用真人头像，用 CSS 生成的"呼吸光晕"传达温柔倾听的存在感
 */
import { cn } from "@/lib/utils";

interface AIAuraProps {
  size?: number;
  state?: "idle" | "listening" | "speaking" | "thinking";
  className?: string;
}

export function AIAura({ size = 200, state = "idle", className }: AIAuraProps) {
  const isActive = state !== "idle";
  return (
    <div
      className={cn("relative inline-flex items-center justify-center mb-6", className)}
      style={{ width: size, height: size }}
    >
      {/* 最外层柔光晕 */}
      <div
        className="absolute inset-0 rounded-full opacity-60"
        style={{
          background:
            "radial-gradient(circle, rgba(155,127,232,0.35) 0%, rgba(155,127,232,0) 70%)",
          filter: "blur(20px)",
        }}
      />
      {/* 中间光晕（带呼吸） */}
      <div
        className={cn(
          "absolute rounded-full",
          state === "idle" && "hp-breathe"
        )}
        style={{
          width: size * 0.78,
          height: size * 0.78,
          background:
            "radial-gradient(circle, rgba(245,201,168,0.55) 0%, rgba(155,127,232,0.35) 50%, rgba(14,11,26,0) 75%)",
          filter: "blur(8px)",
        }}
      />
      {/* 核心：暖烛光圆心 */}
      <div
        className={cn(
          "relative rounded-full",
          state === "listening" && "hp-pulse-soft",
          state === "speaking" && "hp-breathe"
        )}
        style={{
          width: size * 0.42,
          height: size * 0.42,
          background:
            "radial-gradient(circle at 35% 35%, #FBE2C7 0%, #F5C9A8 40%, #C99B6E 100%)",
          boxShadow: isActive
            ? "0 0 40px rgba(245,201,168,0.6), inset 0 0 24px rgba(255,240,220,0.5)"
            : "0 0 32px rgba(245,201,168,0.4), inset 0 0 20px rgba(255,240,220,0.4)",
        }}
      />
      {/* 围绕的粒子点 */}
      {Array.from({ length: 6 }).map((_, i) => {
        const angle = (i / 6) * Math.PI * 2;
        const radius = size * 0.45;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        return (
          <div
            key={i}
            className="absolute h-1 w-1 rounded-full"
            style={{
              left: `calc(50% + ${x}px)`,
              top: `calc(50% + ${y}px)`,
              background: "rgba(245,201,168,0.7)",
              boxShadow: "0 0 8px rgba(245,201,168,0.8)",
              animation: `hp-breathe ${2 + i * 0.3}s ease-in-out infinite`,
              animationDelay: `${i * 0.2}s`,
            }}
          />
        );
      })}
    </div>
  );
}
