"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { VoiceInput } from "@/components/voice-input";
import { TextInputDialog } from "@/components/text-input-dialog";
import { BottomNav } from "@/components/bottom-nav";
import { useAuth } from "@/lib/auth-context";
import { apiPath } from "@/lib/base-path";
import { playHa2Tts, stopAllPlayback } from "@/lib/browser-tts";
import { speakerForUserGender } from "@/lib/tts-speaker";
import {
  AI_TAB_MODES,
  HA2_IDEAL_GF_STORAGE_KEY,
  MODE_SYSTEM_PROMPTS,
  OPENING_MESSAGES,
  PLAN_PAGE_TITLE,
  aiTabLabel,
  archiveOpeningMessage,
  archiveProgressPercent,
  archiveTopicLabel,
  buildArchiveSystemPrompt,
  buildCompanionSystemPrompt,
  buildIdealGirlfriendSystemPrompt,
  buildListeningReflectionPrompt,
  defaultAITabMode,
  derivePlanTasksFromLocalProfile,
  derivePlanIntroFromLocalProfile,
  deriveSuggestionsFromLocalProfile,
  dimensionsFromCovered,
  idealGfSummaryMeta,
  idealPartnerCopy,
  inferCoveredFromMessages,
  isArchiveCompleteFromProfile,
  isIdealGirlfriendProfileReady,
  mergeIdealGfTagPool,
  type AITabMode,
  type DimensionView,
  type LocalIdealGfProfile,
} from "@/lib/ai-tab";
import { Sparkles, Loader2, MessageCircle } from "lucide-react";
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

/** Global interaction style under the composer — aligned with ha2 mini. */
type VoiceKind = "companion" | "listening";

function hintForKind(kind: VoiceKind): string {
  return kind === "listening"
    ? "倾听：文字或语音都行；说完点「我说完了」再总结反馈"
    : "陪聊：文字或语音都行；说完一轮会立刻回复";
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
  const [aiMode, setAiMode] = useState<AITabMode>("companion");
  const [didDefault, setDidDefault] = useState(false);
  const [historyReady, setHistoryReady] = useState(false);
  const allowPersistRef = useRef(false);
  const [messagesByMode, setMessagesByMode] = useState<Record<AITabMode, Message[]>>({
    archive: [{ role: "assistant", content: archiveOpeningMessage("") }],
    companion: [{ role: "assistant", content: OPENING_MESSAGES.companion }],
    plan: [{ role: "assistant", content: OPENING_MESSAGES.plan }],
    ideal_girlfriend: [{ role: "assistant", content: OPENING_MESSAGES.ideal_girlfriend }],
  });
  const [planConfirmed, setPlanConfirmed] = useState(false);
  const [planTasks, setPlanTasks] = useState<LocalPlanTask[]>([]);
  const [planIntroCollapsed, setPlanIntroCollapsed] = useState(false);
  const planIntro = derivePlanIntroFromLocalProfile(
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
  const [idealSummaryMeta, setIdealSummaryMeta] = useState("无标签");
  const [idealSaveHint, setIdealSaveHint] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [textDialogOpen, setTextDialogOpen] = useState(false);
  const [voiceKind, setVoiceKind] = useState<VoiceKind>("companion");
  const [pendingListenText, setPendingListenText] = useState("");
  const [liveCaption, setLiveCaption] = useState("");
  const [coverageTip, setCoverageTip] = useState<string | null>(null);
  const [archiveDims, setArchiveDims] = useState<DimensionView[]>(() => dimensionsFromCovered([]));
  const [archiveProgress, setArchiveProgress] = useState(0);
  const [voiceFinishSignal, setVoiceFinishSignal] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const finishingUtteranceRef = useRef(false);
  const voiceBubbleIndexRef = useRef(-1);
  const coveredKeysRef = useRef<string[]>([]);
  const coverageTipTimerRef = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const archiveOpeningAppliedRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const aiModeRef = useRef(aiMode);
  const voiceKindRef = useRef(voiceKind);
  const messagesByModeRef = useRef(messagesByMode);

  useEffect(() => {
    aiModeRef.current = aiMode;
  }, [aiMode]);
  useEffect(() => {
    voiceKindRef.current = voiceKind;
  }, [voiceKind]);
  useEffect(() => {
    messagesByModeRef.current = messagesByMode;
  }, [messagesByMode]);

  const refreshArchiveProgress = useCallback((msgs: Message[]) => {
    const keys = inferCoveredFromMessages(msgs);
    coveredKeysRef.current = keys;
    setArchiveDims(dimensionsFromCovered(keys));
    setArchiveProgress(archiveProgressPercent(keys, msgs.length));
  }, []);

  const dropEmptyVoiceBubble = useCallback((mode: AITabMode) => {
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

  const upsertVoiceBubble = useCallback((mode: AITabMode, text: string, streaming = true) => {
    const prev = messagesByModeRef.current;
    const list = [...prev[mode]];
    const idx = voiceBubbleIndexRef.current;
    if (idx >= 0 && idx < list.length && list[idx].role === "user") {
      list[idx] = { role: "user", content: text, streaming };
    } else {
      list.push({ role: "user", content: text, streaming });
      voiceBubbleIndexRef.current = list.length - 1;
    }
    const next = { ...prev, [mode]: list };
    messagesByModeRef.current = next;
    setMessagesByMode(next);
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
  }, [authLoading, router, user]);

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
          for (const mode of AI_TAB_MODES) {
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

  useEffect(() => {
    if (!user || !historyReady || !allowPersistRef.current) return;
    const timer = window.setTimeout(() => {
      const threads: Record<string, { role: string; content: string }[]> = {};
      for (const mode of AI_TAB_MODES) {
        threads[mode] = messagesByModeRef.current[mode]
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

  const messages = messagesByMode[aiMode];
  const archiveCoveredCount = archiveDims.filter((d) => d.covered).length;
  const showComposer = !(aiMode === "ideal_girlfriend" && idealEditing);

  const noteCoverage = useCallback(
    (historyMsgs: Message[], mode: AITabMode) => {
      if (mode !== "archive" && mode !== "companion") return;
      const nextCovered = inferCoveredFromMessages(historyMsgs);
      const oldSet = new Set(coveredKeysRef.current);
      const newly = nextCovered.find((k) => !oldSet.has(k));
      coveredKeysRef.current = nextCovered;
      if (mode === "archive") {
        setArchiveDims(dimensionsFromCovered(nextCovered));
        setArchiveProgress(archiveProgressPercent(nextCovered, historyMsgs.length));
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
    async (text: string, mode: AITabMode = aiMode, opts?: { reuseVoiceBubble?: boolean }) => {
      if (!text.trim() || loading) return;
      const prevList = messagesByModeRef.current[mode];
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
            ...prev[mode],
            { role: "assistant", content: "请先完善理想对象档案（描述 + 性格）后再开始对话。" },
          ],
        }));
        return;
      }

      setLoading(true);
      setLiveCaption("");

      try {
        let system = MODE_SYSTEM_PROMPTS[mode];
        if (mode === "archive") {
          system = buildArchiveSystemPrompt(user?.nickname || "", coveredKeysRef.current);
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
        } else if (mode === "plan" && planTasks.length) {
          const done = planTasks.filter((t) => t.status === "done").length;
          const lines = planTasks
            .map((t) => `${t.status === "done" ? "✓" : "○"} ${t.title}`)
            .join("\n");
          system = `${MODE_SYSTEM_PROMPTS.plan}\n\n【任务进度 ${done}/${planTasks.length}】\n${lines}`;
        }

        const res = await fetch(apiPath("/api/llm/chat"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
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
          [mode]: [...prev[mode], { role: "assistant", content: "" }],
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
                setMessagesByMode((prev) => {
                  const copy = [...prev[mode]];
                  copy[copy.length - 1] = { role: "assistant", content: assistantText };
                  return { ...prev, [mode]: copy };
                });
              }
            } catch {
              /* skip */
            }
          }
        }
        if (assistantText.trim()) {
          void playHa2Tts(assistantText, {
            apiPath,
            audioRef,
            voice: speakerForUserGender(user?.gender),
          });
        }
      } catch {
        setMessagesByMode((prev) => ({
          ...prev,
          [mode]: [
            ...prev[mode],
            { role: "assistant", content: "抱歉，我暂时无法回复，请稍后再试。" },
          ],
        }));
      } finally {
        setLoading(false);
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
    ],
  );

  /** 倾听模式：总结反馈，写入当前 AI Tab 主对话。 */
  const sendListening = useCallback(
    async (text: string) => {
      if (voiceKindRef.current !== "listening" || !text.trim() || loading) return;
      const mode = aiModeRef.current;
      setPendingListenText("");
      setLiveCaption("");

      const prevList = messagesByModeRef.current[mode];
      const idx = voiceBubbleIndexRef.current;
      let historyMsgs: Message[];
      if (idx >= 0 && idx < prevList.length && prevList[idx].role === "user") {
        const list = [...prevList];
        list[idx] = { role: "user", content: text };
        historyMsgs = list.slice(0, idx + 1);
        voiceBubbleIndexRef.current = -1;
      } else {
        historyMsgs = [...prevList, { role: "user", content: text }];
        voiceBubbleIndexRef.current = -1;
      }
      messagesByModeRef.current = { ...messagesByModeRef.current, [mode]: historyMsgs };
      setMessagesByMode((prev) => ({ ...prev, [mode]: historyMsgs }));
      noteCoverage(historyMsgs, mode);
      setLoading(true);

      try {
        const system = buildListeningReflectionPrompt({
          archiveComplete,
          coveredKeys:
            mode === "archive" ? inferCoveredFromMessages(historyMsgs) : coveredKeysRef.current,
        });
        const res = await fetch(apiPath("/api/llm/chat"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            system,
            messages: historyMsgs.map((m) => ({ role: m.role, content: m.content })),
          }),
        });
        if (!res.ok || !res.body) throw new Error("fail");
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let assistantText = "";
        setMessagesByMode((prev) => ({
          ...prev,
          [mode]: [...prev[mode], { role: "assistant", content: "" }],
        }));
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          for (const line of chunk.split("\n")) {
            if (!line.startsWith("data: ")) continue;
            const data = line.slice(6).trim();
            if (!data || data === "[DONE]") continue;
            try {
              const parsed = JSON.parse(data);
              if (parsed.content) {
                assistantText += parsed.content;
                setMessagesByMode((prev) => {
                  const copy = [...prev[mode]];
                  copy[copy.length - 1] = { role: "assistant", content: assistantText };
                  return { ...prev, [mode]: copy };
                });
              }
            } catch {
              /* skip */
            }
          }
        }
        if (!assistantText) {
          setMessagesByMode((prev) => {
            const copy = [...prev[mode]];
            copy[copy.length - 1] = { role: "assistant", content: "我在。可以继续说。" };
            return { ...prev, [mode]: copy };
          });
        } else {
          void playHa2Tts(assistantText, {
            apiPath,
            audioRef,
            voice: speakerForUserGender(user?.gender),
          });
        }
        if (mode === "archive") refreshArchiveProgress(historyMsgs);
      } catch {
        setMessagesByMode((prev) => ({
          ...prev,
          [mode]: [
            ...prev[mode],
            { role: "assistant", content: "这一轮没听清，可以再说一次。" },
          ],
        }));
      } finally {
        setLoading(false);
      }
    },
    [
      loading,
      archiveComplete,
      noteCoverage,
      refreshArchiveProgress,
      user?.gender,
    ],
  );

  const flushListeningUtterance = useCallback(() => {
    const pending = pendingListenText.trim();
    if (pending) {
      void sendListening(pending);
      return;
    }
    const caption = liveCaption.trim();
    if (caption && caption !== "正在聆听…") {
      void sendListening(caption);
      return;
    }
  }, [pendingListenText, liveCaption, sendListening]);

  const finishUtterance = useCallback(() => {
    if (voiceKind !== "listening") return;
    if (isRecording) {
      finishingUtteranceRef.current = true;
      setVoiceFinishSignal((n) => n + 1);
      return;
    }
    flushListeningUtterance();
  }, [voiceKind, isRecording, flushListeningUtterance]);

  const handleVoiceTranscript = useCallback(
    (text: string) => {
      setIsRecording(false);
      const mode = aiModeRef.current;
      const kind = voiceKindRef.current;
      if (kind === "listening") {
        setPendingListenText((prev) => {
          const merged = prev.trim() ? `${prev.trim()}${text}` : text;
          setLiveCaption(merged);
          upsertVoiceBubble(mode, merged, true);
          if (finishingUtteranceRef.current) {
            finishingUtteranceRef.current = false;
            queueMicrotask(() => void sendListening(merged));
          }
          return merged;
        });
        return;
      }
      setPendingListenText("");
      setLiveCaption(text);
      upsertVoiceBubble(mode, text, false);
      void sendMessage(text, mode, { reuseVoiceBubble: true });
    },
    [upsertVoiceBubble, sendListening, sendMessage],
  );

  const handleInterim = useCallback(
    (text: string) => {
      const mode = aiModeRef.current;
      const kind = voiceKindRef.current;
      let show = (text || "").trim() || "正在聆听…";
      if (kind === "listening") {
        const prev = pendingListenText.trim();
        if (show !== "正在聆听…" && prev && !show.startsWith(prev)) {
          show = `${prev}${show}`;
        } else if (show === "正在聆听…" && prev) {
          show = prev;
        }
      }
      setLiveCaption(show);
      upsertVoiceBubble(mode, show);
    },
    [pendingListenText, upsertVoiceBubble],
  );

  const switchVoiceKind = useCallback(
    (kind: VoiceKind) => {
      // 切 陪聊|倾听 只换模式，不自动开麦；需用户再点麦克风。
      if (kind === voiceKind) return;
      finishingUtteranceRef.current = false;
      dropEmptyVoiceBubble(aiMode);
      voiceBubbleIndexRef.current = -1;
      setVoiceKind(kind);
      setPendingListenText("");
      setLiveCaption("");
      setIsRecording(false);
    },
    [voiceKind, dropEmptyVoiceBubble, aiMode],
  );

  const switchMode = useCallback(
    (mode: AITabMode) => {
      if (mode === aiMode) return;
      finishingUtteranceRef.current = false;
      dropEmptyVoiceBubble(aiMode);
      voiceBubbleIndexRef.current = -1;
      setPendingListenText("");
      setLiveCaption("");
      setIsRecording(false);
      setAiMode(mode);
    },
    [aiMode, dropEmptyVoiceBubble],
  );

  const submitText = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      if (voiceKind === "listening") {
        const prev = pendingListenText.trim();
        const merged = prev ? `${prev}\n${trimmed}` : trimmed;
        setPendingListenText(merged);
        setLiveCaption(merged);
        void sendListening(merged);
        return;
      }
      void sendMessage(trimmed);
    },
    [voiceKind, pendingListenText, sendListening, sendMessage],
  );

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

  const headerTitle =
    aiMode === "archive"
      ? "完善档案"
      : aiMode === "plan"
        ? "提升计划"
        : aiMode === "ideal_girlfriend"
          ? idealCopy.pageTitle
          : "助手陪伴";

  const showLiveCaption = false; // interim text lives in the chat user bubble
  const showFinishBtn =
    showComposer &&
    voiceKind === "listening" &&
    (isRecording ||
      !!pendingListenText.trim() ||
      (!!liveCaption.trim() && liveCaption !== "正在聆听…"));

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
      <header
        className="relative z-10 flex shrink-0 items-center justify-between gap-3 px-5 pb-3"
        style={{ paddingTop: "calc(0.75rem + var(--ha2-safe-top, env(safe-area-inset-top, 0px)))" }}
      >
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-full bg-gradient-to-br from-[#F5C9A8] to-[#9B7FE8] flex items-center justify-center">
            <Sparkles className="h-4 w-4 text-[#0E0B1A]" />
          </div>
          <div>
            <h1 className="text-base font-medium text-[#F2EDE5]">{headerTitle}</h1>
            <p className="text-[11px] text-[#9C95A8]">
              {aiMode === "plan"
                ? PLAN_PAGE_TITLE
                : aiMode === "archive"
                  ? "围绕六个方面慢慢了解你"
                  : "文字 + 语音随时聊"}
            </p>
          </div>
        </div>
      </header>

      {/* Mode switcher */}
      <div className="shrink-0 px-5 pb-3">
        <div className="flex flex-wrap rounded-full bg-white/5 p-1 gap-0.5">
          {AI_TAB_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => switchMode(mode)}
              className={`min-w-[22%] flex-1 rounded-full py-2 text-xs font-medium transition ${
                aiMode === mode ? "bg-[#F5C9A8] text-[#0E0B1A]" : "text-[#9C95A8]"
              }`}
            >
              {aiTabLabel(mode, user.gender)}
            </button>
          ))}
        </div>
      </div>

      {aiMode === "archive" && (
        <div className="mx-5 mb-2 shrink-0 rounded-2xl bg-white/5 px-4 py-3">
          <div className="flex items-center justify-between text-[10px] text-[#9C95A8]">
            <span>对话进度</span>
            <span>
              {archiveProgress}% · {archiveCoveredCount}/{archiveDims.length}
            </span>
          </div>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#F5C9A8] to-[#9B7FE8] transition-all duration-500"
              style={{ width: `${archiveProgress}%` }}
            />
          </div>
          <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1">
            {archiveDims.map((dim) => (
              <span
                key={dim.key}
                className={`text-[10px] ${dim.covered ? "text-[#7DCEA0]" : "text-[#9C95A8]/55"}`}
              >
                {dim.covered ? `✓ ${dim.label}` : dim.label}
              </span>
            ))}
          </div>
          <p className="mt-2 text-[10px] text-[#6B6578]">
            三支柱：自我画像 · 理想对象画像 · 婚恋优先级（六切面映射，不打匹配分）
          </p>
        </div>
      )}

      {aiMode === "plan" && (
        <div className="mx-5 mb-2 max-h-[28vh] shrink-0 overflow-y-auto rounded-2xl bg-white/5 px-4 py-3">
          <p className="text-sm font-medium text-[#F2EDE5]">{PLAN_PAGE_TITLE}</p>
          <p className="mt-1 text-[11px] text-[#9C95A8]">
            先了解为何给你这份计划、怎么执行、完成后有什么好处，再确认并打卡。初始任务来自自我短板与理想对象画像。不会改匹配状态。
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
                const tasks = derivePlanTasksFromLocalProfile(
                  (user?.profile as Record<string, unknown> | undefined) || null,
                );
                setPlanTasks(tasks);
                setPlanConfirmed(true);
                setMessagesByMode((prev) => ({
                  ...prev,
                  plan: [
                    ...prev.plan,
                    {
                      role: "assistant",
                      content: `好，计划已确认。我按你的自我短板与理想对象画像安排了 ${tasks.length} 项练习任务。先从第一项开始打卡吧。`,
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
        <div
          className={`mx-5 mb-2 shrink-0 rounded-2xl bg-white/5 px-4 py-3 ${
            idealEditing ? "min-h-0 max-h-[min(50dvh,420px)] overflow-y-auto" : ""
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-[#F2EDE5]">{idealCopy.pageTitle}</p>
              <p className="mt-1 text-[11px] text-[#9C95A8]">
                初始人设来自档案理想对象画像；照片仅本机参考。不做匹配打分。
              </p>
              {portraitLine ? (
                <p className="mt-1 text-[11px] text-[#9C95A8]">{portraitLine}</p>
              ) : idealEditing ? (
                <p className="mt-1 text-[11px] text-[#f0b27a]">
                  暂无足够画像来源，请先完成引导 总结。
                </p>
              ) : null}
            </div>
            {idealReady && !idealEditing && (
              <button
                type="button"
                className="text-[11px] text-[#F5C9A8]"
                onClick={() => {
                  setIdealSaveHint(null);
                  setIdealEditing(true);
                }}
              >
                编辑
              </button>
            )}
          </div>
          {idealEditing ? (
            <div className="mt-3 space-y-2">
              <label className="block text-[11px] text-[#9C95A8]">理想对象描述</label>
              <textarea
                value={idealDescription}
                onChange={(e) => setIdealDescription(e.target.value)}
                rows={3}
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
                    className="h-14 w-14 rounded-lg object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-white/10 text-[10px] text-[#9C95A8]">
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
          ) : idealReady ? (
            <div className="mt-2 space-y-1">
              <p className="line-clamp-3 text-xs text-[#F2EDE5]">{idealDescription}</p>
              <p className="text-[11px] text-[#9C95A8]">{idealSummaryMeta}</p>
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
            className="relative z-10 shrink-0 px-5 pt-3"
            style={{
              paddingBottom:
                viewport.keyboardInset > 0
                  ? "0.75rem"
                  : "calc(5.5rem + var(--ha2-safe-bottom, env(safe-area-inset-bottom, 0px)))",
            }}
          >
            {showLiveCaption && (
              <div className="mb-2 rounded-2xl border border-[#F5C9A8]/35 bg-[#F5C9A8]/10 px-4 py-3">
                <p className="mb-1 text-[11px] font-semibold text-[#F5C9A8]">
                  {isRecording ? "实时识别" : "你刚刚说"}
                </p>
                <p className="text-sm leading-relaxed text-[#F2EDE5]">
                  {liveCaption || pendingListenText || "正在聆听…"}
                </p>
              </div>
            )}

            <div className="flex items-end gap-3">
              <button
                type="button"
                onClick={() => setTextDialogOpen(true)}
                className="flex h-10 flex-1 items-center gap-2 rounded-full bg-white/[0.06] px-4 text-sm text-[#9C95A8]"
              >
                <MessageCircle className="h-4 w-4" />
                {aiMode === "archive"
                  ? "说说真实想法…"
                  : aiMode === "ideal_girlfriend"
                    ? "和你的理想对象聊聊…"
                    : "输入消息..."}
              </button>
              <VoiceInput
                variant="compact"
                className="shrink-0"
                autoStart={false}
                finishSignal={voiceFinishSignal}
                disabled={loading}
                onTranscript={handleVoiceTranscript}
                onInterimTranscript={handleInterim}
                onBeforeStart={() => {
                  setIsRecording(true);
                  const seed =
                    voiceKind === "listening"
                      ? pendingListenText.trim() || "正在聆听…"
                      : "正在聆听…";
                  setLiveCaption(seed);
                  upsertVoiceBubble(aiMode, seed);
                }}
                onStatusChange={(s) => {
                  setIsRecording(s === "recording");
                  if (s === "idle" || s === "error") {
                    if (s === "error") dropEmptyVoiceBubble(aiMode);
                  }
                }}
                onError={(err) => {
                  console.error("Voice error:", err);
                  setIsRecording(false);
                  dropEmptyVoiceBubble(aiMode);
                  if (finishingUtteranceRef.current) {
                    finishingUtteranceRef.current = false;
                    flushListeningUtterance();
                  }
                }}
              />
            </div>

            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => switchVoiceKind("companion")}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  voiceKind === "companion"
                    ? "bg-[#F5C9A8] text-[#0E0B1A]"
                    : "bg-white/10 text-[#9C95A8]"
                }`}
              >
                陪聊
              </button>
              <button
                type="button"
                onClick={() => switchVoiceKind("listening")}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  voiceKind === "listening"
                    ? "bg-[#F5C9A8] text-[#0E0B1A]"
                    : "bg-white/10 text-[#9C95A8]"
                }`}
              >
                倾听
              </button>
            </div>
            <p className="mt-1 text-[10px] text-[#6B6578]">{hintForKind(voiceKind)}</p>

            {showFinishBtn && (
              <button
                type="button"
                disabled={loading}
                onClick={finishUtterance}
                className="mt-3 w-full rounded-2xl bg-[#F5C9A8] py-3 text-sm font-semibold text-[#0E0B1A] disabled:opacity-40"
              >
                我说完了
              </button>
            )}
          </div>
        </>
      )}

      {aiMode === "ideal_girlfriend" && idealEditing && <div className="flex-1" />}

      {coverageTip && showComposer && (
        <div className="pointer-events-none absolute left-5 right-5 bottom-36 z-40">
          <div className="rounded-2xl bg-[#F5C9A8] px-4 py-3 text-sm font-semibold text-[#0E0B1A] shadow-lg">
            ✧ {coverageTip}
          </div>
        </div>
      )}

      <TextInputDialog
        open={textDialogOpen}
        onOpenChange={setTextDialogOpen}
        onSubmit={submitText}
      />

      <BottomNav />
    </div>
  );
}
