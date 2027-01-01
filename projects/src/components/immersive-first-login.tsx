"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Lock, Send, Sparkles } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { resolveGenderTheme } from "@/lib/gender-theme";
import { ensureGuestSession } from "@/lib/guest-client";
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
import { captureGlobalFocus } from "@/lib/global-focus";
import {
  ARCHIVE_FIRST_ENTRIES,
  ARCHIVE_FIRST_OTHER_SEND,
  type ArchiveFirstEntryId,
} from "@/lib/ai-tab";
import { DIRECT_ONBOARD_QUESTIONS } from "@/lib/direct-onboard-questions";
import {
  resolveArchiveChatStyle,
  writeStoredArchiveChatStyle,
} from "@/lib/archive-chat-style";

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
  fields?: Array<{ field_key?: string; status?: string }>;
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
  activeTopicId: ArchiveFirstEntryId | null;
  messages: ChatMessage[];
  nextQuestion: NextQuestion | null;
  counts: CoverageCounts | null;
  directIndex: number;
}

function isOnboardTopicId(value: unknown): value is ArchiveFirstEntryId {
  return (
    value === "crush" ||
    value === "past" ||
    value === "future" ||
    value === "understood"
  );
}

const ONBOARDING_STYLES: Array<{
  id: OnboardingStyle;
  label: string;
  description: string;
}> = [
  {
    id: "flexible",
    label: "柔和",
    description: "自然聊天",
  },
  {
    id: "direct",
    label: "高效",
    description: "逐项问答",
  },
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


const DIRECT_SETTLED_STATUSES = new Set([
  "confirmed",
  "skipped",
  "not_applicable",
]);

const DIRECT_COMPLETE_MESSAGE =
  "这 8 个方面已经聊完了。有想补充或修改的随时告诉我，或者先到这里进入 VIA。";

function firstOpenDirectIndex(
  fields: Array<{ field_key?: string; status?: string }> | undefined,
): number {
  if (!fields || fields.length === 0) return 0;
  const statusByKey = new Map(
    fields.map((field) => [field.field_key ?? "", field.status ?? "unknown"]),
  );
  const index = DIRECT_ONBOARD_QUESTIONS.findIndex((item) =>
    item.fieldKeys.some(
      (key) => !DIRECT_SETTLED_STATUSES.has(statusByKey.get(key) ?? "unknown"),
    ),
  );
  return index === -1 ? DIRECT_ONBOARD_QUESTIONS.length : index;
}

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
      activeTopicId: isOnboardTopicId(parsed.activeTopicId)
        ? parsed.activeTopicId
        : null,
      messages,
      nextQuestion: parsed.nextQuestion ?? null,
      counts: parsed.counts ?? null,
      directIndex:
        typeof parsed.directIndex === "number" && parsed.directIndex >= 0
          ? parsed.directIndex
          : 0,
    };
  } catch {
    return null;
  }
}

type ViaTheme = "light" | "dark";

function readStoredViaTheme(): ViaTheme | null {
  if (typeof window === "undefined") return null;
  try {
    const attr =
      document.documentElement.getAttribute("data-theme") ||
      document.documentElement.getAttribute("data-color-scheme") ||
      "";
    const stored =
      attr ||
      window.localStorage.getItem("theme") ||
      window.localStorage.getItem("ha2_theme") ||
      "";
    const value = stored.trim().toLowerCase();
    if (value === "light" || value === "dark") return value;
  } catch {
    /* ignore */
  }
  return null;
}

function resolveViaTheme(): ViaTheme {
  const stored = readStoredViaTheme();
  if (stored) return stored;
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  return "light";
}

/** 跟随现有主题设置，无设置时跟随系统。 */
function useViaTheme(): ViaTheme {
  const [theme, setTheme] = useState<ViaTheme>("light");
  useEffect(() => {
    const sync = () => setTheme(resolveViaTheme());
    sync();
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener?.("change", sync);
    window.addEventListener("storage", sync);
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-color-scheme", "class"],
    });
    return () => {
      mq.removeEventListener?.("change", sync);
      window.removeEventListener("storage", sync);
      observer.disconnect();
    };
  }, []);
  return theme;
}

const VIA_LOGO_SMALL: Record<ViaTheme, string> = {
  light: "/via/via-light-small.png",
  dark: "/via/via-dark-small.png",
};

const VIA_TRACK_PATH =
  "M700 620 C700 312 497 172 408 172 C183 161 219 393 420 526 C505 582 602 620 700 620";

/** 中央蝴蝶 Logo + 光点交汇动效（仅播放一次，不阻塞操作）。 */
function ViaButterfly({ theme }: { theme: ViaTheme }) {
  const trackRef = useRef<SVGPathElement | null>(null);
  const lightsRef = useRef<SVGGElement | null>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const track = trackRef.current;
    const lights = lightsRef.current;
    if (!track || !lights) return;
    const len = track.getTotalLength();
    const dot = (x: number, y: number, r: number, color: string, a: number) =>
      `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${a}"/>`;

    const draw = (t: number) => {
      const dark = themeRef.current === "dark";
      let svg = "";
      const u = Math.min(1, t / 1.95);
      const v = u + 0.105 * Math.sin(Math.PI * u);
      const a = Math.min(1, t * 6, Math.max(0, (2.04 - t) * 9));
      if (a > 0) {
        for (const k of [1, -1]) {
          const color =
            k > 0
              ? dark
                ? "#78ffeb"
                : "#008f87"
              : dark
                ? "#c2aeff"
                : "#7156e4";
          for (let i = 18; i >= 0; i -= 1) {
            const p = track.getPointAtLength(Math.max(0, v - i * 0.004) * len);
            const x = 700 + k * (p.x - 700);
            const y = 620 + k * (p.y - 620);
            if (i > 0) {
              svg += dot(x, y, 28 - i, color, a * (1 - i / 19) * 0.28);
            } else {
              svg += dot(x, y, 130, color, a * 0.09);
              svg += dot(x, y, 85, color, a * 0.22);
              svg += dot(x, y, 53, color, a);
              svg += dot(x, y, 28, "#fff", a * 0.9);
            }
          }
        }
      }
      const b = Math.min(
        1,
        Math.max(0, (t - 1.82) * 8),
        Math.max(0, (3.22 - t) / 0.88),
      );
      const r = 1 + 0.32 * Math.exp(-((t - 2.08) ** 2) / 0.025);
      const gold = dark ? "#ffd480" : "#df9c24";
      if (b > 0) {
        for (let i = 12; i > 0; i -= 1) {
          svg += dot(700, 620, i * 18 * r, gold, b * 0.058);
        }
        svg += dot(700, 620, 62 * r, gold, b);
        svg += dot(700, 620, 34 * r, "#fff6cf", b);
      }
      lights.innerHTML = svg;
    };

    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      draw(t);
      if (t < 3.3) {
        frame = requestAnimationFrame(tick);
      } else {
        lights.innerHTML = "";
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      lights.innerHTML = "";
    };
  }, []);

  return (
    <span className="relative inline-block shrink-0" style={{ width: 39 }}>
      <img
        src={withBasePath(VIA_LOGO_SMALL[theme])}
        alt=""
        draggable={false}
        className="block h-auto w-[39px] select-none"
        style={{ mixBlendMode: theme === "dark" ? "lighten" : "multiply" }}
      />
      <svg
        aria-hidden
        preserveAspectRatio="none"
        className="pointer-events-none absolute left-0 top-0 h-full w-full overflow-visible"
        viewBox="0 0 1362 1155"
        fill="none"
      >
        <path ref={trackRef} d={VIA_TRACK_PATH} fill="none" stroke="none" />
        <g ref={lightsRef} pointerEvents="none" />
      </svg>
    </span>
  );
}

export function ImmersiveFirstLogin() {
  const { user, isLoading, refreshSession } = useAuth();
  const profileGender =
    user?.profile && typeof user.profile.gender === "string"
      ? (user.profile.gender as string)
      : null;
  // 首页主题按登记性别切换：男生 → Spotify 绿；女生/未登记 → 现有紫色。
  const genderThemeClass =
    resolveGenderTheme(user?.gender || profileGender) === "spotify"
      ? "ha2-theme-spotify"
      : "ha2-theme-violet";
  const viaTheme = useViaTheme();
  const viaThemeClass = cn(
    "ha2-via-theme",
    viaTheme === "dark" ? "ha2-via-dark" : "ha2-via-light",
  );
  const viewport = useVisualViewportLock();
  const [phase, setPhase] = useState<"boot" | "intro" | "chat">("boot");
  const [style, setStyle] = useState<OnboardingStyle>("flexible");
  const [startingDirect, setStartingDirect] = useState(false);
  const [entryKey, setEntryKey] = useState<string | null>(null);
  const [activeTopicId, setActiveTopicId] = useState<ArchiveFirstEntryId | null>(
    null,
  );
  const topics = ONBOARD_TOPICS;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [nextQuestion, setNextQuestion] = useState<NextQuestion | null>(null);
  const [counts, setCounts] = useState<CoverageCounts | null>(null);
  const [directIndex, setDirectIndex] = useState(0);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState("");
  const sessionIdRef = useRef<string>("");
  const nextQuestionRef = useRef<NextQuestion | null>(null);
  const directIndexRef = useRef(0);
  const messagesRef = useRef<ChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const bootedRef = useRef(false);
  const redoRef = useRef(false);

  nextQuestionRef.current = nextQuestion;
  directIndexRef.current = directIndex;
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
          activeTopicId:
            next.activeTopicId !== undefined
              ? next.activeTopicId
              : activeTopicId,
          messages: next.messages ?? messagesRef.current,
          nextQuestion:
            next.nextQuestion !== undefined ? next.nextQuestion : nextQuestionRef.current,
          counts: next.counts !== undefined ? next.counts : counts,
          directIndex:
            next.directIndex !== undefined ? next.directIndex : directIndex,
        };
        window.localStorage.setItem(key, JSON.stringify(payload));
      } catch {
        /* ignore quota */
      }
    },
    [activeTopicId, counts, directIndex, entryKey, phase, style],
  );

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      // Pre-registration visitors start a guest session and continue onboarding.
      let cancelled = false;
      void ensureGuestSession().then((guest) => {
        if (cancelled) return;
        if (guest) void refreshSession();
        else window.location.replace(withBasePath("/login"));
      });
      return () => {
        cancelled = true;
      };
    }
    if (bootedRef.current) return;
    bootedRef.current = true;

    const redo = new URLSearchParams(window.location.search).get("redo") === "1";
    redoRef.current = redo;
    // 首页对所有人开放：已完成引导的用户也先看到 VIA 首页，再进入自我发现对话。
    const completed = hasCompletedImmersiveOnboarding(user);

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

    const saved = completed ? null : readSavedState(user.id);
    if (saved) {
      setPhase("chat");
      setStyle(saved.style);
      setEntryKey(saved.entryKey);
      setActiveTopicId(saved.activeTopicId);
      setMessages(saved.messages);
      setNextQuestion(saved.nextQuestion);
      setCounts(saved.counts);
      setDirectIndex(saved.directIndex);
    } else {
      setPhase("intro");
      // 首次默认柔和，有历史选择则保留。
      setStyle(
        resolveArchiveChatStyle({
          userId: user.id,
          profileStyle: user.profile?.onboarding_v11_style,
        }),
      );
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
  }, [isLoading, user, refreshSession]);

  useEffect(() => {
    if (phase === "intro") return;
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length, sending, phase]);

  useEffect(() => {
    if (!user || phase === "boot") return;
    persist({
      userId: user.id,
      phase,
      style,
      messages,
      entryKey,
      nextQuestion,
      counts,
      directIndex,
    });
  }, [user, phase, style, messages, entryKey, nextQuestion, counts, directIndex, persist]);

  const buildTopicNextQuestion = (topic: OnboardTopic): NextQuestion => ({
    field_key: topic.target_fields[0] ?? null,
    question: topic.opening_question,
    entry_key: null,
    entry_followup_strategy: topic.followup_strategy,
    is_confirmation: false,
    alternatives: [],
    complete: false,
  });

  const buildDirectQuestion = (index: number): NextQuestion | null => {
    const item = DIRECT_ONBOARD_QUESTIONS[index];
    if (!item) return null;
    return {
      field_key: item.fieldKeys[0] ?? null,
      question: item.question,
      entry_key: null,
      entry_followup_strategy: null,
      is_confirmation: false,
      alternatives: [],
      complete: false,
    };
  };

  const fetchFirstOpenDirectIndex = async (): Promise<number> => {
    try {
      const res = await fetch(
        apiPath(
          `/api/profile-fields?session_id=${encodeURIComponent(sessionIdRef.current)}`,
        ),
        { credentials: "include", cache: "no-store" },
      );
      if (res.ok) {
        const matrix = (await res.json()) as CoverageMatrix;
        if (matrix.counts) setCounts(matrix.counts);
        return firstOpenDirectIndex(matrix.fields);
      }
    } catch {
      // 网络失败时从第一题开始，不阻塞高效模式。
    }
    return 0;
  };

  const appendAssistantMessage = (content: string) => {
    setMessages((prev) => {
      const last = prev[prev.length - 1];
      if (last?.role === "assistant" && last.content === content) return prev;
      return [...prev, { role: "assistant", content }];
    });
  };

  const startChat = (topic: OnboardTopic | null) => {
    setError("");
    setStyle("flexible");
    if (user?.id) writeStoredArchiveChatStyle(user.id, "flexible");
    setPhase("chat");
    setActiveTopicId(topic?.id ?? null);
    if (topic) {
      setEntryKey(null);
      setMessages([{ role: "assistant", content: topic.opening_question }]);
      setNextQuestion(buildTopicNextQuestion(topic));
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

  const switchTopic = (topic: OnboardTopic | null) => {
    if (sending) return;
    setError("");
    setActiveTopicId(topic?.id ?? null);
    if (topic) {
      if (style === "direct") {
        // 高效模式按 8 个维度的清单顺序推进，不接受心动/审美等话题芯片跳转。
        return;
      }
      setEntryKey(null);
      appendAssistantMessage(topic.opening_question);
      setNextQuestion(buildTopicNextQuestion(topic));
    } else {
      setEntryKey(null);
      if (style === "direct") {
        const nextIndex =
          (directIndexRef.current + 1) % DIRECT_ONBOARD_QUESTIONS.length;
        const next = buildDirectQuestion(nextIndex);
        if (next) {
          setDirectIndex(nextIndex);
          appendAssistantMessage(next.question);
          setNextQuestion(next);
        }
      } else {
        appendAssistantMessage(
          "当然，你想从哪里聊都可以。我先听你说，不会急着追问条件。",
        );
        setNextQuestion(null);
      }
    }
  };

  const changeStyle = async (next: OnboardingStyle) => {
    if (sending || startingDirect || next === style) return;
    setError("");
    setStyle(next);
    if (user?.id) writeStoredArchiveChatStyle(user.id, next);
    void fetch(apiPath("/api/profile"), {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile: { onboarding_v11_style: next } }),
    }).catch(() => undefined);
    if (next !== "direct") return;
    // 高效模式切到 8 个维度的直问清单，不受柔和话题范围限制，已答内容不重复问。
    setEntryKey(null);
    setActiveTopicId(null);
    setStartingDirect(true);
    const index = await fetchFirstOpenDirectIndex();
    setStartingDirect(false);
    const first = buildDirectQuestion(index);
    setDirectIndex(index);
    appendAssistantMessage(first?.question ?? DIRECT_COMPLETE_MESSAGE);
    setNextQuestion(first);
  };

  const restart = () => {
    if (sending || finishing || startingDirect) return;
    if (!user) return;
    const confirmed = window.confirm(
      "重新开始会清空这轮对话，重新选择话题或方式。要继续吗？",
    );
    if (!confirmed) return;
    const keys = storageKeys(user.id);
    const nextSession = `onboard-${user.id}-${Date.now()}`;
    try {
      window.localStorage.removeItem(keys.state);
      window.localStorage.setItem(keys.session, nextSession);
    } catch {
      /* ignore */
    }
    sessionIdRef.current = nextSession;
    setError("");
    setInput("");
    setStyle("flexible");
    setEntryKey(null);
    setActiveTopicId(null);
    setMessages([]);
    setNextQuestion(null);
    setCounts(null);
    setDirectIndex(0);
    setPhase("intro");
  };

  const startDirectChat = async () => {
    if (startingDirect) return;
    setError("");
    setStyle("direct");
    if (user?.id) writeStoredArchiveChatStyle(user.id, "direct");
    setEntryKey(null);
    setActiveTopicId(null);
    setStartingDirect(true);
    const index = await fetchFirstOpenDirectIndex();
    setStartingDirect(false);
    const firstQuestion = buildDirectQuestion(index);
    setPhase("chat");
    setDirectIndex(index);
    if (firstQuestion) {
      setNextQuestion(firstQuestion);
      setMessages([{ role: "assistant", content: firstQuestion.question }]);
    } else {
      setNextQuestion(null);
      setMessages([{ role: "assistant", content: DIRECT_COMPLETE_MESSAGE }]);
    }
  };

  const enterArchiveChat = async () => {
    if (finishing) return;
    setFinishing(true);
    if (user?.id) writeStoredArchiveChatStyle(user.id, style);
    try {
      await fetch(apiPath("/api/profile"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: { onboarding_v11_style: style } }),
      });
    } catch {
      /* 本地已记住交流方式，不阻塞进入 */
    }
    window.location.replace(withBasePath("/ai?mode=archive"));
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
    if (user?.id) {
      void captureGlobalFocus({ userId: user.id, text, mode: "onboarding" });
    }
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
      let directReply: string | null = null;
      if (style === "direct") {
        if (data.safety_flag) {
          directReply = data.assistant_message;
        } else {
          const nextIndex = directIndexRef.current + 1;
          const next = buildDirectQuestion(nextIndex);
          if (next) {
            setDirectIndex(nextIndex);
            setNextQuestion(next);
            setActiveTopicId(null);
            directReply = next.question;
          } else {
            setDirectIndex(DIRECT_ONBOARD_QUESTIONS.length);
            setNextQuestion(null);
            directReply = DIRECT_COMPLETE_MESSAGE;
          }
        }
      }
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            directReply ?? (data.assistant_message || "我在听，继续说就好。"),
        },
      ]);
      if (style !== "direct" && data.next_question) {
        setNextQuestion(data.next_question);
      }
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

  const syncOnboardingToArchive = async () => {
    const clean = messagesRef.current.filter(
      (m) => m.content.trim().length > 0,
    );
    if (clean.length === 0) return;
    try {
      const existingRes = await fetch(apiPath("/api/ai/history"), {
        credentials: "include",
        cache: "no-store",
      });
      if (existingRes.ok) {
        const data = (await existingRes.json()) as {
          threads?: { archive?: ChatMessage[] };
        };
        const existing = Array.isArray(data.threads?.archive)
          ? data.threads!.archive!
          : [];
        if (existing.some((m) => m.role === "user" && m.content.trim())) {
          // 主 bot 已有真实对话时不覆盖；避免 redo 重放冲掉后续聊天。
          return;
        }
      }
      await fetch(apiPath("/api/ai/history"), {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ threads: { archive: clean } }),
      });
    } catch {
      // 同步失败不阻塞进入主 bot
    }
  };

  const finish = async (mode: "chat" | "skipped") => {
    if (!user || finishing) return;
    setFinishing(true);
    try {
      await syncOnboardingToArchive();
    } catch {
      /* ignore */
    }
    const recordEntryKey = activeTopicId
      ? TOPIC_ENTRY_CONFIG[activeTopicId].entryKey
      : entryKey;
    try {
      await fetch(apiPath("/api/onboarding/complete"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entry_key: recordEntryKey, mode, style }),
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
    window.location.replace(withBasePath("/ai?mode=archive"));
  };

  if (phase === "boot" || isLoading) {
    return (
      <div
        className={cn(
          "flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--via-bg)]",
          viaThemeClass,
        )}
      >
        <div className="h-10 w-10 animate-pulse rounded-full bg-[var(--via-avatar-bg)]" />
        <p className="text-sm text-[var(--via-sub)]">正在准备…</p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden",
        phase === "intro"
          ? cn("bg-[var(--via-bg)]", viaThemeClass)
          : cn("bg-ha2-bg", genderThemeClass),
      )}
      style={{
        ...visualViewportShellStyle(viewport),
        ["--ha2-safe-top" as string]: `${viewport.safeTop}px`,
        ["--ha2-safe-bottom" as string]: `${viewport.safeBottom}px`,
        ["--ha2-keyboard-inset" as string]: `${viewport.keyboardInset}px`,
      }}
      data-ha2-keyboard={viewport.keyboardOpen ? "open" : "closed"}
    >
      <div className="relative mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col overflow-hidden">
        {phase === "intro" ? (
          <div className="hp-no-scrollbar hp-scroll-touch min-h-0 flex-1 overflow-y-auto">
            <div className="flex min-h-full flex-col">
              <header
                className="flex shrink-0 items-center gap-2 px-[14px]"
                style={{
                  paddingTop:
                    "calc(13px + var(--ha2-safe-top, env(safe-area-inset-top, 0px)))",
                }}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--via-avatar-bg)]">
                  <img
                    src={withBasePath(VIA_LOGO_SMALL[viaTheme])}
                    alt=""
                    draggable={false}
                    className="block h-auto w-[21px] select-none"
                    style={{
                      mixBlendMode: viaTheme === "dark" ? "lighten" : "multiply",
                    }}
                  />
                </span>
                <div className="flex min-w-0 flex-col justify-center">
                  <h1 className="truncate text-[12px] leading-4 font-normal text-[var(--via-title)]">
                    自我发现
                  </h1>
                  <p className="truncate text-[10px] leading-[14px] text-[var(--via-sub)]">
                    你的自我发现同伴
                  </p>
                </div>
              </header>

              <div className="flex flex-1 flex-col items-center justify-center px-[22px] pb-[8px] text-center">
                <div
                  className="flex items-center justify-center gap-[11px]"
                  style={{ transform: "translateX(-2.75px)" }}
                >
                  <ViaButterfly theme={viaTheme} />
                  <span
                    className="font-normal text-[var(--via-wordmark)]"
                    style={{
                      fontSize: 14,
                      lineHeight: 1,
                      letterSpacing: 5,
                      paddingLeft: 5,
                    }}
                  >
                    VIA
                  </span>
                </div>
                <p
                  className="mt-[25px] font-normal text-[var(--via-copy)]"
                  style={{ fontSize: 16, lineHeight: "28px" }}
                >
                  在通往彼此的路上，
                  <br />
                  我们想先慢慢了解你。
                </p>
              </div>

              <div
                className="shrink-0 px-[22px]"
                style={{
                  paddingBottom:
                    "calc(59px + var(--ha2-safe-bottom, env(safe-area-inset-bottom, 0px)))",
                }}
              >
                <p className="mb-4 text-center text-[11px] leading-4 font-normal text-[var(--via-hint)]">
                  选择 AI 的交流方式
                </p>
                <div className="grid grid-cols-2 gap-[9px]">
                  {ONBOARDING_STYLES.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setStyle(option.id)}
                      aria-pressed={style === option.id}
                      className={cn(
                        "relative h-[58px] rounded-[14px] text-center transition",
                        style === option.id
                          ? "border-[0.8px] border-[var(--via-sel-border)] bg-[var(--via-sel-bg)]"
                          : "border-[0.7px] border-[var(--via-unsel-border)] bg-[var(--via-unsel-bg)]",
                      )}
                    >
                      <span className="block text-center text-[13px] leading-[17px] font-normal text-[var(--via-card-title)]">
                        {option.label}
                      </span>
                      <span className="mt-[2px] block text-center text-[11px] leading-[15px] text-[var(--via-card-desc)]">
                        {option.description}
                      </span>
                      {style === option.id ? (
                        <svg
                          aria-hidden
                          className="pointer-events-none absolute top-[11px] right-[13px] overflow-visible"
                          width="11"
                          height="8"
                          viewBox="-0.75 -0.75 10.5 7.5"
                          fill="none"
                        >
                          <path
                            d="M0 3l3 3 6-6"
                            stroke="var(--via-check)"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      ) : null}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (user && !redoRef.current && hasCompletedImmersiveOnboarding(user)) {
                      // 已完成引导的用户：从 VIA 首页选择方式后直接进入自我发现对话。
                      void enterArchiveChat();
                      return;
                    }
                    if (style === "flexible") {
                      // 柔和对话从推荐话题自然聊起，不再在首页展示话题选择。
                      const defaultTopic =
                        topics.find((topic) => topic.is_default) ?? topics[0] ?? null;
                      startChat(defaultTopic);
                      return;
                    }
                    void startDirectChat();
                  }}
                  disabled={startingDirect || finishing}
                  className="mt-[17px] flex h-[44px] w-full items-center justify-center gap-[9px] rounded-[22px] bg-[var(--via-btn-bg)] text-[14px] leading-none font-normal text-[var(--via-btn-fg)] transition active:opacity-85 disabled:opacity-50"
                >
                  <span>
                    {startingDirect
                      ? "正在准备…"
                      : style === "flexible"
                        ? "开始柔和"
                        : "开始高效"}
                  </span>
                  <svg aria-hidden width="15" height="12" viewBox="0 0 15 12" fill="none">
                    <path
                      d="M1 6h13m-5-5 5 5-5 5"
                      stroke="var(--via-btn-fg)"
                      strokeWidth="1.2"
                    />
                  </svg>
                </button>

                <div className="mt-[18px] flex items-center justify-center gap-[6px]">
                  <svg
                    aria-hidden
                    width="8"
                    height="10"
                    viewBox="0 0 8 10"
                    fill="none"
                    className="overflow-visible"
                  >
                    <path
                      d="M1 4v-3a3 3 0 0 1 6 0v3 M0 4h8v6h-8z"
                      stroke="var(--via-lock)"
                      strokeWidth="1.2"
                    />
                  </svg>
                  <span className="text-[10px] leading-[14px] text-[var(--via-privacy)]">
                    仅你可见
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
              <div className="absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-ha2-accent/10 blur-3xl" />
            </div>

            <header
              className="relative z-10 flex shrink-0 items-center justify-between px-5 pb-3"
              style={{
                paddingTop:
                  "calc(0.9rem + var(--ha2-safe-top, env(safe-area-inset-top, 0px)))",
              }}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ha2-accent/15 text-ha2-accent">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h1 className="truncate text-sm font-medium text-ha2-text">自我发现</h1>
                  <p className="truncate text-[11px] text-ha2-muted">
                    {style === "direct"
                      ? DIRECT_ONBOARD_QUESTIONS[directIndex]?.group
                        ? `高效 · ${DIRECT_ONBOARD_QUESTIONS[directIndex].group}`
                        : "高效"
                      : "你的自我发现同伴"}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 rounded-full border border-ha2-line bg-ha2-surface p-0.5">
                {ONBOARDING_STYLES.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => void changeStyle(option.id)}
                    disabled={sending || startingDirect}
                    aria-pressed={style === option.id}
                    title={option.description}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[11px] transition disabled:opacity-40",
                      style === option.id
                        ? "bg-ha2-accent text-ha2-ink"
                        : "text-ha2-muted hover:text-ha2-text",
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </header>

            <div className="relative z-10 flex min-h-0 flex-1 flex-col">
            {learnedCount > 0 && (
              <div className="ha2-keyboard-collapse mx-5 mb-2 flex shrink-0 items-center gap-3">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-ha2-surface">
                  <div
                    className="h-full rounded-full bg-ha2-accent transition-all duration-700"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <span className="shrink-0 text-[10px] text-ha2-muted">
                  已记录 {learnedCount} 个片段
                </span>
              </div>
            )}

            {style !== "direct" ? (
            <div className="ha2-archive-topic-chips flex shrink-0 gap-2 overflow-x-auto px-5 pb-2 hp-no-scrollbar">
              {topics.map((topic) => (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => switchTopic(topic)}
                  disabled={sending}
                  aria-pressed={activeTopicId === topic.id}
                  className={cn(
                    "shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] transition disabled:opacity-40",
                    activeTopicId === topic.id
                      ? "border-ha2-accent/60 bg-ha2-accent/15 text-ha2-accent"
                      : "border-ha2-line bg-ha2-surface text-ha2-muted hover:border-ha2-line-hover hover:text-ha2-text",
                  )}
                >
                  {topic.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => switchTopic(null)}
                disabled={sending}
                aria-pressed={activeTopicId === null}
                className={cn(
                  "shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] transition disabled:opacity-40",
                  activeTopicId === null
                    ? "border-ha2-accent/60 bg-ha2-accent/15 text-ha2-accent"
                    : "border-dashed border-ha2-line-mid text-ha2-muted hover:border-ha2-line-strong hover:text-ha2-text",
                )}
              >
                {ARCHIVE_FIRST_OTHER_SEND}
              </button>
            </div>
            ) : null}

            <div
              ref={scrollRef}
              className="ha2-chat-transcript min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-3 hp-no-scrollbar hp-scroll-touch"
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
                    <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ha2-accent/15 text-ha2-accent ring-1 ring-ha2-accent/25">
                      <Sparkles className="h-3.5 w-3.5" />
                    </span>
                  )}
                  <div
                    className={cn(
                      "hp-rise-in max-w-[82%] whitespace-pre-wrap text-[13px] leading-6",
                      message.role === "user"
                        ? "rounded-2xl rounded-br-md bg-ha2-accent px-4 py-2.5 text-ha2-ink"
                        : "rounded-2xl rounded-tl-md border border-ha2-line bg-ha2-surface px-4 py-3 text-ha2-text",
                    )}
                  >
                    {message.content}
                  </div>
                </div>
              ))}

              {sending && (
                <div className="flex justify-start gap-2.5">
                  <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ha2-accent/15 text-ha2-accent ring-1 ring-ha2-accent/25">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-md border border-ha2-line bg-ha2-surface px-4 py-3">
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className="h-1.5 w-1.5 rounded-full bg-ha2-accent/80"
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
              <p className="mx-5 mb-1 shrink-0 text-[11px] text-ha2-error">{error}</p>
            )}

            <div
              className="shrink-0 px-4 pt-1"
              style={{
                paddingBottom:
                  "calc(0.75rem + max(0px, var(--ha2-safe-bottom, env(safe-area-inset-bottom, 0px)) - var(--ha2-keyboard-inset, 0px)))",
              }}
            >
              <div className="flex items-end gap-2 rounded-2xl border border-ha2-line bg-ha2-surface p-2">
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
                  className="max-h-28 min-h-[40px] min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-[13px] leading-5 text-ha2-text outline-none placeholder:text-ha2-muted/50"
                />
                <button
                  type="button"
                  onClick={() => void sendMessage()}
                  disabled={sending || !input.trim()}
                  aria-label="发送"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ha2-accent text-ha2-ink transition disabled:opacity-35"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
              <div className="ha2-keyboard-collapse mt-2 flex items-center justify-between gap-2 px-1">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void finish("chat")}
                    disabled={finishing}
                    className="text-[11px] text-ha2-accent transition hover:opacity-80 disabled:opacity-50"
                  >
                    先到这里，进入 VIA →
                  </button>
                  <button
                    type="button"
                    onClick={restart}
                    disabled={sending || finishing || startingDirect}
                    className="text-[11px] text-ha2-muted transition hover:text-ha2-text disabled:opacity-40"
                  >
                    重新开始
                  </button>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-ha2-muted/70">
                  <Lock className="h-2.5 w-2.5" />
                  仅你可见
                </span>
              </div>
              {user?.isGuest ? (
                <p className="ha2-keyboard-collapse mt-1 text-center text-[10px] text-ha2-muted/80">
                  体验模式 ·{" "}
                  <Link href="/register" className="text-ha2-accent hover:underline">
                    注册保存记录
                  </Link>
                </p>
              ) : null}
            </div>
          </div>
          </>
        )}
      </div>
    </div>
  );
}
