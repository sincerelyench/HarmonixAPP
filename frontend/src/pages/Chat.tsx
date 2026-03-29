import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";

import { chatStreamUrl, suggestChat } from "../api/chat";
import { getMatches } from "../api/match";
import { AvatarPlaceholder } from "../components/AvatarPlaceholder";
import { ChatBubble } from "../components/ChatBubble";
import { SectionLabel } from "../components/SectionLabel";
import { useAppStore } from "../store/app";
import { useToastStore } from "../store/toast";

type Message = {
  id: number;
  role: "user" | "assistant";
  text: string;
  time?: string;
};

function storageKey(userId: number, matchId: number) {
  return `harmonix:chat:${userId}:${matchId}`;
}

function parseSavedMessages(raw: string | null): Message[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Message[];
    if (!Array.isArray(parsed)) return null;
    return parsed.filter(
      (item) =>
        typeof item?.id === "number" &&
        (item?.role === "user" || item?.role === "assistant") &&
        typeof item?.text === "string"
    );
  } catch {
    return null;
  }
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

// B4: Derive a short display name from a numeric candidate_user_id.
function candidateName(candidateUserId: number): string {
  const names = ["晓雨", "俊杰", "思琪", "浩然", "雨涵", "梦婷", "嘉辉"];
  return names[candidateUserId % names.length];
}

// Suggestion chips shown by Coach
const COACH_SUGGESTIONS = [
  "询问对方喜欢的书",
  "分享一段旅行故事",
  "聊聊彼此的周末计划",
];

function IconSend() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="white" stroke="none">
      <path d="M22 2L11 13" stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M22 2L15 22l-4-9-9-4 20-7z" />
    </svg>
  );
}

function IconShield() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8B3A3A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2l9 4v6c0 5-3.8 9.7-9 11C6.8 21.7 3 17 3 12V6l9-4z" />
      <polyline points="9 12 11 14 15 10" />
    </svg>
  );
}

function IconSparkle() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="#8B3A3A" stroke="none">
      <path d="M12 2l2.09 6.26L20 10l-5.91 1.74L12 18l-2.09-6.26L4 10l5.91-1.74z" />
    </svg>
  );
}

export function ChatPage() {
  const userId = useAppStore((s) => s.currentUserId);
  const matchId = useAppStore((s) => s.selectedMatchId) ?? 1;
  const setSelectedMatch = useAppStore((s) => s.setSelectedMatchId);
  const pushToast = useToastStore((s) => s.push);
  const [draft, setDraft] = useState("");
  const [streamPrompt, setStreamPrompt] = useState("给我一个自然开场白");
  const [source, setSource] = useState<EventSource | null>(null);
  const [streamingText, setStreamingText] = useState("");
  const [showStream, setShowStream] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const activeStorageKey = storageKey(userId, matchId);
  const [hydratedStorageKey, setHydratedStorageKey] = useState(activeStorageKey);

  // B4: Load live match list instead of hard-coded mock conversations.
  const matchesQuery = useQuery({
    queryKey: ["matches", userId],
    queryFn: () => getMatches(userId),
  });
  const conversations = matchesQuery.data?.matches ?? [];

  const [messages, setMessages] = useState<Message[]>(() => {
    const fallback: Message[] = [
      { id: 1, role: "assistant", text: "你好，我可以帮你润色想发给对方的消息。", time: formatTime(Date.now()) },
    ];
    const saved = parseSavedMessages(window.localStorage.getItem(storageKey(userId, matchId)));
    return saved && saved.length > 0 ? saved : fallback;
  });

  const suggestMutation = useMutation({
    mutationFn: () => suggestChat(matchId, userId, draft),
    onSuccess: (data) => {
      const now = Date.now();
      setMessages((prev) => [
        ...prev,
        { id: now,     role: "user",      text: draft,            time: formatTime(now) },
        { id: now + 1, role: "assistant", text: data.suggestion,  time: formatTime(now + 1) },
      ]);
      setDraft("");
    },
    onError: (error) => pushToast("error", (error as Error).message),
  });

  const streamLink = useMemo(() => chatStreamUrl(matchId, userId, streamPrompt), [matchId, userId, streamPrompt]);

  // Persist messages only after the current conversation has been restored.
  useEffect(() => {
    if (hydratedStorageKey !== activeStorageKey) return;
    window.localStorage.setItem(activeStorageKey, JSON.stringify(messages));
  }, [messages, activeStorageKey, hydratedStorageKey]);

  // Restore on match change
  useEffect(() => {
    const fallback: Message[] = [
      { id: Date.now(), role: "assistant", text: "你好，我可以帮你润色想发给对方的消息。", time: formatTime(Date.now()) },
    ];
    const saved = parseSavedMessages(window.localStorage.getItem(activeStorageKey));
    setMessages(saved && saved.length > 0 ? saved : fallback);
    setHydratedStorageKey(activeStorageKey);
  }, [activeStorageKey]);

  // SSE handler
  useEffect(() => {
    if (!source) return;
    const onMessage = (e: MessageEvent<string>) => {
      if (e.data === "[DONE]") return;
      setStreamingText((prev) => `${prev}${e.data}`);
    };
    const onError = () => { source.close(); setSource(null); };
    source.addEventListener("message", onMessage as EventListener);
    source.addEventListener("error", onError as EventListener);
    return () => {
      source.removeEventListener("message", onMessage as EventListener);
      source.removeEventListener("error", onError as EventListener);
      source.close();
    };
  }, [source]);

  // Auto-scroll
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const handleSuggestionChip = (chip: string) => {
    setDraft(chip);
  };

  return (
    <div className="flex flex-col" style={{ height: "calc(100vh - 130px)", minHeight: "500px" }}>
      {/* ── Page header ──────────────────────────────────────────────────── */}
      <div className="px-4 pt-5 pb-3 shrink-0">
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-bold text-slate-900">消息</h1>
          <SectionLabel>活跃对话</SectionLabel>
        </div>
      </div>

      {/* ── Conversation list (horizontal scroll) ────────────────────────── */}
      {/* B4: Rendered from live match data; shows skeleton chips while loading. */}
      <div className="flex gap-3 px-4 pb-4 overflow-x-auto shrink-0 scrollbar-none" style={{ scrollbarWidth: "none" }}>
        {matchesQuery.isLoading && (
          // Skeleton placeholder while matches are loading
          [1, 2, 3].map((i) => (
            <div
              key={i}
              className="flex-shrink-0 bg-slate-100 rounded-2xl animate-pulse"
              style={{ width: "160px", height: "82px" }}
            />
          ))
        )}
        {conversations.map((conv) => {
          const name = candidateName(conv.candidate_user_id);
          const pct = Math.round((conv.score ?? 0) * 100);
          const isActive = conv.id === matchId;
          return (
            <button
              key={conv.id}
              type="button"
              onClick={() => setSelectedMatch(conv.id)}
              className="flex-shrink-0 bg-white rounded-2xl p-3 w-[160px] text-left transition active:scale-[0.97]"
              style={{
                boxShadow: isActive
                  ? "0 0 0 2px #8B3A3A, 0 2px 12px rgba(139,58,58,0.15)"
                  : "0 2px 12px rgba(15,23,42,0.07)",
              }}
            >
              <div className="flex items-center gap-2 mb-2">
                <div className="relative shrink-0">
                  <AvatarPlaceholder name={`${name} ${conv.candidate_user_id}`} size={36} />
                  {conv.status === "heartbeat" && (
                    <span
                      className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white"
                      style={{ background: "#8B3A3A" }}
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800 truncate">{name}</p>
                  <p className="text-[10px]" style={{ color: conv.status === "heartbeat" ? "#8B3A3A" : "#94a3b8" }}>
                    {conv.status === "heartbeat"
                      ? "心动中"
                      : conv.status === "mutual"
                      ? "互相感兴趣"
                      : conv.status === "pending"
                      ? "待确认"
                      : conv.status === "confirmed"
                      ? "已确认"
                      : conv.status === "rejected"
                      ? "已拒绝"
                      : "进行中"}
                  </p>
                </div>
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">契合</p>
                  <p className="text-[10px] font-semibold" style={{ color: "#8B3A3A" }}>{pct}%</p>
                </div>
                <div className="h-1 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: "#8B3A3A" }} />
                </div>
              </div>
            </button>
          );
        })}
        {!matchesQuery.isLoading && conversations.length === 0 && (
          <p className="text-sm text-slate-400 py-2">暂无活跃对话</p>
        )}
      </div>

      {/* ── Encrypted notice ─────────────────────────────────────────────── */}
      <div
        className="mx-4 mb-3 flex items-center justify-between px-3 py-2 rounded-xl shrink-0"
        style={{ background: "#F9F0EF" }}
      >
        <div className="flex items-center gap-2">
          <IconShield />
          <p className="text-xs text-slate-500">端对端加密连接</p>
        </div>
        <button type="button" className="text-slate-400">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" />
          </svg>
        </button>
      </div>

      {/* ── Message area ─────────────────────────────────────────────────── */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 space-y-3 pb-2">
        {messages.map((msg) => (
          <ChatBubble
            key={msg.id}
            role={msg.role}
            text={msg.text}
            timestamp={msg.time}
          />
        ))}
        {suggestMutation.isPending && (
          <div className="flex justify-start">
            <div className="px-4 py-3 rounded-2xl text-sm text-slate-400 bg-[#ECEEF2]">
              生成中...
            </div>
          </div>
        )}
      </div>

      {/* ── Coach suggestions ─────────────────────────────────────────────── */}
      <div className="px-4 pt-3 pb-2 shrink-0">
        <div className="flex items-center gap-1.5 mb-2">
          <IconSparkle />
          <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "#8B3A3A" }}>
            AI 建议
          </p>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
          {/* Streaming coach chip */}
          <button
            type="button"
            onClick={() => {
              setShowStream((v) => !v);
              if (!showStream) {
                setStreamingText("");
                source?.close();
                const es = new EventSource(streamLink);
                setSource(es);
              }
            }}
            className="flex-shrink-0 px-3 py-2 rounded-full text-xs font-medium transition text-white"
            style={{ background: "#8B3A3A" }}
          >
            AI 开场白
          </button>
          {COACH_SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => handleSuggestionChip(s)}
              className="flex-shrink-0 px-3 py-2 rounded-full text-xs font-medium bg-white transition active:scale-95"
              style={{
                border: "1px solid #E2E8F0",
                color: "#475569",
                boxShadow: "0 1px 4px rgba(15,23,42,0.06)",
              }}
            >
              {s}
            </button>
          ))}
        </div>

        {/* Streaming output */}
        {showStream && streamingText && (
          <div
            className="mt-2 p-3 rounded-xl text-sm leading-relaxed text-slate-600 italic"
            style={{ background: "#F9F0EF" }}
          >
            {streamingText}
          </div>
        )}

        {/* Stream prompt input (collapsed) */}
        {showStream && (
          <input
            className="mt-2 w-full rounded-xl text-sm px-3 py-2"
            style={{ border: "1px solid #E2E8F0", background: "white" }}
            value={streamPrompt}
            onChange={(e) => setStreamPrompt(e.target.value)}
            placeholder="自定义 AI 提示..."
          />
        )}
      </div>

      {/* ── Input bar ────────────────────────────────────────────────────── */}
      <div
        className="mx-4 mb-4 flex items-center gap-2 px-4 py-3 rounded-2xl shrink-0"
        style={{
          background: "white",
          boxShadow: "0 2px 12px rgba(15,23,42,0.08)",
          border: "1px solid rgba(0,0,0,0.06)",
        }}
      >
        <input
          className="flex-1 bg-transparent text-sm outline-none text-slate-800 placeholder-slate-400"
          placeholder="输入你的消息..."
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && draft.trim()) {
              e.preventDefault();
              suggestMutation.mutate();
            }
          }}
        />
        <button
          type="button"
          onClick={() => suggestMutation.mutate()}
          disabled={!draft.trim() || suggestMutation.isPending}
          className="flex items-center justify-center rounded-full transition active:scale-95 disabled:opacity-50"
          style={{
            width: "36px",
            height: "36px",
            background: "#8B3A3A",
            flexShrink: 0,
          }}
        >
          <IconSend />
        </button>
      </div>
    </div>
  );
}
