"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Lock, Send, Sparkles, X } from "lucide-react";
import { AIAura } from "@/components/aura";
import { useAuth } from "@/lib/auth-context";
import { apiPath, withBasePath } from "@/lib/base-path";
import {
  IMMERSIVE_ONBOARDING_DONE_KEY,
  hasCompletedImmersiveOnboarding,
} from "@/lib/onboarding-status";
import {
  useVisualViewportLock,
  visualViewportShellStyle,
} from "@/hooks/use-visual-viewport-lock";
import { cn } from "@/lib/utils";
import {
  ARCHIVE_FIRST_ENTRIES,
  ARCHIVE_FIRST_OTHER_SEND,
  ARCHIVE_FIRST_SKIP_SEND,
  ARCHIVE_OPENING_FRAME,
  type ArchiveFirstEntryId,
} from "@/lib/ai-tab";

interface OnboardTopic {
  id: ArchiveFirstEntryId;
  entry_key: string;
  label: string;
  opening_question: string;
  followup_strategy: string;
  target_fields: string[];
  is_default: boolean;
}

interface NextQuestion {
  field_key: string | null;
  question: string;
  entry_key: string | null;
  entry_followup_strategy?: string | null;
  is_confirmation: boolean;
  alternatives: string[];
  complete: boolean;
}

interface CoverageCounts {
  unknown: number;
  candidate: number;
  confirmed: number;
  disputed: number;
  skipped: number;
  not_applicable: number;
}

interface CoverageMatrix {
  counts: CoverageCounts;
  next_question: NextQuestion | null;
}

interface TurnResponse {
  assistant_message: string;
  next_action: string;
  safety_flag?: boolean;
  coverage_counts: CoverageCounts;
  next_question: NextQuestion | null;
  applied: boolean;
  validation_error: string | null;
  error?: string;
}

interface ChatMessage {
  role: "assistant" | "user";
  content: string;
}

type OnboardingStyle = "flexible" | "direct";

interface SavedState {
  phase: "intro" | "chat";
  style: OnboardingStyle;
  entryKey: string | null;
  messages: ChatMessage[];
  nextQuestion: NextQuestion | null;
  counts: CoverageCounts | null;
}

const ONBOARDING_STYLES: Array<{
  id: OnboardingStyle;
  label: string;
  description: string;
}> = [
  {
    id: "flexible",
    label: "灵活聊聊",
    description: "从你愿意聊的话题开始，像朋友一样自然展开",
  },
  {
    id: "direct",
    label: "直接问答",
    description: "按档案清单一项一项直接提问，快速获取信息",
  },
];

const INTRO_LINES = [
  ARCHIVE_OPENING_FRAME,
  "没有标准答案，也不用一次说完。敏感问题随时可以跳过；你的内容默认只用于建档，是否用于匹配由你决定。",
];

const TOPIC_ENTRY_CONFIG: Record<
  ArchiveFirstEntryId,
  { entryKey: string; targetFields: string[]; followupStrategy: string }
> = {
  crush: {
    entryKey: "movie_role",
    targetFields: ["self_description"],
    followupStrategy:
      "围绕吸引你的外形、做事方式或对待别人的方式追问：有没有具体场景？你希望这种特质如何体现在日常生活里？",
  },
  past: {
    entryKey: "relationship",
    targetFields: ["preferred_dynamics"],
    followupStrategy:
      "追问你希望当时自己或对方有何不同、类似情况再发生会如何处理；若用户没有恋爱经历，可改问曾经心动或错过的经历，也可跳过。",
  },
  future: {
    entryKey: "life",
    targetFields: ["weekend_routine"],
    followupStrategy:
      "追问你更喜欢两个人一起安排活动还是各自做喜欢的事、理想周末不同时希望如何协调。",
  },
  understood: {
    entryKey: "relationship",
    targetFields: ["preferred_dynamics"],
    followupStrategy:
      "追问那件事为什么重要、你通常会主动告诉别人自己需要什么吗。",
  },
};

const ONBOARD_TOPICS: OnboardTopic[] = ARCHIVE_FIRST_ENTRIES.map((entry) => {
  const config = TOPIC_ENTRY_CONFIG[entry.id];
  return {
    id: entry.id,
    entry_key: config.entryKey,
    label: entry.label,
    opening_question: entry.ask,
    followup_strategy: config.followupStrategy,
    target_fields: config.targetFields,
    is_default: entry.id === "crush",
  };
});

function makeId(prefix: string): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return `${prefix}-${crypto.randomUUID()}`;
    }
  } catch {
    /* ignore */
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function storageKeys(userId: string) {
  return {
    session: `ha2_immersive_onboard_session_v1:${userId}`,
    state: `ha2_immersive_onboard_state_v1:${userId}`,
  };
}

function readSavedState(userId: string): SavedState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKeys(userId).state);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedState>;
    if (!Array.isArray(parsed.messages)) return null;
    const messages = parsed.messages.filter(
      (m): m is ChatMessage =>
        !!m &&
        (m.role === "assistant" || m.role === "user") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0,
    );
    if (messages.length === 0) return null;
    const style: OnboardingStyle =
      parsed.style === "direct" ? "direct" : "flexible";
    return {
      phase: parsed.phase === "chat" ? "chat" : "intro",
      style,
      entryKey: typeof parsed.entryKey === "string" ? parsed.entryKey : null,
      messages,
      nextQuestion: parsed.nextQuestion ?? null,
      counts: parsed.counts ?? null,
    };
  } catch {
    return null;
  }
}

export function ImmersiveFirstLogin() {
  const { user, isLoading, refreshSession } = useAuth();
  const viewport = useVisualViewportLock();
  const [phase, setPhase] = useState<"boot" | "intro" | "chat">("boot");
  const [style, setStyle] = useState<OnboardingStyle>("flexible");
  const [startingDirect, setStartingDirect] = useState(false);
  const [entryKey, setEntryKey] = useState<string | null>(null);
  const topics = ONBOARD_TOPICS;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [nextQuestion, setNextQuestion] = useState<NextQuestion | null>(null);
  const [counts, setCounts] = useState<CoverageCounts | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState("");
  const sessionIdRef = useRef<string>("");
  const nextQuestionRef = useRef<NextQuestion | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const bootedRef = useRef(false);
  const redoRef = useRef(false);

  nextQuestionRef.current = nextQuestion;
  messagesRef.current = messages;

  const learnedCount = useMemo(() => {
    if (!counts) return 0;
    return (counts.confirmed ?? 0) + (counts.candidate ?? 0);
  }, [counts]);

  const progress = Math.min(100, Math.max(learnedCount > 0 ? 8 : 0, learnedCount * 10));

  const persist = useCallback(
    (next: Partial<SavedState> & { userId: string }) => {
      if (typeof window === "undefined") return;
      try {
        const key = storageKeys(next.userId).state;
        const payload: SavedState = {
          phase: next.phase ?? (phase === "chat" ? "chat" : "intro"),
          style: next.style ?? style,
          entryKey: next.entryKey ?? entryKey,
          messages: next.messages ?? messagesRef.current,
          nextQuestion:
            next.nextQuestion !== undefined ? next.nextQuestion : nextQuestionRef.current,
          counts: next.counts !== undefined ? next.counts : counts,
        };
        window.localStorage.setItem(key, JSON.stringify(payload));
      } catch {
        /* ignore quota */
      }
    },
    [counts, entryKey, phase, style],
  );

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      window.location.replace(withBasePath("/login"));
      return;
    }
    if (bootedRef.current) return;
    bootedRef.current = true;

    const redo = new URLSearchParams(window.location.search).get("redo") === "1";
    redoRef.current = redo;
    if (!redo && hasCompletedImmersiveOnboarding(user)) {
      window.location.replace(withBasePath("/ai"));
      return;
    }

    const keys = storageKeys(user.id);
    let sid = "";
    try {
      sid = window.localStorage.getItem(keys.session) || "";
      if (!sid) {
        sid = `onboard-${user.id}-${Date.now()}`;
        window.localStorage.setItem(keys.session, sid);
      }
    } catch {
      sid = `onboard-${user.id}-${Date.now()}`;
    }
    sessionIdRef.current = sid;

    const saved = readSavedState(user.id);
    if (saved) {
      setPhase("chat");
      setStyle(saved.style);
      setEntryKey(saved.entryKey);
      setMessages(saved.messages);
      setNextQuestion(saved.nextQuestion);
      setCounts(saved.counts);
    } else {
      setPhase("intro");
      setMessages([]);
    }

    let cancelled = false;
    void (async () => {
      try {
        const matrixRes = await fetch(
          apiPath(`/api/profile-fields?session_id=${encodeURIComponent(sid)}`),
          {
            credentials: "include",
            cache: "no-store",
          },
        );
        if (cancelled) return;
        if (matrixRes.ok) {
          const matrix = (await matrixRes.json()) as CoverageMatrix;
          if (cancelled) return;
          setCounts(matrix.counts ?? null);
          if (!saved) {
            setNextQuestion(matrix.next_question ?? null);
          }
        }
      } catch {
        // 网络失败时保留本地欢迎语与默认话题，不阻塞进入。
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoading, user]);

  useEffect(() => {
    if (phase === "intro") return;
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length, sending, phase]);

  useEffect(() => {
    if (!user || phase === "boot") return;
    persist({ userId: user.id, phase, style, messages, entryKey, nextQuestion, counts });
  }, [user, phase, style, messages, entryKey, nextQuestion, counts, persist]);

  const startChat = (topic: OnboardTopic | null) => {
    setError("");
    setStyle("flexible");
    setPhase("chat");
    if (topic) {
      setEntryKey(topic.entry_key);
      setMessages([{ role: "assistant", content: topic.opening_question }]);
      setNextQuestion({
        field_key: topic.target_fields[0] ?? null,
        question: topic.opening_question,
        entry_key: topic.entry_key,
        entry_followup_strategy: topic.followup_strategy,
        is_confirmation: false,
        alternatives: [],
        complete: false,
      });
    } else {
      setEntryKey(null);
      setMessages([
        {
          role: "assistant",
          content: "当然，你想从哪里聊都可以。我先听你说，不会急着追问条件。",
        },
      ]);
      setNextQuestion(null);
    }
  };

  const startDirectChat = async () => {
    if (startingDirect) return;
    setError("");
    setStyle("direct");
    setEntryKey(null);
    setStartingDirect(true);
    let firstQuestion: NextQuestion | null = null;
    try {
      const res = await fetch(
        apiPath(`/api/profile-fields?session_id=${encodeURIComponent(sessionIdRef.current)}`),
        { credentials: "include", cache: "no-store" },
      );
      if (res.ok) {
        const matrix = (await res.json()) as CoverageMatrix;
        if (matrix.counts) setCounts(matrix.counts);
        firstQuestion = matrix.next_question ?? null;
      }
    } catch {
      // 网络失败时回退到启动时获取的问题，不阻塞进入直接问答。
    } finally {
      setStartingDirect(false);
    }
    if (!firstQuestion && nextQuestionRef.current?.entry_key == null) {
      firstQuestion = nextQuestionRef.current;
    }
    setPhase("chat");
    if (firstQuestion) {
      setNextQuestion(firstQuestion);
      setMessages([{ role: "assistant", content: firstQuestion.question }]);
    } else {
      setNextQuestion(null);
      setMessages([
        {
          role: "assistant",
          content: "我们直接开始吧。你想先补充哪一项信息？",
        },
      ]);
    }
  };

  const sendMessage = async (
    textOverride?: string,
    opts?: { currentFieldKey?: string | null },
  ) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    const currentFieldKey =
      opts?.currentFieldKey !== undefined
        ? opts.currentFieldKey
        : nextQuestionRef.current?.field_key ?? null;
    const priorMessages = messagesRef.current.slice(-12).map((m) => ({
      role: m.role,
      content: m.content,
    }));
    setSending(true);
    setError("");
    if (textOverride === undefined) setInput("");
    const userMessage: ChatMessage = { role: "user", content: text };
    setMessages((prev) => [...prev, userMessage]);
    try {
      const res = await fetch(apiPath("/api/profile-fields/turn"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          session_id: sessionIdRef.current || undefined,
          entry_key: entryKey,
          current_field_key: currentFieldKey,
          recent_messages: priorMessages,
          turn_id: makeId("onboard-turn"),
        }),
      });
      const data = (await res.json()) as TurnResponse;
      if (!res.ok) {
        setError(data.error || "这一轮没有接上，请再试一次。");
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content:
              style === "direct"
                ? "刚才没有接好，我们再来一次。"
                : "刚才没有接好。你愿意再说一次吗？我在听。",
          },
        ]);
        return;
      }
      const directReply =
        style === "direct"
          ? data.safety_flag
            ? data.assistant_message
            : data.next_question?.question ||
              data.assistant_message ||
              "还有想补充或修改的吗？"
          : null;
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            directReply ?? (data.assistant_message || "我在听，继续说就好。"),
        },
      ]);
      if (data.next_question) setNextQuestion(data.next_question);
      if (data.coverage_counts) setCounts(data.coverage_counts);
    } catch {
      setError("网络有点不稳定，请稍后再试。");
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "网络刚才断了一下。你愿意再说一次吗？" },
      ]);
    } finally {
      setSending(false);
    }
  };

  const skipCurrent = () => {
    const fieldKey = nextQuestionRef.current?.field_key;
    if (!fieldKey) return;
    void sendMessage("这个问题我暂时不想回答，跳过吧", { currentFieldKey: fieldKey });
  };

  const finish = async (mode: "chat" | "skipped") => {
    if (!user || finishing) return;
    setFinishing(true);
    try {
      await fetch(apiPath("/api/onboarding/complete"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entry_key: entryKey, mode, style }),
      });
    } catch {
      // 引导完成状态有本地兜底，不阻塞进入主页
    }
    try {
      window.localStorage.setItem(`${IMMERSIVE_ONBOARDING_DONE_KEY}:${user.id}`, "1");
    } catch {
      /* ignore */
    }
    try {
      await refreshSession();
    } catch {
      /* ignore */
    }
    window.location.replace(withBasePath("/ai"));
  };

  if (phase === "boot" || isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#0E0B1A]">
        <div className="h-10 w-10 animate-pulse rounded-full bg-gradient-to-br from-[#F5C9A8]/60 to-[#9B7FE8]/40" />
        <p className="text-sm text-[#9C95A8]">正在准备认识你…</p>
      </div>
    );
  }

  return (
    <div
      className="flex flex-col overflow-hidden bg-gradient-to-b from-[#0E0B1A] via-[#15102A] to-[#1A1430]"
      style={{
        ...visualViewportShellStyle(viewport),
        ["--ha2-safe-top" as string]: `${viewport.safeTop}px`,
        ["--ha2-safe-bottom" as string]: `${viewport.safeBottom}px`,
        ["--ha2-keyboard-inset" as string]: `${viewport.keyboardInset}px`,
      }}
    >
      <div className="relative mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-[#9B7FE8]/20 blur-3xl" />
          <div className="absolute bottom-[-10%] right-[-25%] h-72 w-72 rounded-full bg-[#F5C9A8]/10 blur-3xl" />
          <div className="absolute left-[-20%] top-1/3 h-56 w-56 rounded-full bg-[#7DD3C0]/5 blur-3xl" />
        </div>

        <header
          className="relative z-10 flex shrink-0 items-center justify-between px-5 pb-3"
          style={{ paddingTop: "calc(0.9rem + var(--ha2-safe-top, env(safe-area-inset-top, 0px)))" }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#F5C9A8] to-[#9B7FE8] text-[#0E0B1A]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-medium text-[#F2EDE5]">婚恋档案</h1>
              <p className="truncate text-[11px] text-[#9C95A8]">
                {phase === "chat" && style === "direct"
                  ? "直接问答"
                  : "你的自我发现同伴"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void finish("skipped")}
            disabled={finishing}
            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11px] text-[#C9C2D6] transition hover:border-white/20 hover:text-[#F2EDE5] disabled:opacity-50"
          >
            <X className="h-3 w-3" />
            先逛逛
          </button>
        </header>

        {phase === "intro" ? (
          <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pb-8 pt-1 hp-no-scrollbar hp-scroll-touch">
            <div className="flex flex-1 flex-col items-center text-center">
              <AIAura size={132} state="idle" className="!mb-3 mt-1" />
              <h2 className="hp-rise-in font-serif text-[26px] leading-tight text-[#F5F7FF]">
                先认识你，再遇见对的人
              </h2>
              <p className="mt-2 text-xs tracking-[0.22em] text-[#F5C9A8]/80">
                合拍 AI · 婚恋档案
              </p>

              <div className="mt-6 w-full space-y-3 text-left">
                {INTRO_LINES.map((line, idx) => (
                  <div
                    key={idx}
                    className="hp-rise-in rounded-2xl rounded-tl-md border border-white/5 bg-white/[0.045] px-4 py-3 text-[13px] leading-6 text-[#EAE4F0] shadow-[0_12px_30px_rgba(0,0,0,0.16)]"
                    style={{ animationDelay: `${idx * 260}ms` }}
                  >
                    {line}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-7 shrink-0">
              <p className="mb-3 text-center text-xs text-[#9C95A8]">
                选择你喜欢的了解方式
              </p>
              <div className="grid grid-cols-2 gap-2">
                {ONBOARDING_STYLES.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setStyle(option.id)}
                    aria-pressed={style === option.id}
                    className={cn(
                      "rounded-2xl border px-3 py-2.5 text-left transition",
                      style === option.id
                        ? "border-[#F5C9A8]/55 bg-[#F5C9A8]/10"
                        : "border-white/10 bg-white/[0.03] hover:border-white/25",
                    )}
                  >
                    <span
                      className={cn(
                        "block text-xs font-medium",
                        style === option.id ? "text-[#F5C9A8]" : "text-[#F2EDE5]",
                      )}
                    >
                      {option.label}
                    </span>
                    <span className="mt-1 block text-[10px] leading-4 text-[#9C95A8]">
                      {option.description}
                    </span>
                  </button>
                ))}
              </div>

              {style === "flexible" ? (
                <>
                  <p className="mb-3 mt-5 text-center text-xs text-[#9C95A8]">
                    从你愿意聊的地方开始
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {topics.map((topic) => (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => startChat(topic)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs transition",
                      topic.is_default
                        ? "border-[#F5C9A8]/45 bg-[#F5C9A8]/10 text-[#F5C9A8] hover:border-[#F5C9A8]/70"
                        : "border-white/10 bg-white/[0.04] text-[#F2EDE5] hover:border-[#F5C9A8]/45 hover:bg-[#F5C9A8]/10",
                    )}
                  >
                    {topic.label}
                    {topic.is_default && (
                      <span className="rounded-full bg-[#F5C9A8]/20 px-1.5 py-0.5 text-[10px] text-[#F5C9A8]">
                        推荐
                      </span>
                    )}
                  </button>
                ))}
                    <button
                      type="button"
                      onClick={() => startChat(null)}
                      className="rounded-full border border-dashed border-white/15 px-3.5 py-2 text-xs text-[#C9C2D6] transition hover:border-white/30 hover:text-[#F2EDE5]"
                    >
                      {ARCHIVE_FIRST_OTHER_SEND}
                    </button>
                    <button
                      type="button"
                      onClick={() => void finish("skipped")}
                      disabled={finishing}
                      className="rounded-full border border-white/10 px-3.5 py-2 text-xs text-[#9C95A8] transition hover:border-white/20 hover:text-[#F2EDE5] disabled:opacity-50"
                    >
                      {ARCHIVE_FIRST_SKIP_SEND}
                    </button>
                  </div>
                </>
              ) : (
                <div className="mt-5 rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-4 text-center">
                  <p className="text-[11px] leading-5 text-[#9C95A8]">
                    直接问答会从基础信息开始逐项询问，也可以随时跳过不想回答的问题。
                  </p>
                  <button
                    type="button"
                    onClick={() => void startDirectChat()}
                    disabled={startingDirect || finishing}
                    className="mt-3 w-full rounded-xl bg-gradient-to-r from-[#F5C9A8] to-[#9B7FE8] px-4 py-2.5 text-xs font-medium text-[#0E0B1A] transition disabled:opacity-50"
                  >
                    {startingDirect ? "正在准备…" : "开始直接问答"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void finish("skipped")}
                    disabled={finishing}
                    className="mt-2 text-[11px] text-[#9C95A8] transition hover:text-[#F2EDE5] disabled:opacity-50"
                  >
                    {ARCHIVE_FIRST_SKIP_SEND}
                  </button>
                </div>
              )}
              <p className="mt-4 text-center text-[11px] leading-5 text-[#7E778F]">
                任何问题都可以跳过。你的内容默认只用于建档与自我理解，是否用于匹配由你决定。
              </p>
            </div>
          </div>
        ) : (
          <div className="relative z-10 flex min-h-0 flex-1 flex-col">
            {learnedCount > 0 && (
              <div className="mx-5 mb-2 flex shrink-0 items-center gap-3">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#F5C9A8] to-[#9B7FE8] transition-all duration-700"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <span className="shrink-0 text-[10px] text-[#9C95A8]">
                  已记录 {learnedCount} 个片段
                </span>
              </div>
            )}

            <div
              ref={scrollRef}
              className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-3 hp-no-scrollbar hp-scroll-touch"
            >
              {messages.map((message, idx) => (
                <div
                  key={`${message.role}-${idx}`}
                  className={cn(
                    "flex gap-2.5",
                    message.role === "user" ? "justify-end" : "justify-start",
                  )}
                >
                  {message.role === "assistant" && (
                    <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#F5C9A8]/90 to-[#9B7FE8]/80 text-[#0E0B1A]">
                      <Sparkles className="h-3.5 w-3.5" />
                    </span>
                  )}
                  <div
                    className={cn(
                      "hp-rise-in max-w-[82%] whitespace-pre-wrap text-[13px] leading-6",
                      message.role === "user"
                        ? "rounded-2xl rounded-br-md bg-gradient-to-br from-[#F5C9A8] to-[#E7B18B] px-4 py-2.5 text-[#201524] shadow-[0_8px_24px_rgba(245,201,168,0.18)]"
                        : "rounded-2xl rounded-tl-md border border-white/5 bg-white/[0.055] px-4 py-3 text-[#EAE4F0]",
                    )}
                  >
                    {message.content}
                  </div>
                </div>
              ))}

              {sending && (
                <div className="flex justify-start gap-2.5">
                  <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#F5C9A8]/90 to-[#9B7FE8]/80 text-[#0E0B1A]">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-md border border-white/5 bg-white/[0.055] px-4 py-3">
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className="h-1.5 w-1.5 rounded-full bg-[#F5C9A8]/80"
                        style={{
                          animation: "hp-breathe 1.2s ease-in-out infinite",
                          animationDelay: `${i * 0.18}s`,
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {error && (
              <p className="mx-5 mb-1 shrink-0 text-[11px] text-amber-300">{error}</p>
            )}

            {nextQuestion?.field_key && !sending && messages.length > 0 && (
              <div className="flex shrink-0 flex-wrap gap-2 px-5 pb-2">
                <button
                  type="button"
                  onClick={skipCurrent}
                  className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11px] text-[#9C95A8] transition hover:border-white/20 hover:text-[#F2EDE5]"
                >
                  {ARCHIVE_FIRST_SKIP_SEND}
                </button>
              </div>
            )}

            <div
              className="shrink-0 px-4 pt-1"
              style={{
                paddingBottom:
                  "calc(0.75rem + max(0px, var(--ha2-safe-bottom, env(safe-area-inset-bottom, 0px)) - var(--ha2-keyboard-inset, 0px)))",
              }}
            >
              <div className="flex items-end gap-2 rounded-2xl border border-white/10 bg-white/[0.055] p-2 backdrop-blur-xl">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void sendMessage();
                    }
                  }}
                  rows={1}
                  placeholder={
                    style === "direct"
                      ? "直接输入你的回答…"
                      : "说说你的经历、想法，或者一个具体场景…"
                  }
                  className="max-h-28 min-h-[40px] min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-[13px] leading-5 text-[#F2EDE5] outline-none placeholder:text-[#6F6880]"
                />
                <button
                  type="button"
                  onClick={() => void sendMessage()}
                  disabled={sending || !input.trim()}
                  aria-label="发送"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F5C9A8] to-[#9B7FE8] text-[#0E0B1A] transition disabled:opacity-35"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-2 flex items-center justify-between px-1">
                <button
                  type="button"
                  onClick={() => void finish("chat")}
                  disabled={finishing}
                  className="text-[11px] text-[#F5C9A8]/80 transition hover:text-[#F5C9A8] disabled:opacity-50"
                >
                  先到这里，进入合拍 →
                </button>
                <span className="inline-flex items-center gap-1 text-[10px] text-[#6F6880]">
                  <Lock className="h-2.5 w-2.5" />
                  仅你可见
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
