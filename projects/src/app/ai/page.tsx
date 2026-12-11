"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BotListHome, type BotListPreview } from "@/components/bot-list-home";
import { DiaryComposer } from "@/components/diary-composer";
import { ImmersiveVoice } from "@/components/immersive-voice";
import { fetchHasMutualContact } from "@/components/bottom-nav";
import { formatDiaryFieldsAsMessage } from "@/lib/diary-format";
import { useAuth } from "@/lib/auth-context";
import { apiPath } from "@/lib/base-path";
import { createReplySpeaker, stopAllPlayback } from "@/lib/browser-tts";
import { speakerForUserGender } from "@/lib/tts-speaker";
import { hasCompletedOnboarding } from "@/lib/onboarding-status";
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
  HA2_IDEAL_GF_STORAGE_KEY,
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
  buildIdealGirlfriendSystemPrompt,
  defaultAITabMode,
  derivePlanTasksFromLocalProfile,
  derivePlanIntroFromLocalProfile,
  deriveSuggestionsFromLocalProfile,
  idealGfSummaryMeta,
  idealPartnerCopy,
  inferCoveredFromMessages,
  isArchiveCompleteFromProfile,
  isIdealGirlfriendProfileReady,
  mergeIdealGfTagPool,
  visibleAiBots,
  type AITabMode,
  type LocalIdealGfProfile,
} from "@/lib/ai-tab";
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
import {
  applyFocusNudgeToCompanion,
  ensureDemoMatchInterest,
  fetchBotStatus,
  statusMapFromRows,
  markBotReplied,
  markBotSeen,
  type BotStatusRow,
} from "@/lib/bot-status";
import {
  enrichAgentBrief,
  markNudgeShown,
  maybeBuildVisibilityNudge,
  readPersonalAgentState,
  writePersonalAgentState,
} from "@/lib/personal-agent";
import {
  coachingFromFocus,
  growthFocusFromMessages,
  offerFromGrowthText,
  offerFromRejectionReason,
  readPlanOffer,
  readRejectionNotices,
  type PlanOffer,
} from "@/lib/plan-offer";
import { ChevronLeft, Sparkles, Loader2, Mic, Send } from "lucide-react";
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

export default function AITabPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const viewport = useVisualViewportLock();
  const archiveComplete = isArchiveCompleteFromProfile(user?.profile ?? null);
  const portraitSuggestion = deriveSuggestionsFromLocalProfile(
    (user?.profile as Record<string, unknown> | null | undefined) ?? null,
  );
  const portraitLine = [
    portraitSuggestion.ideal_partner_profile.length
      ? `理想对象：${portraitSuggestion.ideal_partner_profile.slice(0, 4).join("、")}`
      : "",
    portraitSuggestion.relationship_priorities.length
      ? `优先级：${portraitSuggestion.relationship_priorities.slice(0, 3).join("、")}`
      : "",
    portraitSuggestion.self_profile.length
      ? `沟通画像：${portraitSuggestion.self_profile.slice(0, 3).join("、")}`
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const [aiMode, setAiMode] = useState<string>("companion");
  /** companion: riji structured questions first, then free chat */
  const [diaryPhase, setDiaryPhase] = useState<"structured" | "free">("structured");
  const [didDefault, setDidDefault] = useState(false);
  const [historyReady, setHistoryReady] = useState(false);
  const allowPersistRef = useRef(false);
  const [messagesByMode, setMessagesByMode] = useState<Record<string, Message[]>>({
    archive: [{ role: "assistant", content: archiveOpeningMessage("") }],
    companion: [{ role: "assistant", content: OPENING_MESSAGES.companion }],
    plan: [{ role: "assistant", content: OPENING_MESSAGES.plan }],
    ideal_girlfriend: [{ role: "assistant", content: OPENING_MESSAGES.ideal_girlfriend }],
    marriage_priority: [{ role: "assistant", content: OPENING_MESSAGES.marriage_priority }],
    marriage_story: [{ role: "assistant", content: OPENING_MESSAGES.marriage_story }],
    dating_steward: [{ role: "assistant", content: OPENING_MESSAGES.dating_steward }],
    message_coach: [{ role: "assistant", content: OPENING_MESSAGES.message_coach }],
    emotion_care: [{ role: "assistant", content: OPENING_MESSAGES.emotion_care }],
    self_improve: [{ role: "assistant", content: OPENING_MESSAGES.self_improve }],
  });
  const [planOffer, setPlanOffer] = useState<PlanOffer | null>(null);
  const planOfferRef = useRef<PlanOffer | null>(null);
  const [planConfirmed, setPlanConfirmed] = useState(false);
  const [planTasks, setPlanTasks] = useState<LocalPlanTask[]>([]);
  const [planIntroCollapsed, setPlanIntroCollapsed] = useState(false);
  const planIntro = planOffer
    ? coachingFromFocus(planOffer.focus, planOffer.source)
    : derivePlanIntroFromLocalProfile(
        (user?.profile as Record<string, unknown> | undefined) || null,
        planTasks.length || 3,
      );
  const [idealEditing, setIdealEditing] = useState(true);
  const [idealReady, setIdealReady] = useState(false);
  const [idealDescription, setIdealDescription] = useState("");
  const [idealPersonalityText, setIdealPersonalityText] = useState("");
  const [idealTags, setIdealTags] = useState<string[]>([]);
  const [idealTagPool, setIdealTagPool] = useState<string[]>(() =>
    mergeIdealGfTagPool(portraitSuggestion.suggested_personality_tags),
  );
  const [idealPhotoDataUrl, setIdealPhotoDataUrl] = useState("");
  const [, setIdealSummaryMeta] = useState("无标签");
  const [idealSaveHint, setIdealSaveHint] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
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
    if (authLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
  }, [authLoading, router, user]);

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
        setMessagesByMode((prev) => {
          const next = { ...prev };
          const modeKeys = new Set([
            ...AI_TAB_MODES,
            ...Object.keys(saved).filter((k) => isCustomBotId(k)),
            ...botPrefsRef.current.customBots.map((b) => b.id),
          ]);
          for (const mode of modeKeys) {
            const list = saved[mode];
            if (!Array.isArray(list) || list.length === 0) continue;
            next[mode] = list
              .filter(
                (m) =>
                  (m.role === "user" || m.role === "assistant") &&
                  typeof m.content === "string" &&
                  m.content.trim().length > 0,
              )
              .map((m) => ({ role: m.role, content: m.content }));
          }
          messagesByModeRef.current = next;
          return next;
        });
        const companionSaved = (saved.companion ?? []).filter(
          (m) =>
            (m.role === "user" || m.role === "assistant") &&
            typeof m.content === "string" &&
            m.content.trim().length > 0,
        );
        const companionHasUser = companionSaved.some((m) => m.role === "user");
        if (!companionHasUser) {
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
  }, []);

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
      if (prev.archive.length === 1 && prev.archive[0].role === "assistant") {
        return {
          ...prev,
          archive: [{ role: "assistant", content: archiveOpeningMessage(nick) }],
        };
      }
      return prev;
    });
  }, [user]);

  const applyIdealTagState = useCallback(
    (selected: string[], pool?: string[], hasPhoto = false, fromPortrait = false) => {
      const sel = selected.slice(0, 12);
      const all = mergeIdealGfTagPool([...(pool || selected), ...sel]);
      setIdealTags(sel);
      setIdealTagPool(all);
      setIdealSummaryMeta(idealGfSummaryMeta(sel, hasPhoto, fromPortrait));
    },
    [],
  );

  const loadLocalIdealGf = useCallback(() => {
    const suggestion = deriveSuggestionsFromLocalProfile(
      (user?.profile as Record<string, unknown> | null | undefined) ?? null,
    );
    try {
      const fromDb = (user?.profile as { ideal_girlfriend?: LocalIdealGfProfile } | null)
        ?.ideal_girlfriend;
      const raw = localStorage.getItem(HA2_IDEAL_GF_STORAGE_KEY);
      const fromLocal = raw ? (JSON.parse(raw) as LocalIdealGfProfile) : null;
      const saved = fromDb && typeof fromDb === "object" ? fromDb : fromLocal;
      if (!saved || typeof saved !== "object") {
        const tags = suggestion.suggested_personality_tags;
        setIdealDescription(suggestion.suggested_description || "");
        setIdealPersonalityText(suggestion.suggested_personality_text || "");
        setIdealPhotoDataUrl("");
        setIdealReady(false);
        setIdealEditing(true);
        applyIdealTagState(tags, tags, false, suggestion.has_portrait);
        return;
      }
      const tags =
        saved.personality_tags?.length
          ? saved.personality_tags
          : suggestion.suggested_personality_tags;
      const description = saved.description || suggestion.suggested_description || "";
      const personalityText =
        saved.personality_text || suggestion.suggested_personality_text || "";
      const photo = saved.photo_path || "";
      const ready =
        isIdealGirlfriendProfileReady({
          description,
          personality_tags: tags,
          personality_text: personalityText,
        }) && suggestion.has_portrait;
      setIdealDescription(description);
      setIdealPersonalityText(personalityText);
      setIdealPhotoDataUrl(photo);
      setIdealReady(ready);
      setIdealEditing(!ready);
      applyIdealTagState(tags || [], tags || [], !!photo, suggestion.has_portrait);
    } catch {
      const tags = suggestion.suggested_personality_tags;
      applyIdealTagState([], tags, false, false);
    }
  }, [applyIdealTagState, user?.profile]);

  useEffect(() => {
    if (!user) return;
    if (aiMode !== "ideal_girlfriend") return;
    loadLocalIdealGf();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: mode + profile only
  }, [user, aiMode, user?.profile]);

  useEffect(() => {
    if (aiMode === "archive") {
      refreshArchiveProgress(messagesByMode.archive);
    }
  }, [aiMode, messagesByMode.archive, refreshArchiveProgress]);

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
    (historyMsgs: Message[], mode: string) => {
      if (mode !== "archive" && mode !== "companion") return;
      const nextCovered = inferCoveredFromMessages(historyMsgs);
      const oldSet = new Set(coveredKeysRef.current);
      const newly = nextCovered.find((k) => !oldSet.has(k));
      coveredKeysRef.current = nextCovered;
      if (mode === "archive") {
        const depth = archiveDepthFromMessages(historyMsgs);
        probeIdsRef.current = depth.probeIds;
        setArchiveProgress(depth.percent);
        setArchiveDetailLabel(`${depth.done}/${depth.total}`);
      }
      if (newly) {
        setCoverageTip(`对你的「${archiveTopicLabel(newly)}」了解增加了`);
        if (coverageTipTimerRef.current != null) window.clearTimeout(coverageTipTimerRef.current);
        coverageTipTimerRef.current = window.setTimeout(() => {
          setCoverageTip(null);
          coverageTipTimerRef.current = null;
        }, 2600);
      }
    },
    [],
  );

  const sendMessage = useCallback(
    async (
      text: string,
      mode: string = aiMode,
      opts?: { reuseVoiceBubble?: boolean; spoken?: boolean },
    ) => {
      if (!text.trim() || loading) return;
      // User reply clears yellow (and red if they skipped an explicit open).
      void markBotReplied(mode).then((rows) => setBotStatusRows(rows));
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
      noteCoverage(history, mode);
      if (mode === "archive") {
        const nextOnboard = recordArchiveUserTurn();
        setOnboardState(nextOnboard);
        setRevealTier(resolveRevealTier(nextOnboard));
        // After some understanding, drop the forced-gate chrome but stay in chat until they leave.
        if (nextOnboard.done) setArchiveOnboardGate(false);
      }

      if (
        mode === "ideal_girlfriend" &&
        (!idealReady ||
          !isIdealGirlfriendProfileReady({
            description: idealDescription,
            personality_tags: idealTags,
            personality_text: idealPersonalityText,
          }))
      ) {
        setMessagesByMode((prev) => ({
          ...prev,
          [mode]: [
            ...(prev[mode] ?? []),
            { role: "assistant", content: "请先完善理想对象档案（描述 + 性格）后再开始对话。" },
          ],
        }));
        return;
      }

      setLoading(true);
      setLiveCaption("");
      let speaker: ReturnType<typeof createReplySpeaker> | null = null;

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
            { voice: opts?.spoken },
          );
        } else if (mode === "companion") {
          system = buildCompanionSystemPrompt({
            archiveComplete,
            coveredKeys: coveredKeysRef.current,
          });
        } else if (mode === "ideal_girlfriend") {
          system = buildIdealGirlfriendSystemPrompt({
            description: idealDescription,
            personalityTags: idealTags,
            personalityText: idealPersonalityText,
            hasPhoto: !!idealPhotoDataUrl,
            gender: user?.gender,
            portrait: {
              self_profile: portraitSuggestion.self_profile,
              ideal_partner_profile: portraitSuggestion.ideal_partner_profile,
              relationship_priorities: portraitSuggestion.relationship_priorities,
            },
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

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let assistantText = "";
        setMessagesByMode((prev) => ({
          ...prev,
          [mode]: [...(prev[mode] ?? []), { role: "assistant", content: "" }],
        }));

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");
          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const data = line.slice(6).trim();
            if (data === "[DONE]") continue;
            try {
              const parsed = JSON.parse(data);
              if (parsed.content) {
                assistantText += parsed.content;
                speaker?.push(parsed.content);
                setMessagesByMode((prev) => {
                  const copy = [...(prev[mode] ?? [])];
                  copy[copy.length - 1] = { role: "assistant", content: assistantText };
                  return { ...prev, [mode]: copy };
                });
              }
            } catch {
              /* skip */
            }
          }
        }
        // Text chat: bubbles only. TTS only when spoken=true (immersive voice mode).
        if (speaker) await speaker.finish();
      } catch (err) {
        const aborted = err instanceof DOMException && err.name === "AbortError";
        if (!aborted && turnRef.current === myTurn) {
          setMessagesByMode((prev) => ({
            ...prev,
            [mode]: [
              ...(prev[mode] ?? []),
              { role: "assistant", content: "抱歉，我暂时无法回复，请稍后再试。" },
            ],
          }));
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
      idealDescription,
      idealTags,
      idealPersonalityText,
      idealPhotoDataUrl,
      idealReady,
      planTasks,
      user?.gender,
      user?.nickname,
      portraitSuggestion,
      noteCoverage,
      rememberOffer,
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
    },
    [aiMode, chatActive, dropEmptyVoiceBubble],
  );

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
      <div className="flex min-h-screen items-center justify-center bg-[#0E0B1A]">
        <Loader2 className="h-6 w-6 animate-spin text-[#F5C9A8]" />
      </div>
    );
  }

  const growthPlan = Array.isArray(user.profile?.growth_plan)
    ? (user.profile!.growth_plan as string[])
    : Array.isArray(user.profile?.growthPlan)
      ? (user.profile!.growthPlan as string[])
      : [];

  const idealCopy = idealPartnerCopy(user.gender);
  const showIdealBot =
    portraitSuggestion.has_portrait ||
    idealReady ||
    isIdealGirlfriendProfileReady({
      description: idealDescription,
      personality_tags: idealTags,
      personality_text: idealPersonalityText,
    });
  const headerTitle = activeCustom
    ? activeCustom.title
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
      return {
        id: mode as HomeBotId,
        preview: status?.preview || last?.content,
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
      className="flex flex-col overflow-hidden bg-gradient-to-b from-[#0E0B1A] to-[#1A1430]"
      style={{
        ...visualViewportShellStyle(viewport),
        ["--ha2-safe-top" as string]: `${viewport.safeTop}px`,
        ["--ha2-safe-bottom" as string]: `${viewport.safeBottom}px`,
        ["--ha2-keyboard-inset" as string]: `${viewport.keyboardInset}px`,
      }}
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
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#F5C9A8] hover:bg-white/5"
            aria-label="返回助手列表"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="h-8 w-8 shrink-0 rounded-full bg-gradient-to-br from-[#F5C9A8] to-[#9B7FE8] flex items-center justify-center">
            <Sparkles className="h-4 w-4 text-[#0E0B1A]" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-medium text-[#F2EDE5]">{headerTitle}</h1>
            <p className="truncate text-[11px] text-[#9C95A8]">{headerSub}</p>
          </div>
        </div>
        {(archiveOnboardGate || (aiMode === "archive" && shouldForceArchiveOnboard(onboardState))) && (
          <button
            type="button"
            onClick={() => {
              interruptAssistant();
              finishArchiveOnboardToHome();
            }}
            className="shrink-0 rounded-full border border-white/15 px-3 py-1.5 text-[11px] text-[#F5C9A8] hover:bg-white/5"
          >
            先去主页
          </button>
        )}
      </header>

      {aiMode === "archive" && (
        <div className="mx-5 mb-2 shrink-0 rounded-2xl bg-white/5 px-4 py-3">
          <div className="flex items-center justify-between text-[10px] text-[#9C95A8]">
            <span>对话进度</span>
            <span>
              {archiveProgress}% · {archiveDetailLabel}
            </span>
          </div>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#F5C9A8] to-[#9B7FE8] transition-all duration-500"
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
        <div className="mx-5 mb-2 max-h-[28vh] shrink-0 overflow-y-auto rounded-2xl bg-white/5 px-4 py-3">
          <p className="text-sm font-medium text-[#F2EDE5]">{PLAN_PAGE_TITLE}</p>
          <p className="mt-1 text-[11px] text-[#9C95A8]">
            先看这份计划为什么围绕这句话、怎么练、练完有什么变化。内容跟着你说的话，或对方告诉你的拒绝理由走。也可以让助手换成相近的帮助。不会改匹配状态。
          </p>
          <div className="mt-3 rounded-xl bg-white/5 px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold text-[#F2EDE5]">计划导读</p>
              <button
                type="button"
                className="text-[11px] font-semibold text-[#F5C9A8]"
                onClick={() => setPlanIntroCollapsed((v) => !v)}
              >
                {planIntroCollapsed ? "展开" : "收起"}
              </button>
            </div>
            {planIntroCollapsed ? (
              <p className="mt-1 text-[11px] text-[#9C95A8]">
                为何选这份计划 · 怎么执行 · 完成后有什么好处
              </p>
            ) : (
              <div className="mt-2 space-y-2">
                <div>
                  <p className="text-[11px] font-semibold text-[#F2EDE5]">为何给你这份计划</p>
                  <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-[#9C95A8]">
                    {planIntro.why}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#F2EDE5]">怎么执行</p>
                  <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-[#9C95A8]">
                    {planIntro.how}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#F2EDE5]">完成后有什么好处</p>
                  <ul className="mt-1 space-y-1">
                    {planIntro.benefits.map((item, i) => (
                      <li key={i} className="text-[11px] text-[#9C95A8]">
                        · {item}
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  className="w-full rounded-lg border border-white/10 py-1.5 text-[11px] font-semibold text-[#F5C9A8]"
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
                <li key={i} className="text-xs text-[#F2EDE5]">{`${i + 1}. ${item}`}</li>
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
              className="mt-3 w-full rounded-xl bg-[#F5C9A8] py-2 text-xs font-semibold text-[#0E0B1A]"
            >
              确认提升计划
            </button>
          )}
          {planConfirmed && planTasks.length > 0 && (
            <ul className="mt-3 space-y-2">
              <li className="text-[11px] text-[#9C95A8]">
                进度 {planTasks.filter((t) => t.status === "done").length}/{planTasks.length}
              </li>
              {planTasks.map((task) => (
                <li key={task.id}>
                  <button
                    type="button"
                    className="text-left text-xs text-[#F2EDE5]"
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
        <div className="mx-5 mb-2 shrink-0 rounded-2xl bg-white/5 px-3 py-2">
          <div className="flex items-center gap-2">
            <p className="min-w-0 flex-1 truncate text-xs text-[#F2EDE5]">
              {idealReady && !idealEditing
                ? idealDescription || idealCopy.pageTitle
                : idealCopy.pageTitle}
            </p>
            {idealReady && (
              <button
                type="button"
                className="shrink-0 text-[11px] text-[#F5C9A8]"
                onClick={() => {
                  setIdealSaveHint(null);
                  setIdealEditing((open) => !open);
                }}
              >
                {idealEditing ? "收起" : "编辑"}
              </button>
            )}
          </div>
          {idealEditing ? (
            <div className="mt-2 max-h-[28dvh] space-y-2 overflow-y-auto overscroll-contain hp-scroll-touch">
              <label className="block text-[11px] text-[#9C95A8]">理想对象描述</label>
              {portraitLine ? (
                <p className="line-clamp-2 text-[11px] leading-snug text-[#9C95A8]">{portraitLine}</p>
              ) : (
                <p className="text-[11px] text-[#f0b27a]">暂无足够画像，请先完成引导总结。</p>
              )}
              <textarea
                value={idealDescription}
                onChange={(e) => setIdealDescription(e.target.value)}
                rows={2}
                placeholder="外貌、气质、价值观、相处方式…"
                maxLength={800}
                className="w-full rounded-xl bg-white/5 px-3 py-2 text-sm text-[#F2EDE5]"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#9C95A8]">性格标签（画像建议优先）</span>
                <button
                  type="button"
                  className="text-[11px] text-[#F5C9A8] disabled:opacity-40"
                  disabled={!portraitSuggestion.has_portrait}
                  onClick={() => {
                    if (!portraitSuggestion.has_portrait) {
                      setIdealSaveHint("画像不足：请先完成引导 总结中的理想对象/计划");
                      return;
                    }
                    const tags = portraitSuggestion.suggested_personality_tags;
                    setIdealPersonalityText(portraitSuggestion.suggested_personality_text);
                    if (!idealDescription.trim()) {
                      setIdealDescription(portraitSuggestion.suggested_description);
                    }
                    applyIdealTagState(tags, tags, !!idealPhotoDataUrl, true);
                    setIdealSaveHint("已应用理想对象画像性格");
                  }}
                >
                  应用画像性格
                </button>
              </div>
              <p className="text-[10px] text-[#6B6578]">点选添加，再点或点 × 删除</p>
              <div className="flex flex-wrap gap-1.5">
                {idealTagPool.map((tag) => {
                  const on = idealTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        const next = on
                          ? idealTags.filter((t) => t !== tag)
                          : [...idealTags, tag].slice(0, 12);
                        applyIdealTagState(next, idealTagPool, !!idealPhotoDataUrl, false);
                      }}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] ${
                        on ? "bg-[#F5C9A8] text-[#0E0B1A]" : "bg-white/10 text-[#9C95A8]"
                      }`}
                      aria-pressed={on}
                      title={on ? `移除「${tag}」` : `添加「${tag}」`}
                    >
                      <span>{tag}</span>
                      {on ? (
                        <span className="text-[13px] leading-none opacity-80" aria-hidden>
                          ×
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
              <label className="block text-[11px] text-[#9C95A8]">性格补充</label>
              <input
                value={idealPersonalityText}
                onChange={(e) => setIdealPersonalityText(e.target.value)}
                placeholder="画像建议会自动填入，可微调…"
                className="w-full rounded-xl bg-white/5 px-3 py-2 text-sm text-[#F2EDE5]"
              />
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  if (file.size > 1.5 * 1024 * 1024) {
                    setIdealSaveHint("照片过大（请选小于约 1.5MB 的图片）");
                    return;
                  }
                  const reader = new FileReader();
                  reader.onload = () => {
                    const dataUrl = typeof reader.result === "string" ? reader.result : "";
                    setIdealPhotoDataUrl(dataUrl);
                    setIdealSummaryMeta(
                      idealGfSummaryMeta(idealTags, !!dataUrl, portraitSuggestion.has_portrait),
                    );
                    setIdealSaveHint(null);
                  };
                  reader.onerror = () => setIdealSaveHint("读取照片失败");
                  reader.readAsDataURL(file);
                }}
              />
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="flex w-full items-center gap-3 rounded-xl bg-white/5 px-3 py-2 text-left"
              >
                {idealPhotoDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={idealPhotoDataUrl}
                    alt="理想形象参考"
                    className="h-10 w-10 rounded-lg object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-[10px] text-[#9C95A8]">
                    无照片
                  </div>
                )}
                <div>
                  <p className="text-[11px] text-[#F5C9A8]">
                    {idealPhotoDataUrl ? "已选照片 · 点此更换" : "选择形象参考照片"}
                  </p>
                  <p className="text-[10px] text-[#6B6578]">照片仅作虚拟伴侣形象参考 · 仅本机</p>
                </div>
              </button>
              {idealSaveHint && (
                <p className="text-[11px] text-[#f0b27a]">{idealSaveHint}</p>
              )}
              <button
                type="button"
                onClick={() => {
                  let description = idealDescription.trim();
                  let personality_tags = idealTags;
                  let personality_text = idealPersonalityText.trim();
                  if (
                    !personality_tags.length &&
                    !personality_text &&
                    portraitSuggestion.has_portrait
                  ) {
                    personality_tags = portraitSuggestion.suggested_personality_tags;
                    personality_text = portraitSuggestion.suggested_personality_text;
                    if (!description) description = portraitSuggestion.suggested_description;
                    setIdealTags(personality_tags);
                    setIdealPersonalityText(personality_text);
                    setIdealDescription(description);
                  }
                  const profile: LocalIdealGfProfile = {
                    description,
                    personality_tags,
                    personality_text,
                    photo_path: idealPhotoDataUrl || "",
                  };
                  if (!portraitSuggestion.has_portrait) {
                    setIdealSaveHint("画像不足：请先完成引导 中的理想对象偏好/提升计划");
                    return;
                  }
                  if (!isIdealGirlfriendProfileReady(profile)) {
                    setIdealSaveHint("请填写描述，并应用或选择性格");
                    return;
                  }
                  try {
                    localStorage.setItem(HA2_IDEAL_GF_STORAGE_KEY, JSON.stringify(profile));
                  } catch {
                    setIdealSaveHint("本地保存失败（照片可能过大）");
                    return;
                  }
                  const stored = {
                    ...profile,
                    photo_path:
                      profile.photo_path && profile.photo_path.length > 120_000
                        ? ""
                        : profile.photo_path,
                  };
                  void fetch(apiPath("/api/profile"), {
                    method: "POST",
                    credentials: "include",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ profile: { ideal_girlfriend: stored } }),
                  }).catch(() => {
                    setIdealSaveHint("已记在这台设备上，写到账号失败");
                  });
                  setIdealReady(true);
                  setIdealEditing(false);
                  setIdealSaveHint(null);
                  applyIdealTagState(
                    personality_tags,
                    personality_tags,
                    !!profile.photo_path,
                    true,
                  );
                  setMessagesByMode((prev) => ({
                    ...prev,
                    ideal_girlfriend: [
                      {
                        role: "assistant",
                        content:
                          "我是按你的沟通画像、理想对象偏好与关系优先级塑造的理想伴侣。想先聊聊今天的心情，还是做一次沟通演练？",
                      },
                    ],
                  }));
                }}
                className="w-full rounded-xl bg-[#F5C9A8] py-2 text-xs font-semibold text-[#0E0B1A]"
              >
                保存并开始互动
              </button>
            </div>
          ) : null}
        </div>
      )}

      {showComposer && (
        <>
          {/* min-h-0: let messages scroll instead of pushing composer off-screen */}
          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain hp-scroll-touch px-5 pb-4">
            <div className="flex flex-col gap-4">
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  {msg.role === "assistant" && (
                    aiMode === "ideal_girlfriend" && idealPhotoDataUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={idealPhotoDataUrl}
                        alt=""
                        className="mr-2 mt-1 h-7 w-7 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <div className="mr-2 mt-1 h-7 w-7 shrink-0 rounded-full bg-gradient-to-br from-[#F5C9A8] to-[#9B7FE8] flex items-center justify-center">
                        <Sparkles className="h-3.5 w-3.5 text-[#0E0B1A]" />
                      </div>
                    )
                  )}
                  <div
                    className={`max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === "user"
                        ? "bg-[#F5C9A8] text-[#0E0B1A]"
                        : "bg-white/[0.06] text-[#F2EDE5] backdrop-blur-md"
                    } ${msg.streaming ? "opacity-80" : ""}`}
                  >
                    {msg.content || (msg.streaming ? "…" : "")}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex justify-start">
                  <div className="rounded-2xl bg-white/[0.06] px-4 py-3">
                    <Loader2 className="h-4 w-4 animate-spin text-[#F5C9A8]" />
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
            {aiMode === "companion" && diaryPhase === "structured" ? (
              <DiaryComposer
                disabled={loading}
                onSubmit={({ fields }) => {
                  setDiaryPhase("free");
                  void sendMessage(formatDiaryFieldsAsMessage(fields), "companion");
                }}
              />
            ) : (
              <>
                {aiMode === "companion" ? (
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[11px] text-[#9C95A8]">结构化已完成 · 可以自由聊</p>
                    <button
                      type="button"
                      className="text-[11px] text-[#F5C9A8]"
                      disabled={loading}
                      onClick={() => setDiaryPhase("structured")}
                    >
                      再写一篇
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
                        ? "说说真实想法…"
                        : aiMode === "companion"
                          ? "继续聊聊今天…"
                          : aiMode === "ideal_girlfriend"
                            ? "和你的理想对象聊聊…"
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
                    className="h-10 min-w-0 flex-1 rounded-full bg-white/[0.06] px-4 text-sm text-[#F2EDE5] outline-none placeholder:text-[#9C95A8] focus:ring-1 focus:ring-[#F5C9A8]/50"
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
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5C9A8]/15 text-[#F5C9A8] disabled:opacity-40"
                    aria-label="进入连续对话"
                  >
                    <Mic className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    disabled={loading || draft.trim().length === 0}
                    onClick={submitDraft}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5C9A8] text-[#0E0B1A] disabled:bg-white/[0.06] disabled:text-[#9C95A8]"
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
        <div className="pointer-events-none absolute left-5 right-5 bottom-36 z-40">
          <div className="rounded-2xl bg-[#F5C9A8] px-4 py-3 text-sm font-semibold text-[#0E0B1A] shadow-lg">
            ✧ {coverageTip}
          </div>
        </div>
      )}
        </div>
        )}
      </div>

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
