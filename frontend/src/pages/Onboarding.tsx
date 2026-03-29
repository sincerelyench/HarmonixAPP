import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { onboardUser } from "../api/user";
import { ApiError } from "../api/client";
import { useAppStore } from "../store/app";
import { useToastStore } from "../store/toast";

// ── Counsellor-paced Onboarding ───────────────────────────────────────────────
// Design per PM doc (合拍实验室.pdf):
//   • Open conversation — no fixed question steps
//   • AI does NOT interrupt mid-answer; waits for user to pause
//   • After each user message: show optional nudge chips (missing topic hints)
//   • Max 1 follow-up nudge per round
//   • Skip button: user can skip to extraction at any time
//   • Extraction button appears once user has shared ≥ 3 messages

const OPENING_MESSAGE =
  "你好！我是 Harmonix AI，很高兴认识你 🌸\n\n随便聊聊就好 — 你可以和我说说你自己，你的经历，或者你在感情上的想法。不用担心格式，就像和朋友聊天一样。";

// Nudge chips — shown after a user message to gently surface missing topics
const NUDGE_POOL = [
  { key: "work", label: "你的工作和日常", prompt: "说说你的工作和日常生活是什么样的？" },
  { key: "relationship", label: "你想要的感情", prompt: "你理想中的感情是什么样的？" },
  { key: "conflict", label: "面对矛盾时你怎么做", prompt: "遇到矛盾或意见不同时，你通常怎么处理？" },
  { key: "lifestyle", label: "你的生活方式", prompt: "平时喜欢怎么过周末？生活节奏快还是慢？" },
  { key: "family", label: "对家庭的期待", prompt: "你对家庭和婚姻有什么具体的期待吗？" },
  { key: "values", label: "你最看重什么", prompt: "在亲密关系里，你最在乎的是什么？" },
];

type Message = {
  id: number;
  from: "ai" | "user";
  text: string;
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
  const [isTyping, setIsTyping] = useState(false);
  const [userMsgCount, setUserMsgCount] = useState(0);
  const [usedNudges, setUsedNudges] = useState<Set<string>>(new Set());
  const [pendingNudges, setPendingNudges] = useState<typeof NUDGE_POOL>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timeoutIdsRef = useRef<number[]>([]);

  const clearPendingTimeouts = () => {
    timeoutIdsRef.current.forEach((id) => window.clearTimeout(id));
    timeoutIdsRef.current = [];
  };

  const schedule = (callback: () => void, delayMs: number) => {
    const id = window.setTimeout(() => {
      timeoutIdsRef.current = timeoutIdsRef.current.filter((tid) => tid !== id);
      callback();
    }, delayMs);
    timeoutIdsRef.current.push(id);
  };

  // Reset when user changes
  useEffect(() => {
    clearPendingTimeouts();
    setMessages([]);
    setDraft("");
    setUserMsgCount(0);
    setUsedNudges(new Set());
    setPendingNudges([]);
    setIsTyping(true);
    schedule(() => {
      setIsTyping(false);
      setMessages([{ id: Date.now(), from: "ai", text: OPENING_MESSAGE }]);
      inputRef.current?.focus();
    }, 800);
    return clearPendingTimeouts;
  }, [userId]);

  // Auto-scroll
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, isTyping, pendingNudges]);

  const mutation = useMutation({
    mutationFn: ({ submitUserId, history }: { submitUserId: number; history: string }) =>
      onboardUser(submitUserId, history),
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

  const buildHistory = (msgs: Message[]) =>
    msgs
      .map((m) => (m.from === "ai" ? `AI: ${m.text}` : `用户: ${m.text}`))
      .join("\n\n");

  const handleExtract = (msgs: Message[]) => {
    const history = buildHistory(msgs);
    mutation.mutate({ submitUserId: userId, history });
  };

  const handleNudgeSelect = (nudge: (typeof NUDGE_POOL)[0]) => {
    setPendingNudges([]);
    setIsTyping(true);
    const aiMsg: Message = { id: Date.now(), from: "ai", text: nudge.prompt };
    schedule(() => {
      setIsTyping(false);
      setMessages((prev) => [...prev, aiMsg]);
      setUsedNudges((prev) => new Set([...prev, nudge.key]));
      inputRef.current?.focus();
    }, 600);
  };

  const handleSend = () => {
    const text = draft.trim();
    if (!text || isTyping || mutation.isPending) return;

    const userMsg: Message = { id: Date.now(), from: "user", text };
    const newCount = userMsgCount + 1;
    setMessages((prev) => [...prev, userMsg]);
    setUserMsgCount(newCount);
    setDraft("");
    setPendingNudges([]);

    // Pick up to 2 unused nudges to surface as chips
    const available = NUDGE_POOL.filter((n) => !usedNudges.has(n.key));
    if (available.length > 0) {
      // Show nudge chips after a short delay (don't interrupt the user's flow)
      schedule(() => {
        // Pick 2 random unused nudges
        const shuffled = [...available].sort(() => Math.random() - 0.5).slice(0, 2);
        setPendingNudges(shuffled);
      }, 500);
    }
  };

  const canExtract = userMsgCount >= 2 && !mutation.isPending;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Header */}
      <div
        className="px-4 pt-4 pb-3 shrink-0 flex items-center justify-between"
        style={{ borderBottom: "1px solid rgba(0,0,0,0.05)", background: "rgba(255,255,255,0.8)", backdropFilter: "blur(8px)" }}
      >
        <div className="flex items-center gap-3">
          <div
            className="flex items-center justify-center rounded-full shrink-0"
            style={{ width: "40px", height: "40px", background: "linear-gradient(135deg, #C4786B, #8B3A3A)", boxShadow: "0 4px 12px rgba(139,58,58,0.3)" }}
          >
            <IconSparkle />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Harmonix AI 咨询师</p>
            <p className="text-[11px]" style={{ color: "#C4786B" }}>
              {userMsgCount === 0 ? "随时可以开始" : `已分享 ${userMsgCount} 条 · 可随时提炼`}
            </p>
          </div>
        </div>
        {/* Skip button */}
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
          {messages.map((msg) =>
            msg.from === "ai" ? (
              <div key={msg.id} className="flex items-end gap-2 mb-3">
                <div
                  className="flex items-center justify-center rounded-full shrink-0"
                  style={{ width: "32px", height: "32px", background: "linear-gradient(135deg, #C4786B, #8B3A3A)" }}
                >
                  <IconSparkle />
                </div>
                <div
                  className="max-w-[78%] px-4 py-3 rounded-2xl rounded-bl-sm text-sm leading-relaxed text-slate-700 whitespace-pre-wrap"
                  style={{ background: "white", boxShadow: "0 2px 8px rgba(15,23,42,0.08)" }}
                >
                  {msg.text}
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
          {isTyping && <TypingIndicator />}

          {/* Nudge chips — shown after user pauses */}
          {pendingNudges.length > 0 && !isTyping && (
            <div className="mb-3">
              <p className="text-[11px] text-slate-400 mb-2 ml-1">还想聊聊吗？</p>
              <div className="flex flex-wrap gap-2">
                {pendingNudges.map((n) => (
                  <button
                    key={n.key}
                    type="button"
                    onClick={() => handleNudgeSelect(n)}
                    className="text-xs px-3 py-1.5 rounded-full border transition active:scale-95"
                    style={{
                      background: "#fff",
                      border: "1px solid #C4786B",
                      color: "#8B3A3A",
                    }}
                  >
                    {n.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setPendingNudges([])}
                  className="text-xs px-3 py-1.5 rounded-full border text-slate-400 transition active:scale-95"
                  style={{ background: "#f8fafc", border: "1px solid #e2e8f0" }}
                >
                  不了，继续
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Extract CTA (appears once user has ≥ 2 messages) */}
      {canExtract && (
        <div className="px-4 pt-2 shrink-0">
          <button
            type="button"
            onClick={() => handleExtract(messages)}
            disabled={mutation.isPending}
            className="w-full py-3.5 rounded-2xl text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-60"
            style={{ background: "linear-gradient(135deg, #C4786B, #8B3A3A)", boxShadow: "0 6px 20px rgba(139,58,58,0.25)" }}
          >
            {mutation.isPending ? "正在提取性格特质..." : "✨ 提炼我的特质，开始匹配"}
          </button>
          {mutation.isPending && (
            <p className="text-center text-xs text-slate-400 mt-2 animate-pulse">AI 正在分析你的性格特质...</p>
          )}
        </div>
      )}

      {/* Input bar */}
      <div
        className="mx-4 my-3 flex items-center gap-2 px-4 py-3 rounded-2xl shrink-0"
        style={{ background: "white", boxShadow: "0 2px 12px rgba(15,23,42,0.08)", border: "1px solid rgba(0,0,0,0.06)" }}
      >
        <input
          ref={inputRef}
          className="flex-1 bg-transparent text-sm outline-none text-slate-800 placeholder-slate-400"
          placeholder={isTyping ? "AI 正在输入..." : "随便说点什么..."}
          value={draft}
          disabled={isTyping || mutation.isPending}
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
          disabled={!draft.trim() || isTyping || mutation.isPending}
          className="flex items-center justify-center rounded-full transition active:scale-95 disabled:opacity-40"
          style={{ width: "36px", height: "36px", background: "#8B3A3A", flexShrink: 0 }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="white" stroke="none">
            <path d="M22 2L11 13" stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" />
            <path d="M22 2L15 22l-4-9-9-4 20-7z" />
          </svg>
        </button>
      </div>

      {/* bounce keyframes */}
      <style>{`
        @keyframes bounce {
          0%, 60%, 100% { transform: translateY(0); }
          30% { transform: translateY(-5px); }
        }
      `}</style>
    </div>
  );
}
