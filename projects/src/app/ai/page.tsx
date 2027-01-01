"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BotListHome, type BotListPreview } from "@/components/bot-list-home";
import { HomeTabs } from "@/components/home-tabs";
import { DiaryComposer } from "@/components/diary-composer";
import { TodayBriefCard } from "@/components/today-brief-card";
import { ImmersiveVoice } from "@/components/immersive-voice";
import { fetchHasMutualContact } from "@/components/bottom-nav";
import { useAuth } from "@/lib/auth-context";
import { ensureGuestSession } from "@/lib/guest-client";
import { apiPath, withBasePath } from "@/lib/base-path";
import { createReplySpeaker, stopAllPlayback } from "@/lib/browser-tts";
import { readSseJson, sseEventError, sseEventText } from "@/lib/read-sse";
import { speakerForUserGender } from "@/lib/tts-speaker";
import {
  hasCompletedImmersiveOnboarding,
  hasCompletedOnboarding,
} from "@/lib/onboarding-status";
import {
  completeArchiveOnboard,
  emptyArchiveOnboardState,
  markHomeArrived,
  migrateArchiveOnboardIfNeeded,
  readArchiveOnboardState,
  recordArchiveUserTurn,
  resolveRevealTier,
  shouldForceArchiveOnboard,
  type ArchiveOnboardState,
  type RevealTier,
} from "@/lib/home-bot-unlock";
import {
  AI_TAB_MODES,
  MODE_SYSTEM_PROMPTS,
  OPENING_MESSAGES,
  PLAN_PAGE_TITLE,
  aiBotSubtitle,
  aiBotTitle,
  archiveDepthFromMessages,
  archiveOpeningMessage,
  archiveTopicLabel,
  buildArchiveSystemPrompt,
  buildCompanionSystemPrompt,
  VOICE_TURN_SUFFIX,
  defaultAITabMode,
  derivePlanTasksFromLocalProfile,
  derivePlanIntroFromLocalProfile,
  deriveSuggestionsFromLocalProfile,
  inferCoveredFromMessages,
  isArchiveCompleteFromProfile,
  visibleAiBots,
  type AITabMode,
} from "@/lib/ai-tab";
import {
  ARCHIVE_BOT_NAME_QUESTION,
  DIRECT_ARCHIVE_OPENING_MESSAGE,
  buildArchiveNameContinuation,
  directAssistantPrompt,
  ensureArchiveBotNamePrompt,
  ensureDirectArchiveOpening,
  extractArchiveBotName,
  isArchiveThreadAwaitingBotName,
  isArchiveThreadOnlyBotNamePrompt,
  isDirectArchiveAssistantText,
  stripArchiveBotNamePrompt,
  mergeArchiveStyleThreads,
  readStoredArchiveStyleThread,
  readStoredArchiveStyleThreads,
  withDirectArchiveOpening,
  nextDirectQuestionIndex,
  parseArchiveProactiveDisplay,
  resolveArchiveChatStyle,
  writeStoredArchiveChatStyle,
  writeStoredArchiveDirectIndex,
  writeStoredArchiveStyleThread,
  writeStoredArchiveStyleThreads,
  readStoredArchiveDirectIndex,
  type ArchiveChatStyle,
  type ArchiveProactiveDisplay,
} from "@/lib/archive-chat-style";
import { sanitizeAssistantDisplayText } from "@/lib/chat-display";
import { DIRECT_ONBOARD_QUESTIONS } from "@/lib/direct-onboard-questions";
import {
  emptyHomeBotPrefs,
  homeBotSubtitle,
  homeBotTitle,
  isCustomBotId,
  isHomeAiBot,
  mergeHomeBotPrefs,
  readHomeBotPrefs,
  writeHomeBotPrefs,
  type CustomHomeBot,
  type HomeBotId,
  type HomeBotPrefs,
} from "@/lib/home-bots";
import {
  dismissProgressiveTip,
  emptyProgressiveTipState,
  homePrefsHasProgressiveBot,
  markProgressiveBotCreated,
  readProgressiveTipState,
  resolveProgressiveBotTip,
  writeCachedArchiveProgress,
  writeProgressiveTipState,
  type ProgressiveBotTip,
  type ProgressiveTipState,
} from "@/lib/progressive-bot-tips";
import { ProgressiveBotCreateTip } from "@/components/progressive-bot-create-tip";
import { IdealPartnerPortraitPanel } from "@/components/ideal-partner-portrait-panel";
import {
  IDEAL_PORTRAIT_OPENING,
  buildIdealPortraitGuideSystemPrompt,
  emptyIdealPartnerPortraitPrefs,
  normalizeIdealPartnerPortraitPrefs,
  portraitPrefsToIdealProfile,
  portraitReady,
  readIdealPartnerPortraitPrefs,
  writeIdealPartnerPortraitPrefs,
  type IdealPartnerPortraitPrefs,
} from "@/lib/ideal-partner-portrait";
import {
  applyFocusNudgeToCompanion,
  ensureDemoMatchInterest,
  fetchBotStatus,
  pushBotProactive,
  statusMapFromRows,
  markBotReplied,
  markBotSeen,
  type BotStatusRow,
} from "@/lib/bot-status";
import {
  ARCHIVE_SYNC_MESSAGE,
  appendArchiveSyncMessages,
  archiveMemoryToProfileFragment,
  consumeDueArchiveSyncMessages,
  depositArchiveMemory,
  idealPortraitRoundFingerprint,
  marriageChatFingerprint,
  portraitPrefsToArchiveLines,
  priorityLinesFromChat,
  scheduleArchiveDeepenNudge,
  storyLinesFromChat,
} from "@/lib/archive-sync";
import {
  enrichAgentBrief,
  markNudgeShown,
  maybeBuildVisibilityNudge,
  readPersonalAgentState,
  writePersonalAgentState,
} from "@/lib/personal-agent";
import {
  decideConnectorScope,
  fetchMemoryBrief,
  rememberConversationItems,
  requestConnectorFromText,
} from "@/lib/connector-client";
import type { ConnectorRequest } from "@/lib/connectors";
import {
  coachingFromFocus,
  growthFocusFromMessages,
  offerFromGrowthText,
  offerFromRejectionReason,
  readPlanOffer,
  readRejectionNotices,
  type PlanOffer,
} from "@/lib/plan-offer";
import {
  DEFAULT_TODAY_PERMISSIONS,
  fetchTodayBrief,
  postTodayLocation,
  readTodayPermissions,
  todayDateKey,
  type TodayBrief,
  type TodayPermissions,
} from "@/lib/today";
import {
  captureGlobalFocus,
  fetchServerGlobalFocus,
  readLocalGlobalFocus,
  type GlobalFocus,
} from "@/lib/global-focus";
import { ChevronLeft, Home, Sparkles, Loader2, Mic, Send, UserRound } from "lucide-react";
import {
  useVisualViewportLock,
  visualViewportShellStyle,
} from "@/hooks/use-visual-viewport-lock";

type LocalPlanTask = { id: string; title: string; status: "pending" | "done" };

interface Message {
  role: "user" | "assistant";
  content: string;
  streaming?: boolean;
}

function ArchiveProactiveCard({ data }: { data: ArchiveProactiveDisplay }) {
  return (
    <div className="min-w-0 max-w-[78%] rounded-2xl bg-white/[0.06] px-4 py-3 text-sm leading-relaxed text-[#F5F7FF] backdrop-blur-md">
      {data.topicLabel ? (
        <p className="text-[11px] text-[#a5adc2]">今天想聊 · {data.topicLabel}</p>
      ) : null}
      <p className={`text-sm leading-relaxed text-[#F5F7FF] ${data.topicLabel ? "mt-1" : ""}`}>
        {data.question}
      </p>
      {data.canSwitch ? (
        <p className="mt-2 text-[11px] leading-relaxed text-[#a5adc2]">
          不想聊这个，回「换一个」换一题
        </p>
      ) : null}
    </div>
  );
}

/** First line of a brand-new 柔和 / 高效 thread: ask for the bot's name first. */
function freshArchiveThreadForStyle(args: {
  style: ArchiveChatStyle;
  nickname: string;
  botName: string;
}): Message[] {
  const botName = args.botName.trim();
  if (!botName) {
    return [{ role: "assistant", content: ARCHIVE_BOT_NAME_QUESTION }];
  }
  if (args.style === "direct") {
    return [{ role: "assistant", content: DIRECT_ARCHIVE_OPENING_MESSAGE }];
  }
  return [
    {
      role: "assistant",
      content: archiveOpeningMessage(args.nickname, botName),
    },
  ];
}

export default function AITabPage() {
  const router = useRouter();
  const { user, isLoading: authLoading, refreshSession } = useAuth();
  const viewport = useVisualViewportLock();

  // First login must pass through the immersive 婚恋档案 chat before main UI.
  useEffect(() => {
    if (authLoading || !user) return;
    if (typeof window === "undefined") return;
    if (!hasCompletedImmersiveOnboarding(user)) {
      window.location.replace(withBasePath("/onboarding"));
    }
  }, [authLoading, user]);

  const archiveComplete = isArchiveCompleteFromProfile(user?.profile ?? null);
  const portraitSuggestion = deriveSuggestionsFromLocalProfile(
    (user?.profile as Record<string, unknown> | null | undefined) ?? null,
  );
  const [aiMode, setAiMode] = useState<string>("companion");
  /** companion: 随手记今天，开心或不开心的都可以聊 */
  const [diaryPhase, setDiaryPhase] = useState<"structured" | "free">("structured");
  const [didDefault, setDidDefault] = useState(false);
  const [historyReady, setHistoryReady] = useState(false);
  const allowPersistRef = useRef(false);
  const [messagesByMode, setMessagesByMode] = useState<Record<string, Message[]>>({
    archive: [{ role: "assistant", content: archiveOpeningMessage("") }],
    companion: [{ role: "assistant", content: OPENING_MESSAGES.companion }],
    plan: [{ role: "assistant", content: OPENING_MESSAGES.plan }],
    ideal_girlfriend: [{ role: "assistant", content: IDEAL_PORTRAIT_OPENING }],
    marriage_priority: [{ role: "assistant", content: OPENING_MESSAGES.marriage_priority }],
    marriage_story: [{ role: "assistant", content: OPENING_MESSAGES.marriage_story }],
    dating_steward: [{ role: "assistant", content: OPENING_MESSAGES.dating_steward }],
    message_coach: [{ role: "assistant", content: OPENING_MESSAGES.message_coach }],
    emotion_care: [{ role: "assistant", content: OPENING_MESSAGES.emotion_care }],
    self_improve: [{ role: "assistant", content: OPENING_MESSAGES.self_improve }],
  });
  const [planOffer, setPlanOffer] = useState<PlanOffer | null>(null);
  const planOfferRef = useRef<PlanOffer | null>(null);
  const [todayBrief, setTodayBrief] = useState<TodayBrief | null>(null);
  const [todayProactive, setTodayProactive] = useState<{
    date: string;
    content: string;
    seen: boolean;
  } | null>(null);
  const [archiveProactive, setArchiveProactive] = useState<{
    date: string;
    content: string;
    seen: boolean;
  } | null>(null);
  const [todayLoading, setTodayLoading] = useState(false);
  const [todayError, setTodayError] = useState(false);
  const [todayCity, setTodayCity] = useState("");
  const [todayPermissions, setTodayPermissions] = useState<Required<TodayPermissions>>({
    ...DEFAULT_TODAY_PERMISSIONS,
  });
  const [locationLoading, setLocationLoading] = useState(false);
  const [globalFocus, setGlobalFocus] = useState<GlobalFocus | null>(null);
  const [connectorRequest, setConnectorRequest] = useState<ConnectorRequest | null>(
    null,
  );
  const [connectorNote, setConnectorNote] = useState<string | null>(null);
  const [connectorBusy, setConnectorBusy] = useState(false);
  const [planConfirmed, setPlanConfirmed] = useState(false);
  const [planTasks, setPlanTasks] = useState<LocalPlanTask[]>([]);
  const [planIntroCollapsed, setPlanIntroCollapsed] = useState(false);
  const planIntro = planOffer
    ? coachingFromFocus(planOffer.focus, planOffer.source)
    : derivePlanIntroFromLocalProfile(
        (user?.profile as Record<string, unknown> | undefined) || null,
        planTasks.length || 3,
      );
  const [portraitPrefs, setPortraitPrefs] = useState<IdealPartnerPortraitPrefs>(() =>
    emptyIdealPartnerPortraitPrefs(),
  );
  const idealReady = portraitReady(portraitPrefs);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState("");
  const [liveCaption, setLiveCaption] = useState("");
  const [coverageTip, setCoverageTip] = useState<string | null>(null);
  const [archiveProgress, setArchiveProgress] = useState(0);
  const [archiveDetailLabel, setArchiveDetailLabel] = useState("0/24");
  const [progressiveTipState, setProgressiveTipState] = useState<ProgressiveTipState>(
    () => emptyProgressiveTipState(),
  );
  const [progressiveTip, setProgressiveTip] = useState<ProgressiveBotTip | null>(null);
  const [immersive, setImmersive] = useState(false);
  /** false = Grok 列表主界面；true = 全屏对话。 */
  const [chatActive, setChatActive] = useState(false);
  const [heartbeatActive, setHeartbeatActive] = useState(false);
  const [botStatusRows, setBotStatusRows] = useState<BotStatusRow[]>([]);
  const [botPrefs, setBotPrefs] = useState<HomeBotPrefs>(() => emptyHomeBotPrefs());
  const [onboardState, setOnboardState] = useState<ArchiveOnboardState>(() =>
    emptyArchiveOnboardState(),
  );
  const [revealTier, setRevealTier] = useState<RevealTier>("core");
  const [archiveOnboardGate, setArchiveOnboardGate] = useState(false);
  const [archiveChatStyle, setArchiveChatStyle] = useState<ArchiveChatStyle>("flexible");
  const [archiveDirectIndex, setArchiveDirectIndex] = useState(0);
  const archiveChatStyleRef = useRef<ArchiveChatStyle>("flexible");
  const archiveDirectIndexRef = useRef(0);
  const archiveOnboardBootedRef = useRef(false);
  const botPrefsRef = useRef(botPrefs);
  const prefsSyncedRef = useRef(false);
  const voiceBubbleIndexRef = useRef(-1);
  const coveredKeysRef = useRef<string[]>([]);
  const probeIdsRef = useRef<string[]>([]);
  const coverageTipTimerRef = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const archiveOpeningAppliedRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speechRef = useRef<{ cancel: () => void } | null>(null);
  const chatAbortRef = useRef<AbortController | null>(null);
  const turnRef = useRef(0);
  const aiModeRef = useRef(aiMode);
  const messagesByModeRef = useRef(messagesByMode);
  archiveChatStyleRef.current = archiveChatStyle;
  archiveDirectIndexRef.current = archiveDirectIndex;

  useEffect(() => {
    aiModeRef.current = aiMode;
  }, [aiMode]);
  useEffect(() => {
    messagesByModeRef.current = messagesByMode;
  }, [messagesByMode]);
  useEffect(() => {
    botPrefsRef.current = botPrefs;
  }, [botPrefs]);

  const refreshArchiveProgress = useCallback((msgs: Message[]) => {
    const depth = archiveDepthFromMessages(msgs);
    const keys = inferCoveredFromMessages(msgs);
    coveredKeysRef.current = keys;
    probeIdsRef.current = depth.probeIds;
    setArchiveProgress(depth.percent);
    setArchiveDetailLabel(`${depth.done}/${depth.total}`);
    writeCachedArchiveProgress(depth.percent);
  }, []);

  useEffect(() => {
    setProgressiveTipState(readProgressiveTipState());
  }, []);

  useEffect(() => {
    const tip = resolveProgressiveBotTip(archiveProgress, {
      state: progressiveTipState,
      hasBot: (botId) => homePrefsHasProgressiveBot(botId, botPrefs),
    });
    setProgressiveTip(tip);
  }, [archiveProgress, progressiveTipState, botPrefs]);

  function applyProgressiveTipState(next: ProgressiveTipState) {
    writeProgressiveTipState(next);
    setProgressiveTipState(next);
  }

  function createProgressiveCatalogBot(tip: ProgressiveBotTip) {
    const nextPrefs: HomeBotPrefs = {
      ...botPrefs,
      addedIds: [...new Set([...botPrefs.addedIds, tip.botId as HomeBotId])],
      removedIds: botPrefs.removedIds.filter((id) => id !== tip.botId),
    };
    writeHomeBotPrefs(nextPrefs);
    setBotPrefs(nextPrefs);
    applyProgressiveTipState(markProgressiveBotCreated(progressiveTipState, tip.botId));
    switchMode(tip.botId);
  }

  const dropEmptyVoiceBubble = useCallback((mode: string) => {
    const idx = voiceBubbleIndexRef.current;
    if (idx < 0) return;
    const prev = messagesByModeRef.current;
    const list = [...prev[mode]];
    const cur = list[idx];
    if (
      cur?.role === "user" &&
      cur.streaming &&
      (!cur.content || cur.content === "正在聆听…")
    ) {
      list.splice(idx, 1);
      voiceBubbleIndexRef.current = -1;
      const next = { ...prev, [mode]: list };
      messagesByModeRef.current = next;
      setMessagesByMode(next);
    }
    setLiveCaption("");
  }, []);

  useEffect(() => {
    if (authLoading || user) return;
    // Unregistered visitors use the product as a guest; onboarding runs first.
    let cancelled = false;
    void ensureGuestSession().then((guest) => {
      if (cancelled) return;
      if (guest) void refreshSession();
      else router.replace("/login");
    });
    return () => {
      cancelled = true;
    };
  }, [authLoading, refreshSession, router, user]);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    void (async () => {
      await ensureDemoMatchInterest();
      const rows = await fetchBotStatus();
      if (!cancelled) setBotStatusRows(rows);
    })();

    const onVis = () => {
      if (document.visibilityState !== "visible") return;
      const latest = readPersonalAgentState();
      const nextNudge = maybeBuildVisibilityNudge(latest);
      if (!nextNudge) return;
      writePersonalAgentState(markNudgeShown(latest));
      applyFocusNudgeToCompanion(nextNudge.text);
      void fetchBotStatus().then((rows) => {
        if (!cancelled) setBotStatusRows(rows);
      });
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    prefsSyncedRef.current = false;
    const local = readHomeBotPrefs();
    const profile = (user.profile as Record<string, unknown> | null | undefined) ?? null;
    const merged = mergeHomeBotPrefs(local, profile);
    writeHomeBotPrefs(merged);
    setBotPrefs(merged);
    // Defer enabling persist so the merge itself does not POST immediately.
    const t = window.setTimeout(() => {
      prefsSyncedRef.current = true;
    }, 0);
    return () => window.clearTimeout(t);
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id || !prefsSyncedRef.current) return;
    const timer = window.setTimeout(() => {
      writeHomeBotPrefs(botPrefs);
      void fetch(apiPath("/api/profile"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile: {
            home_bots: {
              addedIds: botPrefs.addedIds,
              removedIds: botPrefs.removedIds,
              customBots: botPrefs.customBots,
              primaryBotName: botPrefs.primaryBotName,
            },
          },
        }),
      }).catch(() => undefined);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [botPrefs, user?.id]);

  useEffect(() => {
    if (!user?.id) {
      setHeartbeatActive(false);
      return;
    }
    let cancel = false;
    const load = () => {
      void fetchHasMutualContact(user.id).then((active) => {
        if (!cancel) setHeartbeatActive(active);
      });
    };
    load();
    window.addEventListener("ha2-heartbeat", load);
    return () => {
      cancel = true;
      window.removeEventListener("ha2-heartbeat", load);
    };
  }, [user?.id]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    allowPersistRef.current = false;
    setHistoryReady(false);
    void (async () => {
      try {
        const res = await fetch(apiPath("/api/ai/history"), {
          credentials: "include",
          cache: "no-store",
        });
        if (cancelled) return;
        if (!res.ok) {
          setHistoryReady(true);
          return;
        }
        const data = (await res.json()) as { threads?: Record<string, Message[]> };
        const saved = data.threads ?? {};
        const cleanLoadedMessages = (list: Message[] | undefined): Message[] =>
          (Array.isArray(list) ? list : [])
            .filter(
              (m) =>
                (m.role === "user" || m.role === "assistant") &&
                typeof m.content === "string" &&
                m.content.trim().length > 0,
            )
            .map((m) =>
              m.role === "assistant"
                ? {
                    role: m.role,
                    content:
                      sanitizeAssistantDisplayText(m.content) ||
                      "抱歉，我暂时无法回复，请稍后再试。",
                  }
                : { role: m.role, content: m.content },
            );
        // 柔和 / 高效 each keep their own thread: split any legacy mixed server
        // thread by style, then merge with the browser-cached per-style threads.
        const activeStyle = resolveArchiveChatStyle({
          userId: user.id,
          profileStyle: user.profile?.onboarding_v11_style,
        });
        const mergedThreads = mergeArchiveStyleThreads({
          serverThread: cleanLoadedMessages(saved.archive),
          stored: readStoredArchiveStyleThreads(user.id),
          activeStyle,
        });
        const namePrefs = mergeHomeBotPrefs(
          readHomeBotPrefs(),
          (user.profile as Record<string, unknown> | null | undefined) ?? null,
        );
        const savedBotName = namePrefs.primaryBotName.trim();
        const nickname = (user.nickname || "").trim();
        let flexibleThread = mergedThreads.flexible;
        let directThread = mergedThreads.direct;
        if (savedBotName) {
          flexibleThread = stripArchiveBotNamePrompt(flexibleThread);
          directThread = stripArchiveBotNamePrompt(directThread);
        }
        if (activeStyle === "flexible" && flexibleThread.length === 0) {
          flexibleThread = freshArchiveThreadForStyle({
            style: "flexible",
            nickname,
            botName: savedBotName,
          });
        }
        if (activeStyle === "direct" && directThread.length === 0) {
          directThread = freshArchiveThreadForStyle({
            style: "direct",
            nickname,
            botName: savedBotName,
          });
        }
        // Existing users who never named the bot get the naming question as
        // the next chat line; brand-new threads already start with it.
        if (!savedBotName) {
          if (activeStyle === "flexible") {
            flexibleThread = ensureArchiveBotNamePrompt(
              flexibleThread,
              savedBotName,
            );
          } else {
            directThread = ensureArchiveBotNamePrompt(
              directThread,
              savedBotName,
            );
          }
        }
        writeStoredArchiveStyleThreads(user.id, {
          flexible: flexibleThread,
          direct: directThread,
        });
        const activeArchiveThread: Message[] =
          activeStyle === "direct" ? directThread : flexibleThread;
        setMessagesByMode((prev) => {
          const next = { ...prev };
          const modeKeys = new Set([
            ...AI_TAB_MODES,
            ...Object.keys(saved).filter((k) => isCustomBotId(k)),
            ...botPrefsRef.current.customBots.map((b) => b.id),
          ]);
          for (const mode of modeKeys) {
            if (mode === "archive") continue;
            const list = cleanLoadedMessages(saved[mode]);
            if (list.length === 0) continue;
            next[mode] = list;
          }
          next.archive = activeArchiveThread;
          messagesByModeRef.current = next;
          return next;
        });
        const companionSaved = (saved.companion ?? []).filter(
          (m) =>
            (m.role === "user" || m.role === "assistant") &&
            typeof m.content === "string" &&
            m.content.trim().length > 0,
        );
        const companionHasContent = companionSaved.some(
          (m) =>
            m.role === "user" ||
            (m.role === "assistant" &&
              m.content.trim() !== OPENING_MESSAGES.companion),
        );
        if (!companionHasContent) {
          setMessagesByMode((prev) => {
            const next = {
              ...prev,
              companion: [{ role: "assistant" as const, content: OPENING_MESSAGES.companion }],
            };
            messagesByModeRef.current = next;
            return next;
          });
        }
        if (!cancelled) allowPersistRef.current = true;
      } catch {
        // 读不到历史时仍进入页面，但不要把空白开场白写回数据库
      } finally {
        if (!cancelled) setHistoryReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!user || !historyReady || didDefault) return;
    const mode = defaultAITabMode(archiveComplete);
    setAiMode(mode);
    setDidDefault(true);
    // 不默认开麦：仅用户点麦克风才开始聆听。
  }, [user, archiveComplete, didDefault, historyReady]);

  // Register / first visit → 婚恋档案 chat; then gradual bot reveal on home.
  useEffect(() => {
    if (!user || !historyReady || !didDefault) return;
    if (archiveOnboardBootedRef.current) return;
    archiveOnboardBootedRef.current = true;

    const durable = hasCompletedOnboarding(user);
    const state = migrateArchiveOnboardIfNeeded(durable);
    setOnboardState(state);
    setRevealTier(resolveRevealTier(state));

    const wantOnboard =
      (typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("onboard") === "archive") ||
      shouldForceArchiveOnboard(state);

    if (wantOnboard && shouldForceArchiveOnboard(state)) {
      setAiMode("archive");
      setChatActive(true);
      setArchiveOnboardGate(true);
      void markBotSeen("archive").then((rows) => setBotStatusRows(rows));
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        if (url.searchParams.has("onboard")) {
          url.searchParams.delete("onboard");
          window.history.replaceState({}, "", url.pathname + url.search);
        }
      }
      return;
    }

    const arrived = markHomeArrived();
    setOnboardState(arrived);
    setRevealTier(resolveRevealTier(arrived));
  }, [user, historyReady, didDefault]);

  const finishArchiveOnboardToHome = useCallback(() => {
    const next = completeArchiveOnboard({
      archiveUserTurns: readArchiveOnboardState().archiveUserTurns,
    });
    const arrived = markHomeArrived();
    const merged = { ...next, homeAt: arrived.homeAt ?? next.homeAt };
    setOnboardState(merged);
    setRevealTier(resolveRevealTier(merged));
    setArchiveOnboardGate(false);
    setChatActive(false);
    void ensureDemoMatchInterest().then((rows) => setBotStatusRows(rows));
  }, []);

  useEffect(() => {
    if (!historyReady) return;
    setMessagesByMode((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const bot of botPrefs.customBots) {
        if ((next[bot.id] ?? []).length > 0) continue;
        next[bot.id] = [{ role: "assistant", content: bot.opening }];
        changed = true;
      }
      if (!changed) return prev;
      messagesByModeRef.current = next;
      return next;
    });
  }, [historyReady, botPrefs.customBots]);

  useEffect(() => {
    if (!user || !didDefault) return;
    if (isCustomBotId(aiMode)) {
      if (botPrefs.customBots.some((b) => b.id === aiMode)) return;
      setChatActive(false);
      setAiMode(defaultAITabMode(archiveComplete));
      return;
    }
    if (!isHomeAiBot(aiMode as AITabMode)) return;
    if (botPrefs.removedIds.includes(aiMode as HomeBotId)) {
      setChatActive(false);
      setAiMode(defaultAITabMode(archiveComplete));
      return;
    }
    const showIdeal =
      deriveSuggestionsFromLocalProfile(
        (user.profile as Record<string, unknown> | null | undefined) ?? null,
      ).has_portrait || idealReady;
    const visible = visibleAiBots({
      archiveComplete,
      planVisible: Boolean(planOfferRef.current),
      idealReady: showIdeal,
    });
    if (visible.some((bot) => bot.id === aiMode)) return;
    // Gated bots (plan / ideal) may temporarily hide — leave chat if already open.
    if (aiMode === "plan" || aiMode === "ideal_girlfriend") return;
    const fallback = defaultAITabMode(archiveComplete);
    setAiMode(visible.some((bot) => bot.id === fallback) ? fallback : "archive");
  }, [
    user,
    archiveComplete,
    didDefault,
    aiMode,
    idealReady,
    planOffer,
    botPrefs.customBots,
    botPrefs.removedIds,
  ]);

  useEffect(() => {
    if (!user || !historyReady || !allowPersistRef.current) return;
    const timer = window.setTimeout(() => {
      // Keep the per-style browser cache in step with the active archive thread.
      if (user.id) {
        writeStoredArchiveStyleThread(
          user.id,
          archiveChatStyleRef.current,
          messagesByModeRef.current.archive ?? [],
        );
      }
      const threads: Record<string, { role: string; content: string }[]> = {};
      const modeKeys = new Set([
        ...AI_TAB_MODES,
        ...Object.keys(messagesByModeRef.current).filter((k) => isCustomBotId(k)),
        ...botPrefsRef.current.customBots.map((b) => b.id),
      ]);
      for (const mode of modeKeys) {
        const list = messagesByModeRef.current[mode] ?? [];
        threads[mode] = list
          .filter((m) => !m.streaming && m.content.trim() && m.content !== "正在聆听…")
          .map((m) => ({ role: m.role, content: m.content }));
      }
      void fetch(apiPath("/api/ai/history"), {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ threads }),
      }).catch(() => {
        // 下一轮输入会再保存
      });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [user, historyReady, messagesByMode]);

  const rememberOffer = useCallback((offer: PlanOffer) => {
    if (
      planOfferRef.current?.focus === offer.focus &&
      planOfferRef.current.source === offer.source
    ) {
      return;
    }
    planOfferRef.current = offer;
    setPlanOffer(offer);
    void fetch(apiPath("/api/profile"), {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile: { plan_offer: offer } }),
    }).catch(() => undefined);
    if (user?.id) {
      void captureGlobalFocus({ userId: user.id, text: offer.focus, mode: "plan" }).then(
        (focus) => {
          if (focus) setGlobalFocus(focus);
        },
      );
    }
  }, [user?.id]);

  const loadTodayBrief = useCallback(
    async (refresh = false) => {
      if (!user?.id) return;
      setTodayLoading(true);
      setTodayError(false);
      const brief = await fetchTodayBrief({ refresh });
      if (brief) {
        setTodayBrief(brief);
        if (brief.city) setTodayCity(brief.city);
        if (brief.focus?.title) {
          setGlobalFocus((prev) =>
            prev?.title === brief.focus?.title
              ? prev
              : {
                  title: brief.focus!.title,
                  detail: brief.focus!.detail,
                  sourceMode: brief.focus!.sourceMode,
                  updatedAt: Date.now(),
                },
          );
        }
      } else {
        setTodayError(true);
      }
      setTodayLoading(false);
    },
    [user?.id],
  );

  /**
   * 高效 mode only shows its direct-question thread. Gentle-only assistant
   * notices (daily proactive / archive sync) are parked in the 柔和 thread
   * cache instead, so they appear after switching back to 柔和.
   */
  const appendArchiveFlexibleNotice = useCallback(
    (texts: string[]) => {
      const uid = user?.id;
      if (!uid) return;
      const trimmed = texts.map((t) => t.trim()).filter(Boolean);
      if (!trimmed.length) return;
      const prev = readStoredArchiveStyleThread(uid, "flexible");
      const botName = botPrefsRef.current.primaryBotName.trim();
      const base: Message[] = prev.length
        ? [...prev]
        : freshArchiveThreadForStyle({
            style: "flexible",
            nickname: (user?.nickname || "").trim(),
            botName,
          });
      const next = appendArchiveSyncMessages(base, trimmed);
      if (next === base) return;
      writeStoredArchiveStyleThread(uid, "flexible", next);
    },
    [user?.id, user?.nickname],
  );

  const loadProactiveForBot = useCallback(
    async (botId: "companion" | "archive") => {
      if (!user?.id) return;
      try {
        const res = await fetch(
          apiPath(`/api/today/proactive?bot_id=${botId}`),
          { credentials: "include", cache: "no-store" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          message?: { date: string; content: string; seen: boolean } | null;
        };
        const msg = data.message ?? null;
        if (!msg || !msg.content.trim()) return;
        if (botId === "companion") setTodayProactive(msg);
        else setArchiveProactive(msg);
        if (botId === "archive" && archiveChatStyleRef.current === "direct") {
          appendArchiveFlexibleNotice([msg.content]);
        } else {
          setMessagesByMode((prev) => {
            const list = prev[botId] ?? [];
            if (
              list.some(
                (m) => m.role === "assistant" && m.content === msg.content,
              )
            ) {
              return prev;
            }
            const next = {
              ...prev,
              [botId]: [
                ...list,
                { role: "assistant" as const, content: msg.content },
              ],
            };
            messagesByModeRef.current = next;
            return next;
          });
        }
        if (!msg.seen) {
          const pushKey = `ha2_proactive_pushed:${user.id}:${botId}`;
          let pushedDate = "";
          try {
            pushedDate = window.localStorage.getItem(pushKey) ?? "";
          } catch {
            /* ignore */
          }
          if (pushedDate !== msg.date) {
            try {
              window.localStorage.setItem(pushKey, msg.date);
            } catch {
              /* ignore */
            }
            void pushBotProactive({
              bot_id: botId,
              preview:
                botId === "archive"
                  ? (parseArchiveProactiveDisplay(msg.content)?.question ??
                    msg.content).slice(0, 80)
                  : msg.content.slice(0, 80),
              event_kind: botId === "archive" ? "archive_question" : "today",
              event_id: msg.date,
            }).then((rows) => setBotStatusRows(rows));
          }
        }
      } catch {
        /* proactive fetch is best-effort */
      }
    },
    [appendArchiveFlexibleNotice, user?.id],
  );

  useEffect(() => {
    if (!user?.id || !historyReady) return;
    let cancelled = false;
    const run = () => {
      if (cancelled || document.visibilityState === "hidden") return;
      void loadProactiveForBot("companion");
      void loadProactiveForBot("archive");
    };
    run();
    const timer = window.setInterval(run, 5 * 60 * 1000);
    const onVis = () => {
      if (document.visibilityState === "visible") run();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [user?.id, historyReady, loadProactiveForBot]);

  useEffect(() => {
    if (!user?.id || !chatActive) return;
    const botId =
      aiMode === "companion" || aiMode === "archive" ? aiMode : null;
    if (!botId) return;
    const msg = botId === "companion" ? todayProactive : archiveProactive;
    if (!msg || msg.seen) return;
    const date = msg.date;
    void fetch(apiPath("/api/today/proactive"), {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bot_id: botId }),
    })
      .then(() => {
        const markSeen = (
          prev: { date: string; content: string; seen: boolean } | null,
        ) => (prev && prev.date === date ? { ...prev, seen: true } : prev);
        if (botId === "companion") setTodayProactive(markSeen);
        else setArchiveProactive(markSeen);
      })
      .catch(() => undefined);
    void markBotSeen(botId).then((rows) => setBotStatusRows(rows));
  }, [user?.id, chatActive, aiMode, todayProactive, archiveProactive]);

  const saveTodayPermissions = useCallback(
    async (next: Required<TodayPermissions>) => {
      setTodayPermissions(next);
      if (user?.id) {
        void fetch(apiPath("/api/profile"), {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ profile: { today_permissions: next } }),
        }).catch(() => undefined);
      }
      void loadTodayBrief(true);
    },
    [user?.id, loadTodayBrief],
  );

  const toggleTodayPermission = useCallback(
    (
      key:
        | "notifications"
        | "messages"
        | "interests"
        | "calendar"
        | "contacts"
        | "callLogs"
        | "alarms"
        | "sms"
        | "health"
        | "photos"
        | "files"
        | "appUsage",
      value: boolean,
    ) => {
      if (key === "notifications" && value) {
        if (typeof window === "undefined" || typeof window.Notification === "undefined") {
          return;
        }
        void window.Notification.requestPermission().then((perm) => {
          void saveTodayPermissions({
            ...todayPermissions,
            notifications: perm === "granted",
          });
        });
        return;
      }
      void saveTodayPermissions({ ...todayPermissions, [key]: value });
    },
    [todayPermissions, saveTodayPermissions],
  );

  const saveTodayCity = useCallback(
    async (city: string) => {
      if (!user?.id || !city) return;
      setTodayCity(city);
      try {
        await fetch(apiPath("/api/profile"), {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ profile: { city } }),
        });
      } catch {
        /* profile save is best-effort; city state still updates */
      }
      void loadTodayBrief(true);
    },
    [user?.id, loadTodayBrief],
  );

  const grantLocation = useCallback(() => {
    if (!user?.id || locationLoading) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    setLocationLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const result = await postTodayLocation(pos.coords.latitude, pos.coords.longitude);
        setLocationLoading(false);
        if (!result) return;
        setTodayCity(result.city);
        const next = { ...todayPermissions, location: true };
        setTodayPermissions(next);
        void fetch(apiPath("/api/profile"), {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ profile: { today_permissions: next } }),
        }).catch(() => undefined);
        void loadTodayBrief(true);
      },
      () => {
        setLocationLoading(false);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 },
    );
  }, [user?.id, locationLoading, todayPermissions, loadTodayBrief]);

  useEffect(() => {
    if (!user) return;
    const profile = (user.profile as Record<string, unknown> | null) ?? {};
    setTodayCity(typeof profile.city === "string" ? profile.city : "");
    setTodayPermissions(readTodayPermissions(profile));
  }, [user]);

  useEffect(() => {
    if (!user?.id) return;
    if (!todayPermissions.notifications) return;
    if (typeof window === "undefined" || typeof window.Notification === "undefined") return;
    if (window.Notification.permission !== "granted") return;
    const date = todayProactive?.date ?? todayBrief?.date;
    if (!date) return;
    const key = `ha2_today_notified:${user.id}:companion`;
    const botLabel = botPrefs.primaryBotName.trim() || "VIA";
    const title = todayProactive
      ? `${botLabel} Today 来消息了`
      : `${botLabel} Today 已更新`;
    const body = (
      todayProactive?.content ||
      todayBrief?.summary ||
      "今天的建议已经准备好"
    ).slice(0, 120);
    try {
      if (window.localStorage.getItem(key) === date) return;
      new window.Notification(title, { body });
      window.localStorage.setItem(key, date);
    } catch {
      /* notification is best-effort */
    }
  }, [
    todayProactive,
    todayBrief,
    todayPermissions.notifications,
    user?.id,
  ]);

  useEffect(() => {
    if (!user?.id || !archiveProactive) return;
    if (!todayPermissions.notifications) return;
    if (typeof window === "undefined" || typeof window.Notification === "undefined") return;
    if (window.Notification.permission !== "granted") return;
    const date = archiveProactive.date;
    const key = `ha2_today_notified:${user.id}:archive`;
    try {
      if (window.localStorage.getItem(key) === date) return;
      new window.Notification(
        `${botPrefs.primaryBotName.trim() || "VIA"} 来消息了`,
        {
          body: archiveProactive.content.slice(0, 120),
        },
      );
      window.localStorage.setItem(key, date);
    } catch {
      /* notification is best-effort */
    }
  }, [archiveProactive, todayPermissions.notifications, user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    const local = readLocalGlobalFocus(user.id);
    if (local) setGlobalFocus(local);
    void fetchServerGlobalFocus(user.id).then((focus) => {
      if (focus) setGlobalFocus(focus);
    });
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id || !chatActive || aiMode !== "companion") return;
    if (todayBrief && todayBrief.date === todayDateKey()) return;
    if (todayLoading) return;
    void loadTodayBrief(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, chatActive, aiMode, todayBrief]);

  useEffect(() => {
    if (!user || !historyReady) return;
    const profile = (user.profile as Record<string, unknown> | null) || null;
    const fromChat = growthFocusFromMessages([
      ...messagesByModeRef.current.archive,
      ...messagesByModeRef.current.companion,
      ...messagesByModeRef.current.ideal_girlfriend,
      ...messagesByModeRef.current.marriage_priority,
      ...messagesByModeRef.current.marriage_story,
      ...messagesByModeRef.current.dating_steward,
      ...messagesByModeRef.current.message_coach,
      ...messagesByModeRef.current.emotion_care,
      ...messagesByModeRef.current.self_improve,
    ]);
    const fromNotice = readRejectionNotices(profile)
      .map((notice) => offerFromRejectionReason(notice.reason))
      .find((offer): offer is PlanOffer => offer != null);
    const next = fromChat
      ? ({ visible: true, source: "chat", focus: fromChat } satisfies PlanOffer)
      : fromNotice || readPlanOffer(profile);
    if (next) rememberOffer(next);
  }, [user, historyReady, rememberOffer]);

  useEffect(() => {
    if (!user || archiveOpeningAppliedRef.current) return;
    const nick = (user.nickname || "").trim();
    if (!nick) return;
    archiveOpeningAppliedRef.current = true;
    setMessagesByMode((prev) => {
      if (
        prev.archive.length === 1 &&
        prev.archive[0].role === "assistant" &&
        !isArchiveThreadAwaitingBotName(prev.archive)
      ) {
        const botName = botPrefsRef.current.primaryBotName.trim() || "VIA";
        const opening =
          archiveChatStyleRef.current === "direct"
            ? DIRECT_ARCHIVE_OPENING_MESSAGE
            : archiveOpeningMessage(nick, botName);
        return {
          ...prev,
          archive: [{ role: "assistant", content: opening }],
        };
      }
      return prev;
    });
  }, [user]);

  const deliverArchiveSyncToChat = useCallback((message: string) => {
    const text = message.trim() || ARCHIVE_SYNC_MESSAGE;
    if (archiveChatStyleRef.current === "direct") {
      appendArchiveFlexibleNotice([text]);
      return;
    }
    setMessagesByMode((prev) => {
      const archive = appendArchiveSyncMessages(prev.archive ?? [], [text]);
      if (archive === prev.archive) return prev;
      const next = { ...prev, archive };
      messagesByModeRef.current = next;
      return next;
    });
  }, [appendArchiveFlexibleNotice]);

  const maybeInjectArchiveSync = useCallback(() => {
    const due = consumeDueArchiveSyncMessages({ forceAll: true });
    if (!due.length) return;
    if (archiveChatStyleRef.current === "direct") {
      appendArchiveFlexibleNotice(due);
      return;
    }
    setMessagesByMode((prev) => {
      const archive = appendArchiveSyncMessages(prev.archive ?? [], due);
      if (archive === prev.archive) return prev;
      const next = { ...prev, archive };
      messagesByModeRef.current = next;
      return next;
    });
  }, [appendArchiveFlexibleNotice]);

  const persistPortraitPrefs = useCallback(
    (next: IdealPartnerPortraitPrefs) => {
      writeIdealPartnerPortraitPrefs(next);
      setPortraitPrefs(next);
      const ideal = portraitPrefsToIdealProfile(next);
      const archiveLines = portraitPrefsToArchiveLines(next);
      const memory = depositArchiveMemory({
        source: "ideal_girlfriend",
        ideal_partner_profile: archiveLines,
      });
      const memoryFragment = archiveMemoryToProfileFragment(memory);
      void fetch(apiPath("/api/profile"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile: {
            ideal_partner_portrait: next,
            ideal: {
              description: ideal.description || String(
                (memoryFragment.ideal as { description?: string })?.description || "",
              ),
              appearance: ideal.appearance,
              personality: ideal.personality,
              values: ideal.values,
              preference_tags: ideal.preference_tags.length
                ? ideal.preference_tags
                : archiveLines.slice(0, 12),
            },
            archive_memory: memory,
            priorities: memory.relationship_priorities.slice(0, 12),
          },
        }),
      }).catch(() => {
        /* local prefs already saved */
      });

      const fingerprint = idealPortraitRoundFingerprint(next);
      if (fingerprint) {
        scheduleArchiveDeepenNudge({
          source: "ideal_girlfriend",
          fingerprint,
          pushProactive: (input) =>
            pushBotProactive(input).then((rows) => setBotStatusRows(rows)),
          onDeliver: (msg) => {
            // Deliver into 婚恋档案 thread even if user is still on ideal bot.
            deliverArchiveSyncToChat(msg);
            void consumeDueArchiveSyncMessages({ forceAll: true });
          },
        });
      }
    },
    [deliverArchiveSyncToChat],
  );

  const loadPortraitPrefs = useCallback(() => {
    const fromLocal = readIdealPartnerPortraitPrefs();
    const fromDb = (user?.profile as { ideal_partner_portrait?: unknown } | null)
      ?.ideal_partner_portrait;
    const merged = fromDb
      ? normalizeIdealPartnerPortraitPrefs(fromDb)
      : fromLocal;
    // Prefer whichever has more tags / newer stamp
    const localScore =
      fromLocal.preferenceTags.length + (fromLocal.freeText ? 1 : 0);
    const mergedScore =
      merged.preferenceTags.length + (merged.freeText ? 1 : 0);
    const pick =
      fromLocal.updatedAt > (merged.updatedAt || 0) && localScore >= mergedScore
        ? fromLocal
        : mergedScore > 0
          ? merged
          : fromLocal;
    setPortraitPrefs(pick);
  }, [user?.profile]);

  useEffect(() => {
    if (!user) return;
    if (aiMode !== "ideal_girlfriend") return;
    loadPortraitPrefs();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: mode + profile only
  }, [user, aiMode, user?.profile]);

  useEffect(() => {
    if (aiMode === "archive") {
      refreshArchiveProgress(messagesByMode.archive);
    }
  }, [aiMode, messagesByMode.archive, refreshArchiveProgress]);

  useEffect(() => {
    if (!user?.id) return;
    const style = resolveArchiveChatStyle({
      userId: user.id,
      profileStyle: user.profile?.onboarding_v11_style,
    });
    setArchiveChatStyle(style);
    const storedIndex = readStoredArchiveDirectIndex(user.id);
    const nextIndex = nextDirectQuestionIndex(
      messagesByModeRef.current.archive ?? [],
      storedIndex,
    );
    setArchiveDirectIndex(nextIndex);
  }, [user?.id, user?.profile]);

  useEffect(() => {
    if (!historyReady || archiveChatStyle !== "direct") return;
    const currentArchive = messagesByModeRef.current.archive ?? [];
    if (isArchiveThreadAwaitingBotName(currentArchive)) return;
    if (
      currentArchive.length === 0 &&
      !botPrefsRef.current.primaryBotName.trim()
    ) {
      const next = freshArchiveThreadForStyle({
        style: "direct",
        nickname: (user?.nickname || "").trim(),
        botName: "",
      });
      messagesByModeRef.current = {
        ...messagesByModeRef.current,
        archive: next,
      };
      setMessagesByMode((prev) => ({ ...prev, archive: next }));
      return;
    }
    const history = withDirectArchiveOpening(
      currentArchive,
    ) as Array<{ role: "assistant" | "user"; content: string }>;
    const nextIndex = nextDirectQuestionIndex(
      history,
      user?.id ? readStoredArchiveDirectIndex(user.id) : archiveDirectIndex,
    );
    const prompt = directAssistantPrompt(nextIndex);
    const last = history[history.length - 1];
    if (last?.role === "assistant" && last.content === prompt) {
      messagesByModeRef.current = { ...messagesByModeRef.current, archive: history };
      setMessagesByMode((prev) => ({ ...prev, archive: history }));
      setArchiveDirectIndex(nextIndex);
      return;
    }
    if (last?.role === "assistant" && isDirectArchiveAssistantText(last.content)) {
      const askedIndex = DIRECT_ONBOARD_QUESTIONS.findIndex((item) =>
        last.content.includes(item.question),
      );
      messagesByModeRef.current = { ...messagesByModeRef.current, archive: history };
      setMessagesByMode((prev) => ({ ...prev, archive: history }));
      setArchiveDirectIndex(askedIndex >= 0 ? askedIndex : nextIndex);
      return;
    }
    if (last?.role === "user") {
      const withPrompt = [
        ...history,
        { role: "assistant" as const, content: prompt },
      ];
      messagesByModeRef.current = { ...messagesByModeRef.current, archive: withPrompt };
      setMessagesByMode((prev) => ({ ...prev, archive: withPrompt }));
      setArchiveDirectIndex(nextIndex);
      if (user?.id) writeStoredArchiveDirectIndex(user.id, nextIndex);
      return;
    }
    const withPrompt = [...history, { role: "assistant" as const, content: prompt }];
    messagesByModeRef.current = { ...messagesByModeRef.current, archive: withPrompt };
    setMessagesByMode((prev) => ({ ...prev, archive: withPrompt }));
    setArchiveDirectIndex(nextIndex);
    if (user?.id) writeStoredArchiveDirectIndex(user.id, nextIndex);
  }, [historyReady, archiveChatStyle, user?.id]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messagesByMode, aiMode, liveCaption]);

  useEffect(() => {
    return () => {
      stopAllPlayback(audioRef);
      if (coverageTipTimerRef.current != null) window.clearTimeout(coverageTipTimerRef.current);
    };
  }, []);

  const messages = messagesByMode[aiMode] ?? [];
  const showComposer = true;
  const activeCustom = isCustomBotId(aiMode)
    ? botPrefs.customBots.find((b) => b.id === aiMode)
    : undefined;

  const noteCoverage = useCallback(
    (historyMsgs: Message[], mode: string): string | null => {
      if (mode !== "archive" && mode !== "companion") return null;
      const nextCovered = inferCoveredFromMessages(historyMsgs);
      const oldSet = new Set(coveredKeysRef.current);
      const newly = nextCovered.find((k) => !oldSet.has(k)) ?? null;
      coveredKeysRef.current = nextCovered;
      if (mode === "archive") {
        const depth = archiveDepthFromMessages(historyMsgs);
        probeIdsRef.current = depth.probeIds;
        setArchiveProgress(depth.percent);
        setArchiveDetailLabel(`${depth.done}/${depth.total}`);
      }
      return newly;
    },
    [],
  );

  const announceCoverage = useCallback((facet: string) => {
    setCoverageTip(`对你的「${archiveTopicLabel(facet)}」了解增加了`);
    if (coverageTipTimerRef.current != null) {
      window.clearTimeout(coverageTipTimerRef.current);
    }
    coverageTipTimerRef.current = window.setTimeout(() => {
      setCoverageTip(null);
      coverageTipTimerRef.current = null;
    }, 2600);
  }, []);

  const sendMessage = useCallback(
    async (
      text: string,
      mode: string = aiMode,
      opts?: { reuseVoiceBubble?: boolean; spoken?: boolean },
    ) => {
      if (!text.trim() || loading) return;
      // User reply clears yellow (and red if they skipped an explicit open).
      void markBotReplied(mode).then((rows) => setBotStatusRows(rows));
      // First archive turn: answer to 「你希望我叫什么名字？」 — save the name
      // locally + profile, then continue with the same style's normal opening.
      if (
        mode === "archive" &&
        isArchiveThreadAwaitingBotName(messagesByModeRef.current.archive ?? [])
      ) {
        const prevArchive = messagesByModeRef.current.archive ?? [];
        ++turnRef.current;
        const replyHistory: Message[] = [
          ...prevArchive,
          { role: "user", content: text },
        ];
        messagesByModeRef.current = {
          ...messagesByModeRef.current,
          archive: replyHistory,
        };
        setMessagesByMode((prev) => ({ ...prev, archive: replyHistory }));
        const botName = extractArchiveBotName(text);
        const nextPrefs: HomeBotPrefs = {
          ...botPrefsRef.current,
          primaryBotName: botName,
        };
        botPrefsRef.current = nextPrefs;
        writeHomeBotPrefs(nextPrefs);
        setBotPrefs(nextPrefs);
        if (user?.id) {
          void fetch(apiPath("/api/profile"), {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              profile: {
                home_bots: {
                  addedIds: nextPrefs.addedIds,
                  removedIds: nextPrefs.removedIds,
                  customBots: nextPrefs.customBots,
                  primaryBotName: botName,
                },
              },
            }),
          }).catch(() => undefined);
        }
        const style = archiveChatStyleRef.current;
        const existingThread = !isArchiveThreadOnlyBotNamePrompt(prevArchive);
        const baseHistory = stripArchiveBotNamePrompt(prevArchive);
        let directResumePrompt: string | null = null;
        let directResumeIndex: number | null = null;
        if (existingThread && style === "direct") {
          const lastBase = baseHistory[baseHistory.length - 1];
          if (
            lastBase?.role === "assistant" &&
            isDirectArchiveAssistantText(lastBase.content)
          ) {
            directResumePrompt = lastBase.content;
            const idx = DIRECT_ONBOARD_QUESTIONS.findIndex((item) =>
              lastBase.content.includes(item.question),
            );
            directResumeIndex = idx >= 0 ? idx : null;
          } else {
            const storedIdx = user?.id
              ? readStoredArchiveDirectIndex(user.id)
              : archiveDirectIndexRef.current;
            const idx = nextDirectQuestionIndex(baseHistory, storedIdx);
            directResumePrompt = directAssistantPrompt(idx);
            directResumeIndex = idx;
          }
        }
        const continuation = buildArchiveNameContinuation({
          style,
          name: botName,
          flexibleOpening: archiveOpeningMessage(
            (user?.nickname || "").trim(),
            botName,
          ),
          existingThread,
          directResumePrompt,
        });
        const nextThread: Message[] = [...replyHistory, ...continuation];
        messagesByModeRef.current = {
          ...messagesByModeRef.current,
          archive: nextThread,
        };
        setMessagesByMode((prev) => ({ ...prev, archive: nextThread }));
        if (user?.id) {
          writeStoredArchiveStyleThread(user.id, style, nextThread);
          const otherStyle: ArchiveChatStyle =
            style === "direct" ? "flexible" : "direct";
          const otherThread = readStoredArchiveStyleThread(user.id, otherStyle);
          if (isArchiveThreadAwaitingBotName(otherThread)) {
            writeStoredArchiveStyleThread(
              user.id,
              otherStyle,
              stripArchiveBotNamePrompt(otherThread),
            );
          }
          if (style === "direct") {
            const nextIndex =
              existingThread && directResumeIndex != null
                ? directResumeIndex
                : 0;
            setArchiveDirectIndex(nextIndex);
            writeStoredArchiveDirectIndex(user.id, nextIndex);
          }
        }
        noteCoverage(replyHistory, mode);
        const nextOnboard = recordArchiveUserTurn();
        setOnboardState(nextOnboard);
        setRevealTier(resolveRevealTier(nextOnboard));
        if (nextOnboard.done) setArchiveOnboardGate(false);
        setLoading(false);
        return;
      }
      if (
        mode === "archive" ||
        mode === "companion" ||
        mode === "ideal_girlfriend" ||
        mode === "marriage_priority" ||
        mode === "marriage_story" ||
        mode === "dating_steward" ||
        mode === "message_coach" ||
        mode === "emotion_care" ||
        mode === "self_improve" ||
        isCustomBotId(mode)
      ) {
        const offer = offerFromGrowthText(text);
        if (offer) rememberOffer(offer);
      }
      if (user?.id) {
        void captureGlobalFocus({ userId: user.id, text, mode }).then((focus) => {
          if (focus) setGlobalFocus(focus);
        });
        // Path 2: daily conversation preferences / focus points (deterministic).
        void rememberConversationItems(text);
      }
      const myTurn = ++turnRef.current;
      const prevList = messagesByModeRef.current[mode] ?? [];
      const idx = voiceBubbleIndexRef.current;
      let history: Message[];
      if (
        opts?.reuseVoiceBubble &&
        idx >= 0 &&
        idx < prevList.length &&
        prevList[idx].role === "user"
      ) {
        const list = [...prevList];
        list[idx] = { role: "user", content: text };
        history = list.slice(0, idx + 1);
        voiceBubbleIndexRef.current = -1;
      } else {
        history = [...prevList, { role: "user", content: text }];
        voiceBubbleIndexRef.current = -1;
      }
      messagesByModeRef.current = { ...messagesByModeRef.current, [mode]: history };
      setMessagesByMode((prev) => ({ ...prev, [mode]: history }));
      const newlyCovered = noteCoverage(history, mode);
      if (mode === "archive") {
        const nextOnboard = recordArchiveUserTurn();
        setOnboardState(nextOnboard);
        setRevealTier(resolveRevealTier(nextOnboard));
        // After some understanding, drop the forced-gate chrome but stay in chat until they leave.
        if (nextOnboard.done) setArchiveOnboardGate(false);
      }

      setLoading(true);
      setLiveCaption("");
      let speaker: ReturnType<typeof createReplySpeaker> | null = null;

      if (mode === "archive" && archiveChatStyleRef.current === "direct") {
        try {
          void fetch(apiPath("/api/profile-fields/turn"), {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              message: text,
              current_field_key:
                DIRECT_ONBOARD_QUESTIONS[archiveDirectIndexRef.current]?.fieldKeys[0] ??
                null,
              recent_messages: history.slice(-12).map((m) => ({
                role: m.role,
                content: m.content,
              })),
            }),
          }).catch(() => undefined);
          const nextIndex = archiveDirectIndexRef.current + 1;
          const reply = directAssistantPrompt(nextIndex);
          const withReply = [...history, { role: "assistant" as const, content: reply }];
          messagesByModeRef.current = {
            ...messagesByModeRef.current,
            archive: withReply,
          };
          setMessagesByMode((prev) => ({ ...prev, archive: withReply }));
          setArchiveDirectIndex(nextIndex);
          if (user?.id) writeStoredArchiveDirectIndex(user.id, nextIndex);
        } finally {
          if (turnRef.current === myTurn) setLoading(false);
        }
        return;
      }

      try {
        const custom = isCustomBotId(mode)
          ? botPrefsRef.current.customBots.find((b) => b.id === mode)
          : undefined;
        let system =
          custom?.systemPrompt ||
          (isHomeAiBot(mode as AITabMode) ? MODE_SYSTEM_PROMPTS[mode as AITabMode] : "");
        if (mode === "archive") {
          system = buildArchiveSystemPrompt(
            user?.nickname || "",
            coveredKeysRef.current,
            probeIdsRef.current,
            { voice: opts?.spoken, messages: history },
          );
        } else if (mode === "companion") {
          system = buildCompanionSystemPrompt({
            archiveComplete,
            coveredKeys: coveredKeysRef.current,
            todayBrief,
            globalFocus: readLocalGlobalFocus(user?.id ?? "") ?? globalFocus,
          });
        } else if (mode === "ideal_girlfriend") {
          system = buildIdealPortraitGuideSystemPrompt({
            prefs: portraitPrefs,
            gender: user?.gender,
          });
        } else if (mode === "plan") {
          const offer = planOfferRef.current;
          const hint = offer
            ? `\n\n${coachingFromFocus(offer.focus, offer.source).coachHint}`
            : "";
          const progress = planTasks.length
            ? `\n\n【任务进度 ${planTasks.filter((t) => t.status === "done").length}/${planTasks.length}】\n${planTasks
                .map((t) => `${t.status === "done" ? "✓" : "○"} ${t.title}`)
                .join("\n")}`
            : "";
          system = `${MODE_SYSTEM_PROMPTS.plan}${hint}${progress}`;
        }
        if (!system) {
          system =
            "你是「合拍AI」助手。只做对话建议与解释，不要打匹配分或改匹配状态。回复简洁。";
        }
        // Personal Agent runtime: fixed prefix + Focus/alignment/Always-on tail (derivative only).
        system = enrichAgentBrief(system, readPersonalAgentState(), {
          nowIso: new Date().toISOString(),
          newInput: text,
        });
        // Memory materials (connectors + conversation): info only, never authorization.
        try {
          const memoryBrief = await fetchMemoryBrief();
          if (memoryBrief) system = `${system}\n\n${memoryBrief}`;
        } catch {
          // Non-blocking: chat still works without memory context.
        }
        if (opts?.spoken && mode !== "archive") system = `${system}${VOICE_TURN_SUFFIX}`;

        if (opts?.spoken) {
          speaker = createReplySpeaker({
            apiPath,
            audioRef,
            voice: speakerForUserGender(user?.gender),
          });
          speechRef.current = speaker;
        }
        const controller = new AbortController();
        chatAbortRef.current = controller;

        const res = await fetch(apiPath("/api/llm/chat"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            system,
            messages: history.map((m) => ({ role: m.role, content: m.content })),
          }),
        });

        if (!res.ok || !res.body) throw new Error("请求失败");

        let assistantText = "";
        let visibleAssistantText = "";
        setMessagesByMode((prev) => ({
          ...prev,
          [mode]: [...(prev[mode] ?? []), { role: "assistant", content: "" }],
        }));

        await readSseJson(res.body, (parsed) => {
          const err = sseEventError(parsed);
          if (err) throw new Error(err);
          const piece = sseEventText(parsed);
          if (!piece) return;
          assistantText += piece;
          const nextVisible = sanitizeAssistantDisplayText(assistantText);
          if (
            speaker &&
            nextVisible.length > visibleAssistantText.length &&
            nextVisible.startsWith(visibleAssistantText)
          ) {
            speaker.push(nextVisible.slice(visibleAssistantText.length));
          }
          visibleAssistantText = nextVisible;
          setMessagesByMode((prev) => {
            const copy = [...(prev[mode] ?? [])];
            copy[copy.length - 1] = {
              role: "assistant",
              content: visibleAssistantText,
            };
            return { ...prev, [mode]: copy };
          });
        });
        if (!visibleAssistantText.trim()) throw new Error("empty_reply");
        // Text chat: bubbles only. TTS only when spoken=true (immersive voice mode).
        if (speaker) await speaker.finish();

        // Only announce progress / ask for connector permission after a real reply.
        if (turnRef.current === myTurn) {
          if (newlyCovered) announceCoverage(newlyCovered);
          if (user?.id) {
            // Progressive authorization: ask only after the reply succeeded and
            // only when this message truly needs a scope.
            void requestConnectorFromText(text).then((req) => {
              if (req && turnRef.current === myTurn) setConnectorRequest(req);
            });
          }
        }

        // OCP-like specialty bots: after enough user turns, write back to archive + delay nudge.
        if (mode === "marriage_priority" || mode === "marriage_story") {
          const finalHistory = messagesByModeRef.current[mode] ?? history;
          const fingerprint = marriageChatFingerprint(mode, finalHistory);
          if (fingerprint) {
            if (mode === "marriage_priority") {
              const lines = priorityLinesFromChat(finalHistory);
              const memory = depositArchiveMemory({
                source: "marriage_priority",
                relationship_priorities: lines,
              });
              void fetch(apiPath("/api/profile"), {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  profile: {
                    archive_memory: memory,
                    priorities: memory.relationship_priorities.slice(0, 12),
                  },
                }),
              }).catch(() => {
                /* local memory saved */
              });
            } else {
              const lines = storyLinesFromChat(finalHistory);
              const memory = depositArchiveMemory({
                source: "marriage_story",
                self_profile: lines,
              });
              void fetch(apiPath("/api/profile"), {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  profile: {
                    archive_memory: memory,
                    self: {
                      ...(typeof user?.profile?.self === "object" && user.profile?.self
                        ? (user.profile.self as Record<string, unknown>)
                        : {}),
                      relationship: lines[0] || undefined,
                      growthPoints: lines.slice(0, 6),
                    },
                  },
                }),
              }).catch(() => {
                /* local memory saved */
              });
            }
            scheduleArchiveDeepenNudge({
              source: mode,
              fingerprint,
              pushProactive: (input) =>
                pushBotProactive(input).then((rows) => setBotStatusRows(rows)),
              onDeliver: (msg) => {
                deliverArchiveSyncToChat(msg);
                void consumeDueArchiveSyncMessages({ forceAll: true });
              },
            });
          }
        }
      } catch (err) {
        const aborted = err instanceof DOMException && err.name === "AbortError";
        if (!aborted && turnRef.current === myTurn) {
          const failText = "抱歉，我暂时无法回复，请稍后再试。";
          setMessagesByMode((prev) => {
            const list = [...(prev[mode] ?? [])];
            const last = list[list.length - 1];
            if (last?.role === "assistant" && !last.content.trim()) {
              list[list.length - 1] = { role: "assistant", content: failText };
            } else {
              list.push({ role: "assistant", content: failText });
            }
            return { ...prev, [mode]: list };
          });
        }
      } finally {
        if (speaker && speechRef.current === speaker) speechRef.current = null;
        if (turnRef.current === myTurn) setLoading(false);
      }
    },
    [
      aiMode,
      loading,
      archiveComplete,
      portraitPrefs,
      planTasks,
      user?.id,
      user?.gender,
      user?.nickname,
      user?.profile,
      todayBrief,
      globalFocus,
      noteCoverage,
      announceCoverage,
      rememberOffer,
      deliverArchiveSyncToChat,
    ],
  );

  const interruptAssistant = useCallback(() => {
    turnRef.current += 1;
    speechRef.current?.cancel();
    speechRef.current = null;
    chatAbortRef.current?.abort();
    chatAbortRef.current = null;
    stopAllPlayback(audioRef);
    setLoading(false);
  }, []);

  const switchMode = useCallback(
    (mode: string) => {
      if (chatActive && mode === aiMode) return;
      if (chatActive && mode !== aiMode) {
        dropEmptyVoiceBubble(aiMode);
        voiceBubbleIndexRef.current = -1;
        setLiveCaption("");
      }
      setAiMode(mode);
      if (mode === "companion") setDiaryPhase("structured");
      // 点选 bot 才进入全屏对话（列表 → 聊天）
      setChatActive(true);
      // Open/read: red → yellow when proactive pending.
      void markBotSeen(mode).then((rows) => setBotStatusRows(rows));
      if (mode === "archive") {
        // Specialty-bot deposits land here as delayed proactive assistant lines.
        maybeInjectArchiveSync();
      }
    },
    [aiMode, chatActive, dropEmptyVoiceBubble, maybeInjectArchiveSync],
  );

  const modeParamHandledRef = useRef(false);
  useEffect(() => {
    if (!user || !historyReady || !didDefault || modeParamHandledRef.current) return;
    modeParamHandledRef.current = true;
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const wanted = url.searchParams.get("mode");
    if (!wanted) return;
    if (!isHomeAiBot(wanted as AITabMode) && !isCustomBotId(wanted)) return;
    url.searchParams.delete("mode");
    window.history.replaceState({}, "", url.pathname + url.search);
    switchMode(wanted);
  }, [user, historyReady, didDefault, switchMode]);

  const openCustomBot = useCallback(
    (bot: CustomHomeBot) => {
      setMessagesByMode((prev) => {
        if ((prev[bot.id] ?? []).length > 0) return prev;
        const next = {
          ...prev,
          [bot.id]: [{ role: "assistant" as const, content: bot.opening }],
        };
        messagesByModeRef.current = next;
        return next;
      });
      switchMode(bot.id);
    },
    [switchMode],
  );

  const submitDraft = useCallback(() => {
    const trimmed = draft.trim();
    if (!trimmed || loading) return;
    setDraft("");
    void sendMessage(trimmed);
  }, [draft, loading, sendMessage]);

  if (authLoading || !user || !historyReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080b16]">
        <Loader2 className="h-6 w-6 animate-spin text-[#B5A8F7]" />
      </div>
    );
  }

  const growthPlan = Array.isArray(user.profile?.growth_plan)
    ? (user.profile!.growth_plan as string[])
    : Array.isArray(user.profile?.growthPlan)
      ? (user.profile!.growthPlan as string[])
      : [];

  const showIdealBot =
    idealReady ||
    portraitSuggestion.has_portrait ||
    portraitPrefs.preferenceTags.length > 0;
  const portraitUploadUrl = Object.values(portraitPrefs.picks)
    .map((p) => p?.uploadDataUrl)
    .find((u) => typeof u === "string" && u.startsWith("data:"));
  const primaryBotName = botPrefs.primaryBotName.trim();
  const headerTitle = activeCustom
    ? activeCustom.title
    : aiMode === "archive"
      ? primaryBotName || "VIA"
      : isHomeAiBot(aiMode as AITabMode)
        ? aiBotTitle(aiMode as AITabMode, user.gender)
        : homeBotTitle(aiMode as HomeBotId, user.gender, botPrefs.customBots);
  const headerSub = activeCustom
    ? activeCustom.subtitle
    : aiMode === "plan"
      ? PLAN_PAGE_TITLE
      : isHomeAiBot(aiMode as AITabMode)
        ? aiBotSubtitle(aiMode as AITabMode, user.gender) ||
          (aiMode === "archive" ? "先认识你 · 找人场景之一" : "专属助手")
        : homeBotSubtitle(aiMode as HomeBotId, user.gender, botPrefs.customBots) ||
          "自定义助手";

  const statusByBot = statusMapFromRows(botStatusRows);
  const listPreviews: BotListPreview[] = [
    ...AI_TAB_MODES.map((mode) => {
      const list = messagesByMode[mode] ?? [];
      const last = [...list].reverse().find((m) => m.content.trim() && !m.streaming);
      const status = statusByBot.get(mode);
      const lastProactive =
        mode === "archive" && last
          ? parseArchiveProactiveDisplay(last.content)
          : null;
      return {
        id: mode as HomeBotId,
        preview: lastProactive?.question || status?.preview || last?.content,
        timeLabel: last ? "最近" : undefined,
        statusDot: status?.dot ?? null,
      };
    }),
    ...(["match", "crush"] as HomeBotId[]).map((id) => {
      const status = statusByBot.get(id) || statusByBot.get(id === "match" ? "recommend" : id);
      return {
        id,
        preview: status?.preview || undefined,
        statusDot: status?.dot ?? null,
      };
    }),
    ...botPrefs.customBots.map((bot) => {
      const list = messagesByMode[bot.id] ?? [];
      const last = [...list].reverse().find((m) => m.content.trim() && !m.streaming);
      const status = statusByBot.get(bot.id);
      return {
        id: bot.id as HomeBotId,
        preview: status?.preview || last?.content || bot.subtitle,
        timeLabel: last ? "最近" : undefined,
        statusDot: status?.dot ?? null,
      };
    }),
  ];

  return (
    <div
      className="flex flex-col overflow-hidden bg-gradient-to-b from-[#080b16] to-[#0d1020]"
      style={{
        ...visualViewportShellStyle(viewport),
        ["--ha2-safe-top" as string]: `${viewport.safeTop}px`,
        ["--ha2-safe-bottom" as string]: `${viewport.safeBottom}px`,
        ["--ha2-keyboard-inset" as string]: `${viewport.keyboardInset}px`,
      }}
      data-ha2-keyboard={viewport.keyboardOpen ? "open" : "closed"}
    >
      <div className="flex min-h-0 flex-1">
        {!chatActive ? (
          <BotListHome
            archiveComplete={archiveComplete}
            planVisible={Boolean(planOffer)}
            idealReady={showIdealBot}
            heartbeatActive={heartbeatActive}
            prefs={botPrefs}
            onPrefsChange={setBotPrefs}
            revealTier={revealTier}
            previews={listPreviews}
            onSelectAi={(mode) => switchMode(mode)}
            onSelectCustom={(bot) => openCustomBot(bot)}
            onSelectRoute={(href) => router.push(href)}
          />
        ) : (
        <div className="relative mx-auto flex min-w-0 w-full max-w-md flex-1 flex-col overflow-x-hidden">
      <header
        className="relative z-10 flex shrink-0 items-center justify-between gap-3 px-4 pb-3"
        style={{ paddingTop: "calc(0.75rem + var(--ha2-safe-top, env(safe-area-inset-top, 0px)))" }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              interruptAssistant();
              if (archiveOnboardGate || shouldForceArchiveOnboard(readArchiveOnboardState())) {
                finishArchiveOnboardToHome();
                return;
              }
              setChatActive(false);
              const arrived = markHomeArrived();
              setOnboardState(arrived);
              setRevealTier(resolveRevealTier(arrived));
            }}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#B5A8F7] hover:bg-white/5"
            aria-label="返回助手列表"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          {aiMode !== "archive" ? (
            <>
              <div className="h-8 w-8 shrink-0 rounded-full bg-gradient-to-br from-[#B5A8F7] to-[#B5A8F7] flex items-center justify-center">
                <Sparkles className="h-4 w-4 text-[#080b16]" />
              </div>
              <div className="min-w-0">
                {headerTitle ? (
                  <h1 className="truncate text-base font-medium text-[#F5F7FF]">{headerTitle}</h1>
                ) : null}
                <p className="truncate text-[11px] text-[#a5adc2]">{headerSub}</p>
              </div>
            </>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {aiMode !== "archive" ? (
            <Link
              href="/"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#a5adc2] hover:bg-white/5 hover:text-[#F5F7FF]"
              aria-label="返回首页"
              title="返回首页"
            >
              <Home className="h-5 w-5" />
            </Link>
          ) : null}
          <Link
            href="/me"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#B5A8F7] hover:bg-white/5"
            aria-label="我的画像"
            title="AI 对我的总结"
          >
            <UserRound className="h-5 w-5" />
          </Link>
          {aiMode === "archive" ? (
            <div className="flex shrink-0 rounded-full border border-white/10 bg-white/5 p-0.5">
              {(
                [
                  { id: "flexible" as const, label: "柔和" },
                  { id: "direct" as const, label: "高效" },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  disabled={loading}
                  aria-pressed={archiveChatStyle === option.id}
                  onClick={() => {
                    if (option.id === archiveChatStyle) return;
                    interruptAssistant();
                    const nextStyle = option.id;
                    const uid = user?.id;
                    // Park the current thread under its own style before switching.
                    if (uid) {
                      writeStoredArchiveStyleThread(
                        uid,
                        archiveChatStyleRef.current,
                        messagesByModeRef.current.archive ?? [],
                      );
                    }
                    // 柔和 / 高效 are two separate threads: show only the target
                    // style's own transcript so direct questions never leak into 柔和.
                    const botName = botPrefsRef.current.primaryBotName.trim();
                    const nickname = (user?.nickname || "").trim();
                    let nextArchive: Message[];
                    if (nextStyle === "direct") {
                      let cached = uid
                        ? readStoredArchiveStyleThread(uid, "direct")
                        : [];
                      if (botName) {
                        cached = stripArchiveBotNamePrompt(cached);
                      }
                      nextArchive = ensureDirectArchiveOpening(cached);
                      if (nextArchive.length === 0) {
                        nextArchive = freshArchiveThreadForStyle({
                          style: "direct",
                          nickname,
                          botName,
                        });
                      }
                      if (!botName) {
                        nextArchive = ensureArchiveBotNamePrompt(
                          nextArchive,
                          botName,
                        );
                      }
                    } else {
                      let cached = uid
                        ? readStoredArchiveStyleThread(uid, "flexible")
                        : [];
                      if (botName) {
                        cached = stripArchiveBotNamePrompt(cached);
                      }
                      nextArchive = cached.length
                        ? cached
                        : freshArchiveThreadForStyle({
                            style: "flexible",
                            nickname,
                            botName,
                          });
                      if (!botName) {
                        nextArchive = ensureArchiveBotNamePrompt(
                          nextArchive,
                          botName,
                        );
                      }
                    }
                    messagesByModeRef.current = {
                      ...messagesByModeRef.current,
                      archive: nextArchive,
                    };
                    setMessagesByMode((prev) => ({
                      ...prev,
                      archive: nextArchive,
                    }));
                    setArchiveChatStyle(nextStyle);
                    if (uid) {
                      writeStoredArchiveChatStyle(uid, nextStyle);
                      writeStoredArchiveStyleThread(uid, nextStyle, nextArchive);
                    }
                    void fetch(apiPath("/api/profile"), {
                      method: "POST",
                      credentials: "include",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        profile: { onboarding_v11_style: nextStyle },
                      }),
                    }).catch(() => undefined);
                  }}
                  className={`rounded-full px-2.5 py-1 text-[11px] transition disabled:opacity-40 ${
                    archiveChatStyle === option.id
                      ? "bg-[#B5A8F7] text-[#080b16]"
                      : "text-[#a5adc2] hover:text-[#F5F7FF]"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          ) : null}
          {(archiveOnboardGate || (aiMode === "archive" && shouldForceArchiveOnboard(onboardState))) && (
            <button
              type="button"
              onClick={() => {
                interruptAssistant();
                finishArchiveOnboardToHome();
              }}
              className="shrink-0 rounded-full border border-white/15 px-3 py-1.5 text-[11px] text-[#B5A8F7] hover:bg-white/5"
            >
              先去主页
            </button>
          )}
        </div>
      </header>

      {user.isGuest ? (
        <div className="ha2-keyboard-collapse mx-4 mb-2 flex shrink-0 items-center justify-between gap-2 rounded-xl border border-[#B5A8F7]/25 bg-[#B5A8F7]/10 px-3 py-2">
          <span className="text-[11px] leading-4 text-[#F5F7FF]">
            体验模式 · 注册后保存你的记录
          </span>
          <Link
            href="/register"
            className="shrink-0 rounded-full bg-[#B5A8F7] px-2.5 py-1 text-[11px] font-medium text-[#080b16]"
          >
            注册保存
          </Link>
        </div>
      ) : null}

      {aiMode === "companion" && (
        <div className="ha2-keyboard-collapse">
        <TodayBriefCard
          brief={todayBrief}
          loading={todayLoading}
          error={todayError}
          focus={globalFocus}
          city={todayCity}
          permissions={todayPermissions}
          locationLoading={locationLoading}
          onRefresh={() => void loadTodayBrief(true)}
          onChat={(text) => void sendMessage(text, "companion")}
          onSaveCity={(city) => void saveTodayCity(city)}
          onGrantLocation={grantLocation}
          onTogglePermission={toggleTodayPermission}
        />
        </div>
      )}

      {aiMode === "archive" && (
        <div className="ha2-keyboard-collapse mx-5 mb-2 shrink-0 rounded-2xl bg-white/5 px-4 py-3">
          <div className="flex items-center justify-between text-[10px] text-[#a5adc2]">
            <span>对话进度</span>
            <span>
              {archiveProgress}% · {archiveDetailLabel}
            </span>
          </div>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#B5A8F7] to-[#B5A8F7] transition-all duration-500"
              style={{ width: `${archiveProgress}%` }}
            />
          </div>
          {progressiveTip ? (
            <ProgressiveBotCreateTip
              tip={progressiveTip}
              onCreate={() => createProgressiveCatalogBot(progressiveTip)}
              onDismiss={() =>
                applyProgressiveTipState(
                  dismissProgressiveTip(progressiveTipState, progressiveTip.milestone),
                )
              }
            />
          ) : null}
        </div>
      )}

      {aiMode === "plan" && (
        <div className="ha2-keyboard-collapse mx-5 mb-2 max-h-[28vh] shrink-0 overflow-y-auto rounded-2xl bg-white/5 px-4 py-3">
          <p className="text-sm font-medium text-[#F5F7FF]">{PLAN_PAGE_TITLE}</p>
          <p className="mt-1 text-[11px] text-[#a5adc2]">
            围绕你的情况给出练习计划，不改匹配状态。
          </p>
          <div className="mt-3 rounded-xl bg-white/5 px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold text-[#F5F7FF]">计划导读</p>
              <button
                type="button"
                className="text-[11px] font-semibold text-[#B5A8F7]"
                onClick={() => setPlanIntroCollapsed((v) => !v)}
              >
                {planIntroCollapsed ? "展开" : "收起"}
              </button>
            </div>
            {planIntroCollapsed ? (
              <p className="mt-1 text-[11px] text-[#a5adc2]">
                为何选这份计划 · 怎么执行 · 完成后有什么好处
              </p>
            ) : (
              <div className="mt-2 space-y-2">
                <div>
                  <p className="text-[11px] font-semibold text-[#F5F7FF]">为何给你这份计划</p>
                  <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-[#a5adc2]">
                    {planIntro.why}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#F5F7FF]">怎么执行</p>
                  <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-[#a5adc2]">
                    {planIntro.how}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#F5F7FF]">完成后有什么好处</p>
                  <ul className="mt-1 space-y-1">
                    {planIntro.benefits.map((item, i) => (
                      <li key={i} className="text-[11px] text-[#a5adc2]">
                        · {item}
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  className="w-full rounded-lg border border-white/10 py-1.5 text-[11px] font-semibold text-[#B5A8F7]"
                  onClick={() => setPlanIntroCollapsed(true)}
                >
                  知道了
                </button>
              </div>
            )}
          </div>
          {growthPlan.length > 0 && (
            <ul className="mt-2 space-y-1">
              {growthPlan.slice(0, 5).map((item, i) => (
                <li key={i} className="text-xs text-[#F5F7FF]">{`${i + 1}. ${item}`}</li>
              ))}
            </ul>
          )}
          {!planConfirmed && (
            <button
              type="button"
              onClick={() => {
                const tasks = planOffer
                  ? coachingFromFocus(planOffer.focus, planOffer.source).tasks
                  : derivePlanTasksFromLocalProfile(
                      (user?.profile as Record<string, unknown> | undefined) || null,
                    );
                const quote = planOffer ? planOffer.focus.slice(0, 24) : "";
                setPlanTasks(tasks);
                setPlanConfirmed(true);
                setMessagesByMode((prev) => ({
                  ...prev,
                  plan: [
                    ...prev.plan,
                    {
                      role: "assistant",
                      content: quote
                        ? `好，就按「${quote}」来。这 ${tasks.length} 项是围绕这句话的练习，你也可以直接说想换成哪种帮助。`
                        : `好，计划已确认。我按你的自我短板与理想对象画像安排了 ${tasks.length} 项练习任务。先从第一项开始打卡吧。`,
                    },
                  ],
                }));
              }}
              className="mt-3 w-full rounded-xl bg-[#B5A8F7] py-2 text-xs font-semibold text-[#080b16]"
            >
              确认提升计划
            </button>
          )}
          {planConfirmed && planTasks.length > 0 && (
            <ul className="mt-3 space-y-2">
              <li className="text-[11px] text-[#a5adc2]">
                进度 {planTasks.filter((t) => t.status === "done").length}/{planTasks.length}
              </li>
              {planTasks.map((task) => (
                <li key={task.id}>
                  <button
                    type="button"
                    className="text-left text-xs text-[#F5F7FF]"
                    onClick={() =>
                      setPlanTasks((prev) =>
                        prev.map((t) =>
                          t.id === task.id
                            ? { ...t, status: t.status === "done" ? "pending" : "done" }
                            : t,
                        ),
                      )
                    }
                  >
                    {task.status === "done" ? "✓" : "○"} {task.title}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {aiMode === "ideal_girlfriend" && (
        <IdealPartnerPortraitPanel
          prefs={portraitPrefs}
          onChange={setPortraitPrefs}
          onPersist={persistPortraitPrefs}
          viewerGender={user.gender}
          withBasePath={withBasePath}
          onSeedChat={(text) => {
            void sendMessage(text, "ideal_girlfriend");
          }}
        />
      )}

      {showComposer && (
        <>
          {/* min-h-0: let messages scroll instead of pushing composer off-screen */}
          <div ref={scrollRef} className="ha2-chat-transcript min-h-0 flex-1 overflow-y-auto overscroll-contain hp-scroll-touch px-5 pb-4">
            <div className="flex flex-col gap-4">
              {messages.map((msg, idx) => {
                const displayContent =
                  msg.role === "assistant"
                    ? sanitizeAssistantDisplayText(msg.content)
                    : msg.content;
                const proactiveCard =
                  msg.role === "assistant" &&
                  aiMode === "archive" &&
                  !msg.streaming
                    ? parseArchiveProactiveDisplay(displayContent)
                    : null;
                // Display-only dedupe: the same daily proactive message can be
                // persisted twice; never show identical copies in the chat.
                if (
                  proactiveCard &&
                  messages.some(
                    (prev, i) =>
                      i < idx &&
                      prev.role === "assistant" &&
                      prev.content === msg.content,
                  )
                ) {
                  return null;
                }
                return (
                <div
                  key={idx}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  {msg.role === "assistant" && (
                    aiMode === "ideal_girlfriend" && portraitUploadUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={portraitUploadUrl}
                        alt=""
                        className="mr-2 mt-1 h-7 w-7 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <div className="mr-2 mt-1 h-7 w-7 shrink-0 rounded-full bg-gradient-to-br from-[#B5A8F7] to-[#B5A8F7] flex items-center justify-center">
                        <Sparkles className="h-3.5 w-3.5 text-[#080b16]" />
                      </div>
                    )
                  )}
                  {proactiveCard ? (
                    <ArchiveProactiveCard data={proactiveCard} />
                  ) : (
                    <div
                      className={`max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        msg.role === "user"
                          ? "bg-[#B5A8F7] text-[#080b16]"
                          : "bg-white/[0.06] text-[#F5F7FF] backdrop-blur-md"
                      } ${msg.streaming ? "opacity-80" : ""}`}
                    >
                      {displayContent || (msg.streaming ? "…" : "")}
                    </div>
                  )}
                </div>
                );
              })}
              {loading && (
                <div className="flex justify-start">
                  <div className="rounded-2xl bg-white/[0.06] px-4 py-3">
                    <Loader2 className="h-4 w-4 animate-spin text-[#B5A8F7]" />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div
            className="relative z-10 w-full min-w-0 max-w-full shrink-0 overflow-x-hidden px-4 pt-3 sm:px-5"
            style={{
              // Shrink safe-bottom smoothly with keyboardInset (avoids footer jump/flash).
              paddingBottom:
                "calc(0.75rem + max(0px, var(--ha2-safe-bottom, 0px) - var(--ha2-keyboard-inset, 0px)))",
            }}
          >
            {connectorNote ? (
              <div className="mb-2 flex items-start justify-between gap-2 rounded-xl bg-white/[0.06] px-3 py-2 text-[11px] text-[#F5F7FF]">
                <span className="min-w-0 flex-1 leading-relaxed">{connectorNote}</span>
                <button
                  type="button"
                  className="shrink-0 text-[#a5adc2]"
                  onClick={() => setConnectorNote(null)}
                >
                  知道了
                </button>
              </div>
            ) : null}
            {connectorRequest ? (
              <div className="mb-2 rounded-2xl border border-[#B5A8F7]/30 bg-[#B5A8F7]/10 px-3 py-2 text-xs">
                <p className="leading-relaxed text-[#F5F7FF]">
                  「{connectorRequest.connectorLabel}」需要读取「{connectorRequest.scopeLabel}」——
                  {connectorRequest.scopeDescription}
                </p>
                <p className="mt-0.5 text-[11px] text-[#a5adc2]">{connectorRequest.reason}</p>
                <div className="mt-1.5 flex flex-wrap gap-3 text-[11px]">
                  <button
                    type="button"
                    disabled={connectorBusy}
                    className="text-[#B5A8F7] disabled:opacity-40"
                    onClick={() => {
                      if (connectorBusy) return;
                      const req = connectorRequest;
                      setConnectorBusy(true);
                      void decideConnectorScope(req.connectorId, req.scopeId, "grant").then(
                        (res) => {
                          setConnectorBusy(false);
                          setConnectorRequest(null);
                          setConnectorNote(
                            res.ok
                              ? res.note || "已授权该范围"
                              : res.error || "操作失败，请稍后再试",
                          );
                        },
                      );
                    }}
                  >
                    允许该范围
                  </button>
                  <button
                    type="button"
                    disabled={connectorBusy}
                    className="text-[#a5adc2] disabled:opacity-40"
                    onClick={() => {
                      if (connectorBusy) return;
                      const req = connectorRequest;
                      setConnectorBusy(true);
                      void decideConnectorScope(req.connectorId, req.scopeId, "deny").then(
                        (res) => {
                          setConnectorBusy(false);
                          setConnectorRequest(null);
                          if (!res.ok) {
                            setConnectorNote(res.error || "操作失败，请稍后再试");
                          }
                        },
                      );
                    }}
                  >
                    暂不允许
                  </button>
                  <button
                    type="button"
                    className="text-[#a5adc2]"
                    onClick={() => setConnectorRequest(null)}
                  >
                    关闭
                  </button>
                </div>
                <p className="mt-1 text-[10px] leading-relaxed text-[#a5adc2]">
                  {connectorRequest.configured
                    ? "只读取该范围摘要，可随时在设置中撤回。"
                    : "服务端未配置该渠道 OAuth：仅记录授权，不会读取或同步真实数据。"}
                  记忆只影响方案与表达，不产生授权。
                </p>
              </div>
            ) : null}
            {aiMode === "companion" && diaryPhase === "structured" ? (
              <DiaryComposer
                disabled={loading}
                onSubmit={({ text }) => {
                  setDiaryPhase("free");
                  void sendMessage(text, "companion");
                }}
              />
            ) : (
              <>
                {aiMode === "companion" ? (
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[11px] text-[#a5adc2]">记好了 · 也可以继续聊聊</p>
                    <button
                      type="button"
                      className="text-[11px] text-[#B5A8F7]"
                      disabled={loading}
                      onClick={() => setDiaryPhase("structured")}
                    >
                      再记一笔
                    </button>
                  </div>
                ) : null}
                <div className="flex w-full min-w-0 max-w-full items-end gap-2">
                  <input
                    type="text"
                    value={draft}
                    enterKeyHint="send"
                    maxLength={500}
                    placeholder={
                      aiMode === "archive"
                        ? archiveChatStyle === "direct"
                          ? "直接输入你的回答…"
                          : "说说真实想法…"
                        : aiMode === "companion"
                          ? "想说什么都可以…"
                          : aiMode === "ideal_girlfriend"
                            ? "描述偏好，或问我怎么对比…"
                            : aiMode === "marriage_priority"
                              ? "说说你最看重的条件…"
                              : aiMode === "marriage_story"
                                ? "讲一段你的故事…"
                                : aiMode === "self_improve"
                                  ? "想提高哪一件小事…"
                                  : isCustomBotId(aiMode)
                                    ? "说说你的需求…"
                                    : "输入消息..."
                    }
                    aria-label="输入消息"
                    className="h-10 min-w-0 flex-1 rounded-full bg-white/[0.06] px-4 text-sm text-[#F5F7FF] outline-none placeholder:text-[#a5adc2] focus:ring-1 focus:ring-[#B5A8F7]/50"
                    onChange={(e) => setDraft(e.target.value.slice(0, 500))}
                    onFocus={() => {
                      if (typeof window !== "undefined") window.scrollTo(0, 0);
                    }}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing) return;
                      if (e.key === "Enter") {
                        e.preventDefault();
                        submitDraft();
                      }
                    }}
                  />
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      interruptAssistant();
                      setImmersive(true);
                    }}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#B5A8F7]/15 text-[#B5A8F7] disabled:opacity-40"
                    aria-label="进入连续对话"
                  >
                    <Mic className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    disabled={loading || draft.trim().length === 0}
                    onClick={submitDraft}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#B5A8F7] text-[#080b16] disabled:bg-white/[0.06] disabled:text-[#a5adc2]"
                    aria-label="发送"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {coverageTip && showComposer && (
        <div
          className="pointer-events-none absolute left-5 right-5 z-40"
          style={{
            top: "calc(0.75rem + var(--ha2-safe-top, env(safe-area-inset-top, 0px)) + 3.25rem)",
          }}
        >
          <div className="rounded-2xl bg-[#B5A8F7] px-4 py-3 text-center text-sm font-semibold text-[#080b16] shadow-lg">
            ✧ {coverageTip}
          </div>
        </div>
      )}
        </div>
        )}
      </div>

      {!chatActive ? <HomeTabs active="bots" /> : null}

      <ImmersiveVoice
        open={immersive}
        showProgress={aiMode === "archive"}
        progress={archiveProgress}
        progressLabel={aiMode === "archive" ? archiveDetailLabel : "陪聊"}
        assistantText={
          [...messages].reverse().find((m) => m.role === "assistant" && m.content.trim())?.content ||
          ""
        }
        onBargeIn={interruptAssistant}
        onClose={() => {
          interruptAssistant();
          setImmersive(false);
        }}
        onUtterance={async (text) => {
          await sendMessage(text, aiModeRef.current, { spoken: true });
        }}
      />
    </div>
  );
}
