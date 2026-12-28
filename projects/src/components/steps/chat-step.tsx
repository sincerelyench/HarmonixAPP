"use client";

import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { ArrowLeft, Mic, Type, Check, Loader2, AudioLines } from "lucide-react";
import { apiPath } from "@/lib/base-path";
import { MessageList } from "@/components/message-list";
import { CognitiveTags } from "@/components/cognitive-tags";
import { ImmersiveVoice } from "@/components/immersive-voice";
import { PrivacyBadge } from "@/components/privacy-badge";
import { ConversationProgress } from "@/components/conversation-progress";
import { createReplySpeaker, stopAllPlayback } from "@/lib/browser-tts";
import { speakerForUserGender } from "@/lib/tts-speaker";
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
  ARCHIVE_FIRST_TOPIC_CHIPS,
  archiveCanExtract,
  archiveDepthFromMessages,
  archiveExtractButtonLabel,
  archiveOpeningMessage,
  buildArchiveSystemPrompt,
  countUserArchiveMessages,
  dimensionsFromCovered,
  inferCoveredFromMessages,
  shouldShowArchiveFirstTopicChips,
} from "@/lib/ai-tab";
import { growthFocusFromMessages } from "@/lib/plan-offer";

interface ChatStepProps {
  profile: UserProfile;
  initialMessages?: Message[];
  initialCognitiveCards?: CognitiveCard[];
  onBack: () => void;
  onFinish: (summary: unknown, messages: Message[]) => Promise<void> | void;
  onUpdate: (messages: Message[], cards: CognitiveCard[]) => void;
}

type AIState = "idle" | "thinking" | "speaking";
type InputMode = "voice" | "text";

const INSIGHT_PROMPT = `你是"合拍AI"中的认知提取助手。请阅读用户与 personal 社交 agent 的对话历史，提取助手对用户的最新认知。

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
  const savedGrowthRef = useRef<string | null>(null);
  useEffect(() => {
    const focus = growthFocusFromMessages(
      messages.map((m) => ({ role: m.role, content: m.content })),
    );
    if (!focus || savedGrowthRef.current === focus) return;
    savedGrowthRef.current = focus;
    void fetch(apiPath("/api/profile"), {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: { plan_offer: { visible: true, source: "chat", focus } },
      }),
    }).catch(() => undefined);
  }, [messages]);
  const [cards, setCards] = useState<CognitiveCard[]>(initialCognitiveCards);
  const [aiState, setAiState] = useState<AIState>("idle");
  const [inputMode, setInputMode] = useState<InputMode>("voice");
  const [draft, setDraft] = useState("");
  const [finishing, setFinishing] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const insightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const streamingMsgIdRef = useRef<number | string | null>(null);
  const hideHighlightTimersRef = useRef<
    Partial<Record<CognitiveDimension, ReturnType<typeof setTimeout>>>
  >({});
  const prevCardsSnapshotRef = useRef<string>("");
  const initialGreetedRef = useRef(initialMessages.length > 0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speechRef = useRef<{ cancel: () => void } | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [immersive, setImmersive] = useState(false);
  const [highlightedDims, setHighlightedDims] = useState<Set<CognitiveDimension>>(
    new Set()
  );
  const [pinnedDims, setPinnedDims] = useState<Set<CognitiveDimension>>(new Set());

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
  const depth = useMemo(() => archiveDepthFromMessages(messages), [messages]);
  const extractLabel = archiveExtractButtonLabel(canExtract, coveredKeys.length, depth);

  // Detail bar: one substantial reply moves one probe. Greeting-only stays 0%.
  const progress = depth.percent;

  const assistantLive = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const message = messages[i];
      if (message?.role === "assistant" && message.content.trim()) {
        return message.content.trim();
      }
    }
    return "";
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

  const greet = useCallback(() => {
    const greeting = archiveOpeningMessage(profile.nickname);
    const id = makeId("a");
    setMessages((ms) => [
      ...ms,
      { id, role: "assistant", content: greeting, timestamp: Date.now() },
    ]);
    // Text mode: opening stays a bubble only. TTS only in immersive voice turns.
  }, [profile.nickname]);

  // ===== LLM 流式对话 =====
  const streamAssistantReply = useCallback(
    async (history: Message[], spoken = false) => {
      const id = makeId("a");
      setMessages((ms) => [
        ...ms,
        { id, role: "assistant", content: "", streaming: true, timestamp: Date.now() },
      ]);
      setAiState("thinking");

      const covered = inferCoveredFromMessages(history);
      const payload = {
        system: buildArchiveSystemPrompt(
          profile.nickname,
          covered,
          archiveDepthFromMessages(history).probeIds,
          { voice: spoken, messages: history },
        ),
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
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let done = false;
        const speaker = spoken
          ? createReplySpeaker({
              apiPath,
              audioRef,
              voice: speakerForUserGender(profile.gender),
            })
          : null;
        if (speaker) speechRef.current = speaker;
        setAiState("speaking");
        while (!done) {
          const { value, done: d } = await reader.read();
          done = d;
          if (value) {
            const chunk = decoder.decode(value, { stream: true });
            // 解析 SSE 格式：data: {"content": "文本"}
            const lines = chunk.split("\n").filter((l) => l.trim());
            for (const line of lines) {
              if (line.startsWith("data: ")) {
                const data = line.slice(6).trim();
                if (data === "[DONE]") break;
                try {
                  const parsed = JSON.parse(data);
                  if (parsed.content) {
                    buffer += parsed.content;
                    speaker?.push(parsed.content);
                    setMessages((ms) =>
                      ms.map((m) =>
                        m.id === id
                          ? { ...m, content: m.content + parsed.content, streaming: true }
                          : m
                      )
                    );
                  }
                } catch {
                  buffer += data;
                  setMessages((ms) =>
                    ms.map((m) =>
                      m.id === id
                        ? { ...m, content: m.content + data, streaming: true }
                        : m
                    )
                  );
                }
              }
            }
          }
        }
        setMessages((ms) =>
          ms.map((m) =>
            m.id === id ? { ...m, streaming: false } : m
          )
        );
        // TTS only for spoken/immersive turns; text send = bubbles only.
        if (speaker) {
          if (buffer.trim() && abortRef.current === controller) {
            try {
              await speaker.finish();
            } catch {
              // TTS 失败不阻塞
            }
          } else {
            speaker.cancel();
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
        setAiState("idle");
      }
      return buffer;
    },
    [profile.nickname, profile.gender]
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

  const handleUserMessage = useCallback(
    async (text: string, spoken = false) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      let nextHistory: Message[] = [];
      setMessages((ms) => {
        const cleaned = ms.filter(
          (m) =>
            !(
              m.role === "user" &&
              m.streaming &&
              (!m.content.trim() || m.content === "正在聆听…")
            ),
        );
        const userMsg: Message = {
          id: makeId("u"),
          role: "user",
          content: trimmed,
          timestamp: Date.now(),
        };
        nextHistory = [...cleaned, userMsg];
        return nextHistory;
      });

      await streamAssistantReply(nextHistory, spoken);
      if (insightTimerRef.current) clearTimeout(insightTimerRef.current);
      insightTimerRef.current = setTimeout(() => {
        void extractInsights([...nextHistory]);
      }, 1000);
    },
    [streamAssistantReply, extractInsights]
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
      await onFinish(
        data,
        messages.filter((m) => !m.streaming && m.content.trim()),
      );
    } catch (e) {
      console.error(e);
      setFinishing(false);
    }
  }, [profile, messages, finishing, onFinish, canExtract]);

  // ===== 打断 AI：停止流式回复 + 停止 TTS 播放 + 重置状态 =====
  const interruptAssistant = useCallback(() => {
    speechRef.current?.cancel();
    speechRef.current = null;
    stopAllPlayback(audioRef);
    // 2) 中断 LLM 流式请求（如果有）
    abortRef.current?.abort();
    abortRef.current = null;
    streamingMsgIdRef.current = null;
    setIsStreaming(false);
    setMessages((prev) =>
      prev.map((m) => (m.streaming ? { ...m, streaming: false } : m)),
    );
    // 3) 立即把状态拉回 idle，避免后续连锁触发新的 TTS
    setAiState("idle");
  }, []);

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
            点麦克风进入连续对话，也可以切换到文字。覆盖至少 4 个方面并聊几轮后，「我说完了 · 生成画像」才会出现。
          </div>
        )}

        <div className="mx-5 mt-3 pb-3">
          <ConversationProgress
            progress={progress}
            dimensions={dimensionCoverage}
            detailLabel={`${depth.done}/${depth.total}`}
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
        className="relative z-20 w-full min-w-0 max-w-full shrink-0 overflow-x-hidden border-t border-white/5 bg-background/95 backdrop-blur-xl px-4 pt-3 sm:px-5"
        style={{
          paddingBottom:
            "calc(0.75rem + max(0px, var(--ha2-safe-bottom, 0px) - var(--ha2-keyboard-inset, 0px)))",
        }}
      >
        {shouldShowArchiveFirstTopicChips(messages) ? (
          <div className="mb-3 flex flex-wrap gap-2">
            {ARCHIVE_FIRST_TOPIC_CHIPS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                disabled={finishing || aiState !== "idle"}
                onClick={() => {
                  interruptAssistant();
                  void handleUserMessage(chip.sendText);
                }}
                className={`rounded-full px-3 py-1.5 text-[12px] transition-colors disabled:opacity-40 ${
                  chip.kind === "topic"
                    ? "bg-primary/15 text-primary hover:bg-primary/25"
                    : "bg-white/5 text-muted-foreground hover:bg-white/10"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        ) : null}
        <div className="relative flex w-full min-w-0 items-center justify-center gap-3">
          {inputMode === "voice" ? (
            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                disabled={finishing}
                onClick={() => {
                  interruptAssistant();
                  setImmersive(true);
                }}
                className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary transition-colors hover:bg-primary/25 disabled:opacity-40"
                aria-label="进入连续对话"
              >
                <Mic className="h-6 w-6" />
              </button>
              <p className="text-[11px] text-muted-foreground">进入连续对话</p>
            </div>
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
                onFocus={() => {
                  if (typeof window !== "undefined") window.scrollTo(0, 0);
                }}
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
                if (inputMode === "voice") {
                  setInputMode("text");
                  return;
                }
                setImmersive(true);
              }}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/5 text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground"
              aria-label={inputMode === "voice" ? "切换到文字" : "进入连续对话"}
              title={inputMode === "voice" ? "切换到文字" : "进入连续对话"}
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

      <ImmersiveVoice
        open={immersive}
        onClose={() => {
          interruptAssistant();
          setImmersive(false);
        }}
        onBargeIn={interruptAssistant}
        onUtterance={(text) => handleUserMessage(text, true)}
        assistantText={assistantLive}
        progress={progress}
        progressLabel={`${depth.done}/${depth.total}`}
      />
    </div>
  );
}
