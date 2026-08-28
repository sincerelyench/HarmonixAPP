"use client";

import { useEffect, useRef } from "react";
import { Loader2, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { AIAura } from "@/components/aura";

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  streaming?: boolean;
  timestamp: number;
}

interface MessageListProps {
  messages: Message[];
  aiState: "idle" | "thinking" | "speaking";
  className?: string;
}

export function MessageList({ messages, aiState, className }: MessageListProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // Scroll only this list — never scrollIntoView (that walks ancestors and
    // can push the sticky composer off-screen on mobile Safari / WeChat).
    const el = containerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, aiState]);

  if (messages.length === 0) {
    return (
      <div className={cn("flex h-full flex-col items-center justify-center gap-4 px-6 text-center", className)}>
        <AIAura size={120} state={aiState === "speaking" ? "speaking" : "idle"} />
        <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
          我们随时可以开始。
          <br />
          你想从哪里聊起？
        </p>
      </div>
    );
  }

  return (
    // Outer is the ONLY scrollport (mobile needs an explicit overflow region;
    // avoid flex-col on the scrolling element — iOS Safari often won't scroll it).
    <div
      ref={containerRef}
      className={cn(
        "h-full min-h-0 overflow-y-auto overscroll-contain px-5 py-6 hp-scroll-touch hp-no-scrollbar",
        className,
      )}
    >
      <div className="flex flex-col gap-5">
        {messages.map((m) => (
          <MessageBubble key={m.id} message={m} />
        ))}
        {aiState === "thinking" && (
          <div className="flex items-start gap-3">
            <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/20">
              <AIAura size={28} state="thinking" />
            </div>
            <div className="rounded-2xl rounded-tl-sm bg-card/60 px-4 py-3 text-sm text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function MessageBubble({ message }: { message: Message }) {
  const isUser = message.role === "user";
  return (
    <div className={cn("flex items-start gap-3", isUser ? "flex-row-reverse" : "flex-row")}>
      {isUser ? (
        <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary/40 text-secondary-foreground">
          <User className="h-4 w-4" />
        </div>
      ) : (
        <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/20">
          <AIAura size={28} state="speaking" />
        </div>
      )}
      <div
        className={cn(
          "max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed",
          isUser
            ? "rounded-tr-sm bg-primary text-primary-foreground"
            : "rounded-tl-sm bg-card/60 text-foreground/90"
        )}
      >
        {message.content ||
          (message.streaming ? (isUser ? "正在聆听…" : "…") : "")}
        {message.streaming && (
          <span className="ml-0.5 inline-block h-3 w-0.5 translate-y-0.5 animate-pulse bg-current" />
        )}
      </div>
    </div>
  );
}
