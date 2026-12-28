"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BackToHome } from "@/components/back-to-home";
import { fetchHasMutualContact } from "@/components/bottom-nav";
import { PrivacyBadge } from "@/components/privacy-badge";
import { useAuth } from "@/lib/auth-context";
import { apiPath } from "@/lib/base-path";

interface CrushItem {
  id: string;
  match_id: string;
  status: string;
  candidate?: {
    id: string;
    nickname: string;
    age: number;
    bio: string;
  };
  created_at: string;
}

/** PDF「心动 tab 的工具箱」三件套 + 聊天辅助入口 */
const AI_TOOLS = [
  {
    id: "opening",
    name: "开场白 / 帮我回复",
    desc: "文字聊天中的 助手辅助草稿",
    icon: "✦",
  },
  {
    id: "love-butler",
    name: "恋爱全案管家",
    desc: "个性化约见方案与约会点子",
    icon: "◇",
  },
  {
    id: "emotional-safe",
    name: "情感资产保险箱",
    desc: "从对话提取 TA 的偏好记忆",
    icon: "♡",
  },
  {
    id: "tactical-first-aid",
    name: "挽回和急救",
    desc: "尴尬 / 冷场时的应急草稿",
    icon: "✚",
  },
];

const VIBE_KEY = "ha2_crush_vibe";

export default function CrushPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [crushes, setCrushes] = useState<CrushItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusMood, setStatusMood] = useState("今天想认真聊聊");
  const [editingVibe, setEditingVibe] = useState(false);
  const [vibeDraft, setVibeDraft] = useState("");
  const [sourceNote, setSourceNote] = useState("ha2_local_crush");
  const [ending, setEnding] = useState<"success" | "exit" | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(VIBE_KEY);
      if (saved?.trim()) setStatusMood(saved.trim());
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void (async () => {
      // Dual-tab IA: stay on 心动 with empty state when no mutual crush.
      await fetchHasMutualContact(user.id);
      if (cancelled) return;
      try {
        const res = await fetch(apiPath(`/api/crush?userId=${user.id}`));
        const data = await res.json();
        if (cancelled) return;
        setCrushes(data.crushes || []);
        if (typeof data.source === "string") setSourceNote(data.source);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const endHeartbeat = async (reason: "success" | "exit") => {
    if (!user || ending) return;
    setEnding(reason);
    try {
      const res = await fetch(apiPath("/api/crush"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, action: "end", reason }),
      });
      const data = await res.json();
      if (!res.ok) {
        window.alert(data.error || "结束失败");
        return;
      }
      window.dispatchEvent(new Event("ha2-heartbeat"));
      const list = await fetch(apiPath(`/api/crush?userId=${user.id}`));
      const next = await list.json();
      setCrushes(next.crushes || []);
    } finally {
      setEnding(null);
    }
  };

  const mutuals = crushes.filter((c) => c.status === "mutual");
  /** Product: only one 心动对象 */
  const primary = mutuals[0] ?? null;

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center bg-[--bg-deep]">
        <div className="text-[--text-muted]">加载中...</div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-[--bg-deep]">
      <header className="px-6 pt-12 pb-4">
        <BackToHome className="mb-3" />
        <div className="flex items-baseline gap-3">
          <h1 className="font-serif text-2xl font-medium text-[--text-main]">心动</h1>
          <span className="rounded-full bg-[#F5C9A8]/15 px-2 py-0.5 text-[10px] font-semibold text-[#F5C9A8]">
            专属空间
          </span>
        </div>
        <p className="mt-2 text-sm text-[--text-muted] leading-relaxed">
          双方确认后的私人工作区：真实对话 + 话术草稿。助手不会替你发，也不会假装成对方。
        </p>
        <p className="mt-1 text-[10px] text-[#6B6578]">
          数据源：{sourceNote === "ha2_local_crush" ? "本地演示数据" : sourceNote}
        </p>
      </header>

      <div className="flex-1 overflow-y-auto px-6 pb-8">
        {/* Status / vibe strip — PDF + L1 */}
        <div className="mb-6 rounded-2xl border border-white/5 bg-white/[0.02] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[--text-muted]">今日心情</span>
            <button
              type="button"
              className="text-xs text-[--accent-warm] hover:underline"
              onClick={() => {
                setVibeDraft(statusMood);
                setEditingVibe(true);
              }}
            >
              编辑
            </button>
          </div>
          {editingVibe ? (
            <div className="mt-2 flex gap-2">
              <input
                value={vibeDraft}
                onChange={(e) => setVibeDraft(e.target.value)}
                maxLength={40}
                className="flex-1 rounded-xl bg-white/5 px-3 py-2 text-sm text-[--text-main]"
                placeholder="比如：想认真聊聊周末计划"
              />
              <button
                type="button"
                className="rounded-xl bg-[#F5C9A8] px-3 text-xs font-semibold text-[#0E0B1A]"
                onClick={() => {
                  const next = vibeDraft.trim() || "今天想认真聊聊";
                  setStatusMood(next);
                  setEditingVibe(false);
                  try {
                    localStorage.setItem(VIBE_KEY, next);
                  } catch {
                    /* ignore */
                  }
                }}
              >
                保存
              </button>
            </div>
          ) : (
            <p className="mt-2 font-serif text-base text-[--text-main]">{statusMood}</p>
          )}
          {primary?.candidate && (
            <p className="mt-2 text-[11px] text-[#9C95A8]">
              与 {primary.candidate.nickname} · 状态：心动中
            </p>
          )}
        </div>

        {primary == null ? (
          <div className="flex h-40 flex-col items-center justify-center text-[--text-muted]">
            <p>还没有进入心动</p>
            <button
              type="button"
              onClick={() => router.push("/match")}
              className="mt-3 text-sm text-[--accent-warm] hover:underline"
            >
              去合拍看看
            </button>
          </div>
        ) : (
          <>
            <div className="mb-4 flex gap-2">
              <button
                type="button"
                disabled={ending !== null}
                onClick={() => void endHeartbeat("success")}
                className="flex-1 rounded-xl border border-white/10 py-2 text-xs text-[--text-main] disabled:opacity-60"
              >
                {ending === "success" ? "处理中..." : "成功结束"}
              </button>
              <button
                type="button"
                disabled={ending !== null}
                onClick={() => void endHeartbeat("exit")}
                className="flex-1 rounded-xl border border-white/10 py-2 text-xs text-[--text-muted] disabled:opacity-60"
              >
                {ending === "exit" ? "处理中..." : "我退出"}
              </button>
            </div>
            <p className="mb-4 text-[11px] leading-relaxed text-[#6B6578]">
              成功结束或一方退出后，心动关闭，合拍会重新出现。这不会改匹配分。
            </p>
            <h2 className="mb-3 text-sm font-medium text-[--text-muted]">心动对象（仅一位）</h2>
            <div className="mb-6">
              <button
                type="button"
                onClick={() => router.push(`/crush/${primary.id}`)}
                className="w-full rounded-2xl border border-white/5 bg-white/[0.03] p-4 text-left transition hover:border-[#F5C9A8]/40"
              >
                <div className="mb-2 flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-[#F5C9A8]/30 to-[#9B7FE8]/30 text-sm text-[#F5C9A8]">
                    {primary.candidate?.nickname?.charAt(0) || "?"}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-base font-semibold text-[--text-main]">
                      {primary.candidate?.nickname || "未知"}
                    </p>
                    <p className="text-[11px] text-[#F5C9A8]">当前唯一心动对象</p>
                  </div>
                </div>
                <p className="line-clamp-2 text-[12px] leading-snug text-[--text-muted]">
                  {primary.candidate?.bio || "开始你们的专属对话"}
                </p>
              </button>
            </div>

            <h2 className="mb-3 text-sm font-medium text-[--text-muted]">心动 tab 的工具箱</h2>
            <p className="mb-3 text-[11px] text-[#6B6578]">
              按 PDF：聊天 助手辅助 · 恋爱全案管家 · 情感资产保险箱 · 挽回和急救。只写草稿，不改匹配状态。
            </p>
            <div className="space-y-3">
              {AI_TOOLS.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => {
                    router.push(`/crush/${primary.id}?tool=${tool.id}`);
                  }}
                  className="flex w-full cursor-pointer items-center gap-4 rounded-2xl border border-white/5 bg-white/[0.02] p-4 text-left transition hover:border-white/10 hover:bg-white/[0.04]"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-lg text-[#F5C9A8]">
                    {tool.icon}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-serif text-base text-[--text-main]">{tool.name}</h3>
                    <p className="text-xs text-[--text-muted]">{tool.desc}</p>
                  </div>
                  <div className="text-[--text-muted]">→</div>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <PrivacyBadge />
    </div>
  );
}
