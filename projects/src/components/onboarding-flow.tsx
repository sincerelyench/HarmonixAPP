"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useOnboardingState, makeId, type UserProfile } from "@/hooks/use-onboarding-state";
import { useAuth } from "@/lib/auth-context";
import { apiPath } from "@/lib/base-path";
import { hasCompletedOnboarding } from "@/lib/onboarding-status";
import type { Message } from "@/components/message-list";
import { WelcomeStep } from "@/components/steps/welcome-step";
import { BasicInfoStep } from "@/components/steps/basic-info-step";
import { ChatStep } from "@/components/steps/chat-step";
import { SummaryStep, type SummaryProfile } from "@/components/steps/summary-step";
import type { CognitiveCard } from "@/components/cognitive-tags";

export function OnboardingFlow() {
  const router = useRouter();
  const { user, isLoading: authLoading, refreshSession } = useAuth();
  const {
    state,
    hydrated,
    setStep,
    setProfile,
    setMessages,
    setSessionId,
    setCognitiveCards,
    setSummaryProfile,
    replaceState,
    reset,
  } = useOnboardingState(user?.id);

  const [transitioning, setTransitioning] = useState(false);
  const serverCompleted = hasCompletedOnboarding(user);
  const sessionIdRef = useRef<string | null>(state.sessionId);
  const profileRef = useRef(state.profile);
  const cardsRef = useRef(state.cognitiveCards);
  const reviewingSummaryRef = useRef(false);
  const restoredRef = useRef(false);
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  sessionIdRef.current = state.sessionId;
  profileRef.current = state.profile;
  cardsRef.current = state.cognitiveCards;

  const rememberSessionId = useCallback(
    (id: string | null | undefined) => {
      if (!id || id === sessionIdRef.current) return;
      sessionIdRef.current = id;
      setSessionId(id);
    },
    [setSessionId],
  );

  const postSession = useCallback(
    async (body: Record<string, unknown>) => {
      const res = await fetch(apiPath("/api/onboarding/save"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { id?: string };
      rememberSessionId(data.id);
      return data.id ?? null;
    },
    [rememberSessionId],
  );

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
      profileRef.current = profile;
      try {
        const existingId = sessionIdRef.current;
        await postSession({
          action: existingId ? "update" : "create",
          id: existingId ?? undefined,
          profile,
          messages: state.messages,
          cognitiveCards: state.cognitiveCards,
        });
      } catch {
        // 失败不阻塞，本地 state 仍在
      }
      setTimeout(() => {
        setStep("chat");
        setTransitioning(false);
      }, 250);
    },
    [postSession, setProfile, setStep, state.cognitiveCards, state.messages]
  );

  const handleInfoBack = useCallback(() => {
    setStep("welcome");
  }, [setStep]);

  const handleChatBack = useCallback(() => {
    setStep("info");
  }, [setStep]);

  const handleChatUpdate = useCallback(
    (messages: Message[], cards: CognitiveCard[]) => {
      setMessages(messages);
      setCognitiveCards(cards);
      cardsRef.current = cards;
      if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
      persistTimerRef.current = setTimeout(() => {
        const profile = profileRef.current;
        if (!profile?.nickname) return;
        const settled = messages.filter(
          (m) => !m.streaming && m.content.trim() && m.content !== "正在聆听…",
        );
        if (settled.length === 0) return;
        const existingId = sessionIdRef.current;
        void postSession({
          action: existingId ? "update" : "create",
          id: existingId ?? undefined,
          profile,
          messages: settled,
          cognitiveCards: cards,
        }).catch(() => {
          // 本地 transcript 已写入 state；下次进入再补写
        });
      }, 800);
    },
    [postSession, setCognitiveCards, setMessages],
  );

  const handleChatFinish = useCallback(
    async (summary: unknown, messages: Message[]) => {
      setTransitioning(true);
      reviewingSummaryRef.current = true;
      if (persistTimerRef.current) {
        clearTimeout(persistTimerRef.current);
        persistTimerRef.current = null;
      }
      setMessages(messages);
      setSummaryProfile(summary);
      const profile = profileRef.current;
      try {
        if (profile?.nickname) {
          const existingId = sessionIdRef.current;
          await postSession({
            action: "finish",
            id: existingId ?? undefined,
            profile,
            messages,
            cognitiveCards: cardsRef.current,
            summary,
          });
          await refreshSession();
        }
      } catch {
        // 本地 summary 保留，不要因为保存失败把用户打回欢迎页
      }
      setTimeout(() => {
        setStep("summary");
        setTransitioning(false);
      }, 300);
    },
    [postSession, refreshSession, setMessages, setSummaryProfile, setStep],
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

  // 服务端已经有画像时，不要再把用户丢回填表。正在看本次总结时留在总结页。
  // 「重新体验引导」带 ?redo=1，允许从欢迎页重走，不删库里的旧画像。
  useEffect(() => {
    if (!hydrated || authLoading || reviewingSummaryRef.current) return;
    if (typeof window === "undefined") return;
    const redo = new URLSearchParams(window.location.search).get("redo") === "1";
    if (redo) return;
    if (serverCompleted) {
      router.replace("/ai");
    }
  }, [hydrated, authLoading, serverCompleted, state.step, router]);

  // 本地没有进度时，从该用户最近一条会话把资料和对话捞回来。
  useEffect(() => {
    if (!hydrated || authLoading || !user || serverCompleted || restoredRef.current) return;
    if (state.profile || state.messages.length > 0 || state.summaryProfile) return;
    restoredRef.current = true;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(apiPath("/api/onboarding/save?latest=1"), {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          session?: {
            id?: string;
            nickname?: string | null;
            age?: number | null;
            gender?: string | null;
            status?: string;
            messages?: Array<{ role?: string; content?: string }>;
            cognitive_cards?: CognitiveCard[];
            profile?: unknown;
          } | null;
        };
        const session = data.session;
        if (!session || cancelled) return;
        const gender =
          (["female", "male", "other"] as const).find((g) => g === session.gender) ?? null;
        const sessionProfile =
          session.profile && typeof session.profile === "object"
            ? (session.profile as { city?: unknown })
            : null;
        const city = typeof sessionProfile?.city === "string" ? sessionProfile.city : "";
        const profile =
          session.nickname && gender && session.age
            ? {
                nickname: session.nickname,
                age: Number(session.age),
                gender,
                city,
              }
            : null;
        const messages: Message[] = Array.isArray(session.messages)
          ? session.messages
              .filter((m) => (m.role === "user" || m.role === "assistant") && m.content)
              .map((m) => ({
                id: makeId(m.role === "assistant" ? "a" : "u"),
                role: m.role as "user" | "assistant",
                content: String(m.content),
                timestamp: Date.now(),
              }))
          : [];
        const summary =
          session.profile && typeof session.profile === "object" ? session.profile : null;
        const step =
          session.status === "completed" && summary
            ? "summary"
            : messages.length > 0 && profile
              ? "chat"
              : profile
                ? "info"
                : "welcome";
        if (step === "welcome") return;
        replaceState({
          step,
          profile,
          messages,
          cognitiveCards: Array.isArray(session.cognitive_cards) ? session.cognitive_cards : [],
          summaryProfile: step === "summary" ? summary : null,
          sessionId: session.id ?? null,
        });
      } catch {
        // 保持欢迎页
      }
    })();
    return () => {
      cancelled = true;
      restoredRef.current = false;
    };
  }, [
    hydrated,
    authLoading,
    user,
    serverCompleted,
    state.profile,
    state.messages.length,
    state.summaryProfile,
    replaceState,
  ]);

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

  const redoRequested =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("redo") === "1";
  // 画像已经在库里时，不要先画出本地缓存里的旧对话再跳去陪伴页。
  if (
    hydrated &&
    !authLoading &&
    serverCompleted &&
    !redoRequested &&
    !reviewingSummaryRef.current
  ) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-[#0E0B1A]">
        <Loader2 className="h-5 w-5 animate-spin text-[#F5C9A8]" />
        <p className="text-sm text-[#9C95A8]">正在打开你的档案…</p>
      </div>
    );
  }

  const step = hydrated ? state.step : "welcome";

  // Parent (home-client) is fixed visualViewport height + overflow-hidden.
  // Every step must fill that shell with h-full/min-h-0; welcome/info scroll
  // inside their own panes so CTAs are not clipped below the fold.
  const shellClass =
    "flex h-full min-h-0 max-h-full flex-col overflow-hidden";

  return (
    <div className={`relative bg-[#0E0B1A] ${shellClass}`}>
      <div
        className={`${shellClass} transition-opacity duration-300 ${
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
