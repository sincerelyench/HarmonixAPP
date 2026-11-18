"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { apiPath } from "@/lib/base-path";

interface Session {
  id: string;
  date: string;
  duration: string;
  summary: string;
}

export default function HistoryPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<Session[]>([]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(apiPath("/api/onboarding/save"), {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          sessions?: Array<{
            id: string;
            created_at?: string;
            message_count?: number;
            status?: string;
          }>;
        };
        const rows = Array.isArray(data.sessions) ? data.sessions : [];
        setSessions(
          rows.map((s) => {
            const count = Number(s.message_count) || 0;
            return {
              id: s.id,
              date: s.created_at
                ? new Date(s.created_at).toLocaleDateString("zh-CN")
                : "未知日期",
              duration: count > 0 ? `${count} 条` : "无对话原文",
              summary:
                s.status === "completed"
                  ? `已生成画像 · ${count} 条对话`
                  : `进行中 · ${count} 条对话`,
            };
          }),
        );
      } catch {
        if (!cancelled) setSessions([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-[#0E0B1A] to-[#1A1430]">
      {/* Header */}
      <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-white/5 bg-[#0E0B1A]/80 px-4 py-3 backdrop-blur-xl">
        <button
          onClick={() => router.back()}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-[#F2EDE5] transition-all hover:bg-white/10"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="text-lg font-medium text-[#F2EDE5]">会话历史</h1>
      </header>

      <main className="flex-1 px-4 py-6">
        {sessions.length === 0 ? (
          <div className="flex h-40 items-center justify-center text-[#9C95A8]">
            暂无会话记录
          </div>
        ) : (
          <div className="space-y-3">
            {sessions.map((session) => (
              <div
                key={session.id}
                className="rounded-2xl border border-white/5 bg-white/[0.03] p-5 transition-all hover:border-white/10 hover:bg-white/[0.05]"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="text-base font-medium text-[#F2EDE5]">
                      {session.date}
                    </h3>
                    <p className="mt-1 text-sm text-[#9C95A8]">
                      {session.summary}
                    </p>
                  </div>
                  <span className="text-sm text-[#9C95A8]">
                    {session.duration}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
