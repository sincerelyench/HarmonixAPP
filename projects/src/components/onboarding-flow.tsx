"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useOnboardingState, type UserProfile } from "@/hooks/use-onboarding-state";
import { useAuth } from "@/lib/auth-context";
import { apiPath } from "@/lib/base-path";
import { hasCompletedOnboarding } from "@/lib/onboarding-status";
import { WelcomeStep } from "@/components/steps/welcome-step";
import { BasicInfoStep } from "@/components/steps/basic-info-step";
import { ChatStep } from "@/components/steps/chat-step";
import { SummaryStep, type SummaryProfile } from "@/components/steps/summary-step";
import type { CognitiveCard } from "@/components/cognitive-tags";

export function OnboardingFlow() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const {
    state,
    hydrated,
    setStep,
    setProfile,
    setCognitiveCards,
    setSummaryProfile,
    reset,
  } = useOnboardingState(user?.id);

  const [transitioning, setTransitioning] = useState(false);
  const serverCompleted = hasCompletedOnboarding(user);

  const handleSummaryConfirm = useCallback(() => {
    router.push("/ai");
  }, [router]);

  const handleWelcomeNext = useCallback(() => {
    setTransitioning(true);
    setTimeout(() => {
      setStep("info");
      setTransitioning(false);
    }, 250);
  }, [setStep]);

  const handleInfoNext = useCallback(
    async (profile: UserProfile) => {
      setTransitioning(true);
      setProfile(profile);
      // 创建服务端 session
      try {
        await fetch(apiPath("/api/onboarding/save"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "create",
            profile,
            messages: [],
            cognitiveCards: [],
          }),
        });
      } catch {
        // 失败不阻塞
      }
      setTimeout(() => {
        setStep("chat");
        setTransitioning(false);
      }, 250);
    },
    [setProfile, setStep]
  );

  const handleInfoBack = useCallback(() => {
    setStep("welcome");
  }, [setStep]);

  const handleChatBack = useCallback(() => {
    setStep("info");
  }, [setStep]);

  const handleChatUpdate = useCallback(
    (_messages: unknown[], cards: CognitiveCard[]) => {
      // 将 ChatStep 内部的认知卡片状态同步到 hook 用于持久化
      setCognitiveCards(cards);
    },
    [setCognitiveCards]
  );

  const handleChatFinish = useCallback(
    async (summary: unknown) => {
      setTransitioning(true);
      setSummaryProfile(summary);
      // 持久化
      try {
        await fetch(apiPath("/api/onboarding/save"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "finish",
            profile: state.profile,
            messages: state.messages,
            cognitiveCards: state.cognitiveCards,
            summary,
          }),
        });
      } catch {
        // 失败不阻塞
      }
      setTimeout(() => {
        setStep("summary");
        setTransitioning(false);
      }, 300);
    },
    [setSummaryProfile, setStep, state.profile, state.messages, state.cognitiveCards]
  );

  const handleRestart = useCallback(() => {
    if (typeof window !== "undefined" && !window.confirm("确定要重新开始吗？之前的对话会清空。")) {
      return;
    }
    reset();
  }, [reset]);

  // 页面隐藏时停止 AI 播放
  useEffect(() => {
    const handler = () => {
      document.querySelectorAll("audio").forEach((a) => a.pause());
    };
    document.addEventListener("visibilitychange", handler);
    return () => document.removeEventListener("visibilitychange", handler);
  }, []);

  // 初次加载时如果本地残留了 summary，但服务端用户并未真正完成引导，清掉本地残留
  useEffect(() => {
    if (!hydrated || authLoading) return;
    if (!serverCompleted && state.summaryProfile) {
      reset();
    }
  }, [hydrated, authLoading, serverCompleted, state.summaryProfile, reset]);

  // 只有服务端确认已完成引导，才允许自动跳转到 AI
  useEffect(() => {
    if (hydrated && serverCompleted && state.step !== "welcome" && state.summaryProfile) {
      // 确保 localStorage 已写入后再跳转
      const key = `hp:onboarding-state-v1:${user?.id}`;
      try {
        window.localStorage.setItem(key, JSON.stringify(state));
      } catch {
        // ignore
      }
      // 使用 setTimeout 确保写入完成
      const timer = setTimeout(() => {
        router.replace("/ai");
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [hydrated, serverCompleted, state.step, state.summaryProfile, router, user?.id, state]);

  // Only block when we truly have no user yet. Do not gate the welcome screen
  // on localStorage hydration — that produced a permanent dark empty frame.
  if ((authLoading && !user) || (!hydrated && !user)) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-[#0E0B1A]">
        <Loader2 className="h-5 w-5 animate-spin text-[#F5C9A8]" />
        <p className="text-sm text-[#9C95A8]">正在准备…</p>
      </div>
    );
  }

  // 如果已完成引导，显示加载（等待跳转）
  if (hydrated && serverCompleted && state.step !== "welcome" && state.summaryProfile) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-[#0E0B1A]">
        <Loader2 className="h-5 w-5 animate-spin text-[#F5C9A8]" />
        <p className="text-sm text-[#9C95A8]">正在进入…</p>
      </div>
    );
  }

  const step = hydrated ? state.step : "welcome";

  // Chat step must fill the parent viewport shell (home-client already sets
  // h-[100dvh]); nested 100dvh would ignore parent offset and clip the composer.
  // Other steps may grow with content (min-h).
  const shellHeight =
    step === "chat"
      ? "flex h-full min-h-0 max-h-full flex-col overflow-hidden"
      : "min-h-[100dvh]";

  return (
    <div className={`relative bg-[#0E0B1A] ${shellHeight}`}>
      <div
        className={`${shellHeight} transition-opacity duration-300 ${
          transitioning ? "opacity-0" : "opacity-100"
        }`}
      >
        {step === "welcome" && <WelcomeStep onNext={handleWelcomeNext} />}
        {step === "info" && (
          <BasicInfoStep
            initial={state.profile}
            onBack={handleInfoBack}
            onNext={handleInfoNext}
          />
        )}
        {step === "chat" && state.profile && (
          <ChatStep
            profile={state.profile}
            initialMessages={state.messages}
            initialCognitiveCards={state.cognitiveCards}
            onBack={handleChatBack}
            onUpdate={handleChatUpdate}
            onFinish={handleChatFinish}
          />
        )}
        {step === "summary" && state.profile && state.summaryProfile ? (
          <SummaryStep
            profile={state.profile}
            summary={state.summaryProfile as SummaryProfile}
            onRestart={handleRestart}
            onConfirm={handleSummaryConfirm}
          />
        ) : null}
      </div>
    </div>
  );
}
