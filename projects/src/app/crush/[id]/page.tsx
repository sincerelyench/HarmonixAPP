"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { apiPath } from "@/lib/base-path";
import { useAuth } from "@/lib/auth-context";
import {
  useVisualViewportLock,
  visualViewportShellStyle,
} from "@/hooks/use-visual-viewport-lock";

interface Message {
  id: string;
  role: "user" | "partner" | "ai_tool";
  content: string;
  timestamp: string;
}

type ToolId =
  | "opening"
  | "reply"
  | "love-butler"
  | "emotional-safe"
  | "tactical-first-aid"
  | "relationship_advice";

const AI_TOOLS: { id: ToolId; label: string; prompt: string; aliases: string[] }[] = [
  {
    id: "opening",
    label: "开场白",
    prompt: "写一句自然真诚的开场白，给对方容易回应的话题。只输出草稿正文。",
    aliases: [],
  },
  {
    id: "reply",
    label: "帮我回复",
    prompt: "基于最近对话，给一条得体、推进关系的中文回复草稿。只输出草稿正文。",
    aliases: ["assistant"],
  },
  {
    id: "love-butler",
    label: "恋爱全案管家",
    prompt:
      "你是恋爱全案管家。结合双方已透露的兴趣与节奏，给一个具体轻量的约会点子，写成可发给对方的一句话。只输出草稿正文。不要筛选/打匹配分。",
    aliases: ["butler"],
  },
  {
    id: "emotional-safe",
    label: "情感资产保险箱",
    prompt:
      "你是情感资产保险箱。根据对话中对方提到的偏好（食物、颜色、爱好等），写一句自然关心的话，可顺带复述一条偏好。只输出草稿正文。",
    aliases: ["safe"],
  },
  {
    id: "tactical-first-aid",
    label: "挽回和急救",
    prompt: "当前对话可能尴尬或冷场，给一条能自然化解并重启交流的话。只输出草稿正文。",
    aliases: ["first-aid", "repair"],
  },
  {
    id: "relationship_advice",
    label: "关系推进",
    prompt: "给一条温和推进关系的下一步提议（仍是可发给对方的一句话）。只输出草稿正文。",
    aliases: [],
  },
];

function resolveTool(toolId: string | null) {
  if (!toolId) return null;
  return AI_TOOLS.find((t) => t.id === toolId || t.aliases.includes(toolId)) ?? null;
}

function buildNextSteps(messages: Message[]): ToolId[] {
  if (messages.length === 0) return ["opening", "love-butler"];
  if (!messages.some((m) => m.role === "partner")) return ["reply", "tactical-first-aid"];
  return ["reply", "love-butler", "relationship_advice"];
}

function formatTime(raw: string): string {
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
}

export default function CrushChatPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const viewport = useVisualViewportLock();
  const crushId = String(params.id || "");
  const [peerName, setPeerName] = useState("心动对象");
  const [peerBio, setPeerBio] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [showAITools, setShowAITools] = useState(true);
  const [suggesting, setSuggesting] = useState(false);
  const [activeTool, setActiveTool] = useState<string | null>(null);
  const bootToolRef = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Scroll only the message pane — avoid scrollIntoView (ancestor scroll hides composer).
    const el = messagesScrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages]);

  useEffect(() => {
    if (!crushId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        if (user?.id) {
          const crushRes = await fetch(
            apiPath(`/api/crush?userId=${encodeURIComponent(user.id)}`),
          );
          if (crushRes.ok) {
            const crushData = await crushRes.json();
            const found = (crushData.crushes || []).find(
              (c: { id: string }) => c.id === crushId,
            );
            if (found?.candidate?.nickname) setPeerName(found.candidate.nickname);
            if (found?.candidate?.bio) setPeerBio(String(found.candidate.bio));
          }
        }
        const msgRes = await fetch(
          apiPath(`/api/crush/conversation?crushId=${encodeURIComponent(crushId)}`),
        );
        if (!msgRes.ok) throw new Error("加载对话失败");
        const data = await msgRes.json();
        if (cancelled) return;
        const mapped: Message[] = (data.messages || []).map(
          (m: { id: string; role: string; content: string; created_at: string }) => ({
            id: String(m.id),
            role:
              m.role === "user"
                ? "user"
                : m.role === "ai_tool"
                  ? "ai_tool"
                  : "partner",
            content: String(m.content || ""),
            timestamp: formatTime(m.created_at),
          }),
        );
        setMessages(mapped);
      } catch {
        if (!cancelled) setMessages([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [crushId, user?.id]);

  const handleAITool = async (toolId: string) => {
    const tool = resolveTool(toolId);
    if (!tool || suggesting) return;
    setSuggesting(true);
    setActiveTool(tool.id);
    setShowAITools(true);
    try {
      const history = messages
        .slice(-8)
        .map((m) => `${m.role === "user" ? "我" : "对方"}: ${m.content}`)
        .join("\n");
      const res = await fetch(apiPath("/api/llm/chat"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system:
            "你是合拍AI心动助手。只给用户一条可复制的中文草稿，不要假装成对方，不要自动发送，不要打匹配分或改状态，不要承诺结果。",
          messages: [
            {
              role: "user",
              content: `${tool.prompt}\n\n对方昵称: ${peerName}\n对方简介: ${peerBio || "无"}\n用户当前草稿: ${input || "无"}\n最近消息:\n${history || "暂无"}`,
            },
          ],
        }),
      });
      if (!res.ok || !res.body) throw new Error("助手暂不可用");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let suggestion = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const parts = buf.split("\n\n");
        buf = parts.pop() || "";
        for (const part of parts) {
          const line = part.trim();
          if (!line.startsWith("data:")) continue;
          const raw = line.slice(5).trim();
          if (raw === "[DONE]") continue;
          try {
            const json = JSON.parse(raw) as { content?: string; error?: string };
            if (json.error) throw new Error(json.error);
            if (json.content) suggestion += json.content;
          } catch {
            // ignore partial JSON
          }
        }
      }
      const cleaned = suggestion.trim();
      if (cleaned) setInput(cleaned);
    } catch {
      // keep silent; user can retry
    } finally {
      setSuggesting(false);
      setActiveTool(null);
    }
  };

  useEffect(() => {
    if (loading || bootToolRef.current) return;
    const tool = searchParams.get("tool");
    if (!tool || !resolveTool(tool)) return;
    bootToolRef.current = true;
    void handleAITool(tool);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, searchParams]);

  const handleSend = async () => {
    const content = input.trim();
    if (!content || !crushId || sending) return;
    setSending(true);
    setInput("");
    try {
      const res = await fetch(apiPath("/api/crush/conversation"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ crushId, role: "user", content }),
      });
      if (!res.ok) throw new Error("发送失败");
      const data = await res.json();
      const msg = data.message;
      setMessages((prev) => [
        ...prev,
        {
          id: String(msg.id ?? Date.now()),
          role: "user",
          content: String(msg.content ?? content),
          timestamp: formatTime(msg.created_at || new Date().toISOString()),
        },
      ]);
    } catch {
      setInput(content);
    } finally {
      setSending(false);
    }
  };

  const nextSteps = buildNextSteps(messages);
  const lastPartner = [...messages].reverse().find((m) => m.role === "partner");

  return (
    <div
      className="flex flex-col overflow-hidden bg-gradient-to-b from-[#080b16] to-[#0d1020]"
      style={{
        ...visualViewportShellStyle(viewport),
        ["--ha2-safe-top" as string]: `${viewport.safeTop}px`,
        ["--ha2-safe-bottom" as string]: `${viewport.safeBottom}px`,
        ["--ha2-keyboard-inset" as string]: `${viewport.keyboardInset}px`,
      }}
      data-ha2-keyboard={viewport.keyboardOpen ? "open" : "closed"}
    >
      <header className="flex shrink-0 items-center gap-3 border-b border-white/5 bg-[#080b16]/80 px-4 py-3 backdrop-blur-xl">
        <button
          type="button"
          onClick={() => router.push("/crush")}
          className="rounded-lg p-2 text-[#a5adc2] hover:text-[#F5F7FF]"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </button>
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#B5A8F7] to-[#B5A8F7] text-sm font-medium text-white">
          {peerName[0] || "心"}
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="truncate text-base font-medium text-[#F5F7FF]">{peerName}</h1>
          <p className="text-xs text-[#B5A8F7]">心动中 · 专属对话</p>
        </div>
        <button
          type="button"
          onClick={() => setShowAITools(!showAITools)}
          className={cn(
            "rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors",
            showAITools ? "bg-[#B5A8F7]/20 text-[#B5A8F7]" : "text-[#a5adc2] hover:text-[#F5F7FF]",
          )}
        >
          工具箱
        </button>
      </header>

      {/* Status strip + next-step chips */}
      <div className="ha2-keyboard-collapse mx-4 mt-3 shrink-0 rounded-2xl border border-white/5 bg-white/[0.03] px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-semibold text-[#F5F7FF]">{peerName}</p>
          <span className="rounded-full bg-[#B5A8F7]/15 px-2 py-0.5 text-[10px] font-bold text-[#B5A8F7]">
            心动中
          </span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-[#a5adc2]">
          {lastPartner
            ? `最近：${lastPartner.content.slice(0, 48)}${lastPartner.content.length > 48 ? "…" : ""}`
            : "还没有消息"}
        </p>
        <p className="mt-2 text-[10px] font-semibold text-[#6B6578]">下一步</p>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {nextSteps.map((id) => {
            const tool = AI_TOOLS.find((t) => t.id === id)!;
            return (
              <button
                key={id}
                type="button"
                disabled={suggesting}
                onClick={() => void handleAITool(id)}
                className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-[#F5F7FF] disabled:opacity-50"
              >
                {tool.label}
              </button>
            );
          })}
        </div>
      </div>

      {showAITools && (
        <div className="ha2-keyboard-collapse shrink-0 border-b border-white/5 bg-[#080b16]/90 px-4 py-3">
          <p className="mb-2 text-xs text-[#a5adc2]">
            只写入草稿，不会自动发送
          </p>
          <div className="flex flex-wrap gap-2">
            {AI_TOOLS.map((tool) => (
              <button
                key={tool.id}
                type="button"
                disabled={suggesting}
                onClick={() => void handleAITool(tool.id)}
                className="rounded-full bg-white/5 px-3 py-1.5 text-xs text-[#B5A8F7] disabled:opacity-50"
              >
                {activeTool === tool.id && suggesting ? "生成中…" : tool.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div
        ref={messagesScrollRef}
        className="ha2-chat-transcript min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain hp-scroll-touch px-4 py-4"
      >
        {loading && <p className="py-8 text-center text-sm text-[#a5adc2]">加载消息中…</p>}
        {!loading && messages.length === 0 && (
          <p className="py-8 text-center text-sm text-[#a5adc2]">
            还没有消息。
          </p>
        )}
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={cn("flex", msg.role === "user" ? "justify-end" : "justify-start")}
          >
            <div
              className={cn(
                "max-w-[75%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
                msg.role === "user"
                  ? "bg-[#B5A8F7] text-[#080b16]"
                  : msg.role === "ai_tool"
                    ? "bg-white/5 text-[#a5adc2] italic"
                    : "bg-white/10 text-[#F5F7FF]",
              )}
            >
              {msg.role === "partner" && (
                <p className="mb-1 text-[10px] font-semibold text-[#B5A8F7]/80">{peerName}</p>
              )}
              {msg.content}
              {msg.timestamp && (
                <div className="mt-1 text-[10px] opacity-60">{msg.timestamp}</div>
              )}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <div
        className="flex w-full min-w-0 shrink-0 items-center gap-2 overflow-x-hidden border-t border-white/5 px-4 py-3"
        style={{
          paddingBottom:
            "calc(0.75rem + max(0px, var(--ha2-safe-bottom, env(safe-area-inset-bottom, 0px)) - var(--ha2-keyboard-inset, 0px)))",
        }}
      >
        <input
          className="min-w-0 flex-1 rounded-xl bg-white/5 px-3 py-2.5 text-sm text-[#F5F7FF] outline-none placeholder:text-[#a5adc2]"
          onFocus={() => {
            if (typeof window !== "undefined") window.scrollTo(0, 0);
          }}
          placeholder="输入要发给对方的消息…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void handleSend();
            }
          }}
        />
        <button
          type="button"
          disabled={!input.trim() || sending}
          onClick={() => void handleSend()}
          className="rounded-xl bg-[#B5A8F7] px-4 py-2.5 text-sm font-medium text-[#080b16] disabled:opacity-50"
        >
          发送
        </button>
      </div>
    </div>
  );
}
