"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BotListHome, type BotListPreview } from "@/components/bot-list-home";
import { DemoUserBar } from "@/components/demo-user-bar";
import {
  useVisualViewportLock,
  visualViewportShellStyle,
} from "@/hooks/use-visual-viewport-lock";
import { BRAND_SUPPORT } from "@/lib/brand";
import {
  emptySpaBotPrefs,
  readSpaBotPrefs,
  type SpaBotDef,
  type SpaBotPrefs,
} from "@/lib/home-bots";
import { readDiaryEntries } from "@/lib/harmonix-api";

export default function HomePage() {
  const router = useRouter();
  const viewport = useVisualViewportLock();
  const [prefs, setPrefs] = useState<SpaBotPrefs>(emptySpaBotPrefs());
  const [previews, setPreviews] = useState<BotListPreview[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setPrefs(readSpaBotPrefs());
    const entries = readDiaryEntries();
    if (entries[0]) {
      setPreviews([
        {
          id: "diary",
          preview: entries[0].whatHappened,
          timeLabel: new Date(entries[0].createdAt).toLocaleTimeString("zh-CN", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
    }
    setReady(true);
  }, []);

  function onSelect(bot: SpaBotDef) {
    // next/navigation already applies next.config basePath
    if (bot.href) {
      router.push(bot.href);
      return;
    }
    if (bot.kind === "route") {
      router.push("/match");
      return;
    }
    router.push(`/bot/${bot.id}`);
  }

  return (
    <main style={visualViewportShellStyle(viewport)}>
      <div className="mx-auto flex h-full w-full max-w-lg flex-col">
        <div className="shrink-0 px-4 pt-2">
          <DemoUserBar />
          <p className="mt-2 text-xs leading-relaxed text-[var(--muted-foreground)] animate-fade">
            {BRAND_SUPPORT}
          </p>
        </div>
        <div className="min-h-0 flex-1">
          {ready ? (
            <BotListHome
              prefs={prefs}
              onPrefsChange={setPrefs}
              previews={previews}
              onSelect={onSelect}
              onAvatar={() => router.push("/profile")}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-[var(--muted-foreground)]">
              加载中…
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
