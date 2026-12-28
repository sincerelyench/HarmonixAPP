"use client";
import { HomeTabs } from "@/components/home-tabs";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Loader2 } from "lucide-react";
import { DemoUserBar } from "@/components/demo-user-bar";
import { MatchEmptyGuide } from "@/components/match-empty-guide";
import {
  useVisualViewportLock,
  visualViewportShellStyle,
} from "@/hooks/use-visual-viewport-lock";
import { getLocalBotDot, markBotReplied, markBotSeen } from "@/lib/bot-status";
import { fetchMatches, fetchMatchEmptyInsight } from "@/lib/harmonix-api";
import type { EmptyInsightApiPayload } from "@/lib/match-empty-insight";

type MatchRow = {
  id?: number | string;
  score?: number;
  status?: string;
  nickname?: string;
  display_name?: string;
  ai_reason_text?: string;
  profile?: { nickname?: string; city?: string };
};

export default function MatchPage() {
  const router = useRouter();
  const viewport = useVisualViewportLock();
  const [items, setItems] = useState<MatchRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [attentionDot, setAttentionDot] = useState<"red" | "yellow" | null>(null);
  const [emptyInsight, setEmptyInsight] = useState<EmptyInsightApiPayload | null>(
    null,
  );

  async function load() {
    setLoading(true);
    setError(null);
    const [res, insight] = await Promise.all([
      fetchMatches(),
      fetchMatchEmptyInsight(),
    ]);
    if (res.error) setError(res.error);
    setItems(res.items as MatchRow[]);
    setEmptyInsight(insight.insight);
    setLoading(false);
  }

  useEffect(() => {
    void load();
    // Opening 合拍 clears red → yellow (pending feedback until dismiss/reply).
    void markBotSeen("recommend").then(() => {
      setAttentionDot(getLocalBotDot("recommend"));
    });
  }, []);

  async function dismissAttention() {
    await markBotReplied("recommend", { dismiss: true });
    setAttentionDot(null);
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
          <div className="min-w-0 flex-1">
            <h1 className="font-medium">合拍</h1>
          </div>
        </header>

        <div className="shrink-0 px-4 pt-2">
          <div className="rounded-2xl border border-[var(--border)] bg-white/[0.03] px-3 py-2.5">
            <p className="text-sm font-medium">合拍看的是双向</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted-foreground)]">
              只有你符合 TA、TA 也符合你，双方都愿意继续，才会出现在这里；单方高分不算合拍。
            </p>
          </div>
        </div>

        <div className="shrink-0 px-4 py-2">
          <DemoUserBar onUserChange={() => void load()} />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-6">
          {attentionDot === "yellow" ? (
            <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-[#E8C15D]/35 bg-[#E8C15D]/10 px-3 py-2 text-sm">
              <span>已查看主动提醒，反馈或处理后可清除黄点。</span>
              <button
                type="button"
                className="shrink-0 rounded-lg bg-white/10 px-2.5 py-1 text-xs hover:bg-white/15"
                onClick={() => void dismissAttention()}
              >
                知道了
              </button>
            </div>
          ) : null}

          {loading ? (
            <div className="flex items-center gap-2 text-sm text-[var(--muted-foreground)]">
              <Loader2 className="h-4 w-4 animate-spin" /> 拉取合拍列表…
            </div>
          ) : null}

          {error ? (
            <p className="mb-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
              {error}
            </p>
          ) : null}

          {!loading && !error && items.length === 0 ? (
            <MatchEmptyGuide
              insight={emptyInsight}
              onOpenPrefs={() => router.push("/bot/ideal_girlfriend")}
              onOpenImprove={() => router.push("/bot/self_improve")}
            />
          ) : null}

          <ul className="space-y-2">
            {items.map((item, idx) => {
              const name =
                item.nickname ||
                item.display_name ||
                item.profile?.nickname ||
                `候选人 ${item.id ?? idx + 1}`;
              return (
                <li key={String(item.id ?? idx)} className="glass-row rounded-2xl px-3 py-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-medium">{name}</span>
                    {typeof item.score === "number" ? (
                      <span className="text-xs text-[var(--teal)]">
                        {(item.score * 100).toFixed(0)}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                    状态 {item.status ?? "pending"}
                    {item.profile?.city ? ` · ${item.profile.city}` : ""}
                  </p>
                  {item.ai_reason_text ? (
                    <div className="mt-2 rounded-xl bg-white/[0.03] px-3 py-2">
                      <p className="text-[11px] font-medium text-[var(--teal)]">
                        为什么合拍
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-[var(--foreground)]/90">
                        {item.ai_reason_text}
                      </p>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
        <HomeTabs active="match" />
      </div>
    </main>
  );
}
