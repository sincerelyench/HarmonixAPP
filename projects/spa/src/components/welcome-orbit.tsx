"use client";

import { useState } from "react";
import { BrandMark } from "@/components/brand-mark";
import {
  OrbitMeetScene,
  type OrbitProgress,
} from "@/components/orbit-meet-scene";

export const SPA_WELCOME_ORBIT_KEY = "spa_welcome_orbit_seen";

export function readSpaWelcomeSeen(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(SPA_WELCOME_ORBIT_KEY) === "1";
  } catch {
    return true;
  }
}

export function writeSpaWelcomeSeen(): void {
  try {
    window.localStorage.setItem(SPA_WELCOME_ORBIT_KEY, "1");
  } catch {
    /* ignore */
  }
}

type Phase = "intro" | "meet";

type Props = {
  onComplete: () => void;
  /** Secondary on intro — existing account */
  onLogin?: () => void;
};

/**
 * Dual welcome screens (mock layout):
 * 1) Meet fewer. Meet better. + idle orbits
 * 2) Two lives. One orbit. + meet animation
 * Brand: 合拍 AI (not Someone). No dating-counselor framing.
 */
export function WelcomeOrbitFlow({ onComplete, onLogin }: Props) {
  const [phase, setPhase] = useState<Phase>("intro");
  const [progress, setProgress] = useState<OrbitProgress>({
    t: 0,
    s: 0,
    ready: false,
    titleEn: "Each on their own orbit.",
    titleZh: "每个人，都有自己的轨道。",
  });

  function finish() {
    writeSpaWelcomeSeen();
    onComplete();
  }

  if (phase === "intro") {
    return (
      <div className="welcome-orbit flex h-full min-h-0 flex-col bg-[#080b16] text-[#f5f7ff]">
        <header className="shrink-0 px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-2">
          <BrandMark />
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-4">
          <h1 className="mt-4 font-[family-name:var(--font-display)] text-[clamp(2.15rem,8vw,3rem)] font-medium leading-[1.12] tracking-[-0.03em] text-[#f5f7ff]">
            Meet fewer.
            <br />
            Meet better.
          </h1>
          <p className="mt-3 text-[1.05rem] font-medium text-[#b5a8f7]">
            见更少，更对的人。
          </p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#a5adc2]">
            然后真的就是一对一的沟通，减少双方无意义的过度的选择，让这个 Personal Agent 帮助你最终找到幸福。
          </p>

          <OrbitMeetScene
            mode="idle"
            className="mx-auto mt-4 max-w-md"
            caption
          />
        </div>

        <div
          className="shrink-0 border-t border-white/10 bg-[#080b16]/95 px-6 pt-3 backdrop-blur-sm"
          style={{
            paddingBottom: "calc(0.85rem + env(safe-area-inset-bottom, 0px))",
          }}
        >
          <button
            type="button"
            onClick={() => setPhase("meet")}
            className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#B5A8F7] text-[15px] font-medium text-[#080b16] transition active:scale-[0.98]"
          >
            开启我的匹配之旅 →
          </button>
          <button
            type="button"
            onClick={() => {
              writeSpaWelcomeSeen();
              (onLogin ?? onComplete)();
            }}
            className="mt-3 w-full text-center text-sm text-[#a5adc2] transition hover:text-[#f5f7ff]"
          >
            已有账号？登录
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="welcome-orbit flex h-full min-h-0 flex-col bg-[#080b16] text-[#f5f7ff]">
      <header className="shrink-0 px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-2">
        <BrandMark />
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-4">
        <p className="mt-2 text-[11px] tracking-[0.28em] text-[#b5a8f7]">
          SAME ORBIT
        </p>
        <h1 className="mt-3 max-w-[16rem] font-[family-name:var(--font-display)] text-[clamp(1.85rem,7vw,2.5rem)] font-medium leading-[1.15] tracking-[-0.02em]">
          {progress.titleEn}
        </h1>
        <p className="mt-3 text-[1.05rem] font-medium text-[#b5a8f7]">
          {progress.titleZh}
        </p>

        <OrbitMeetScene
          mode="meet"
          className="mx-auto mt-2 max-w-md"
          onProgress={setProgress}
        />
      </div>

      <div
        className="shrink-0 border-t border-white/10 bg-[#080b16]/95 px-6 pt-3 backdrop-blur-sm"
        style={{
          paddingBottom: "calc(0.85rem + env(safe-area-inset-bottom, 0px))",
        }}
      >
        <button
          type="button"
          disabled={!progress.ready}
          onClick={finish}
          className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#B5A8F7] text-[15px] font-medium text-[#080b16] transition active:scale-[0.98] disabled:cursor-default disabled:opacity-35"
        >
          查看 TA 的资料 →
        </button>
        <button
          type="button"
          onClick={finish}
          className="mt-3 w-full rounded-full border border-white/15 py-2.5 text-center text-sm text-[#a5adc2] transition hover:border-white/30 hover:text-[#f5f7ff]"
        >
          稍后再看
        </button>
      </div>
    </div>
  );
}
