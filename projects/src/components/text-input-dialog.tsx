"use client";

import { useState, useRef, useEffect } from "react";
import { Send, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useVisualViewportLock } from "@/hooks/use-visual-viewport-lock";

interface TextInputDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (text: string) => void;
}

export function TextInputDialog({ open, onOpenChange, onSubmit }: TextInputDialogProps) {
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const viewport = useVisualViewportLock();

  useEffect(() => {
    if (open) {
      setText("");
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  if (!open) return null;

  const handleSend = () => {
    const v = text.trim();
    if (!v) return;
    onSubmit(v);
    onOpenChange(false);
  };

  return (
    <div
      className="fixed z-50 flex items-end justify-center bg-background/70 backdrop-blur-sm"
      style={{
        top: viewport.offsetTop,
        left: 0,
        right: 0,
        height: viewport.height != null ? viewport.height : "100dvh",
      }}
    >
      <div className="hp-glass hp-rise-in w-full max-w-md rounded-t-3xl border-t border-border bg-card p-6 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm font-medium text-foreground">输入你想说的</p>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-white/5 hover:text-foreground"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <textarea
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 500))}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder="想说什么就说什么..."
          rows={4}
          className="w-full resize-none rounded-2xl border border-border bg-transparent px-4 py-3.5 text-sm leading-relaxed text-foreground outline-none transition-colors focus:border-primary/60"
        />
        <div className="mt-4 flex items-center justify-between">
          <p className="text-[10px] text-muted-foreground">{text.length}/500</p>
          <button
            type="button"
            onClick={handleSend}
            disabled={text.trim().length === 0}
            className={cn(
              "inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-medium transition-all",
              text.trim().length > 0
                ? "bg-primary text-primary-foreground hover:shadow-[0_4px_20px_rgba(245,201,168,0.3)]"
                : "bg-muted text-muted-foreground"
            )}
          >
            <Send className="h-3.5 w-3.5" />
            发送
          </button>
        </div>
      </div>
    </div>
  );
}
