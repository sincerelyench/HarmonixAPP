import { useEffect, useRef, useState, useCallback } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import {
  onboardUser,
  getOnboardSession,
  streamOnboardChat,
  type OnboardChatMeta,
  type OnboardSessionInfo,
} from "../api/user";
import { ApiError } from "../api/client";
import { useAppStore } from "../store/app";
import { useToastStore } from "../store/toast";

// ── Counsellor-paced Onboarding (Live LLM) ────────────────────────────────────
// Architecture:
//   • On mount: GET /user/onboard-session → personalised opening message (LLM)
//   • Each user message: POST /user/onboard-chat → SSE stream (LLM)
//   • Topic tracking & can_extract gate: driven by backend meta events
//   • Every 10 turns: backend runs steering check internally (transparent to UI)
//   • Extract button: calls existing POST /user/onboard (unchanged)
//   • Session is persisted in Redis (24h); resumable on refresh

type Message = {
  id: number;
  from: "ai" | "user";
  text: string;
  streaming?: boolean;
};

function IconSparkle() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="white" stroke="none">
      <path d="M12 2l2.09 6.26L20 10l-5.91 1.74L12 18l-2.09-6.26L4 10l5.91-1.74z" />
    </svg>
  );
}

function TypingIndicator() {
  return (
    <div className="flex items-end gap-2 mb-3">
      <div
        className="flex items-center justify-center rounded-full shrink-0"
        style={{ width: "32px", height: "32px", background: "linear-gradient(135deg, #C4786B, #8B3A3A)" }}
      >
        <IconSparkle />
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

export function OnboardingPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const userId = useAppStore((s) => s.currentUserId);

  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [canExtract, setCanExtract] = useState(false);
  const [messageCount, setMessageCount] = useState(0);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const streamingMsgIdRef = useRef<number | null>(null);

  // ── Auto-scroll ────────────────────────────────────────────────────────────
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, isStreaming]);

  // ── Load session on mount / user change ───────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    // Abort any in-flight stream when user switches
    abortRef.current?.abort();
    abortRef.current = null;

    setMessages([]);
    setDraft("");
    setIsStreaming(false);
    setSessionId(null);
    setCanExtract(false);
    setMessageCount(0);
    setSessionLoading(true);

    getOnboardSession()
      .then((info: OnboardSessionInfo) => {
        if (cancelled) return;
        setSessionId(info.session_id);
        setCanExtract(info.can_extract);
        setMessageCount(info.message_count);

        // Show opening / last AI message
        if (info.opening_message) {
          setMessages([{ id: Date.now(), from: "ai", text: info.opening_message }]);
        }
        setSessionLoading(false);
        inputRef.current?.focus();
      })
      .catch(() => {
        if (cancelled) return;
        // Fallback static opening if session endpoint fails
        setMessages([
          {
            id: Date.now(),
            from: "ai",
            text: "你好！很高兴认识你，随便聊聊就好 — 你可以和我说说你自己，或者你在感情上的想法。",
          },
        ]);
        setSessionLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // ── Handle meta event from stream ─────────────────────────────────────────
  const handleMeta = useCallback((meta: OnboardChatMeta) => {
    setCanExtract(meta.can_extract);
    setMessageCount(meta.message_count);
  }, []);

  // ── Send message ──────────────────────────────────────────────────────────
  const handleSend = () => {
    const text = draft.trim();
    if (!text || isStreaming || extractMutation.isPending) return;

    // Append user message
    const userMsgId = Date.now();
    setMessages((prev) => [...prev, { id: userMsgId, from: "user", text }]);
    setDraft("");

    // Create placeholder AI message for streaming
    const aiMsgId = userMsgId + 1;
    streamingMsgIdRef.current = aiMsgId;
    setMessages((prev) => [
      ...prev,
      { id: aiMsgId, from: "ai", text: "", streaming: true },
    ]);
    setIsStreaming(true);

    // Abort any previous stream
    abortRef.current?.abort();

    abortRef.current = streamOnboardChat(
      text,
      sessionId,
      // onDelta: append text to the streaming message
      (chunk) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === aiMsgId
              ? { ...m, text: m.text + chunk }
              : m
          )
        );
      },
      // onMeta: update session state
      handleMeta,
      // onDone: finalise streaming message
      () => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === aiMsgId ? { ...m, streaming: false } : m
          )
        );
        setIsStreaming(false);
        streamingMsgIdRef.current = null;
        inputRef.current?.focus();
      },
      // onError
      (errMsg) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === aiMsgId
              ? { ...m, text: errMsg || "AI 暂时不可用，请稍后再试", streaming: false }
              : m
          )
        );
        setIsStreaming(false);
        streamingMsgIdRef.current = null;
      },
    );
  };

  // ── Trait extraction (existing endpoint, unchanged logic) ─────────────────
  const extractMutation = useMutation({
    mutationFn: ({ submitUserId }: { submitUserId: number }) => {
      // Pass a minimal placeholder — the backend will prefer the Redis session history
      return onboardUser("（使用对话记录提炼）");
    },
    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["user", variables.submitUserId] });
      await queryClient.invalidateQueries({ queryKey: ["matches", variables.submitUserId] });
      if (variables.submitUserId !== useAppStore.getState().currentUserId) return;
      pushToast("success", "性格特质提取成功 ✨");
      navigate("/review");
    },
    onError: (error) => {
      const err = error as Error;
      if (err instanceof ApiError && err.code === "USER_ONBOARD_AI_UNAVAILABLE") {
        pushToast("error", "AI 正在忙，请稍后再试");
        return;
      }
      pushToast("error", err.message || "提取失败，请重试");
    },
  });

  const handleExtract = () => {
    extractMutation.mutate({ submitUserId: userId });
  };

  const isExtracting = extractMutation.isPending;
  const isInputDisabled = isStreaming || isExtracting || sessionLoading;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Header */}
      <div
        className="px-4 pt-4 pb-3 shrink-0 flex items-center justify-between"
        style={{
          borderBottom: "1px solid rgba(0,0,0,0.05)",
          background: "rgba(255,255,255,0.8)",
          backdropFilter: "blur(8px)",
        }}
      >
        <div className="flex items-center gap-3">
          <div
            className="flex items-center justify-center rounded-full shrink-0"
            style={{
              width: "40px",
              height: "40px",
              background: "linear-gradient(135deg, #C4786B, #8B3A3A)",
              boxShadow: "0 4px 12px rgba(139,58,58,0.3)",
            }}
          >
            <IconSparkle />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Harmonix AI 咨询师</p>
            <p className="text-[11px]" style={{ color: "#C4786B" }}>
              {sessionLoading
                ? "正在准备..."
                : messageCount === 0
                ? "随时可以开始"
                : `已聊 ${messageCount} 条 · ${canExtract ? "可以提炼了" : "继续聊聊吧"}`}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate("/")}
          className="text-xs text-slate-400 hover:text-slate-600 transition px-2 py-1"
        >
          跳过
        </button>
      </div>

      {/* Message area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 pt-4 pb-2">
        <div className="min-h-full flex flex-col justify-end">
          {sessionLoading && messages.length === 0 && <TypingIndicator />}

          {messages.map((msg) =>
            msg.from === "ai" ? (
              <div key={msg.id} className="flex items-end gap-2 mb-3">
                <div
                  className="flex items-center justify-center rounded-full shrink-0"
                  style={{
                    width: "32px",
                    height: "32px",
                    background: "linear-gradient(135deg, #C4786B, #8B3A3A)",
                  }}
                >
                  <IconSparkle />
                </div>
                <div
                  className="max-w-[78%] px-4 py-3 rounded-2xl rounded-bl-sm text-sm leading-relaxed text-slate-700 whitespace-pre-wrap"
                  style={{ background: "white", boxShadow: "0 2px 8px rgba(15,23,42,0.08)" }}
                >
                  {msg.text}
                  {msg.streaming && (
                    <span
                      className="inline-block w-0.5 h-3.5 ml-0.5 rounded-sm align-text-bottom"
                      style={{
                        background: "#C4786B",
                        animation: "blink 0.9s ease-in-out infinite",
                      }}
                    />
                  )}
                </div>
              </div>
            ) : (
              <div key={msg.id} className="flex justify-end mb-3">
                <div
                  className="max-w-[78%] px-4 py-3 rounded-2xl rounded-br-sm text-sm leading-relaxed text-white whitespace-pre-wrap"
                  style={{ background: "linear-gradient(135deg, #C4786B, #8B3A3A)" }}
                >
                  {msg.text}
                </div>
              </div>
            )
          )}

          {/* Show typing indicator only while session is loading (before first message) */}
          {isStreaming && streamingMsgIdRef.current !== null && messages.find(
            (m) => m.id === streamingMsgIdRef.current && m.text === ""
          ) && <TypingIndicator />}
        </div>
      </div>

      {/* Extract CTA — appears once backend signals can_extract */}
      {canExtract && !sessionLoading && (
        <div className="px-4 pt-2 shrink-0">
          <button
            type="button"
            onClick={handleExtract}
            disabled={isExtracting || isStreaming}
            className="w-full py-3.5 rounded-2xl text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-60"
            style={{
              background: "linear-gradient(135deg, #C4786B, #8B3A3A)",
              boxShadow: "0 6px 20px rgba(139,58,58,0.25)",
            }}
          >
            {isExtracting ? "正在提取性格特质..." : "✨ 提炼我的特质，开始匹配"}
          </button>
          {isExtracting && (
            <p className="text-center text-xs text-slate-400 mt-2 animate-pulse">
              AI 正在分析你的性格特质...
            </p>
          )}
        </div>
      )}

      {/* Input bar */}
      <div
        className="mx-4 my-3 flex items-center gap-2 px-4 py-3 rounded-2xl shrink-0"
        style={{
          background: "white",
          boxShadow: "0 2px 12px rgba(15,23,42,0.08)",
          border: "1px solid rgba(0,0,0,0.06)",
        }}
      >
        <input
          ref={inputRef}
          className="flex-1 bg-transparent text-sm outline-none text-slate-800 placeholder-slate-400"
          placeholder={isStreaming ? "AI 正在回复..." : "随便说点什么..."}
          value={draft}
          disabled={isInputDisabled}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && draft.trim()) {
              e.preventDefault();
              handleSend();
            }
          }}
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={!draft.trim() || isInputDisabled}
          className="flex items-center justify-center rounded-full transition active:scale-95 disabled:opacity-40"
          style={{ width: "36px", height: "36px", background: "#8B3A3A", flexShrink: 0 }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="white" stroke="none">
            <path d="M22 2L11 13" stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" />
            <path d="M22 2L15 22l-4-9-9-4 20-7z" />
          </svg>
        </button>
      </div>

      <style>{`
        @keyframes bounce {
          0%, 60%, 100% { transform: translateY(0); }
          30% { transform: translateY(-5px); }
        }
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
      `}</style>
    </div>
  );
}
