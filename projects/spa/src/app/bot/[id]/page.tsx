"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ChevronLeft, Loader2, Send } from "lucide-react";
import { DiaryComposer } from "@/components/diary-composer";
import {
  useVisualViewportLock,
  visualViewportShellStyle,
} from "@/hooks/use-visual-viewport-lock";
import {
  botOpening,
  botTitle,
  emptySpaBotPrefs,
  isCustomBotId,
  readSpaBotPrefs,
  type SpaBotId,
  type SpaBotPrefs,
} from "@/lib/home-bots";
import {
  appendDiaryEntry,
  formatDiaryAsMessage,
  streamCompanionChat,
  type ChatMessage,
} from "@/lib/harmonix-api";

const SESSION_KEY = "someone_companion_session";

export default function BotChatPage() {
  const params = useParams<{ id: string }>();
  const id = (params?.id || "diary") as SpaBotId;
  const router = useRouter();
  const viewport = useVisualViewportLock();
  const [prefs, setPrefs] = useState<SpaBotPrefs>(emptySpaBotPrefs());
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const isDiary = id === "diary";

  useEffect(() => {
    const p = readSpaBotPrefs();
    setPrefs(p);
    const opening = botOpening(id, p);
    setMessages([{ role: "assistant", content: opening }]);
    try {
      setSessionId(sessionStorage.getItem(`${SESSION_KEY}:${id}`));
    } catch {
      setSessionId(null);
    }
  }, [id]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  async function sendText(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setInput("");

    let assistant = "";
    setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

    const result = await streamCompanionChat({
      message: trimmed,
      sessionId,
      onDelta: (delta) => {
        assistant += delta;
        setMessages((prev) => {
          const next = [...prev];
          const last = next[next.length - 1];
          if (last?.role === "assistant") {
            next[next.length - 1] = { role: "assistant", content: assistant };
          }
          return next;
        });
      },
      onMeta: (meta) => {
        if (typeof meta.session_id === "string") {
          setSessionId(meta.session_id);
          try {
            sessionStorage.setItem(`${SESSION_KEY}:${id}`, meta.session_id);
          } catch {
            /* ignore */
          }
        }
      },
    });

    if (result.sessionId) {
      setSessionId(result.sessionId);
      try {
        sessionStorage.setItem(`${SESSION_KEY}:${id}`, result.sessionId);
      } catch {
        /* ignore */
      }
    }

    if (result.error) {
      setError(result.error);
      if (!assistant) {
        const local =
          id === "diary"
            ? "我先把你的日记记下来了。当前 AI 通道不可用时，我仍会本地保存；连上 Harmonix 后会继续加深理解。不会替你打匹配分。"
            : `暂时无法回复：${result.error}`;
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = { role: "assistant", content: local };
          return next;
        });
      }
    } else if (!assistant) {
      setMessages((prev) => {
        const next = [...prev];
        next[next.length - 1] = {
          role: "assistant",
          content: "（没有收到回复内容）",
        };
        return next;
      });
    }

    setBusy(false);
  }

  return (
    <main style={visualViewportShellStyle(viewport)}>
      <div className="mx-auto flex h-full w-full max-w-lg flex-col">
        <header
          className="flex shrink-0 items-center gap-2 border-b border-[var(--border)] px-2 pb-2"
          style={{ paddingTop: "calc(0.5rem + env(safe-area-inset-top))" }}
        >
          <button
            type="button"
            className="rounded-full p-2 hover:bg-white/10"
            onClick={() => router.push("/")}
            aria-label="返回"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate font-medium">{botTitle(id, prefs)}</h1>
            <p className="truncate text-xs text-[var(--muted-foreground)]">
              {isDiary ? "日记优先 · 理解你" : isCustomBotId(id) ? "自定义助手" : "Someone"}
            </p>
          </div>
        </header>

        <div
          ref={listRef}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3"
        >
          <ul className="space-y-3">
            {messages.map((m, i) => (
              <li
                key={`${i}-${m.role}`}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm leading-relaxed ${
                    m.role === "user"
                      ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                      : "glass-row text-[var(--foreground)]"
                  }`}
                >
                  {m.content || (busy && i === messages.length - 1 ? "…" : "")}
                </div>
              </li>
            ))}
          </ul>
          {error ? (
            <p className="mt-3 text-xs text-amber-200/90">{error}</p>
          ) : null}
        </div>

        {isDiary ? (
          <DiaryComposer
            disabled={busy}
            onSubmit={(entry) => {
              const saved = appendDiaryEntry(entry);
              void sendText(formatDiaryAsMessage(saved));
            }}
          />
        ) : (
          <div
            className="shrink-0 border-t border-[var(--border)] bg-black/25 px-3 pt-2"
            style={{ paddingBottom: "calc(0.5rem + env(safe-area-inset-bottom))" }}
          >
            <div className="flex items-end gap-2">
              <textarea
                className="h-12 max-h-28 flex-1 resize-none rounded-xl border border-[var(--border)] bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-[var(--ring)]"
                placeholder="说点什么…"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void sendText(input);
                  }
                }}
                disabled={busy}
              />
              <button
                type="button"
                disabled={busy || !input.trim()}
                onClick={() => void sendText(input)}
                className="rounded-xl bg-[var(--accent)] p-3 text-[var(--accent-foreground)] disabled:opacity-45"
                aria-label="发送"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
