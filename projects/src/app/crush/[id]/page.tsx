"use client";

import { useState, useRef, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

interface Message {
  id: string;
  role: "user" | "partner" | "ai";
  content: string;
  timestamp: string;
}

const CRUSH_DATA = {
  "1": {
    nickname: "林深",
    age: 30,
    occupation: "建筑设计师",
    avatarColor: "from-[#7DD3C0] to-[#9B7FE8]",
    vibe: "感觉越来越默契了",
  },
  "2": {
    nickname: "苏然",
    age: 29,
    occupation: "产品经理",
    avatarColor: "from-[#F5C9A8] to-[#9B7FE8]",
    vibe: "聊得很投机",
  },
};

const INITIAL_MESSAGES: Message[] = [
  { id: "1", role: "partner", content: "周末有空吗？想带你去看个展", timestamp: "10:30" },
  { id: "2", role: "user", content: "好呀！是什么展？", timestamp: "10:32" },
  { id: "3", role: "partner", content: "是一个现代建筑摄影展，我觉得你会喜欢", timestamp: "10:33" },
];

export default function CrushChatPage() {
  const params = useParams();
  const router = useRouter();
  const crush = CRUSH_DATA[params.id as keyof typeof CRUSH_DATA];
  const [messages, setMessages] = useState<Message[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [showAITools, setShowAITools] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (!crush) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#0E0B1A] to-[#1A1430]">
        <p className="text-[#9C95A8]">对话不存在</p>
      </div>
    );
  }

  const handleSend = () => {
    if (!input.trim()) return;
    const newMsg: Message = {
      id: Date.now().toString(),
      role: "user",
      content: input,
      timestamp: new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }),
    };
    setMessages((prev) => [...prev, newMsg]);
    setInput("");
  };

  const handleAITool = (tool: string) => {
    switch (tool) {
      case "assistant":
        setAiSuggestion("可以分享一些你最近看到的好看的建筑，或者问问他周末有什么安排");
        break;
      case "butler":
        setAiSuggestion("建议约会地点：798 艺术区附近的咖啡馆，看完展可以聊聊感受");
        break;
      case "safe":
        setAiSuggestion("他提到过喜欢摄影和旅行，可以聊聊你去过的地方");
        break;
      case "first-aid":
        setAiSuggestion("如果不知道说什么，可以问问他最近在忙什么项目，或者分享一个有趣的日常");
        break;
    }
    setShowAITools(false);
  };

  return (
    <div className="flex h-screen flex-col bg-gradient-to-b from-[#0E0B1A] to-[#1A1430]">
      {/* Header */}
      <header className="flex items-center gap-3 border-b border-white/5 bg-[#0E0B1A]/80 px-4 py-3 backdrop-blur-xl">
        <button
          onClick={() => router.back()}
          className="rounded-lg p-2 text-[#9C95A8] hover:text-[#F2EDE5]"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </button>
        <div className={cn(
          "flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br text-sm font-medium text-white",
          crush.avatarColor
        )}>
          {crush.nickname[0]}
        </div>
        <div className="flex-1">
          <h1 className="text-base font-medium text-[#F2EDE5]">{crush.nickname}</h1>
          <p className="text-xs text-[#F5C9A8]">{crush.vibe}</p>
        </div>
        <button
          onClick={() => setShowAITools(!showAITools)}
          className={cn(
            "rounded-lg p-2 transition-colors",
            showAITools ? "bg-[#F5C9A8]/20 text-[#F5C9A8]" : "text-[#9C95A8] hover:text-[#F2EDE5]"
          )}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
            <path d="M12 2a10 10 0 1010 10A10 10 0 0012 2zm0 14a1 1 0 111-1 1 1 0 01-1 1zm1-4.38V12a1 1 0 01-2 0v-.38a1 1 0 01-1-.62 1 1 0 01.38-1.38A3 3 0 1012 5a3 3 0 00-2.62 4.62 1 1 0 01.38 1.38 1 1 0 01-1 .62z" />
          </svg>
        </button>
      </header>

      {/* AI Tools Panel */}
      {showAITools && (
        <div className="border-b border-white/5 bg-[#1A1430]/80 px-4 py-3 backdrop-blur-xl">
          <p className="mb-3 text-xs text-[#9C95A8]">AI 工具箱</p>
          <div className="grid grid-cols-4 gap-2">
            <button
              onClick={() => handleAITool("assistant")}
              className="flex flex-col items-center gap-1 rounded-xl bg-white/5 p-3 transition-colors hover:bg-white/10"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5C9A8]/20">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 text-[#F5C9A8]">
                  <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
                </svg>
              </div>
              <span className="text-xs text-[#F2EDE5]/80">AI 辅助</span>
            </button>
            <button
              onClick={() => handleAITool("butler")}
              className="flex flex-col items-center gap-1 rounded-xl bg-white/5 p-3 transition-colors hover:bg-white/10"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#9B7FE8]/20">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 text-[#9B7FE8]">
                  <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
                </svg>
              </div>
              <span className="text-xs text-[#F2EDE5]/80">恋爱管家</span>
            </button>
            <button
              onClick={() => handleAITool("safe")}
              className="flex flex-col items-center gap-1 rounded-xl bg-white/5 p-3 transition-colors hover:bg-white/10"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#7DD3C0]/20">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 text-[#7DD3C0]">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <span className="text-xs text-[#F2EDE5]/80">情感保险箱</span>
            </button>
            <button
              onClick={() => handleAITool("first-aid")}
              className="flex flex-col items-center gap-1 rounded-xl bg-white/5 p-3 transition-colors hover:bg-white/10"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E8B57F]/20">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 text-[#E8B57F]">
                  <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                </svg>
              </div>
              <span className="text-xs text-[#F2EDE5]/80">战术急救</span>
            </button>
          </div>
        </div>
      )}

      {/* AI Suggestion */}
      {aiSuggestion && (
        <div className="border-b border-white/5 bg-[#F5C9A8]/10 px-4 py-3">
          <div className="flex items-start gap-2">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#F5C9A8]">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 16v-4M12 8h.01" />
            </svg>
            <div className="flex-1">
              <p className="text-xs text-[#F5C9A8]">AI 建议</p>
              <p className="mt-1 text-sm text-[#F2EDE5]/90">{aiSuggestion}</p>
            </div>
            <button
              onClick={() => setAiSuggestion(null)}
              className="text-[#9C95A8] hover:text-[#F2EDE5]"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                "flex",
                msg.role === "user" ? "justify-end" : "justify-start"
              )}
            >
              <div
                className={cn(
                  "max-w-[75%] rounded-2xl px-4 py-3",
                  msg.role === "user"
                    ? "bg-[#F5C9A8] text-[#0E0B1A]"
                    : "bg-white/10 text-[#F2EDE5]"
                )}
              >
                <p className="text-sm">{msg.content}</p>
                <p className={cn(
                  "mt-1 text-xs",
                  msg.role === "user" ? "text-[#0E0B1A]/60" : "text-[#9C95A8]"
                )}>
                  {msg.timestamp}
                </p>
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input */}
      <div className="border-t border-white/5 bg-[#0E0B1A]/80 px-4 py-3 backdrop-blur-xl">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder="说点什么..."
            className="flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-[#F2EDE5] placeholder:text-[#9C95A8] focus:border-[#F5C9A8]/50 focus:outline-none"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim()}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F5C9A8] text-[#0E0B1A] transition-colors hover:bg-[#F5C9A8]/90 disabled:opacity-50"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
              <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
