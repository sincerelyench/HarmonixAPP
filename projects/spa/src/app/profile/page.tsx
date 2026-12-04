"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { DemoUserBar } from "@/components/demo-user-bar";
import {
  useVisualViewportLock,
  visualViewportShellStyle,
} from "@/hooks/use-visual-viewport-lock";
import { BRAND_NAME, BRAND_TAGLINE } from "@/lib/brand";
import { readDemoUserId, readDiaryEntries, type DiaryEntry } from "@/lib/harmonix-api";

export default function ProfilePage() {
  const router = useRouter();
  const viewport = useVisualViewportLock();
  const [userId, setUserId] = useState(101);
  const [entries, setEntries] = useState<DiaryEntry[]>([]);

  useEffect(() => {
    setUserId(readDemoUserId());
    setEntries(readDiaryEntries());
  }, []);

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
          <div>
            <h1 className="font-medium">档案</h1>
            <p className="text-xs text-[var(--muted-foreground)]">{BRAND_NAME}</p>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
          <div className="mb-6 flex items-center gap-4">
            <div className="orb animate-breathe" />
            <div>
              <p className="brand-display text-xl text-[var(--accent)]">{BRAND_NAME}</p>
              <p className="text-sm text-[var(--muted-foreground)]">{BRAND_TAGLINE}</p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">演示用户 {userId}</p>
            </div>
          </div>

          <DemoUserBar
            onUserChange={(id) => {
              setUserId(id);
              setEntries(readDiaryEntries());
            }}
          />

          <section className="mt-6">
            <h2 className="mb-2 text-sm font-medium">最近日记（本地）</h2>
            {entries.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)]">还没有日记。回到首页打开「日记 · 陪伴」。</p>
            ) : (
              <ul className="space-y-2">
                {entries.slice(0, 8).map((e) => (
                  <li key={e.id} className="glass-row rounded-xl px-3 py-2 text-sm">
                    <p className="text-[11px] text-[var(--muted-foreground)]">
                      {new Date(e.createdAt).toLocaleString("zh-CN")}
                    </p>
                    <p className="mt-1">{e.whatHappened}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <p className="mt-8 text-xs leading-relaxed text-[var(--muted-foreground)]">
            完善档案与真实性资料可后续对齐 Harmonix /user/me 与验证目录。本 scaffold 优先日记理解与推荐人接线。
          </p>
        </div>
      </div>
    </main>
  );
}
