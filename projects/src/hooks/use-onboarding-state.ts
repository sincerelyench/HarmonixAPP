"use client";

import { useState, useCallback, useEffect } from "react";
import type {
  CognitiveCard,
  CognitiveDimension,
} from "@/components/cognitive-tags";
import type { Message } from "@/components/message-list";

export type Step = "welcome" | "info" | "chat" | "summary";

export interface UserProfile {
  id?: string;
  nickname: string;
  age: number;
  gender: "female" | "male" | "other";
  /** 当前常住城市。合拍时按同城优先。 */
  city: string;
}

export interface OnboardingState {
  step: Step;
  profile: UserProfile | null;
  messages: Message[];
  cognitiveCards: CognitiveCard[];
  summaryProfile: unknown | null;
  sessionId: string | null;
}

const STORAGE_KEY_PREFIX = "hp:onboarding-state-v1";

const DEFAULT_STATE: OnboardingState = {
  step: "welcome",
  profile: null,
  messages: [],
  cognitiveCards: [],
  summaryProfile: null,
  sessionId: null,
};

function getStorageKey(userId?: string): string {
  return userId ? `${STORAGE_KEY_PREFIX}:${userId}` : STORAGE_KEY_PREFIX;
}

function readStoredState(userId?: string): OnboardingState {
  if (typeof window === "undefined" || !userId) return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as OnboardingState;
    if (parsed && typeof parsed === "object" && parsed.step) {
      return {
        step: parsed.step,
        profile: parsed.profile ?? null,
        messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        cognitiveCards: Array.isArray(parsed.cognitiveCards) ? parsed.cognitiveCards : [],
        summaryProfile: parsed.summaryProfile ?? null,
        sessionId: typeof parsed.sessionId === "string" ? parsed.sessionId : null,
      };
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_STATE;
}

export function useOnboardingState(userId?: string) {
  // Sync read on the client so the first paint is Welcome, not an endless loader.
  const [state, setState] = useState<OnboardingState>(() => readStoredState(userId));
  const [hydrated, setHydrated] = useState(() => typeof window !== "undefined" && Boolean(userId));
  const storageKey = getStorageKey(userId);

  // userId 晚到 / 切换时再读一次。不要在读完之后再把 state 清成 welcome，
  // 否则已保存的资料和对话会被下一次渲染抹掉。
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!userId) {
      setHydrated(false);
      return;
    }
    setState(readStoredState(userId));
    setHydrated(true);
  }, [storageKey, userId]);

  // 安全兜底：3 秒后如果仍未 hydration（极端竞态），强制标记为已 hydrated
  useEffect(() => {
    if (hydrated) return;
    const t = setTimeout(() => {
      setHydrated((h) => h || true);
    }, 3000);
    return () => clearTimeout(t);
  }, [hydrated]);

  // 同步到 localStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state, hydrated, storageKey]);

  const setStep = useCallback((step: Step) => {
    setState((s) => ({ ...s, step }));
  }, []);

  const setProfile = useCallback((profile: UserProfile) => {
    setState((s) => ({ ...s, profile }));
  }, []);

  const setMessages = useCallback((messages: Message[]) => {
    setState((s) => ({ ...s, messages }));
  }, []);

  const setSessionId = useCallback((sessionId: string | null) => {
    setState((s) => ({ ...s, sessionId }));
  }, []);

  const replaceState = useCallback((next: OnboardingState) => {
    setState(next);
  }, []);

  const appendMessage = useCallback((m: Message) => {
    setState((s) => ({ ...s, messages: [...s.messages, m] }));
  }, []);

  const updateLastMessage = useCallback(
    (id: string, patch: Partial<Message>) => {
      setState((s) => ({
        ...s,
        messages: s.messages.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      }));
    },
    []
  );

  const setCognitiveCards = useCallback((cards: CognitiveCard[]) => {
    setState((s) => ({ ...s, cognitiveCards: cards }));
  }, []);

  const upsertCognitiveCard = useCallback((card: CognitiveCard) => {
    setState((s) => {
      const others = s.cognitiveCards.filter((c) => c.dimension !== card.dimension);
      const existing = s.cognitiveCards.find((c) => c.dimension === card.dimension);
      if (existing) {
        // 合并 tags
        const mergedTags = Array.from(new Set([...existing.tags, ...card.tags])).slice(
          0,
          12
        );
        const merged: CognitiveCard = {
          ...existing,
          tags: mergedTags,
          detail: card.detail ?? existing.detail,
          title: card.title ?? existing.title,
        };
        return { ...s, cognitiveCards: [...others, merged] };
      }
      return { ...s, cognitiveCards: [...s.cognitiveCards, card] };
    });
  }, []);

  const dismissCognitive = useCallback((dim: CognitiveDimension) => {
    setState((s) => ({
      ...s,
      cognitiveCards: s.cognitiveCards.filter((c) => c.dimension !== dim),
    }));
  }, []);

  const setSummaryProfile = useCallback((p: unknown) => {
    setState((s) => ({ ...s, summaryProfile: p }));
  }, []);

  const reset = useCallback(() => {
    setState({
      step: "welcome",
      profile: null,
      messages: [],
      cognitiveCards: [],
      summaryProfile: null,
      sessionId: null,
    });
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  }, [storageKey]);

  return {
    state,
    hydrated,
    setStep,
    setProfile,
    setMessages,
    setSessionId,
    replaceState,
    appendMessage,
    updateLastMessage,
    setCognitiveCards,
    upsertCognitiveCard,
    dismissCognitive,
    setSummaryProfile,
    reset,
  };
}

// 用于生成稳定 ID
export function makeId(prefix = "m"): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
