"use client";

import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { ArrowLeft, Mic, Type, Check, Loader2, AudioLines } from "lucide-react";
import { cn } from "@/lib/utils";
import { apiPath } from "@/lib/base-path";
import { MessageList } from "@/components/message-list";
import { CognitiveTags } from "@/components/cognitive-tags";
import { VoiceInput, type Status as VoiceStatus } from "@/components/voice-input";
import { TextInputDialog } from "@/components/text-input-dialog";
import { PrivacyBadge } from "@/components/privacy-badge";
import { ConversationProgress, type Dimension } from "@/components/conversation-progress";
import { speakWithBrowser, stopBrowserSpeech, stopAllPlayback } from "@/lib/browser-tts";
import {
  type CognitiveCard,
  type CognitiveDimension,
} from "@/components/cognitive-tags";
import {
  makeId,
  type UserProfile,
} from "@/hooks/use-onboarding-state";
import type { Message } from "@/components/message-list";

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

const SYSTEM_PROMPT = (nickname: string) => `你是"合拍实验室"中的 AI 婚恋咨询师，正在与一位新用户进行第一次深度倾听对话。

用户昵称：${nickname}
你的任务：
1. 用温和、接纳的语气倾听，让用户主动表达。
2. 通过开放式追问，逐步了解：用户的感情经历、性格特质、当前婚恋痛点、理想对象、对婚恋的期待和优先级。
3. 不要急于给建议或判断；先理解，再共情，再引导。
4. 每次回复 2-4 句，自然口语化，避免说教。
5. 当用户表达困惑（如"我不知道该说什么"），主动抛出轻松话题引导。
6. 当用户透露敏感个人信息（手机号/身份证/住址等），温柔提醒"这里可以匿名告诉我大概范围就好，比如城市级别"，但不打断对话节奏。
7. 不要重复自我介绍，不要列条款，保持自然倾听。

每次回复只输出对用户说的话，不要输出元信息、标题或 JSON。`;

const INSIGHT_PROMPT = `你是"合拍实验室"中的认知提取助手。请阅读用户与 AI 婚恋咨询师的对话历史，提取 AI 对用户的最新认知。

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
  const [cards, setCards] = useState<CognitiveCard[]>(initialCognitiveCards);
  const [aiState, setAiState] = useState<AIState>("idle");
  const [inputMode, setInputMode] = useState<InputMode>("voice");
  const [textOpen, setTextOpen] = useState(false);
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
  const [isStreaming, setIsStreaming] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>("idle");
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [highlightedDims, setHighlightedDims] = useState<Set<CognitiveDimension>>(
    new Set()
  );
  const [pinnedDims, setPinnedDims] = useState<Set<CognitiveDimension>>(new Set());

  // Topic tags extracted from conversation
  const [topicTags, setTopicTags] = useState<string[]>([]);

  // Dimension coverage tracking
  const dimensionCoverage = useMemo(() => {
    const dims: Dimension[] = [
      { key: "experience", label: "感情经历", covered: false },
      { key: "personality", label: "性格特质", covered: false },
      { key: "family", label: "原生家庭", covered: false },
      { key: "ideal", label: "理想画像", covered: false },
      { key: "marriage", label: "婚姻观", covered: false },
      { key: "difficulty", label: "找对象困难", covered: false },
    ];

    // Check cards to determine coverage
    cards.forEach((card) => {
      if (card.dimension === "self") {
        const tags = card.tags.join(" ").toLowerCase();
        if (tags.includes("恋爱") || tags.includes("感情") || tags.includes("分手")) {
          dims[0].covered = true;
        }
        if (tags.includes("性格") || tags.includes("敏感") || tags.includes("内向") || tags.includes("外向")) {
          dims[1].covered = true;
        }
        if (tags.includes("父母") || tags.includes("家庭") || tags.includes("爸") || tags.includes("妈")) {
          dims[2].covered = true;
        }
      }
      if (card.dimension === "ideal") {
        dims[3].covered = true;
      }
      if (card.dimension === "priority") {
        dims[4].covered = true;
        dims[5].covered = true; // If priority is covered, difficulty is likely covered too
      }
    });

    return dims;
  }, [cards]);

  // Calculate progress based on dimension coverage and message count
  const progress = useMemo(() => {
    const coveredCount = dimensionCoverage.filter((d) => d.covered).length;
    const dimensionProgress = (coveredCount / dimensionCoverage.length) * 80; // Max 80% from dimensions
    const messageProgress = Math.min(messages.length / 10, 1) * 20; // Max 20% from message count
    return Math.min(dimensionProgress + messageProgress, 100);
  }, [dimensionCoverage, messages.length]);

  // Extract topic tags from messages
  useEffect(() => {
    const allText = messages.map((m) => m.content).join(" ").toLowerCase();
    const tags: string[] = [];
    
    if (allText.includes("恋爱") || allText.includes("感情") || allText.includes("分手") || allText.includes("前任")) {
      tags.push("感情经历");
    }
    if (allText.includes("性格") || allText.includes("敏感") || allText.includes("内向")) {
      tags.push("性格特质");
    }
    if (allText.includes("父母") || allText.includes("爸爸") || allText.includes("妈妈") || allText.includes("家庭")) {
      tags.push("原生家庭");
    }
    if (allText.includes("理想") || allText.includes("希望") || allText.includes("想要")) {
      tags.push("理想画像");
    }
    if (allText.includes("婚姻") || allText.includes("结婚")) {
      tags.push("婚姻观");
    }
    if (allText.includes("困难") || allText.includes("圈子") || allText.includes("找不到")) {
      tags.push("找对象困难");
    }

    setTopicTags(tags.slice(0, 4)); // Max 4 tags
  }, [messages]);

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
      stopBrowserSpeech();
    };
  }, []);

  const greet = useCallback(async () => {
    const greeting = `你好 ${profile.nickname}，很高兴见到你。

不用着急，先放松一下。我们可以从最简单的话题开始——你最近生活里有没有什么让你开心或困扰的小事？`;
    const id = makeId("a");
    setMessages((ms) => [
      ...ms,
      { id, role: "assistant", content: greeting, timestamp: Date.now() },
    ]);
    setAiState("speaking");
    try {
      await playTTS(greeting);
    } finally {
      setAiState("idle");
    }
  }, [profile.nickname]);

  // ===== LLM 流式对话 =====
  const streamAssistantReply = useCallback(
    async (history: Message[]) => {
      const id = makeId("a");
      setMessages((ms) => [
        ...ms,
        { id, role: "assistant", content: "", streaming: true, timestamp: Date.now() },
      ]);
      setAiState("thinking");

      const payload = {
        system: SYSTEM_PROMPT(profile.nickname),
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
        setAiState("idle");
      }
      return buffer;
    },
    [profile.nickname]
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
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const userMsg: Message = {
        id: makeId("u"),
        role: "user",
        content: trimmed,
        timestamp: Date.now(),
      };
      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      await streamAssistantReply(nextHistory);
      // 提取认知（节流 1s）
      if (insightTimerRef.current) clearTimeout(insightTimerRef.current);
      insightTimerRef.current = setTimeout(() => {
        void extractInsights([...nextHistory]);
      }, 1000);
    },
    [messages, streamAssistantReply, extractInsights]
  );

  // ===== TTS 播放 =====
  const playTTS = useCallback(async (text: string) => {
    const playBrowserFallback = () => {
      speakWithBrowser(text);
    };

    try {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      stopBrowserSpeech();
      const res = await fetch(apiPath("/api/tts"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) {
        playBrowserFallback();
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      if (audioRef.current) {
        audioRef.current.src = url;
        await audioRef.current.play().catch(() => {
          playBrowserFallback();
        });
      } else {
        const a = new Audio(url);
        audioRef.current = a;
        await a.play().catch(() => {
          playBrowserFallback();
        });
      }
    } catch {
      playBrowserFallback();
    }
  }, []);

  // ===== 收尾 =====
  const handleFinish = useCallback(async () => {
    if (finishing) return;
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
  }, [profile, messages, finishing, onFinish]);

  // ===== 打断 AI：停止流式回复 + 停止 TTS 播放 + 重置状态 =====
  const interruptAssistant = useCallback(() => {
    // 1) 停止正在播放的 TTS 音频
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

  return (
    <div className="relative flex h-full flex-col">
      {/* Top bar */}
      <header className="flex items-center justify-between px-5 pt-5 pb-2">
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
          长按下方麦克风说话。AI 会在你说话时倾听，结束后自动回复。
          觉得足够了就点「我说完了」，我会把刚才聊到的内容整理成你专属的画像。
        </div>
      )}

      {/* 倾听状态条 */}
      {voiceStatus === "recording" && (
        <div
          className="mx-5 mt-4 flex items-center justify-center gap-2.5 rounded-full border border-primary/30 bg-primary/10 py-2 hp-fade-in"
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

      {/* Conversation Progress */}
      <div className="mx-5 mt-4">
        <ConversationProgress
          progress={progress}
          dimensions={dimensionCoverage}
          topicTags={topicTags}
        />
      </div>

      {/* Cognitive Cards */}
      {cards.length > 0 && (highlightedDims.size > 0 || pinnedDims.size > 0) && (
        <div className="mt-5 max-h-[40vh] overflow-y-auto px-5 hp-no-scrollbar">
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

      {/* Messages */}
      <div className="flex-1 min-h-0">
        <MessageList messages={messages} aiState={aiState} />
      </div>

      {/* Footer */}
      <div className="border-t border-white/5 bg-background/80 backdrop-blur-xl px-5 pb-6 pt-5">
        <div className="relative flex items-center justify-center gap-3">
          {inputMode === "voice" ? (
            <VoiceInput
              disabled={finishing}
              onBeforeStart={() => interruptAssistant()}
              onTranscript={(text) => void handleUserMessage(text)}
              onStatusChange={setVoiceStatus}
              onError={() => setInputMode("text")}
            />
          ) : (
            <button
              type="button"
              disabled={finishing}
              onClick={() => {
                interruptAssistant();
                setTextOpen(true);
              }}
              className="inline-flex h-14 items-center justify-center gap-2 rounded-full bg-primary px-8 text-sm font-medium text-primary-foreground shadow-[0_4px_24px_rgba(245,201,168,0.25)] transition-all hover:shadow-[0_8px_32px_rgba(245,201,168,0.4)]"
            >
              <Type className="h-4 w-4" />
              文字输入
            </button>
          )}

          <div className="absolute right-5">
            <button
              type="button"
              onClick={() => {
                interruptAssistant();
                setInputMode(inputMode === "voice" ? "text" : "voice");
              }}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/5 text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground"
              aria-label="切换输入方式"
              title={inputMode === "voice" ? "切换到文字" : "切换到语音"}
            >
              {inputMode === "voice" ? (
                <Type className="h-3.5 w-3.5" />
              ) : (
                <Mic className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleFinish}
          disabled={finishing || messages.length < 2}
          className={cn(
            "mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border text-sm transition-all",
            finishing || messages.length < 2
              ? "border-border text-muted-foreground/60"
              : "border-primary/40 text-primary hover:bg-primary/10"
          )}
        >
          {finishing ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              AI 正在整理你的画像
            </>
          ) : (
            <>
              <Check className="h-3.5 w-3.5" />
              我说完了
            </>
          )}
        </button>

        <div className="mt-3 flex justify-center">
          <PrivacyBadge variant="inline" />
        </div>
      </div>

      <TextInputDialog
        open={textOpen}
        onOpenChange={setTextOpen}
        onSubmit={(text) => {
          setTextOpen(false);
          void handleUserMessage(text);
        }}
      />
    </div>
  );
}
