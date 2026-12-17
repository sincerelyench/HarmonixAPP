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

const shellFont = "Arial, 'PingFang SC', 'Noto Sans SC', sans-serif";

/**
 * Dual welcome screens aligned to someone-orbit-demo layout:
 * 1) Meet fewer. Meet better. + idle orbits (desktop split / mobile stack)
 * 2) Reveal meet animation (desktop centered / mobile title→scene)
 * Brand: 合拍 AI. Product copy kept (Personal Agent framing).
 */
export function WelcomeOrbitFlow({ onComplete, onLogin }: Props) {
  const [phase, setPhase] = useState<Phase>("intro");
  const [progress, setProgress] = useState<OrbitProgress>({
    t: 0,
    s: 0,
    ready: false,
    titleEn: "每个人，都有自己的轨道。",
    titleZh: "两个独立的人，正在慢慢靠近。",
  });

  function finish() {
    writeSpaWelcomeSeen();
    onComplete();
  }

  function goLogin() {
    writeSpaWelcomeSeen();
    (onLogin ?? onComplete)();
  }

  if (phase === "intro") {
    return (
      <div
        className="welcome-orbit @container/welcome flex h-full min-h-0 flex-col bg-[#080b16] text-[#f5f7ff]"
        style={{ fontFamily: shellFont }}
      >
        <header className="flex shrink-0 items-center justify-between border-b border-white/[0.07] px-[5vw] py-5 max-md:flex-col max-md:items-start max-md:gap-5 max-md:border-0 max-md:px-[6vw] max-md:pb-2.5 max-md:pt-[max(1.25rem,env(safe-area-inset-top))]">
          <BrandMark />
        </header>

        <main className="mx-auto flex min-h-0 w-full max-w-[1400px] flex-1 flex-col overflow-y-auto overscroll-contain px-[5vw] py-[5vw] max-md:px-[6vw] max-md:pb-[max(1.5rem,env(safe-area-inset-bottom))] max-md:pt-6">
          {/*
            Container queries (not viewport md): login/spa wrap welcome in max-w-lg;
            viewport md:grid + large vw clamp still fired and clipped/wrapped the hero.
            items-start until the container is wide enough for the split layout.
          */}
          <div className="flex flex-1 flex-col gap-0 @[48rem]/welcome:grid @[48rem]/welcome:grid-cols-[1.05fr_1fr] @[48rem]/welcome:items-center @[48rem]/welcome:gap-[5vw]">
            <section className="@max-[47.9375rem]/welcome:contents">
              <div className="hidden text-[13px] tracking-[3px] text-[#b5a4f8] @[48rem]/welcome:block">
                A LITTLE LESS SEARCHING. A REAL CONNECTION.
              </div>
              <h1 className="order-0 my-2 overflow-visible pt-1 text-[clamp(2.25rem,9cqi,3.5rem)] font-bold leading-[1.2] tracking-[-0.02em] text-[#f5f7ff] @[48rem]/welcome:my-7 @[48rem]/welcome:tracking-[-0.03em]">
                Meet fewer.
                <br />
                Meet{" "}
                <em className="font-bold not-italic text-[#f5f7ff] @[48rem]/welcome:font-medium @[48rem]/welcome:italic @[48rem]/welcome:text-[#b5a4f8]">
                  better.
                </em>
              </h1>
              <div className="order-1 mb-0 mt-3 text-[19px] leading-snug text-[#b5a4f8] @[48rem]/welcome:mb-9 @[48rem]/welcome:mt-6 @[48rem]/welcome:text-2xl @[48rem]/welcome:text-[#f5f7ff]">
                见更少，更对的人。
              </div>
              <button
                type="button"
                onClick={() => setPhase("meet")}
                className="order-3 mt-2 inline-flex w-full items-center justify-center rounded-full bg-[#b5a4f8] px-[26px] py-[15px] text-[15px] font-medium text-[#080b16] transition duration-200 active:scale-[0.97] @[48rem]/welcome:mt-0 @[48rem]/welcome:w-auto"
              >
                开启我的匹配之旅 →
              </button>
              <p className="order-4 mt-4 text-center text-[13px] text-[#a5adc2] @[48rem]/welcome:text-left">
                已有账号？{" "}
                <button
                  type="button"
                  onClick={goLogin}
                  className="ml-1 inline-flex items-center justify-center rounded-full border border-white/15 bg-transparent px-4 py-2 text-[13px] text-[#a5adc2] transition duration-200 hover:border-white/30 hover:text-[#f5f7ff] active:scale-[0.97]"
                >
                  登录
                </button>
              </p>
            </section>

            <OrbitMeetScene
              mode="idle"
              caption
              className="order-2 my-3 min-h-[290px] w-full @[48rem]/welcome:my-0 @[48rem]/welcome:min-h-[480px]"
            />
          </div>

          <div className="mt-[70px] hidden flex-wrap gap-10 border-t border-white/[0.09] pt-6 text-sm text-[#a5adc2] @[48rem]/welcome:flex">
            <span>深度理解，先于推荐</span>
            <span>精选相遇，认真连接</span>
            <span>独立的你们，共同的轨道</span>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div
      className="welcome-orbit flex h-full min-h-0 flex-col bg-[#080b16] text-[#f5f7ff]"
      style={{ fontFamily: shellFont }}
    >
      <header className="flex shrink-0 items-center justify-between border-b border-white/[0.07] px-[5vw] py-5 max-md:flex-col max-md:items-start max-md:gap-5 max-md:border-0 max-md:px-[6vw] max-md:pb-2.5 max-md:pt-[max(1.25rem,env(safe-area-inset-top))]">
        <BrandMark />
      </header>

      <main className="mx-auto flex min-h-0 w-full max-w-[850px] flex-1 flex-col overflow-y-auto overscroll-contain px-[5vw] py-[5vw] max-md:px-[6vw] max-md:pb-[max(1.5rem,env(safe-area-inset-bottom))] max-md:pt-8 md:text-center">
        <div className="flex min-h-0 flex-1 flex-col max-md:min-h-[72svh]">
          <p className="shrink-0 text-[13px] tracking-[3px] text-[#b5a4f8] max-md:text-[11px]">
            SAME ORBIT
          </p>

          <h1 className="order-2 mt-[15px] max-w-none text-[clamp(2rem,4vw,2.5rem)] font-bold leading-[1.2] tracking-[-0.02em] text-[#f5f7ff] max-md:order-1 max-md:mt-6 max-md:max-w-[280px] max-md:text-[40px] max-md:leading-[1.15] md:mx-auto">
            {progress.titleEn}
          </h1>
          <p className="order-3 mt-3.5 text-base text-[#a5adc2] max-md:order-2 max-md:text-[#b5a4f8]">
            {progress.titleZh}
          </p>

          <OrbitMeetScene
            mode="meet"
            className="order-1 my-2 min-h-[320px] w-full flex-1 max-md:order-3 max-md:min-h-[300px] md:flex-none"
            onProgress={setProgress}
          />

          <div className="order-4 mt-4 flex flex-col gap-3.5 max-md:mt-auto md:flex-row md:items-center md:justify-center">
            <button
              type="button"
              disabled={!progress.ready}
              onClick={finish}
              className="inline-flex items-center justify-center rounded-full bg-[#b5a4f8] px-[26px] py-[15px] text-[15px] font-medium text-[#080b16] transition duration-200 active:scale-[0.97] disabled:cursor-default disabled:opacity-35 max-md:w-full"
            >
              查看 TA 的资料 →
            </button>
            <button
              type="button"
              onClick={finish}
              className="inline-flex items-center justify-center rounded-full border border-white/15 bg-transparent px-[26px] py-[15px] text-[15px] text-[#a5adc2] transition duration-200 hover:border-white/30 hover:text-[#f5f7ff] active:scale-[0.97] max-md:w-full"
            >
              稍后再看
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
