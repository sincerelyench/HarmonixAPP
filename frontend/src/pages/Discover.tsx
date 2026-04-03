import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAppStore } from "../store/app";
import { getDiscoverTopics, type DiscoverTopic } from "../api/ai";
import {
  streamCompanionChat,
  listCompanionSessions,
  getCompanionSession,
  type CompanionChatMeta,
  type SessionSummary,
} from "../api/companion";

// ── Icon components ────────────────────────────────────────────────────────────

function IconSparkle({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="white" stroke="none">
      <path d="M12 2l2.09 6.26L20 10l-5.91 1.74L12 18l-2.09-6.26L4 10l5.91-1.74z" />
    </svg>
  );
}

function IconHistory() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function IconBack() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="15 18 9 12 15 6" />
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

// ── Types ──────────────────────────────────────────────────────────────────────

type Message = {
  id: number;
  from: "ai" | "user";
  text: string;
  streaming?: boolean;
};

// ── Time greeting ──────────────────────────────────────────────────────────────

function timeGreeting(): string {
  const h = new Date().getHours();
  if (h < 6) return "夜深了，还没睡";
  if (h < 12) return "早上好";
  if (h < 14) return "中午好";
  if (h < 18) return "下午好";
  if (h < 22) return "晚上好";
  return "夜深了";
}

function todayLabel(): string {
  const d = new Date();
  return `${d.getMonth() + 1}/${String(d.getDate()).padStart(2, "0")}`;
}

// ── Typing indicator ───────────────────────────────────────────────────────────

function TypingIndicator() {
  return (
    <div className="flex items-end gap-2 mb-3">
      <div
        className="flex items-center justify-center rounded-full shrink-0"
        style={{ width: "32px", height: "32px", background: "linear-gradient(135deg, #C4786B, #8B3A3A)" }}
      >
        <IconSparkle size={16} />
      </div>
      <div
        className="px-4 py-3 rounded-2xl rounded-bl-sm text-sm"
        style={{ background: "white", boxShadow: "0 2px 8px rgba(15,23,42,0.08)" }}
      >
        <div className="flex gap-1 items-center h-4">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="w-1.5 h-1.5 rounded-full"
              style={{
                background: "#C4786B",
                animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite`,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ── History panel ──────────────────────────────────────────────────────────────

function HistoryPanel({
  sessions,
  activeSessionId,
  onSelect,
  onClose,
}: {
  sessions: SessionSummary[];
  activeSessionId: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <>
      {/* Backdrop */}
      <div
        className="absolute inset-0 z-10"
        style={{ background: "rgba(0,0,0,0.3)" }}
        onClick={onClose}
      />
      {/* Panel */}
      <div
        className="absolute right-0 top-0 bottom-0 z-20 flex flex-col"
        style={{
          width: "75%",
          background: "white",
          borderRadius: "0 0 0 20px",
          boxShadow: "-8px 0 32px rgba(15,23,42,0.15)",
        }}
      >
        <div className="px-5 pt-5 pb-3 border-b border-slate-100">
          <p className="text-sm font-bold text-slate-800">历史对话</p>
          <p className="text-xs text-slate-400 mt-0.5">点击继续之前的话题</p>
        </div>

        <div className="flex-1 overflow-y-auto">
          {sessions.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-10">暂无历史对话</p>
          ) : (
            sessions.map((s) => (
              <button
                key={s.session_id}
                type="button"
                onClick={() => { onSelect(s.session_id); onClose(); }}
                className="w-full text-left px-5 py-4 border-b border-slate-50 transition hover:bg-slate-50 active:bg-slate-100"
                style={{
                  borderLeft: s.session_id === activeSessionId ? "3px solid #8B3A3A" : "3px solid transparent",
                }}
              >
                <p className="text-sm font-semibold text-slate-800 truncate">{s.title || "新对话"}</p>
                <p className="text-xs text-slate-400 mt-0.5 truncate">{s.preview || "—"}</p>
                <p className="text-[10px] text-slate-300 mt-1">
                  {new Date(s.updated_at * 1000).toLocaleDateString("zh-CN")}
                </p>
              </button>
            ))
          )}
        </div>
      </div>
    </>
  );
}

// ── Fullscreen chat overlay ────────────────────────────────────────────────────

function ChatOverlay({
  initialPrompt,
  onClose,
}: {
  initialPrompt: string;
  onClose: () => void;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState(initialPrompt);
  const [isStreaming, setIsStreaming] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [sessionsLoaded, setSessionsLoaded] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const streamingMsgIdRef = useRef<number | null>(null);

  // Auto-scroll
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, isStreaming]);

  // Focus input on mount, send initial prompt if provided
  useEffect(() => {
    inputRef.current?.focus();
    if (initialPrompt.trim()) {
      // Don't auto-send — just pre-fill; user confirms by tapping send
    }
  }, [initialPrompt]);

  // Load session list lazily
  const loadSessionList = useCallback(async () => {
    if (sessionsLoaded) return;
    try {
      const list = await listCompanionSessions();
      setSessions(list);
    } catch {
      // best effort
    }
    setSessionsLoaded(true);
  }, [sessionsLoaded]);

  const handleShowHistory = () => {
    loadSessionList();
    setShowHistory(true);
  };

  // Load a historical session (silently — AI does not speak first)
  const handleSelectSession = async (sid: string) => {
    abortRef.current?.abort();
    setSessionId(sid);
    setMessages([]);
    try {
      const data = await getCompanionSession(sid);
      const restored: Message[] = data.history.map((h, i) => ({
        id: i,
        from: h.role === "assistant" ? "ai" : "user",
        text: h.content,
      }));
      setMessages(restored);
    } catch {
      setMessages([{ id: Date.now(), from: "ai", text: "加载历史失败，可以重新开始聊。" }]);
    }
  };

  const handleNewSession = () => {
    abortRef.current?.abort();
    setSessionId(null);
    setMessages([]);
    setDraft("");
    inputRef.current?.focus();
  };

  const handleSend = (textOverride?: string) => {
    const textToSend = (textOverride ?? draft).trim();
    if (!textToSend || isStreaming) return;

    const userMsgId = Date.now();
    setMessages((prev) => [...prev, { id: userMsgId, from: "user", text: textToSend }]);
    setDraft("");

    const aiMsgId = userMsgId + 1;
    streamingMsgIdRef.current = aiMsgId;
    setMessages((prev) => [...prev, { id: aiMsgId, from: "ai", text: "", streaming: true }]);
    setIsStreaming(true);

    abortRef.current?.abort();

    abortRef.current = streamCompanionChat(
      textToSend,
      sessionId,
      // onDelta
      (chunk) => {
        setMessages((prev) =>
          prev.map((m) => m.id === aiMsgId ? { ...m, text: m.text + chunk } : m)
        );
      },
      // onMeta
      (meta: CompanionChatMeta) => {
        setSessionId(meta.session_id);
        // Refresh session list badge
        setSessions((prev) => {
          // update or prepend the current session in the list
          const existing = prev.find((s) => s.session_id === meta.session_id);
          if (existing) return prev;
          return prev; // will be refreshed next time history is opened
        });
      },
      // onDone
      () => {
        setMessages((prev) =>
          prev.map((m) => m.id === aiMsgId ? { ...m, streaming: false } : m)
        );
        setIsStreaming(false);
        streamingMsgIdRef.current = null;
        setSessionsLoaded(false); // invalidate cache so next open refreshes
        inputRef.current?.focus();
      },
      // onError
      (errMsg) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === aiMsgId ? { ...m, text: errMsg, streaming: false } : m
          )
        );
        setIsStreaming(false);
      },
    );
  };

  const hasHistory = messages.length > 0;

  return (
    <div
      className="absolute inset-0 z-30 flex flex-col"
      style={{ background: "#F4F6FA" }}
    >
      {/* Top bar */}
      <div
        className="flex items-center justify-between px-4 py-3 shrink-0"
        style={{
          background: "rgba(255,255,255,0.92)",
          backdropFilter: "blur(8px)",
          borderBottom: "1px solid rgba(0,0,0,0.06)",
        }}
      >
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-full hover:bg-slate-100 transition text-slate-600"
        >
          <IconBack />
        </button>
        <div className="flex items-center gap-2">
          <div
            className="flex items-center justify-center rounded-full"
            style={{ width: "28px", height: "28px", background: "linear-gradient(135deg, #C4786B, #8B3A3A)" }}
          >
            <IconSparkle size={14} />
          </div>
          <span className="text-sm font-semibold text-slate-800">合拍 AI</span>
        </div>
        <button
          type="button"
          onClick={handleShowHistory}
          className="p-1.5 rounded-full hover:bg-slate-100 transition text-slate-500"
        >
          <IconHistory />
        </button>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-center">
            <div
              className="flex items-center justify-center rounded-full"
              style={{ width: "56px", height: "56px", background: "linear-gradient(135deg, #C4786B, #8B3A3A)" }}
            >
              <IconSparkle size={24} />
            </div>
            <p className="text-sm text-slate-500 leading-relaxed max-w-[200px]">
              有什么想聊的？我在这里
            </p>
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
                style={{ width: "32px", height: "32px", background: "linear-gradient(135deg, #C4786B, #8B3A3A)" }}
              >
                <IconSparkle size={14} />
              </div>
            )}
            <div
              className="max-w-[75%] px-4 py-3 rounded-2xl text-sm leading-relaxed"
              style={
                msg.from === "user"
                  ? { background: "linear-gradient(135deg, #C4786B, #8B3A3A)", color: "white", borderBottomRightRadius: "4px" }
                  : { background: "white", color: "#1e293b", borderBottomLeftRadius: "4px", boxShadow: "0 2px 8px rgba(15,23,42,0.07)" }
              }
            >
              {msg.text || (msg.streaming ? "" : "—")}
            </div>
          </div>
        ))}

        {isStreaming && !messages.find((m) => m.streaming && m.text) && <TypingIndicator />}
      </div>

      {/* Bottom bar */}
      <div
        className="shrink-0 px-4 pb-5 pt-3"
        style={{ background: "rgba(255,255,255,0.95)", borderTop: "1px solid rgba(0,0,0,0.05)" }}
      >
        {hasHistory && (
          <button
            type="button"
            onClick={handleNewSession}
            className="w-full mb-3 py-2 rounded-2xl text-xs font-semibold text-slate-500 transition hover:bg-slate-100"
            style={{ background: "#F4F6FA" }}
          >
            + 开始新对话
          </button>
        )}
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
            placeholder="有什么想聊的..."
            className="flex-1 rounded-full border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-rose-300"
          />
          <button
            type="button"
            onClick={() => handleSend()}
            disabled={!draft.trim() || isStreaming}
            className="flex items-center justify-center rounded-full transition active:scale-95 disabled:opacity-40"
            style={{
              width: "40px",
              height: "40px",
              background: "linear-gradient(135deg, #C4786B, #8B3A3A)",
              color: "white",
              flexShrink: 0,
            }}
          >
            <IconSend />
          </button>
        </div>
      </div>

      {/* History panel */}
      {showHistory && (
        <HistoryPanel
          sessions={sessions}
          activeSessionId={sessionId}
          onSelect={handleSelectSession}
          onClose={() => setShowHistory(false)}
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

// ── Topic card ─────────────────────────────────────────────────────────────────

function TopicCard({
  topics,
  isLoading,
  onTopicTap,
}: {
  topics: DiscoverTopic[];
  isLoading: boolean;
  onTopicTap: (topic: DiscoverTopic) => void;
}) {
  return (
    <div
      className="mx-4 mt-5 rounded-3xl px-5 py-5 bg-white"
      style={{ boxShadow: "0 2px 16px rgba(15,23,42,0.08)" }}
    >
      <div className="flex items-center justify-between mb-4">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
          今天可以聊
        </p>
        <p className="text-xs text-slate-300">{todayLabel()}</p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 bg-slate-100 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-2.5">
          {topics.map((topic, i) => (
            <button
              key={topic.id}
              type="button"
              onClick={() => onTopicTap(topic)}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-left transition active:scale-[0.98]"
              style={{ background: "#F8F9FB", border: "1px solid #EEF0F5" }}
            >
              <span
                className="shrink-0 text-xs font-bold"
                style={{ color: "#C4786B", width: "16px" }}
              >
                {i + 1}
              </span>
              <span className="text-sm text-slate-700 leading-snug flex-1">{topic.text}</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main Discover page ─────────────────────────────────────────────────────────

export function DiscoverPage() {
  const navigate = useNavigate();
  const userId = useAppStore((s) => s.currentUserId);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInitialPrompt, setChatInitialPrompt] = useState("");

  const topicsQuery = useQuery({
    queryKey: ["discover-topics", userId],
    queryFn: getDiscoverTopics,
    staleTime: 5 * 60 * 1000, // 5 min
  });

  const openChat = useCallback((prompt = "") => {
    setChatInitialPrompt(prompt);
    setChatOpen(true);
  }, []);

  const handleTopicTap = useCallback((topic: DiscoverTopic) => {
    openChat(topic.prompt);
  }, [openChat]);

  const topics = topicsQuery.data?.topics ?? [];

  return (
    <div className="relative h-full">
      {/* Scrollable content */}
      <div className="pb-8 overflow-y-auto h-full">
        {/* Hero greeting */}
        <div
          className="mx-4 mt-5 rounded-3xl px-5 py-5"
          style={{
            background: "linear-gradient(135deg, #C4786B 0%, #8B3A3A 100%)",
            boxShadow: "0 8px 28px rgba(139,58,58,0.28)",
          }}
        >
          <div className="flex items-center gap-3 mb-3">
            <div
              className="flex items-center justify-center rounded-full"
              style={{ width: "44px", height: "44px", background: "rgba(255,255,255,0.18)" }}
            >
              <IconSparkle size={20} />
            </div>
            <div>
              <p className="text-white text-base font-bold leading-tight">
                {timeGreeting()}～
              </p>
              <p className="text-white/60 text-xs mt-0.5">合拍 AI 陪你聊感情</p>
            </div>
          </div>

          {/* Input bar — tap to open fullscreen chat */}
          <button
            type="button"
            onClick={() => openChat()}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm text-left transition active:scale-[0.98]"
            style={{ background: "rgba(255,255,255,0.15)", color: "rgba(255,255,255,0.7)" }}
          >
            <span className="flex-1">有什么想聊的...</span>
            <div
              className="flex items-center justify-center rounded-full shrink-0"
              style={{ width: "28px", height: "28px", background: "rgba(255,255,255,0.25)" }}
            >
              <IconSend />
            </div>
          </button>
        </div>

        {/* Topic card */}
        <TopicCard
          topics={topics}
          isLoading={topicsQuery.isLoading}
          onTopicTap={handleTopicTap}
        />

        {/* Coach tips nudge */}
        <div className="mx-4 mt-4 px-5 py-4 rounded-3xl bg-white" style={{ boxShadow: "0 2px 12px rgba(15,23,42,0.06)" }}>
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-3">快速跳转</p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => navigate("/onboarding")}
              className="flex-1 py-2.5 rounded-2xl text-xs font-semibold transition active:scale-[0.98]"
              style={{ background: "#FFF5F5", color: "#8B3A3A", border: "1px solid #fecaca" }}
            >
              建立 AI 档案
            </button>
            <button
              type="button"
              onClick={() => navigate("/matches")}
              className="flex-1 py-2.5 rounded-2xl text-xs font-semibold transition active:scale-[0.98]"
              style={{ background: "#F4F6FA", color: "#475569", border: "1px solid #e2e8f0" }}
            >
              查看合拍对象
            </button>
          </div>
        </div>

        {/* User ID debug pill */}
        <div className="px-4 mt-5">
          <p className="text-center text-xs text-slate-300">当前演示用户 #{userId}</p>
        </div>
      </div>

      {/* Fullscreen chat overlay */}
      {chatOpen && (
        <ChatOverlay
          initialPrompt={chatInitialPrompt}
          onClose={() => setChatOpen(false)}
        />
      )}
    </div>
  );
}
