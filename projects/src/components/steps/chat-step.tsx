"use client";

import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { ArrowLeft, Mic, Type, Check, Loader2, AudioLines } from "lucide-react";
import { apiPath } from "@/lib/base-path";
import { MessageList } from "@/components/message-list";
import { CognitiveTags } from "@/components/cognitive-tags";
import { VoiceInput, primeMicAudio, type Status as VoiceStatus } from "@/components/voice-input";
import { PrivacyBadge } from "@/components/privacy-badge";
import { ConversationProgress } from "@/components/conversation-progress";
import { playHa2Tts, stopAllPlayback } from "@/lib/browser-tts";
import { readSseJson, sseEventError, sseEventText } from "@/lib/read-sse";
import { speakerForUserGender } from "@/lib/tts-speaker";
import { AIAura } from "@/components/aura";
import {
  type CognitiveCard,
  type CognitiveDimension,
} from "@/components/cognitive-tags";
import {
  makeId,
  type UserProfile,
} from "@/hooks/use-onboarding-state";
import type { Message } from "@/components/message-list";
import {
  ARCHIVE_DIMENSIONS,
  archiveCanExtract,
  archiveExtractButtonLabel,
  archiveOpeningMessage,
  archiveProgressPercent,
  buildArchiveSystemPrompt,
  countUserArchiveMessages,
  dimensionsFromCovered,
  inferCoveredFromMessages,
} from "@/lib/ai-tab";

interface ChatStepProps {
  profile: UserProfile;
  initialMessages?: Message[];
  initialCognitiveCards?: CognitiveCard[];
  onBack: () => void;
  onFinish: (summary: unknown) => Promise<void> | void;
  onUpdate: (messages: Message[], cards: CognitiveCard[]) => void;
}

type AIState = "idle" | "thinking" | "speaking";
type InputMode = "voice" | "text";

const INSIGHT_PROMPT = `你是"合拍实验室"中的认知提取助手。请阅读用户与 婚恋咨询师的对话历史，提取助手对用户的最新认知。

请严格按 JSON 输出，不要输出其它文字。结构：
{
  "self": { "tags": ["性格标签", "状态标签"], "detail": "一段对用户的简短洞察" },
  "ideal": { "tags": ["理想对象标签"] },
  "priority": { "tags": ["婚恋优先级"] },
  "improvement": { "tags": ["可提升点"] }
}

要求：
- 只提取对话中明确或强烈暗示的内容；不要无中生有。
- 每个维度最多 5 个标签；如果还没有相关信息，对应字段返回空数组。
- 标签要简短、具体、可感知（如"内向偏敏感"、"希望对方情绪稳定"），不要抽象的形容词堆叠。
- detail 字段只在 self 维度下输出 1-2 句，描述用户当前最可能的核心议题。`;

interface InsightResult {
  self?: { tags?: string[]; detail?: string };
  ideal?: { tags?: string[] };
  priority?: { tags?: string[] };
  improvement?: { tags?: string[] };
}

export function ChatStep({
  profile,
  initialMessages = [],
  initialCognitiveCards = [],
  onBack,
  onFinish,
  onUpdate,
}: ChatStepProps) {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const messagesRef = useRef<Message[]>(initialMessages);
  const [voiceStage, setVoiceStage] = useState(false);
  const [listenToken, setListenToken] = useState(0);
  const [cards, setCards] = useState<CognitiveCard[]>(initialCognitiveCards);
  const [aiState, setAiState] = useState<AIState>("idle");
  const voiceStageRef = useRef(false);
  const aiStateRef = useRef<AIState>("idle");
  const aiEpochRef = useRef(0);
  const markAi = useCallback((next: AIState, epoch: number) => {
    if (epoch !== aiEpochRef.current) return;
    aiStateRef.current = next;
    setAiState(next);
    if (next !== "idle" || !voiceStageRef.current) return;
    setListenToken((n) => n + 1);
  }, []);
  const [inputMode, setInputMode] = useState<InputMode>("voice");
  const [draft, setDraft] = useState("");
  const [finishing, setFinishing] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const insightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const streamingMsgIdRef = useRef<number | string | null>(null);
  /** In-progress user bubble while ASR interim/partial text arrives. */
  const voiceBubbleIdRef = useRef<string | null>(null);
  const hideHighlightTimersRef = useRef<
    Partial<Record<CognitiveDimension, ReturnType<typeof setTimeout>>>
  >({});
  const prevCardsSnapshotRef = useRef<string>("");
  const initialGreetedRef = useRef(initialMessages.length > 0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>("idle");
  const [userTalking, setUserTalking] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [highlightedDims, setHighlightedDims] = useState<Set<CognitiveDimension>>(
    new Set()
  );
  const [pinnedDims, setPinnedDims] = useState<Set<CognitiveDimension>>(new Set());

  // Topic tags extracted from conversation
  const [topicTags, setTopicTags] = useState<string[]>([]);

  // Dimension coverage tracking — Harmonix / ha2 six archive facets
  const coveredKeys = useMemo(
    () => inferCoveredFromMessages(messages),
    [messages],
  );
  const userMessageCount = useMemo(
    () => countUserArchiveMessages(messages),
    [messages],
  );
  const dimensionCoverage = useMemo(
    () => dimensionsFromCovered(coveredKeys),
    [coveredKeys],
  );
  const canExtract = archiveCanExtract(coveredKeys, userMessageCount);
  const extractLabel = archiveExtractButtonLabel(canExtract, coveredKeys.length);

  // Coverage-only progress: greeting-only session stays 0% / 0/6
  const progress = useMemo(
    () => archiveProgressPercent(coveredKeys, userMessageCount),
    [coveredKeys, userMessageCount],
  );

  // Extract topic tags from covered facets
  useEffect(() => {
    setTopicTags(
      ARCHIVE_DIMENSIONS.filter((d) => coveredKeys.includes(d.key))
        .map((d) => d.label)
        .slice(0, 4),
    );
  }, [coveredKeys]);

  // 录音计时
  useEffect(() => {
    if (voiceStatus !== "recording") {
      setRecordingSeconds(0);
      return;
    }
    const startedAt = Date.now();
    const id = setInterval(() => {
      setRecordingSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 250);
    return () => clearInterval(id);
  }, [voiceStatus]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // 同步到父组件 (持久化)
  useEffect(() => {
    onUpdate(messages, cards);
  }, [messages, cards, onUpdate]);

  // 首次问候
  useEffect(() => {
    if (initialGreetedRef.current) return;
    initialGreetedRef.current = true;
    void greet();
  }, []);

  useEffect(() => {
    return () => {
      if (insightTimerRef.current) clearTimeout(insightTimerRef.current);
      Object.values(hideHighlightTimersRef.current).forEach((t) => t && clearTimeout(t));
      hideHighlightTimersRef.current = {};
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      stopAllPlayback(audioRef);
    };
  }, []);

  const greet = useCallback(async () => {
    const greeting = archiveOpeningMessage(profile.nickname);
    const id = makeId("a");
    setMessages((ms) => [
      ...ms,
      { id, role: "assistant", content: greeting, timestamp: Date.now() },
    ]);
    const epoch = ++aiEpochRef.current;
    markAi("speaking", epoch);
    try {
      await playTTS(greeting);
    } finally {
      markAi("idle", epoch);
    }
  }, [profile.nickname, markAi]);

  // ===== LLM 流式对话 =====
  const streamAssistantReply = useCallback(
    async (history: Message[]) => {
      const epoch = ++aiEpochRef.current;
      const id = makeId("a");
      setMessages((ms) => {
        const created: Message = {
          id,
          role: "assistant",
          content: "",
          streaming: true,
          timestamp: Date.now(),
        };
        const next: Message[] = [...ms, created];
        messagesRef.current = next;
        return next;
      });
      markAi("thinking", epoch);

      const covered = inferCoveredFromMessages(history);
      const payload = {
        system: buildArchiveSystemPrompt(profile.nickname, covered),
        messages: history
          .filter((m) => !m.streaming)
          .map((m) => ({ role: m.role, content: m.content })),
      };

      let buffer = "";
      const controller = new AbortController();
      abortRef.current = controller;
      streamingMsgIdRef.current = id;
      setIsStreaming(true);
      try {
        const res = await fetch(apiPath("/api/llm/chat"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          throw new Error(`LLM 调用失败: ${res.status}`);
        }
        markAi("speaking", epoch);
        await readSseJson(res.body, (event) => {
          if (controller.signal.aborted) return;
          const failure = sseEventError(event);
          if (failure) throw new Error(failure);
          const piece = sseEventText(event);
          if (!piece) return;
          buffer += piece;
          const spoken = buffer;
          setMessages((ms) => {
            const next = ms.map((m) =>
              m.id === id ? { ...m, content: spoken, streaming: true } : m,
            );
            messagesRef.current = next;
            return next;
          });
        });
        if (!buffer.trim() && !controller.signal.aborted) {
          buffer = "我这边没有生成出回复。服务是通的，你再发一次就好。";
        }
        setMessages((ms) => {
          const next = ms.map((m) =>
            m.id === id ? { ...m, content: buffer || m.content, streaming: false } : m,
          );
          messagesRef.current = next;
          return next;
        });
        // 播放 TTS：如果还没被打断（abortRef 还指向这次 controller）才播
        if (buffer.trim() && abortRef.current === controller) {
          try {
            await playTTS(buffer.trim());
          } catch {
            // TTS 失败不阻塞
          }
        }
      } catch (e) {
        const aborted =
          (e instanceof DOMException && e.name === "AbortError") ||
          controller.signal.aborted;
        if (!aborted) {
          setMessages((ms) =>
            ms.map((m) =>
              m.id === id
                ? {
                    ...m,
                    content: `${m.content}\n\n[网络波动，我们稍后再聊~]`,
                    streaming: false,
                  }
                : m
            )
          );
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          streamingMsgIdRef.current = null;
          setIsStreaming(false);
        }
        markAi("idle", epoch);
      }
      return buffer;
    },
    [profile.nickname, markAi]
  );

  const scheduleHideHighlight = useCallback(
    (dim: CognitiveDimension, delayMs = 1000) => {
      const existing = hideHighlightTimersRef.current[dim];
      if (existing) clearTimeout(existing);
      hideHighlightTimersRef.current[dim] = setTimeout(() => {
        setPinnedDims((prevPinned) => {
          if (prevPinned.has(dim)) return prevPinned;
          setHighlightedDims((prev) => {
            if (!prev.has(dim)) return prev;
            const next = new Set(prev);
            next.delete(dim);
            return next;
          });
          return prevPinned;
        });
        delete hideHighlightTimersRef.current[dim];
      }, delayMs);
    },
    []
  );

  const snapshotCards = (list: CognitiveCard[]): string => {
    const sorted = [...list].sort((a, b) => a.dimension.localeCompare(b.dimension));
    return JSON.stringify(sorted);
  };

  const applyUpdatedCards = useCallback(
    (updatedCards: CognitiveCard[]) => {
      const nextSnapshot = snapshotCards(updatedCards);
      const prevRaw = prevCardsSnapshotRef.current;
      let prevMap = new Map<CognitiveDimension, CognitiveCard>();
      try {
        if (prevRaw) {
          const prevList = JSON.parse(prevRaw) as CognitiveCard[];
          prevMap = new Map(prevList.map((c) => [c.dimension, c]));
        }
      } catch {
        prevMap = new Map();
      }
      prevCardsSnapshotRef.current = nextSnapshot;
      setCards(updatedCards);

      const changedDims: CognitiveDimension[] = [];
      updatedCards.forEach((card) => {
        const prev = prevMap.get(card.dimension);
        if (!prev) {
          changedDims.push(card.dimension);
          return;
        }
        const sameTags =
          prev.tags.length === card.tags.length &&
          prev.tags.every((t, i) => card.tags[i] === t);
        const sameDetail = (prev.detail ?? "") === (card.detail ?? "");
        if (!sameTags || !sameDetail) {
          changedDims.push(card.dimension);
        }
      });
      if (changedDims.length === 0) return;
      setHighlightedDims((prev) => {
        const next = new Set(prev);
        changedDims.forEach((dim) => next.add(dim));
        return next;
      });
      setPinnedDims((prevPinned) => {
        const nextPinned = new Set(prevPinned);
        changedDims.forEach((dim) => {
          if (!nextPinned.has(dim)) scheduleHideHighlight(dim, 1000);
        });
        return nextPinned;
      });
    },
    [scheduleHideHighlight]
  );

  // ===== 认知提取（节流） =====
  const extractInsights = useCallback(
    async (history: Message[]) => {
      try {
        const res = await fetch(apiPath("/api/llm/insight"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            system: INSIGHT_PROMPT,
            messages: history
              .filter((m) => !m.streaming)
              .map((m) => ({ role: m.role, content: m.content })),
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as InsightResult;
        if (!data || typeof data !== "object") return;
        const updated: CognitiveCard[] = [];
        const make = (
          dim: CognitiveDimension,
          title: string,
          src: { tags?: string[]; detail?: string } | undefined
        ): CognitiveCard | null => {
          if (!src) return null;
          const tags = (src.tags || []).filter(Boolean).slice(0, 5);
          if (tags.length === 0) return null;
          return { dimension: dim, title, tags, detail: src.detail };
        };
        const m1 = make("self", "对你的了解", data.self);
        const m2 = make("ideal", "你的理想对象画像", data.ideal);
        const m3 = make("priority", "婚恋优先级", data.priority);
        const m4 = make("improvement", "吸引力提升建议", data.improvement);
        [m1, m2, m3, m4].forEach((c) => c && updated.push(c));
        if (updated.length > 0) {
          applyUpdatedCards(updated);
        }
      } catch {
        // ignore
      }
    },
    [applyUpdatedCards]
  );

  const upsertVoiceBubble = useCallback((text: string, streaming = true) => {
    const show = (text || "").trim() || "正在聆听…";
    const ms = messagesRef.current;
    const id = voiceBubbleIdRef.current;
    let next: Message[];
    if (id) {
      const idx = ms.findIndex((m) => m.id === id);
      if (idx >= 0) {
        next = [...ms];
        next[idx] = { ...next[idx], content: show, streaming };
        messagesRef.current = next;
        setMessages(next);
        return;
      }
    }
    const newId = makeId("u");
    voiceBubbleIdRef.current = newId;
    next = [
      ...ms,
      {
        id: newId,
        role: "user",
        content: show,
        streaming,
        timestamp: Date.now(),
      },
    ];
    messagesRef.current = next;
    setMessages(next);
  }, []);

  const dropEmptyVoiceBubble = useCallback(() => {
    const id = voiceBubbleIdRef.current;
    if (!id) return;
    setMessages((ms) => {
      const idx = ms.findIndex((m) => m.id === id);
      if (idx < 0) return ms;
      const cur = ms[idx];
      if (
        cur.role === "user" &&
        cur.streaming &&
        (!cur.content || cur.content === "正在聆听…")
      ) {
        voiceBubbleIdRef.current = null;
        return ms.filter((_, i) => i !== idx);
      }
      return ms;
    });
  }, []);

  const handleUserMessage = useCallback(
    async (text: string, opts?: { reuseVoiceBubble?: boolean }) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      const bubbleId = opts?.reuseVoiceBubble ? voiceBubbleIdRef.current : null;
      voiceBubbleIdRef.current = null;

      // Compute history now. setState updaters run later, so reading a variable
      // assigned inside setMessages sent an empty transcript and the model never
      // saw what the user just said.
      const ms = messagesRef.current;
      let nextHistory: Message[];
      if (bubbleId && ms.some((m) => m.id === bubbleId)) {
        nextHistory = ms.map((m) =>
          m.id === bubbleId ? { ...m, content: trimmed, streaming: false } : m,
        );
      } else {
        const cleaned = ms.filter(
          (m) =>
            !(
              m.role === "user" &&
              m.streaming &&
              (!m.content.trim() || m.content === "正在聆听…")
            ),
        );
        nextHistory = [
          ...cleaned,
          { id: makeId("u"), role: "user", content: trimmed, timestamp: Date.now() },
        ];
      }
      messagesRef.current = nextHistory;
      setMessages(nextHistory);

      await streamAssistantReply(nextHistory);
      if (insightTimerRef.current) clearTimeout(insightTimerRef.current);
      insightTimerRef.current = setTimeout(() => {
        void extractInsights([...nextHistory]);
      }, 1000);
    },
    [streamAssistantReply, extractInsights]
  );

  // ===== TTS 播放（豆包 iOS 音色；性别对调） =====
  const playTTS = useCallback(
    async (text: string) => {
      const epoch = aiEpochRef.current;
      await playHa2Tts(text, {
        apiPath,
        audioRef,
        voice: speakerForUserGender(profile.gender),
        shouldContinue: () => epoch === aiEpochRef.current,
      });
      if (epoch !== aiEpochRef.current) stopAllPlayback(audioRef);
    },
    [profile.gender],
  );

  // ===== 收尾 =====
  const handleFinish = useCallback(async () => {
    if (finishing || !canExtract) return;
    setFinishing(true);
    try {
      const res = await fetch(apiPath("/api/llm/summary"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile,
          messages: messages
            .filter((m) => !m.streaming)
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      if (!res.ok) throw new Error("生成总结失败");
      const data = await res.json();
      await onFinish(data);
    } catch (e) {
      console.error(e);
      setFinishing(false);
    }
  }, [profile, messages, finishing, onFinish, canExtract]);

  // ===== 打断 AI：停止流式回复 + 停止 TTS 播放 + 重置状态 =====
  const interruptAssistant = useCallback(() => {
    // 1) 停止正在播放的 TTS 音频
    stopAllPlayback(audioRef);
    // 2) 中断 LLM 流式请求（如果有）
    aiEpochRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    streamingMsgIdRef.current = null;
    setIsStreaming(false);
    const kept = messagesRef.current
      .map((m) => (m.streaming ? { ...m, streaming: false } : m))
      .filter((m) => !(m.role === "assistant" && !m.content.trim()));
    messagesRef.current = kept;
    setMessages(kept);
    // 3) 立即把状态拉回 idle，避免后续连锁触发新的 TTS
    markAi("idle", aiEpochRef.current);
  }, [markAi]);

  const sendDraft = useCallback(() => {
    const text = draft.trim();
    if (!text || finishing) return;
    interruptAssistant();
    setDraft("");
    void handleUserMessage(text);
  }, [draft, finishing, interruptAssistant, handleUserMessage]);

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden overscroll-none">
      {/* Sticky chrome: status-bar inset + progress stay pinned while messages scroll */}
      <div
        className="sticky top-0 z-30 shrink-0 bg-background/95 backdrop-blur-xl"
        style={{
          paddingTop: "calc(0.75rem + var(--ha2-safe-top, env(safe-area-inset-top, 0px)))",
        }}
      >
        <header className="flex items-center justify-between px-5 pb-2">
          <button
            type="button"
            onClick={onBack}
            disabled={finishing}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground disabled:opacity-40"
            aria-label="返回"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="text-center">
            <p className="text-[11px] uppercase tracking-[0.3em] text-muted-foreground">
              倾听中
            </p>
            <p className="mt-1 text-xs text-foreground/80">
              {profile.nickname}，{profile.age} 岁
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowHint((v) => !v)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"
            aria-label="信息"
          >
            <AudioLines className="h-4 w-4" />
          </button>
        </header>

        {showHint && (
          <div className="mx-5 mt-3 rounded-2xl border border-border bg-card/60 p-4 text-xs leading-relaxed text-muted-foreground">
            点击下方麦克风说话，也可以切换到文字。覆盖至少 4 个方面并聊几轮后，「我说完了 · 生成画像」才会出现。
          </div>
        )}

        {voiceStatus === "recording" && (
          <div
            className="mx-5 mt-3 flex items-center justify-center gap-2.5 rounded-full border border-primary/30 bg-primary/10 py-2 hp-fade-in"
            role="status"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
            </span>
            <span className="text-[11px] uppercase tracking-[0.3em] text-primary">
              正在听取中
            </span>
            <span className="font-mono text-xs tabular-nums text-primary/85">
              00:{recordingSeconds.toString().padStart(2, "0")}
            </span>
          </div>
        )}

        <div className="mx-5 mt-3 pb-3">
          <ConversationProgress
            progress={progress}
            dimensions={dimensionCoverage}
            topicTags={topicTags}
          />
        </div>
      </div>

      {/* Cognitive Cards — capped so they never steal the composer */}
      {cards.length > 0 && (highlightedDims.size > 0 || pinnedDims.size > 0) && (
        <div className="mt-3 max-h-[18vh] shrink-0 overflow-y-auto px-5 hp-no-scrollbar">
          <CognitiveTags
            cards={cards.filter(
              (c) => highlightedDims.has(c.dimension) || pinnedDims.has(c.dimension)
            )}
            highlightedDims={highlightedDims}
            onDismiss={(dim) => {
              const t = hideHighlightTimersRef.current[dim];
              if (t) clearTimeout(t);
              delete hideHighlightTimersRef.current[dim];
              setHighlightedDims((prev) => {
                if (!prev.has(dim)) return prev;
                const next = new Set(prev);
                next.delete(dim);
                return next;
              });
              setPinnedDims((prev) => {
                if (!prev.has(dim)) return prev;
                const next = new Set(prev);
                next.delete(dim);
                return next;
              });
            }}
            onExpandToggled={(dim, expanded) => {
              if (expanded) {
                const t = hideHighlightTimersRef.current[dim];
                if (t) clearTimeout(t);
                delete hideHighlightTimersRef.current[dim];
                setHighlightedDims((prev) => {
                  if (prev.has(dim)) return prev;
                  const next = new Set(prev);
                  next.add(dim);
                  return next;
                });
                setPinnedDims((prev) => {
                  if (prev.has(dim)) return prev;
                  const next = new Set(prev);
                  next.add(dim);
                  return next;
                });
              } else {
                setPinnedDims((prev) => {
                  if (!prev.has(dim)) return prev;
                  const next = new Set(prev);
                  next.delete(dim);
                  return next;
                });
                scheduleHideHighlight(dim, 1000);
              }
            }}
          />
        </div>
      )}

      {/* Messages — only this region scrolls */}
      <div className="min-h-0 flex-1 overflow-hidden">
        <MessageList messages={messages} aiState={aiState} />
      </div>

      {/* Footer — always on-screen; keyboard shrinks the parent visualViewport shell */}
      <div
        className="relative z-20 shrink-0 border-t border-white/5 bg-background/95 backdrop-blur-xl px-5 pt-3"
        style={{
          paddingBottom:
            "calc(0.75rem + var(--ha2-safe-bottom, env(safe-area-inset-bottom, 0px)))",
        }}
      >
        <div className="relative flex items-center justify-center gap-3">
          {inputMode === "voice" ? (
            <button
              type="button"
              disabled={finishing}
              aria-label="进入语音对话"
              onClick={() => {
                primeMicAudio();
                voiceStageRef.current = true;
                aiEpochRef.current += 1;
                stopAllPlayback(audioRef);
                markAi("idle", aiEpochRef.current);
                setVoiceStage(true);
              }}
              className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-primary/15 text-primary"
            >
              <Mic className="h-6 w-6" />
            </button>
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-2 pr-11">
              <input
                type="text"
                value={draft}
                disabled={finishing}
                enterKeyHint="send"
                placeholder="说说你的想法…"
                className="h-11 min-w-0 flex-1 rounded-full border border-white/10 bg-white/5 px-4 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary/40"
                onChange={(e) => setDraft(e.target.value.slice(0, 500))}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return;
                  if (e.key === "Enter") {
                    e.preventDefault();
                    sendDraft();
                  }
                }}
              />
              <button
                type="button"
                disabled={finishing || !draft.trim()}
                onClick={sendDraft}
                className="inline-flex h-11 shrink-0 items-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-40"
              >
                发送
              </button>
            </div>
          )}

          <div className="absolute right-0">
            <button
              type="button"
              onClick={() => {
                interruptAssistant();
                setInputMode(inputMode === "voice" ? "text" : "voice");
              }}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/5 text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground"
              aria-label="切换输入方式"
              title={inputMode === "voice" ? "切换到文字" : "切换到语音对话"}
            >
              {inputMode === "voice" ? (
                <Type className="h-3.5 w-3.5" />
              ) : (
                <Mic className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {canExtract ? (
          <button
            type="button"
            onClick={handleFinish}
            disabled={finishing}
            className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full border border-primary/40 px-3 py-2 text-sm text-primary hover:bg-primary/10 disabled:opacity-60"
          >
            {finishing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                助手正在整理你的画像
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5" />
                {extractLabel}
              </>
            )}
          </button>
        ) : (
          <p className="mt-3 text-center text-[11px] leading-relaxed text-muted-foreground/80">
            {extractLabel}
          </p>
        )}

        <div className="mt-2 flex justify-center">
          <PrivacyBadge variant="inline" />
        </div>
      </div>

      {voiceStage && (
        <div className="absolute inset-0 z-40 flex flex-col bg-[#0E0B1A] px-6 pb-8">
          <div
            className="flex items-center justify-between"
            style={{ paddingTop: "calc(0.75rem + var(--ha2-safe-top, env(safe-area-inset-top, 0px)))" }}
          >
            <p className="text-sm text-[#F2EDE5]">语音对话</p>
            <button
              type="button"
              onClick={() => {
                voiceStageRef.current = false;
                stopAllPlayback(audioRef);
                setVoiceStage(false);
              }}
              className="rounded-full px-3 py-1 text-sm text-[#F2EDE5]/80"
            >
              结束
            </button>
          </div>
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5">
            <AIAura
              size={220}
              state={
                userTalking || voiceStatus === "requesting"
                  ? "listening"
                  : aiState === "thinking"
                    ? "thinking"
                    : aiState === "speaking"
                      ? "speaking"
                      : "listening"
              }
            />
            {(() => {
              const spoken = [...messages]
                .reverse()
                .find((m) => m.content.trim() && m.content !== "正在聆听…")?.content;
              return spoken ? (
                <p className="max-h-[24%] max-w-sm overflow-y-auto text-center text-lg leading-relaxed text-[#F2EDE5]">
                  {spoken}
                </p>
              ) : null;
            })()}
            <VoiceInput
              disabled={finishing}
              autoStart={false}
              continuous
              chrome={false}
              listenToken={listenToken}
              assistantSpeaking={aiState === "speaking"}
              onSpeechStart={() => {
                setUserTalking(true);
                if (aiStateRef.current !== "idle") interruptAssistant();
              }}
              onBeforeStart={() => {
                stopAllPlayback(audioRef);
                upsertVoiceBubble("正在聆听…", true);
              }}
              onInterimTranscript={(text) => {
                upsertVoiceBubble(text || "正在聆听…", true);
              }}
              onTranscript={(text) => {
                setUserTalking(false);
                void handleUserMessage(text, { reuseVoiceBubble: true });
              }}
              onNoSpeech={() => {
                dropEmptyVoiceBubble();
                setListenToken((n) => n + 1);
              }}
              onStatusChange={(s) => {
                setVoiceStatus(s);
                if (s === "error") dropEmptyVoiceBubble();
              }}
              onError={() => {
                dropEmptyVoiceBubble();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
