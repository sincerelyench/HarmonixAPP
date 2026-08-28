import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  listHeartbeatMatches,
  listHeartbeatMessages,
  sendHeartbeatMessage,
  suggestHeartbeatReply,
  type HeartbeatAIIntent,
} from "../api/heartbeat";
import { AvatarPlaceholder } from "../components/AvatarPlaceholder";
import { ChatBubble } from "../components/ChatBubble";
import { SectionLabel } from "../components/SectionLabel";
import { useAppStore } from "../store/app";
import { useToastStore } from "../store/toast";

type Message = {
  id: number;
  role: "user" | "peer";
  text: string;
  time?: string;
};

const TOOLS: { id: HeartbeatAIIntent; label: string }[] = [
  { id: "opening", label: "开场白" },
  { id: "reply", label: "回复" },
  { id: "repair", label: "冷场急救" },
  { id: "date_idea", label: "约会建议" },
  { id: "relationship_advice", label: "关系推进" },
];

function buildNextSteps(messages: Message[]): { id: HeartbeatAIIntent; label: string }[] {
  if (messages.length === 0) {
    return [
      { id: "opening", label: "写开场白" },
      { id: "date_idea", label: "约会建议" },
    ];
  }
  if (!messages.some((m) => m.role === "peer")) {
    return [
      { id: "reply", label: "跟进一句" },
      { id: "repair", label: "冷场急救" },
    ];
  }
  return [
    { id: "reply", label: "帮我回复" },
    { id: "date_idea", label: "约会建议" },
    { id: "relationship_advice", label: "关系推进" },
  ];
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function peerLabel(nickname: string | null, peerUserId: number): string {
  const nick = (nickname || "").trim();
  return nick || `对象 ${peerUserId}`;
}

function IconSend() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="white" stroke="none">
      <path d="M22 2L11 13" stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M22 2L15 22l-4-9-9-4 20-7z" />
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
  const selectedMatchId = useAppStore((s) => s.selectedMatchId);
  const setSelectedMatch = useAppStore((s) => s.setSelectedMatchId);
  const setHasHeartbeat = useAppStore((s) => s.setHasHeartbeat);
  const pushToast = useToastStore((s) => s.push);
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState("");
  const [activeIntent, setActiveIntent] = useState<HeartbeatAIIntent | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const matchesQuery = useQuery({
    queryKey: ["heartbeat-matches", userId],
    queryFn: listHeartbeatMatches,
  });

  const conversations = (matchesQuery.data?.matches ?? []).slice(0, 1);

  useEffect(() => {
    setHasHeartbeat(conversations.length > 0);
  }, [conversations.length, setHasHeartbeat]);

  useEffect(() => {
    if (conversations.length === 0) return;
    const exists = conversations.some((m) => m.match_id === selectedMatchId);
    if (!exists) {
      setSelectedMatch(conversations[0].match_id);
    }
  }, [conversations, selectedMatchId, setSelectedMatch]);

  const matchId = conversations.some((m) => m.match_id === selectedMatchId)
    ? (selectedMatchId as number)
    : conversations[0]?.match_id ?? null;

  const messagesQuery = useQuery({
    queryKey: ["heartbeat-messages", matchId],
    queryFn: () => listHeartbeatMessages(matchId as number),
    enabled: typeof matchId === "number",
  });

  const messages: Message[] =
    messagesQuery.data?.messages.map((m) => ({
      id: m.id,
      role: m.sender_user_id === userId ? "user" : "peer",
      text: m.content,
      time: formatTime(m.created_at),
    })) ?? [];

  const nextSteps = buildNextSteps(messages);
  const activeConv = conversations.find((c) => c.match_id === matchId) ?? null;

  const sendMutation = useMutation({
    mutationFn: (content: string) => sendHeartbeatMessage(matchId as number, content),
    onSuccess: async () => {
      setDraft("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["heartbeat-messages", matchId] }),
        queryClient.invalidateQueries({ queryKey: ["heartbeat-matches", userId] }),
      ]);
    },
    onError: (error) => pushToast("error", (error as Error).message),
  });

  const suggestMutation = useMutation({
    mutationFn: (intent: HeartbeatAIIntent) =>
      suggestHeartbeatReply(matchId as number, intent, draft),
    onSuccess: (data) => {
      const suggestion = (data.suggestion || "").trim();
      if (!suggestion) {
        pushToast("error", "暂时没有建议，请稍后再试");
        return;
      }
      setDraft(suggestion);
      pushToast("info", "已写入草稿，确认后再发送");
    },
    onError: (error) => pushToast("error", (error as Error).message),
    onSettled: () => setActiveIntent(null),
  });

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  if (!matchesQuery.isLoading && conversations.length === 0) {
    return (
      <div className="px-4 pt-8 pb-6 space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">心动</h1>
        <div
          className="rounded-2xl p-6 text-white"
          style={{ background: "linear-gradient(135deg, #C4786B, #8B3A3A)" }}
        >
          <p className="text-lg font-semibold">还没有进入心动</p>
          <p className="mt-2 text-sm text-white/80 leading-relaxed">
            双方都确认后，这里会成为你们的专属空间：真实对话与 助手辅助草稿。
          </p>
        </div>
        <a
          href="/matches"
          className="inline-flex items-center justify-center w-full rounded-xl py-3 text-sm font-semibold text-white"
          style={{ background: "#8B3A3A" }}
        >
          去合拍看看
        </a>
      </div>
    );
  }

  return (
    <div className="flex flex-col" style={{ height: "calc(100vh - 130px)", minHeight: "500px" }}>
      <div className="px-4 pt-5 pb-3 shrink-0">
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-bold text-slate-900">心动</h1>
          <SectionLabel>专属空间</SectionLabel>
        </div>
        <p className="mt-2 text-xs text-slate-500 leading-relaxed">
          真实双边消息。助手只帮你写草稿，不会替你发，也不会假装成对方。
        </p>
      </div>

      <div
        className="flex gap-3 px-4 pb-4 overflow-x-auto shrink-0 scrollbar-none"
        style={{ scrollbarWidth: "none" }}
      >
        {matchesQuery.isLoading &&
          [1, 2].map((i) => (
            <div
              key={i}
              className="flex-shrink-0 bg-slate-100 rounded-2xl animate-pulse"
              style={{ width: "160px", height: "82px" }}
            />
          ))}
        {conversations.map((conv) => {
          const name = peerLabel(conv.peer_nickname, conv.peer_user_id);
          const isActive = conv.match_id === matchId;
          return (
            <button
              key={conv.match_id}
              type="button"
              onClick={() => setSelectedMatch(conv.match_id)}
              className="flex-shrink-0 bg-white rounded-2xl p-3 w-[168px] text-left transition active:scale-[0.97]"
              style={{
                boxShadow: isActive
                  ? "0 0 0 2px #8B3A3A, 0 2px 12px rgba(139,58,58,0.15)"
                  : "0 2px 12px rgba(15,23,42,0.07)",
              }}
            >
              <div className="flex items-center gap-2 mb-2">
                <div className="relative shrink-0">
                  <AvatarPlaceholder name={`${name} ${conv.peer_user_id}`} size={36} />
                  <span
                    className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white"
                    style={{ background: "#8B3A3A" }}
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800 truncate">{name}</p>
                  <p className="text-[10px]" style={{ color: "#8B3A3A" }}>
                    心动中
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 line-clamp-2 leading-snug">
                {conv.last_message?.trim() || "开始你们的专属对话"}
              </p>
            </button>
          );
        })}
      </div>

      {activeConv && (
        <div className="mx-4 mb-3 rounded-2xl border border-rose-100 bg-white px-4 py-3 shrink-0 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-800 truncate">
              {peerLabel(activeConv.peer_nickname, activeConv.peer_user_id)}
            </p>
            <span className="text-[10px] font-bold rounded-full px-2 py-0.5" style={{ color: "#8B3A3A", background: "#FFF5F5" }}>
              心动中
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 leading-relaxed">
            {activeConv.last_message?.trim()
              ? `状态：心动中 · 最近：${activeConv.last_message.trim()}`
              : "状态：心动中 · 还没有消息，可以从开场白开始"}
          </p>
          {nextSteps.length > 0 && (
            <div className="mt-2">
              <p className="text-[10px] font-semibold text-slate-400 mb-1.5">下一步（建议，非匹配状态）</p>
              <div className="flex flex-wrap gap-2">
                {nextSteps.map((step) => (
                  <button
                    key={step.id}
                    type="button"
                    disabled={!matchId || suggestMutation.isPending}
                    onClick={() => {
                      setActiveIntent(step.id);
                      suggestMutation.mutate(step.id);
                    }}
                    className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-700 disabled:opacity-50"
                  >
                    {step.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 space-y-3 pb-2">
        {messagesQuery.isLoading && (
          <p className="text-sm text-slate-400 py-6 text-center">加载消息中…</p>
        )}
        {!messagesQuery.isLoading && messages.length === 0 && (
          <p className="text-sm text-slate-400 py-6 text-center">
            还没有消息。用下方 助手工具箱写一句开场白吧。
          </p>
        )}
        {messages.map((msg) => (
          <ChatBubble
            key={msg.id}
            role={msg.role === "user" ? "user" : "assistant"}
            text={msg.text}
            timestamp={msg.time}
            avatarName={msg.role === "peer" ? "对方" : undefined}
          />
        ))}
      </div>

      <div className="px-4 pt-3 pb-2 shrink-0">
        <div className="flex items-center gap-1.5 mb-2">
          <IconSparkle />
          <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "#8B3A3A" }}>
            助手工具箱 · 只写入草稿
          </p>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
          {TOOLS.map((tool) => (
            <button
              key={tool.id}
              type="button"
              disabled={!matchId || suggestMutation.isPending}
              onClick={() => {
                setActiveIntent(tool.id);
                suggestMutation.mutate(tool.id);
              }}
              className="flex-shrink-0 px-3 py-2 rounded-full text-xs font-medium transition text-white disabled:opacity-50"
              style={{ background: "#8B3A3A" }}
            >
              {activeIntent === tool.id && suggestMutation.isPending ? "生成中…" : tool.label}
            </button>
          ))}
        </div>
      </div>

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
          placeholder="输入要发给对方的消息..."
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && draft.trim() && matchId) {
              e.preventDefault();
              sendMutation.mutate(draft.trim());
            }
          }}
        />
        <button
          type="button"
          onClick={() => {
            if (!matchId || !draft.trim()) return;
            sendMutation.mutate(draft.trim());
          }}
          disabled={!matchId || !draft.trim() || sendMutation.isPending}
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
