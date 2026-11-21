"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { apiPath } from "@/lib/base-path";
import { BottomNav } from "@/components/bottom-nav";

type ChatMessage = {
  id: string;
  content: string;
  created_at: string;
};

export default function HarmonyChatPage() {
  const router = useRouter();
  const params = useParams<{ candidateId: string }>();
  const candidateId = decodeURIComponent(params.candidateId || "");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [notice, setNotice] = useState("正在申请聊天…");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    const res = await fetch(
      apiPath(`/api/match/chat?candidateId=${encodeURIComponent(candidateId)}`),
      { credentials: "include" },
    );
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "读取失败");
      return;
    }
    setMessages(data.messages || []);
    setNotice(data.notice || "");
    setError("");
  }, [candidateId]);

  useEffect(() => {
    if (!candidateId) return;
    void (async () => {
      const res = await fetch(apiPath("/api/match/chat"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidateId, action: "request" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "申请失败");
        return;
      }
      setMessages(data.messages || []);
      setNotice(data.notice || "");
    })();
  }, [candidateId]);

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      const res = await fetch(apiPath("/api/match/chat"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidateId, action: "send", content: text }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "发送失败");
        return;
      }
      setDraft("");
      setMessages(data.messages || []);
      setNotice(data.notice || "");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-[--bg-deep]">
      <header className="flex items-center gap-3 px-6 pt-12 pb-4">
        <button
          type="button"
          onClick={() => router.push("/match")}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-[--text-main]"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="font-serif text-xl text-[--text-main]">合拍聊天</h1>
          <p className="text-[11px] text-[--text-muted]">状态仍是待确认，不会因此进入心动</p>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-28">
        <p className="mb-4 text-xs leading-relaxed text-[#C4B5A0]">{notice}</p>
        {error ? <p className="mb-3 text-sm text-red-300">{error}</p> : null}
        {messages.length === 0 ? (
          <p className="text-sm text-[--text-muted]">还没有消息。写一句开场，发给对方。</p>
        ) : (
          <div className="space-y-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className="ml-auto max-w-[80%] rounded-2xl bg-[#F5C9A8]/15 px-4 py-2 text-sm text-[--text-main]"
              >
                {msg.content}
              </div>
            ))}
          </div>
        )}
        <button type="button" className="sr-only" onClick={() => void reload()}>
          刷新
        </button>
      </div>
      <div className="fixed bottom-[calc(64px+env(safe-area-inset-bottom))] left-0 right-0 z-40 mx-auto flex max-w-md gap-2 px-4">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={2000}
          placeholder="写给对方"
          className="flex-1 rounded-xl bg-white/5 px-3 py-2 text-sm text-[--text-main]"
        />
        <button
          type="button"
          disabled={sending}
          onClick={() => void send()}
          className="rounded-xl bg-[#F5C9A8] px-4 text-sm font-semibold text-[#0E0B1A] disabled:opacity-60"
        >
          发送
        </button>
      </div>
      <BottomNav />
    </div>
  );
}
