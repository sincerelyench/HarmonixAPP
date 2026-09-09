import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAppStore } from "../store/app";
import { useToastStore } from "../store/toast";
import { getDiscoverTopics, type DiscoverTopic } from "../api/ai";
import {
  streamCompanionChat,
  listCompanionSessions,
  getCompanionSession,
  type CompanionChatMeta,
  type SessionSummary,
} from "../api/companion";
import {
  getOnboardSession,
  streamOnboardChat,
  getUser,
  getRelationshipProfile,
  type OnboardChatMeta,
} from "../api/user";
import {
  getImprovementSession,
  streamImprovementChat,
  draftImprovementPlan,
  confirmImprovementPlan,
  type ImprovementChatMeta,
  type ImprovementFocus,
  type ImprovementProgress,
  type ImprovementTask,
} from "../api/improvement";
import { VoiceListenOverlay } from "../components/VoiceListenOverlay";
import { IdealGirlfriendPanel } from "../components/IdealGirlfriendPanel";
import { ImprovementTasksPanel } from "../components/ImprovementTasksPanel";
import {
  AI_TAB_MODES,
  ARCHIVE_ALL_TOPICS,
  ARCHIVE_TOPIC_LABELS,
  aiTabLabel,
  defaultAITabMode,
  idealPartnerCopy,
  isArchiveComplete,
  type AITabMode,
} from "../utils/aiTab";
import type { VoiceMode } from "../api/voice";

type Message = {
  id: number;
  from: "ai" | "user";
  text: string;
  streaming?: boolean;
};

type PresentedVoice = { mode: VoiceMode; title: string };

function firstNewlyCovered(prev: string[], next: string[]): string | null {
  const oldSet = new Set(prev);
  for (const key of ARCHIVE_ALL_TOPICS) {
    if (next.includes(key) && !oldSet.has(key)) return key;
  }
  return null;
}

function IconSparkle({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="white" stroke="none">
      <path d="M12 2l2.09 6.26L20 10l-5.91 1.74L12 18l-2.09-6.26L4 10l5.91-1.74z" />
    </svg>
  );
}

function IconSend() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  );
}

function IconPhone() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

function IconWave() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12h2M6 8v8M10 5v14M14 8v8M18 10v4M22 12h0" />
    </svg>
  );
}

function TypingIndicator() {
  return (
    <div className="flex items-end gap-2 mb-3">
      <div
        className="flex items-center justify-center rounded-full shrink-0"
        style={{ width: 32, height: 32, background: "linear-gradient(135deg, #C4786B, #8B3A3A)" }}
      >
        <IconSparkle size={14} />
      </div>
      <div className="px-4 py-3 rounded-2xl rounded-bl-sm bg-white shadow-sm">
        <div className="flex gap-1 items-center h-4">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="w-1.5 h-1.5 rounded-full bg-[#C4786B]"
              style={{ animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function DiscoverPage() {
  const navigate = useNavigate();
  const userId = useAppStore((s) => s.currentUserId);
  const pushToast = useToastStore((s) => s.push);

  const profileQuery = useQuery({
    queryKey: ["ai-tab-user", userId],
    queryFn: () => getUser(),
    staleTime: 30_000,
  });
  const archiveComplete = isArchiveComplete(profileQuery.data?.onboarding_stage);

  const [aiMode, setAiMode] = useState<AITabMode>("companion");
  const [didApplyDefault, setDidApplyDefault] = useState(false);

  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [companionSessionId, setCompanionSessionId] = useState<string | null>(null);
  const [archiveSessionId, setArchiveSessionId] = useState<string | null>(null);
  const [archiveCovered, setArchiveCovered] = useState<string[]>([]);
  const [archiveCanExtract, setArchiveCanExtract] = useState(false);
  const [coverageTip, setCoverageTip] = useState<string | null>(null);
  const coverageTipTimerRef = useRef<number | null>(null);
  const skipCoverageTipRef = useRef(true);
  const [planSessionId, setPlanSessionId] = useState<string | null>(null);
  const [planPhase, setPlanPhase] = useState("discover");
  const [proposedFocus, setProposedFocus] = useState<ImprovementFocus[]>([]);
  const [planItems, setPlanItems] = useState<string[]>([]);
  const [growthPlan, setGrowthPlan] = useState<string[]>([]);
  const [planTasks, setPlanTasks] = useState<ImprovementTask[]>([]);
  const [planTodayTasks, setPlanTodayTasks] = useState<ImprovementTask[]>([]);
  const [planDayIndex, setPlanDayIndex] = useState(0);
  const [planDailyBrief, setPlanDailyBrief] = useState<string | null>(null);
  const [planProgress, setPlanProgress] = useState<ImprovementProgress | null>(null);
  const [planRationale, setPlanRationale] = useState("");
  const [planHowToExecute, setPlanHowToExecute] = useState("");
  const [planExpectedOutcomes, setPlanExpectedOutcomes] = useState<string[]>([]);
  const [planIntroCollapsed, setPlanIntroCollapsed] = useState(true);
  const [planDetailsOpen, setPlanDetailsOpen] = useState(false);
  const [planPanelCollapsed, setPlanPanelCollapsed] = useState(true);
  const [planTasksCollapsed, setPlanTasksCollapsed] = useState(true);
  const [planDrafting, setPlanDrafting] = useState(false);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [voice, setVoice] = useState<PresentedVoice | null>(null);
  const [confirming, setConfirming] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const topicsQuery = useQuery({
    queryKey: ["discover-topics", userId],
    queryFn: getDiscoverTopics,
    staleTime: 5 * 60 * 1000,
    enabled: aiMode === "companion",
  });

  useEffect(() => {
    if (didApplyDefault || profileQuery.isLoading) return;
    setAiMode(defaultAITabMode(archiveComplete));
    setDidApplyDefault(true);
  }, [archiveComplete, didApplyDefault, profileQuery.isLoading]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, isStreaming]);

  const presentCoverageTip = useCallback((topicKey: string) => {
    const label = ARCHIVE_TOPIC_LABELS[topicKey] ?? topicKey;
    setCoverageTip(`对你的「${label}」了解增加了`);
    if (coverageTipTimerRef.current != null) window.clearTimeout(coverageTipTimerRef.current);
    coverageTipTimerRef.current = window.setTimeout(() => {
      setCoverageTip(null);
      coverageTipTimerRef.current = null;
    }, 2600);
  }, []);

  const applyCoveredTopics = useCallback(
    (next: string[]) => {
      setArchiveCovered((prev) => {
        if (!skipCoverageTipRef.current) {
          const newly = firstNewlyCovered(prev, next);
          if (newly) presentCoverageTip(newly);
        }
        skipCoverageTipRef.current = false;
        return next;
      });
    },
    [presentCoverageTip],
  );

  const loadCompanion = useCallback(async () => {
    abortRef.current?.abort();
    setMessages([]);
    setCompanionSessionId(null);
    try {
      const list = await listCompanionSessions();
      setSessions(list);
    } catch {
      setSessions([]);
    }
    try {
      const profile = await getRelationshipProfile();
      setGrowthPlan(profile.growth_plan ?? []);
    } catch {
      /* optional */
    }
  }, []);

  const loadArchive = useCallback(async () => {
    abortRef.current?.abort();
    setMessages([]);
    try {
      const session = await getOnboardSession();
      setArchiveSessionId(session.session_id);
      skipCoverageTipRef.current = true;
      setArchiveCovered(session.covered_topics ?? []);
      setArchiveCanExtract(session.can_extract);
      const history = session.history ?? [];
      if (history.length > 0) {
        setMessages(
          history.map((h, i) => ({
            id: i,
            from: h.role === "assistant" ? "ai" : "user",
            text: h.content,
          })),
        );
      } else if (session.opening_message) {
        setMessages([{ id: 0, from: "ai", text: session.opening_message }]);
      }
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "档案会话加载失败");
      setMessages([{ id: 0, from: "ai", text: "档案会话暂时不可用，请稍后重试。" }]);
    }
  }, [pushToast]);

  const loadPlan = useCallback(async () => {
    abortRef.current?.abort();
    setMessages([]);
    try {
      const [session, profile] = await Promise.all([
        getImprovementSession(),
        getRelationshipProfile().catch(() => null),
      ]);
      setPlanSessionId(session.session_id);
      setPlanPhase(session.phase);
      setProposedFocus(session.proposed_focus ?? []);
      setPlanItems(session.plan_items ?? []);
      setPlanTasks(session.tasks ?? []);
      setPlanTodayTasks(session.today_tasks ?? []);
      setPlanDayIndex(session.day_index ?? 0);
      setPlanDailyBrief(session.daily_brief ?? null);
      setPlanProgress(session.progress ?? null);
      setPlanRationale(session.rationale ?? "");
      setPlanHowToExecute(session.how_to_execute ?? "");
      setPlanExpectedOutcomes(session.expected_outcomes ?? []);
      if (session.session_id) {
        setPlanIntroCollapsed(
          localStorage.getItem(`plan_intro_collapsed_${session.session_id}`) === "1",
        );
      }
      setPlanDetailsOpen(false);
      if (profile?.growth_plan?.length) setGrowthPlan(profile.growth_plan);
      else if (session.plan_items?.length) setGrowthPlan(session.plan_items);

      const needsDraft =
        session.phase !== "coaching" &&
        (session.proposed_focus?.length ?? 0) > 0 &&
        (!(session.plan_items?.length) || !(session.rationale || "").trim());
      if (needsDraft) {
        setPlanDrafting(true);
        try {
          const keys = (session.proposed_focus ?? []).map((f) => f.key);
          const drafted = await draftImprovementPlan(
            session.session_id,
            keys.length ? keys : null,
          );
          setPlanPhase(drafted.phase);
          setProposedFocus(drafted.proposed_focus ?? []);
          setPlanItems(drafted.plan_items ?? []);
          setPlanTasks(drafted.tasks ?? []);
          setPlanRationale(drafted.rationale ?? "");
          setPlanHowToExecute(drafted.how_to_execute ?? "");
          setPlanExpectedOutcomes(drafted.expected_outcomes ?? []);
          if (drafted.plan_items?.length) setGrowthPlan(drafted.plan_items);
          if (drafted.progress) setPlanProgress(drafted.progress);
        } catch (draftErr) {
          pushToast(
            "error",
            draftErr instanceof Error ? draftErr.message : "计划预览生成失败",
          );
        } finally {
          setPlanDrafting(false);
        }
      }

      if (session.history?.length) {
        setMessages(
          session.history.map((h, i) => ({
            id: i,
            from: h.role === "assistant" || h.role === "ai" ? "ai" : "user",
            text: h.content,
          })),
        );
      } else if (session.opening_message) {
        setMessages([{ id: 0, from: "ai", text: session.opening_message }]);
      }
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "提升计划加载失败");
      setMessages([{ id: 0, from: "ai", text: "提升教练暂时不可用，请稍后重试。" }]);
    }
  }, [pushToast]);

  useEffect(() => {
    if (!didApplyDefault) return;
    if (aiMode === "companion") void loadCompanion();
    else if (aiMode === "archive") void loadArchive();
    else if (aiMode === "plan") void loadPlan();
  }, [aiMode, didApplyDefault, loadCompanion, loadArchive, loadPlan]);

  const handleSend = (textOverride?: string) => {
    const textToSend = (textOverride ?? draft).trim();
    if (!textToSend || isStreaming) return;

    const userMsgId = Date.now();
    const aiMsgId = userMsgId + 1;
    setMessages((prev) => [
      ...prev,
      { id: userMsgId, from: "user", text: textToSend },
      { id: aiMsgId, from: "ai", text: "", streaming: true },
    ]);
    setDraft("");
    setIsStreaming(true);
    abortRef.current?.abort();

    const onDelta = (chunk: string) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === aiMsgId ? { ...m, text: m.text + chunk } : m)),
      );
    };
    const finish = () => {
      setMessages((prev) =>
        prev.map((m) => (m.id === aiMsgId ? { ...m, streaming: false } : m)),
      );
      setIsStreaming(false);
      inputRef.current?.focus();
    };
    const onError = (errMsg: string) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === aiMsgId ? { ...m, text: errMsg, streaming: false } : m)),
      );
      setIsStreaming(false);
    };

    if (aiMode === "archive") {
      abortRef.current = streamOnboardChat(
        textToSend,
        archiveSessionId,
        onDelta,
        (meta: OnboardChatMeta) => {
          applyCoveredTopics(meta.covered_topics ?? []);
          setArchiveCanExtract(meta.can_extract);
        },
        finish,
        onError,
      );
    } else if (aiMode === "companion") {
      abortRef.current = streamCompanionChat(
        textToSend,
        companionSessionId,
        onDelta,
        (meta: CompanionChatMeta) => {
          setCompanionSessionId(meta.session_id);
          if (meta.covered_topics) applyCoveredTopics(meta.covered_topics);
        },
        finish,
        onError,
      );
    } else if (aiMode === "plan") {
      abortRef.current = streamImprovementChat(
        textToSend,
        planSessionId,
        onDelta,
        (meta: ImprovementChatMeta) => {
          setPlanSessionId(meta.session_id);
          setPlanPhase(meta.phase);
          if (meta.proposed_focus) setProposedFocus(meta.proposed_focus);
          if (meta.plan_items) {
            setPlanItems(meta.plan_items);
            setGrowthPlan(meta.plan_items);
          }
          if (meta.tasks) setPlanTasks(meta.tasks);
          if (meta.rationale) setPlanRationale(meta.rationale);
          if (meta.how_to_execute) setPlanHowToExecute(meta.how_to_execute);
          if (meta.expected_outcomes) setPlanExpectedOutcomes(meta.expected_outcomes);
          if (meta.today_tasks) setPlanTodayTasks(meta.today_tasks);
          if (typeof meta.day_index === "number") setPlanDayIndex(meta.day_index);
          if (meta.daily_brief !== undefined) setPlanDailyBrief(meta.daily_brief ?? null);
          if (meta.progress) setPlanProgress(meta.progress);
          if (
            meta.phase === "awaiting_confirm" &&
            (meta.proposed_focus?.length ?? 0) > 0 &&
            !(meta.plan_items?.length) &&
            meta.session_id
          ) {
            void (async () => {
              setPlanDrafting(true);
              try {
                const keys = (meta.proposed_focus ?? []).map((f) => f.key);
                const drafted = await draftImprovementPlan(
                  meta.session_id,
                  keys.length ? keys : null,
                );
                setPlanPhase(drafted.phase);
                setPlanItems(drafted.plan_items ?? []);
                setPlanTasks(drafted.tasks ?? []);
                setPlanRationale(drafted.rationale ?? "");
                setPlanHowToExecute(drafted.how_to_execute ?? "");
                setPlanExpectedOutcomes(drafted.expected_outcomes ?? []);
                if (drafted.plan_items?.length) setGrowthPlan(drafted.plan_items);
              } catch (draftErr) {
                pushToast(
                  "error",
                  draftErr instanceof Error ? draftErr.message : "计划预览生成失败",
                );
              } finally {
                setPlanDrafting(false);
              }
            })();
          }
        },
        finish,
        onError,
      );
    }
  };

  const handleRegeneratePlan = async () => {
    if (!planSessionId || planDrafting || confirming) return;
    setPlanDrafting(true);
    try {
      const keys = proposedFocus.map((f) => f.key);
      const drafted = await draftImprovementPlan(
        planSessionId,
        keys.length ? keys : null,
        true,
      );
      setPlanPhase(drafted.phase);
      setPlanItems(drafted.plan_items ?? []);
      setPlanTasks(drafted.tasks ?? []);
      setPlanRationale(drafted.rationale ?? "");
      setPlanHowToExecute(drafted.how_to_execute ?? "");
      setPlanExpectedOutcomes(drafted.expected_outcomes ?? []);
      if (drafted.plan_items?.length) setGrowthPlan(drafted.plan_items);
      pushToast("success", "已重新生成计划预览");
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "重新生成失败");
    } finally {
      setPlanDrafting(false);
    }
  };

  const handleConfirmPlan = async () => {
    if (!planSessionId || confirming || planDrafting) return;
    setConfirming(true);
    try {
      const keys = proposedFocus.map((f) => f.key);
      const result = await confirmImprovementPlan(planSessionId, keys.length ? keys : null);
      setPlanPhase(String(result.phase ?? "coaching"));
      if (Array.isArray(result.plan_items)) {
        setPlanItems(result.plan_items as string[]);
        setGrowthPlan(result.plan_items as string[]);
      }
      if (Array.isArray(result.tasks)) setPlanTasks(result.tasks as ImprovementTask[]);
      if (Array.isArray(result.today_tasks)) setPlanTodayTasks(result.today_tasks as ImprovementTask[]);
      if (typeof result.day_index === "number") setPlanDayIndex(result.day_index);
      if (typeof result.daily_brief === "string") setPlanDailyBrief(result.daily_brief);
      if (typeof result.rationale === "string") setPlanRationale(result.rationale);
      if (typeof result.how_to_execute === "string") setPlanHowToExecute(result.how_to_execute);
      if (Array.isArray(result.expected_outcomes)) {
        setPlanExpectedOutcomes(result.expected_outcomes as string[]);
      }
      if (result.progress && typeof result.progress === "object") {
        setPlanProgress(result.progress as ImprovementProgress);
      }
      pushToast("success", "提升计划已确认，今日任务已安排");
      setPlanDetailsOpen(false);
      setPlanPanelCollapsed(true);
      await loadPlan();
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "确认失败");
    } finally {
      setConfirming(false);
    }
  };

  const openVoiceForMode = () => {
    // Default voice assistant entry is companion / 陪聊 (not listening / onboarding).
    if (aiMode === "plan" || aiMode === "ideal_girlfriend") return;
    setVoice({ mode: "companion", title: "陪聊模式" });
  };

  const viewerGender = profileQuery.data?.gender;
  const idealCopy = idealPartnerCopy(viewerGender);

  const headerTitle =
    aiMode === "archive"
      ? "完善档案"
      : aiMode === "plan"
        ? "提升计划"
        : aiMode === "ideal_girlfriend"
          ? idealCopy.pageTitle
          : "合拍助手";

  const placeholder =
    aiMode === "archive"
      ? "说说和婚恋相关的真实想法…"
      : aiMode === "plan"
        ? "说说你想提升的方向或任务进展…"
        : "把你现在最真实的想法发给我…";

  const planDoneCount = planProgress?.done ?? planTasks.filter((t) => t.status === "done").length;
  const planTotalCount = planProgress?.total ?? planTasks.length;
  const planSummaryLine =
    planPhase === "coaching"
      ? planDayIndex > 0
        ? `第 ${planDayIndex} 天 · 进度 ${planDoneCount}/${planTotalCount || "—"}`
        : `进度 ${planDoneCount}/${planTotalCount || "—"}`
      : "待确认";

  return (
    <div className="relative h-full flex flex-col" style={{ background: "#F4F6FA" }}>
      {/* Header — plan mode drops the title row so chat keeps the viewport */}
      {aiMode !== "plan" ? (
      <div className="flex items-center justify-between px-4 pt-2 pb-1 shrink-0">
        <p className="text-base font-bold text-slate-800">{headerTitle}</p>
        <div className="flex items-center gap-2">
          {aiMode !== "ideal_girlfriend" && (
            <button
              type="button"
              onClick={openVoiceForMode}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-slate-700 bg-white shadow-sm"
            >
              <IconPhone />
              通话
            </button>
          )}
          {aiMode === "companion" && (
            <button
              type="button"
              onClick={() => setShowHistory(true)}
              className="text-xs px-3 py-1.5 rounded-full bg-white text-slate-600 shadow-sm"
            >
              历史
            </button>
          )}
        </div>
      </div>
      ) : null}

      {/* Mode switcher */}
      <div className="px-3 py-2 shrink-0">
        <div className="flex p-1 rounded-full gap-0.5" style={{ background: "#E8ECF2" }}>
          {AI_TAB_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => {
                setAiMode(mode);
                if (mode === "plan") {
                  setPlanPanelCollapsed(true);
                  setPlanDetailsOpen(false);
                }
              }}
              className="flex-1 py-2 rounded-full text-[10px] sm:text-xs font-semibold transition leading-tight px-0.5"
              style={
                aiMode === mode
                  ? { background: "white", color: "#1e293b", boxShadow: "0 1px 4px rgba(0,0,0,0.08)" }
                  : { color: "#94a3b8" }
              }
            >
              {aiTabLabel(mode, viewerGender)}
            </button>
          ))}
        </div>
      </div>

      {aiMode === "ideal_girlfriend" && (
        <IdealGirlfriendPanel active gender={viewerGender} />
      )}

      {/* Archive: six facets with covered state (TOPIC_LABELS_ZH) + extract CTA */}
      {aiMode === "archive" && (
        <div className="mx-4 mb-2 px-4 py-3 rounded-2xl bg-white shadow-sm shrink-0">
          <div className="flex items-center justify-between text-[10px] text-slate-400">
            <span>对话进度</span>
            <span>
              {Math.round((ARCHIVE_ALL_TOPICS.filter((t) => archiveCovered.includes(t)).length / ARCHIVE_ALL_TOPICS.length) * 100)}
              % · {ARCHIVE_ALL_TOPICS.filter((t) => archiveCovered.includes(t)).length}/{ARCHIVE_ALL_TOPICS.length}
            </span>
          </div>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-[#C4786B] transition-all duration-500"
              style={{
                width: `${Math.round((ARCHIVE_ALL_TOPICS.filter((t) => archiveCovered.includes(t)).length / ARCHIVE_ALL_TOPICS.length) * 100)}%`,
              }}
            />
          </div>
          <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1">
            {ARCHIVE_ALL_TOPICS.map((key) => {
              const covered = archiveCovered.includes(key);
              return (
                <span
                  key={key}
                  className={`text-[10px] ${covered ? "text-emerald-600 font-semibold" : "text-slate-400/80"}`}
                >
                  {covered ? `✓ ${ARCHIVE_TOPIC_LABELS[key]}` : ARCHIVE_TOPIC_LABELS[key]}
                </span>
              );
            })}
          </div>
          <p className="mt-2 text-[10px] text-slate-400">
            三支柱：自我画像 · 理想对象画像 · 婚恋优先级（六切面映射）
          </p>
          {archiveCanExtract && (
            <div className="mt-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#8B3A3A]">档案已够提炼</span>
              <button
                type="button"
                onClick={() => navigate("/onboarding")}
                className="text-[11px] font-semibold text-[#8B3A3A] whitespace-nowrap"
              >
                去提炼 →
              </button>
            </div>
          )}
        </div>
      )}

      {aiMode === "plan" && (
        <div className="mx-4 mb-2 px-3 py-1.5 rounded-2xl bg-white shadow-sm shrink-0">
          <div className="flex items-center gap-2">
            <p className="min-w-0 flex-1 text-xs font-semibold text-slate-800 truncate">
              {planPanelCollapsed ? "提升计划" : planSummaryLine}
            </p>
            {!planPanelCollapsed ? (
              <>
            {(planPhase === "awaiting_confirm" || proposedFocus.length > 0) && planPhase !== "coaching" ? (
              <button
                type="button"
                disabled={confirming || planDrafting || !planSessionId || (!planItems.length && !planRationale)}
                onClick={() => void handleConfirmPlan()}
                className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-40"
                style={{ background: "linear-gradient(135deg, #C4786B, #8B3A3A)" }}
              >
                {confirming ? "确认中…" : "确认"}
              </button>
            ) : null}
            <button
              type="button"
              className="shrink-0 text-[11px] font-semibold text-[#8B3A3A]"
              onClick={() => {
                setPlanPanelCollapsed(false);
                setPlanDetailsOpen(true);
              }}
            >
              详情
            </button>
              </>
            ) : null}
            <button
              type="button"
              className="shrink-0 text-[11px] font-semibold text-[#8B3A3A]"
              onClick={() => {
                const next = !planPanelCollapsed;
                setPlanPanelCollapsed(next);
                if (next) {
                  setPlanDetailsOpen(false);
                  setPlanIntroCollapsed(true);
                  setPlanTasksCollapsed(true);
                }
              }}
            >
              {planPanelCollapsed ? "展开介绍" : "收起介绍"}
            </button>
          </div>
        </div>
      )}

      {/* Conversation */}
      {aiMode !== "ideal_girlfriend" && (
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-2 min-h-0">
        {messages.length === 0 && !isStreaming && aiMode === "companion" && (
          <div className="py-6">
            <p className="text-lg font-semibold text-slate-800 mb-1">把今天真实的状态说出来</p>
            <p className="text-sm text-slate-500 mb-4">可以直接打字，或点右上角进入陪聊 / 倾听。</p>
            <div className="space-y-2">
              {(topicsQuery.data?.topics ?? []).map((topic: DiscoverTopic) => (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => {
                    setDraft(topic.prompt);
                    inputRef.current?.focus();
                  }}
                  className="w-full text-left px-4 py-3 rounded-2xl text-sm text-slate-700 bg-white shadow-sm"
                >
                  {topic.text}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex items-end gap-2 mb-3 ${msg.from === "user" ? "flex-row-reverse" : ""}`}
          >
            {msg.from === "ai" && (
              <div
                className="flex items-center justify-center rounded-full shrink-0"
                style={{ width: 32, height: 32, background: "linear-gradient(135deg, #C4786B, #8B3A3A)" }}
              >
                <IconSparkle size={14} />
              </div>
            )}
            <div
              className="max-w-[75%] px-4 py-3 rounded-2xl text-sm leading-relaxed"
              style={
                msg.from === "user"
                  ? {
                      background: "linear-gradient(135deg, #C4786B, #8B3A3A)",
                      color: "white",
                      borderBottomRightRadius: 4,
                    }
                  : {
                      background: "white",
                      color: "#1e293b",
                      borderBottomLeftRadius: 4,
                      boxShadow: "0 2px 8px rgba(15,23,42,0.07)",
                    }
              }
            >
              {msg.text || (msg.streaming ? "" : "—")}
            </div>
          </div>
        ))}
        {isStreaming && !messages.find((m) => m.streaming && m.text) && <TypingIndicator />}
      </div>
      )}

      {/* Composer */}
      {aiMode !== "ideal_girlfriend" && (aiMode !== "plan" || planPhase !== "done") ? (
        <div className="shrink-0 px-4 pb-4 pt-2 bg-white/95 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={placeholder}
              className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:outline-none focus:border-rose-300"
            />
            {aiMode === "companion" && (
              <button
                type="button"
                onClick={() => setVoice({ mode: "listening_record", title: "倾听记录" })}
                className="w-11 h-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-700"
                aria-label="倾听记录"
              >
                <IconWave />
              </button>
            )}
            <button
              type="button"
              onClick={() => handleSend()}
              disabled={!draft.trim() || isStreaming}
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-white disabled:opacity-40"
              style={{ background: "linear-gradient(135deg, #C4786B, #8B3A3A)" }}
            >
              <IconSend />
            </button>
          </div>
        </div>
      ) : null}

      {/* History drawer */}
      {showHistory && (
        <>
          <div className="absolute inset-0 z-20 bg-black/30" onClick={() => setShowHistory(false)} />
          <div className="absolute right-0 top-0 bottom-0 z-30 w-3/4 bg-white shadow-xl flex flex-col">
            <div className="px-4 py-4 border-b border-slate-100">
              <p className="text-sm font-bold">历史对话</p>
            </div>
            <div className="flex-1 overflow-y-auto">
              {sessions.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-10">暂无历史</p>
              ) : (
                sessions.map((s) => (
                  <button
                    key={s.session_id}
                    type="button"
                    className="w-full text-left px-4 py-3 border-b border-slate-50"
                    onClick={async () => {
                      setShowHistory(false);
                      setCompanionSessionId(s.session_id);
                      try {
                        const data = await getCompanionSession(s.session_id);
                        setMessages(
                          data.history.map((h, i) => ({
                            id: i,
                            from: h.role === "assistant" ? "ai" : "user",
                            text: h.content,
                          })),
                        );
                      } catch {
                        pushToast("error", "加载历史失败");
                      }
                    }}
                  >
                    <p className="text-sm font-semibold truncate">{s.title || "新对话"}</p>
                    <p className="text-xs text-slate-400 truncate">{s.preview}</p>
                  </button>
                ))
              )}
            </div>
            <button
              type="button"
              className="m-4 py-2.5 rounded-xl text-xs font-semibold text-[#8B3A3A] bg-[#FFF5F5]"
              onClick={() => {
                setCompanionSessionId(null);
                setMessages([]);
                setShowHistory(false);
              }}
            >
              开始新对话
            </button>
          </div>
        </>
      )}

      {coverageTip && (
        <div className="pointer-events-none absolute left-4 right-4 bottom-28 z-30">
          <div
            className="rounded-2xl px-4 py-3 shadow-lg text-sm font-semibold text-slate-900"
            style={{
              background: "rgba(255,255,255,0.96)",
              border: "1px solid rgba(196,120,107,0.45)",
              boxShadow: "0 10px 28px rgba(15,23,42,0.14)",
            }}
          >
            ✧ {coverageTip}
          </div>
        </div>
      )}

      {aiMode === "plan" && planDetailsOpen ? (
        <div
          className="absolute inset-0 z-30 flex flex-col justify-end bg-black/40"
          onClick={() => setPlanDetailsOpen(false)}
          role="presentation"
        >
          <div
            className="max-h-[50vh] overflow-y-auto rounded-t-3xl bg-white px-4 py-4"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="计划详情"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-800">计划详情</p>
              <div className="flex shrink-0 items-center gap-3">
                <button
                  type="button"
                  className="text-[11px] font-semibold text-[#8B3A3A]"
                  onClick={() => {
                    setPlanPanelCollapsed(true);
                    setPlanDetailsOpen(false);
                    setPlanIntroCollapsed(true);
                    setPlanTasksCollapsed(true);
                  }}
                >
                  收起介绍
                </button>
                <button
                  type="button"
                  className="text-[11px] font-semibold text-[#8B3A3A]"
                  onClick={() => setPlanDetailsOpen(false)}
                >
                  关闭
                </button>
              </div>
            </div>
            {planDrafting ? (
              <p className="text-[11px] text-[#8B3A3A] mb-2">正在生成计划预览…</p>
            ) : null}
            {(planRationale || planHowToExecute || planExpectedOutcomes.length > 0) && (
              <div className="rounded-xl border border-[#f1e4e0] bg-[#fffaf8] px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold text-slate-700">计划导读</p>
                  <button
                    type="button"
                    className="text-[11px] font-semibold text-[#8B3A3A]"
                    onClick={() => {
                      const next = !planIntroCollapsed;
                      setPlanIntroCollapsed(next);
                      if (planSessionId) {
                        localStorage.setItem(
                          `plan_intro_collapsed_${planSessionId}`,
                          next ? "1" : "0",
                        );
                      }
                    }}
                  >
                    {planIntroCollapsed ? "展开" : "收起"}
                  </button>
                </div>
                {planIntroCollapsed ? (
                  <p className="text-[11px] text-slate-400 mt-1">
                    为何选这份计划 · 怎么执行 · 完成后有什么好处
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {planRationale ? (
                      <div className="rounded-lg bg-white/80 px-2.5 py-2">
                        <p className="text-[11px] font-bold text-slate-700 mb-1">为何给你这份计划</p>
                        <p className="text-[11px] text-slate-500 leading-relaxed whitespace-pre-wrap">
                          {planRationale}
                        </p>
                      </div>
                    ) : null}
                    {planHowToExecute ? (
                      <div className="rounded-lg bg-white/80 px-2.5 py-2">
                        <p className="text-[11px] font-bold text-slate-700 mb-1">怎么执行</p>
                        <p className="text-[11px] text-slate-500 leading-relaxed whitespace-pre-wrap">
                          {planHowToExecute}
                        </p>
                      </div>
                    ) : null}
                    {planExpectedOutcomes.length > 0 ? (
                      <div>
                        <p className="text-[11px] font-bold text-slate-700 mb-1">完成后有什么好处</p>
                        <ul className="space-y-1">
                          {planExpectedOutcomes.map((item, i) => (
                            <li key={i} className="text-[11px] text-slate-600 flex gap-2">
                              <span className="text-[#C4786B]">·</span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            )}
            {proposedFocus.length > 0 && planPhase !== "coaching" ? (
              <div className="mt-3">
                <p className="text-[11px] font-bold text-slate-700 mb-1">提升方向</p>
                <ul className="space-y-1.5">
                  {proposedFocus.map((f) => (
                    <li key={f.key} className="text-[11px] text-slate-600">
                      <span className="font-semibold text-slate-700">{f.title}</span>
                      {f.reason ? (
                        <span className="block text-slate-400 mt-0.5">{f.reason}</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {(growthPlan.length > 0 || planItems.length > 0) && (
              <div className="mt-3">
                <p className="text-[11px] font-bold text-slate-700 mb-1">计划内容</p>
                <ul className="space-y-1">
                  {(planItems.length ? planItems : growthPlan).slice(0, 8).map((item, i) => (
                    <li key={i} className="text-xs text-slate-600 flex gap-2">
                      <span className="text-[#C4786B] font-bold">{i + 1}</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {planPhase !== "coaching" && planTasks.length > 0 ? (
              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold text-slate-700">练习步骤预览</p>
                  <button
                    type="button"
                    className="text-[11px] font-semibold text-[#8B3A3A]"
                    onClick={() => setPlanTasksCollapsed((v) => !v)}
                  >
                    {planTasksCollapsed ? "展开" : "收起"}
                  </button>
                </div>
                {planTasksCollapsed ? null : (
                <ul className="space-y-1">
                  {planTasks.slice(0, 6).map((task) => (
                    <li key={task.id} className="text-[11px] text-slate-600">
                      <span className="font-semibold">{task.title}</span>
                      {task.detail ? (
                        <span className="block text-slate-400 mt-0.5">{task.detail}</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
                )}
              </div>
            ) : null}
            {(planPhase === "awaiting_confirm" || proposedFocus.length > 0) && planPhase !== "coaching" ? (
              <div className="mt-3 space-y-2">
                <button
                  type="button"
                  disabled={confirming || planDrafting || !planSessionId || (!planItems.length && !planRationale)}
                  onClick={() => void handleConfirmPlan()}
                  className="w-full py-2 rounded-xl text-xs font-semibold text-white disabled:opacity-40"
                  style={{ background: "linear-gradient(135deg, #C4786B, #8B3A3A)" }}
                >
                  {confirming ? "确认中…" : "确认计划"}
                </button>
                <button
                  type="button"
                  disabled={confirming || planDrafting || !planSessionId}
                  onClick={() => void handleRegeneratePlan()}
                  className="w-full py-2 rounded-xl text-xs font-semibold text-[#8B3A3A] border border-[#e7c9c2] disabled:opacity-40"
                >
                  {planDrafting ? "生成中…" : "重新生成预览"}
                </button>
              </div>
            ) : null}
            <ImprovementTasksPanel
              sessionId={planSessionId}
              phase={planPhase}
              tasks={planTasks}
              todayTasks={planTodayTasks}
              dayIndex={planDayIndex}
              dailyBrief={planDailyBrief}
              progress={planProgress}
              onUpdated={(tasks, progress, extras) => {
                setPlanTasks(tasks);
                setPlanProgress(progress);
                if (extras?.today_tasks) setPlanTodayTasks(extras.today_tasks);
                if (typeof extras?.day_index === "number") setPlanDayIndex(extras.day_index);
                if (extras?.daily_brief !== undefined) setPlanDailyBrief(extras.daily_brief ?? null);
              }}
            />
          </div>
        </div>
      ) : null}

      {voice && (
        <VoiceListenOverlay
          mode={voice.mode}
          title={voice.title}
          onClose={() => {
            setVoice(null);
            if (aiMode === "archive") void loadArchive();
            else if (aiMode === "companion") void loadCompanion();
          }}
        />
      )}

      <style>{`
        @keyframes bounce {
          0%, 60%, 100% { transform: translateY(0); }
          30% { transform: translateY(-6px); }
        }
      `}</style>
    </div>
  );
}
