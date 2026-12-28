"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Lock, Send, Sparkles } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { useAuth } from "@/lib/auth-context";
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
    description: "自然聊聊",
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


interface DirectOnboardQuestion {
  id: string;
  group: string;
  question: string;
  fieldKeys: string[];
}

const DIRECT_ONBOARD_QUESTIONS: DirectOnboardQuestion[] = [
  // 1. 个人背景
  {
    id: "bg-basic",
    group: "个人背景",
    question:
      "可以简单介绍一下你的个人情况吗？包括年龄、籍贯、学历、毕业院校、身高等。",
    fieldKeys: ["age", "origin", "education", "school", "height"],
  },
  {
    id: "bg-work",
    group: "个人背景",
    question:
      "你目前从事什么工作？工作性质、收入水平以及工作强度大概是怎样的？",
    fieldKeys: [
      "occupation",
      "industry",
      "work_type",
      "role",
      "personal_income",
      "workload",
    ],
  },
  {
    id: "bg-living",
    group: "个人背景",
    question:
      "你目前的居住情况和经济状况是怎样的？比如住房、车辆、经济独立程度等。",
    fieldKeys: [
      "city",
      "housing",
      "vehicle",
      "financial_independence",
      "financial_status",
      "assets_debt",
      "mortgage",
    ],
  },
  {
    id: "bg-plan",
    group: "个人背景",
    question:
      "未来3—5年，你在职业发展和定居城市方面有什么规划？",
    fieldKeys: ["career_plan", "settlement_city", "relocation_flexibility"],
  },
  // 2. 家庭环境
  {
    id: "family-basic",
    group: "家庭环境",
    question:
      "可以介绍一下你的家庭情况吗？比如父母的职业、家庭所在地、是否有兄弟姐妹等。",
    fieldKeys: ["parents_occupation", "family_location", "siblings"],
  },
  {
    id: "family-climate",
    group: "家庭环境",
    question:
      "你从小的家庭氛围是怎样的？父母之间以及你和父母之间的关系怎么样？",
    fieldKeys: [
      "family_climate",
      "parents_relationship",
      "parent_child_relationship",
    ],
  },
  {
    id: "family-expect",
    group: "家庭环境",
    question:
      "父母对你的婚恋有什么期待或要求？他们会在多大程度上参与你的择偶决定？",
    fieldKeys: ["parental_expectations", "parental_influence"],
  },
  {
    id: "family-boundary",
    group: "家庭环境",
    question:
      "你希望未来的小家庭和双方父母保持怎样的关系？比如居住安排、经济支持和生活边界。",
    fieldKeys: [
      "parent_living",
      "parent_support",
      "family_obligations",
      "family_boundaries",
    ],
  },
  // 3. 成长经历
  {
    id: "growth-events",
    group: "成长经历",
    question:
      "在你的成长过程中，有哪些经历对你的人生或者性格产生了比较大的影响？",
    fieldKeys: ["formative_events", "formative_impact"],
  },
  {
    id: "growth-self",
    group: "成长经历",
    question:
      "如果让你评价自己，你觉得自己是一个什么样的人？你的优势和不足分别是什么？",
    fieldKeys: ["self_description", "strengths", "weaknesses"],
  },
  {
    id: "growth-priorities",
    group: "成长经历",
    question: "在现阶段的人生中，你最看重的三件事情是什么？为什么？",
    fieldKeys: ["priorities", "priority_reasons"],
  },
  {
    id: "growth-ideal",
    group: "成长经历",
    question:
      "你理想中的人生状态是什么样的？你希望未来的伴侣如何参与其中？",
    fieldKeys: ["ideal_life", "partner_involvement"],
  },
  // 4. 情感经历
  {
    id: "past-count",
    group: "情感经历",
    question:
      "你过去有过几段比较正式的恋爱经历？分别持续了多长时间？",
    fieldKeys: ["relationship_count", "relationship_durations"],
  },
  {
    id: "past-breakup",
    group: "情感经历",
    question:
      "上一段感情结束的主要原因是什么？回过头看，你从这段关系中学到了什么？",
    fieldKeys: ["breakup_reason", "lessons_learned"],
  },
  {
    id: "past-single",
    group: "情感经历",
    question:
      "你目前单身多久了？你认为自己一直单身的主要原因是什么？",
    fieldKeys: ["single_duration", "single_reason"],
  },
  {
    id: "past-dynamics",
    group: "情感经历",
    question:
      "在过去的感情中，你最享受的相处状态是什么？最不能接受的又是什么？",
    fieldKeys: ["preferred_dynamics", "unacceptable_dynamics"],
  },
  // 5. 性格与沟通
  {
    id: "comm-initiative",
    group: "性格与沟通",
    question:
      "你觉得自己在亲密关系中是比较主动还是被动的？你通常会怎样表达喜欢和关心？",
    fieldKeys: ["initiative", "affection_style"],
  },
  {
    id: "comm-stress",
    group: "性格与沟通",
    question:
      "当你有负面情绪或者遇到压力时，你更希望伴侣陪伴、安慰你，还是给你独处的空间？",
    fieldKeys: ["stress_response", "support_preference"],
  },
  {
    id: "comm-conflict",
    group: "性格与沟通",
    question:
      "如果你和伴侣发生争执或意见不一致，你通常会怎么处理？可以举一个实际的例子吗？",
    fieldKeys: ["conflict_style", "conflict_example"],
  },
  {
    id: "comm-discomfort",
    group: "性格与沟通",
    question:
      "当伴侣的某些行为让你感到不舒服时，你会直接表达、暂时回避，还是倾向于自己消化？",
    fieldKeys: ["discomfort_expression", "avoidance_pattern"],
  },
  // 6. 生活方式
  {
    id: "life-routine",
    group: "生活方式",
    question:
      "你平时的工作日和周末一般是怎么度过的？有哪些长期坚持的兴趣爱好？",
    fieldKeys: ["weekday_routine", "weekend_routine", "hobbies"],
  },
  {
    id: "life-social",
    group: "生活方式",
    question:
      "你是一个比较喜欢社交的人，还是更享受独处？你希望伴侣与你保持怎样的相处频率？",
    fieldKeys: ["social_preference", "solitude", "togetherness_frequency"],
  },
  {
    id: "life-spending",
    group: "生活方式",
    question:
      "你的消费观和储蓄观是怎样的？平时比较愿意在哪些方面花钱？你认为家庭年收入是多少比较满意的。",
    fieldKeys: [
      "spending_values",
      "saving_values",
      "spending_priorities",
      "target_household_income",
    ],
  },
  {
    id: "life-boundary",
    group: "生活方式",
    question:
      "你有哪些比较固定的生活习惯或比较在意的生活边界？例如作息、卫生、烟酒、宠物等。",
    fieldKeys: [
      "sleep_schedule",
      "hygiene",
      "smoking",
      "drinking",
      "pets",
      "lifestyle_boundaries",
    ],
  },
  // 7. 婚恋规划
  {
    id: "plan-motivation",
    group: "婚恋规划",
    question:
      "你为什么选择在现阶段寻找伴侣？更多是希望谈恋爱，还是已经有比较明确的结婚计划？",
    fieldKeys: ["relationship_motivation", "marriage_intent", "marital_history"],
  },
  {
    id: "plan-timeline",
    group: "婚恋规划",
    question:
      "如果遇到合适的人，你希望在多长时间内确定关系、进入婚姻？",
    fieldKeys: ["relationship_timeline", "marriage_timeline"],
  },
  {
    id: "plan-children",
    group: "婚恋规划",
    question:
      "你对生育有什么想法？是否希望有孩子？对于未来的生育和育儿安排有什么期待？",
    fieldKeys: [
      "children_intent",
      "fertility_timeline",
      "parenting_plan",
      "existing_children",
    ],
  },
  {
    id: "plan-married",
    group: "婚恋规划",
    question:
      "你理想中的婚后生活是什么样的？对于家庭经济管理、家务分工、事业发展有什么想法？",
    fieldKeys: ["married_life", "household_finance", "chores", "dual_career"],
  },
  // 8. 伴侣期待
  {
    id: "partner-facts",
    group: "伴侣期待",
    question:
      "你希望未来的伴侣具备哪些客观条件？比如年龄、身高、学历、职业、收入、外形、家庭背景等。",
    fieldKeys: [
      "partner_age_preference",
      "partner_height_preference",
      "partner_education_preference",
      "partner_occupation_preference",
      "partner_income_preference",
      "partner_appearance_preference",
      "partner_family_background_preference",
    ],
  },
  {
    id: "partner-traits",
    group: "伴侣期待",
    question:
      "在性格、价值观和相处方式上，你最希望对方具备哪些特质？",
    fieldKeys: ["partner_traits", "partner_values", "partner_dynamics"],
  },
  {
    id: "partner-requirements",
    group: "伴侣期待",
    question:
      "在所有择偶条件中，哪些是必须满足的，哪些是可以适当放宽的？有哪些是你绝对不能接受的？",
    fieldKeys: ["hard_requirements", "flexible_preferences", "dealbreakers"],
  },
  {
    id: "partner-needs",
    group: "伴侣期待",
    question:
      "你希望伴侣能够满足你哪些情感需求？你认为自己又能够为伴侣和这段关系提供什么？",
    fieldKeys: ["emotional_needs", "relationship_contribution"],
  },
];

const TOPIC_DIRECT_QUESTION_ID: Record<ArchiveFirstEntryId, string> = {
  crush: "partner-traits",
  past: "past-dynamics",
  future: "growth-ideal",
  understood: "partner-needs",
};

const DIRECT_SETTLED_STATUSES = new Set([
  "confirmed",
  "skipped",
  "not_applicable",
]);

const DIRECT_COMPLETE_MESSAGE =
  "这 8 个方面已经聊完了。有想补充或修改的随时告诉我，或者先到这里进入合拍。";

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

export function ImmersiveFirstLogin() {
  const { user, isLoading, refreshSession } = useAuth();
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
      setActiveTopicId(saved.activeTopicId);
      setMessages(saved.messages);
      setNextQuestion(saved.nextQuestion);
      setCounts(saved.counts);
      setDirectIndex(saved.directIndex);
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
        // 高效模式按 8 大维度 32 题推进，话题芯片只用于跳到对应直接问题。
        setEntryKey(null);
        const targetId = TOPIC_DIRECT_QUESTION_ID[topic.id];
        const targetIndex = DIRECT_ONBOARD_QUESTIONS.findIndex(
          (item) => item.id === targetId,
        );
        const index = targetIndex >= 0 ? targetIndex : 0;
        const next = buildDirectQuestion(index);
        if (next) {
          setDirectIndex(index);
          appendAssistantMessage(next.question);
          setNextQuestion(next);
        }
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
    if (next !== "direct") return;
    // 高效模式切到 8 大维度 32 题清单，不受柔和话题范围限制，已答内容不重复问。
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
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#080b16]">
        <div className="h-10 w-10 animate-pulse rounded-full bg-[#B5A8F7]/50" />
        <p className="text-sm text-[#a5adc2]">正在准备…</p>
      </div>
    );
  }

  return (
    <div
      className="flex flex-col overflow-hidden bg-[#080b16]"
      style={{
        ...visualViewportShellStyle(viewport),
        ["--ha2-safe-top" as string]: `${viewport.safeTop}px`,
        ["--ha2-safe-bottom" as string]: `${viewport.safeBottom}px`,
        ["--ha2-keyboard-inset" as string]: `${viewport.keyboardInset}px`,
      }}
    >
      <div className="relative mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-[#B5A8F7]/10 blur-3xl" />
        </div>

        <header
          className="relative z-10 flex shrink-0 items-center justify-between px-5 pb-3"
          style={{ paddingTop: "calc(0.9rem + var(--ha2-safe-top, env(safe-area-inset-top, 0px)))" }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#B5A8F7]/15 text-[#B5A8F7]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-medium text-[#F5F7FF]">自我发现</h1>
              <p className="truncate text-[11px] text-[#a5adc2]">
                {phase === "chat" && style === "direct"
                  ? DIRECT_ONBOARD_QUESTIONS[directIndex]?.group
                    ? `高效 · ${DIRECT_ONBOARD_QUESTIONS[directIndex].group}`
                    : "高效"
                  : "你的自我发现同伴"}
              </p>
            </div>
          </div>
          {phase === "chat" ? (
            <div className="flex shrink-0 rounded-full border border-white/10 bg-white/5 p-0.5">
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
                      ? "bg-[#B5A8F7] text-[#080b16]"
                      : "text-[#a5adc2] hover:text-[#F5F7FF]",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          ) : null}
        </header>

        {phase === "intro" ? (
          <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pb-8 pt-1 hp-no-scrollbar hp-scroll-touch">
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <BrandMark className="mb-8" />
              <h2 className="hp-rise-in font-serif text-2xl font-medium tracking-wide text-[#F5F7FF]">
                先认识你
              </h2>
              <p className="hp-rise-in mt-3 max-w-[18rem] text-sm leading-6 text-[#a5adc2]">
                {ARCHIVE_OPENING_FRAME}
              </p>
            </div>

            <div className="mt-7 shrink-0">
              <p className="mb-2 text-center text-xs text-[#a5adc2]">
                选择 AI 的交流方式
              </p>
              <div className="grid grid-cols-2 gap-2">
                {ONBOARDING_STYLES.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setStyle(option.id)}
                    aria-pressed={style === option.id}
                    className={cn(
                      "rounded-xl border px-3 py-2.5 text-center transition",
                      style === option.id
                        ? "border-[#B5A8F7]/60 bg-[#B5A8F7]/10"
                        : "border-white/10 bg-white/5 hover:border-white/20",
                    )}
                  >
                    <span
                      className={cn(
                        "block text-xs font-medium",
                        style === option.id ? "text-[#B5A8F7]" : "text-[#F5F7FF]",
                      )}
                    >
                      {option.label}
                    </span>
                    <span className="mt-1 block text-[10px] leading-4 text-[#a5adc2]">
                      {option.description}
                    </span>
                  </button>
                ))}
              </div>

              {style === "flexible" ? (
                <>
                  <p className="mb-2 mt-4 text-center text-xs text-[#a5adc2]">
                    选个话题开始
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
                            ? "border-[#B5A8F7]/60 bg-[#B5A8F7]/10 text-[#B5A8F7] hover:border-[#B5A8F7]/80"
                            : "border-white/10 bg-white/5 text-[#F5F7FF] hover:border-[#B5A8F7]/40 hover:bg-[#B5A8F7]/10",
                        )}
                      >
                        {topic.label}
                        {topic.is_default && (
                          <span className="rounded-full bg-[#B5A8F7]/20 px-1.5 py-0.5 text-[10px] text-[#B5A8F7]">
                            推荐
                          </span>
                        )}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => startChat(null)}
                      className="rounded-full border border-dashed border-white/15 px-3.5 py-2 text-xs text-[#a5adc2] transition hover:border-white/30 hover:text-[#F5F7FF]"
                    >
                      {ARCHIVE_FIRST_OTHER_SEND}
                    </button>
                  </div>
                </>
              ) : (
                <div className="mt-4 text-center">
                  <button
                    type="button"
                    onClick={() => void startDirectChat()}
                    disabled={startingDirect || finishing}
                    className="w-full rounded-full bg-[#B5A8F7] py-3 text-sm font-medium text-[#080b16] transition hover:shadow-[0_4px_20px_rgba(181,168,247,0.35)] disabled:opacity-50"
                  >
                    {startingDirect ? "正在准备…" : "开始高效"}
                  </button>
                </div>
              )}
              <p className="mt-4 text-center text-[11px] text-[#a5adc2]/70">
                仅你可见
              </p>
              {user?.isGuest ? (
                <p className="mt-2 text-center text-[11px] text-[#a5adc2]">
                  体验模式 ·{" "}
                  <Link href="/register" className="text-[#B5A8F7] hover:underline">
                    注册后保存记录
                  </Link>
                </p>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="relative z-10 flex min-h-0 flex-1 flex-col">
            {learnedCount > 0 && (
              <div className="mx-5 mb-2 flex shrink-0 items-center gap-3">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-[#B5A8F7] transition-all duration-700"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <span className="shrink-0 text-[10px] text-[#a5adc2]">
                  已记录 {learnedCount} 个片段
                </span>
              </div>
            )}

            <div className="flex shrink-0 gap-2 overflow-x-auto px-5 pb-2 hp-no-scrollbar">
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
                      ? "border-[#B5A8F7]/60 bg-[#B5A8F7]/15 text-[#B5A8F7]"
                      : "border-white/10 bg-white/5 text-[#a5adc2] hover:border-white/20 hover:text-[#F5F7FF]",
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
                    ? "border-[#B5A8F7]/60 bg-[#B5A8F7]/15 text-[#B5A8F7]"
                    : "border-dashed border-white/15 text-[#a5adc2] hover:border-white/30 hover:text-[#F5F7FF]",
                )}
              >
                {ARCHIVE_FIRST_OTHER_SEND}
              </button>
            </div>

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
                    <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#B5A8F7]/15 text-[#B5A8F7] ring-1 ring-[#B5A8F7]/25">
                      <Sparkles className="h-3.5 w-3.5" />
                    </span>
                  )}
                  <div
                    className={cn(
                      "hp-rise-in max-w-[82%] whitespace-pre-wrap text-[13px] leading-6",
                      message.role === "user"
                        ? "rounded-2xl rounded-br-md bg-[#B5A8F7] px-4 py-2.5 text-[#080b16]"
                        : "rounded-2xl rounded-tl-md border border-white/10 bg-white/5 px-4 py-3 text-[#F5F7FF]",
                    )}
                  >
                    {message.content}
                  </div>
                </div>
              ))}

              {sending && (
                <div className="flex justify-start gap-2.5">
                  <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#B5A8F7]/15 text-[#B5A8F7] ring-1 ring-[#B5A8F7]/25">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-md border border-white/10 bg-white/5 px-4 py-3">
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className="h-1.5 w-1.5 rounded-full bg-[#B5A8F7]/80"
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
              <p className="mx-5 mb-1 shrink-0 text-[11px] text-[#f0a8a8]">{error}</p>
            )}

            <div
              className="shrink-0 px-4 pt-1"
              style={{
                paddingBottom:
                  "calc(0.75rem + max(0px, var(--ha2-safe-bottom, env(safe-area-inset-bottom, 0px)) - var(--ha2-keyboard-inset, 0px)))",
              }}
            >
              <div className="flex items-end gap-2 rounded-2xl border border-white/10 bg-white/5 p-2">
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
                  className="max-h-28 min-h-[40px] min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-[13px] leading-5 text-[#F5F7FF] outline-none placeholder:text-[#a5adc2]/50"
                />
                <button
                  type="button"
                  onClick={() => void sendMessage()}
                  disabled={sending || !input.trim()}
                  aria-label="发送"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#B5A8F7] text-[#080b16] transition disabled:opacity-35"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 px-1">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void finish("chat")}
                    disabled={finishing}
                    className="text-[11px] text-[#B5A8F7] transition hover:opacity-80 disabled:opacity-50"
                  >
                    先到这里，进入合拍 →
                  </button>
                  <button
                    type="button"
                    onClick={restart}
                    disabled={sending || finishing || startingDirect}
                    className="text-[11px] text-[#a5adc2] transition hover:text-[#F5F7FF] disabled:opacity-40"
                  >
                    重新开始
                  </button>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-[#a5adc2]/70">
                  <Lock className="h-2.5 w-2.5" />
                  仅你可见
                </span>
              </div>
              {user?.isGuest ? (
                <p className="mt-1 text-center text-[10px] text-[#a5adc2]/80">
                  体验模式 ·{" "}
                  <Link href="/register" className="text-[#B5A8F7] hover:underline">
                    注册保存记录
                  </Link>
                </p>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
