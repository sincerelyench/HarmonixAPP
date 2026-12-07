"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BotListHome, type BotListPreview } from "@/components/bot-list-home";
import { DemoUserBar } from "@/components/demo-user-bar";
import {
  FocusStrip,
  ProactiveNudgeBanner,
} from "@/components/personal-agent-panel";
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
import {
  emptyPersonalAgentState,
  markNudgeShown,
  maybeBuildVisibilityNudge,
  readPersonalAgentState,
  stopProactivity,
  writePersonalAgentState,
  type PersonalAgentState,
  type ProactiveNudge,
} from "@/lib/personal-agent";

export default function HomePage() {
  const router = useRouter();
  const viewport = useVisualViewportLock();
  const [prefs, setPrefs] = useState<SpaBotPrefs>(emptySpaBotPrefs());
  const [pa, setPa] = useState<PersonalAgentState>(emptyPersonalAgentState());
  const [nudge, setNudge] = useState<ProactiveNudge | null>(null);
  const [previews, setPreviews] = useState<BotListPreview[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setPrefs(readSpaBotPrefs());
    const state = readPersonalAgentState();
    setPa(state);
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

    const onVis = () => {
      if (document.visibilityState !== "visible") return;
      const latest = readPersonalAgentState();
      const nextNudge = maybeBuildVisibilityNudge(latest);
      if (nextNudge) {
        const marked = markNudgeShown(latest);
        writePersonalAgentState(marked);
        setPa(marked);
        setNudge(nextNudge);
      }
    };
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  function onSelect(bot: SpaBotDef) {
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
          {ready ? (
            <>
              {nudge ? (
                <ProactiveNudgeBanner
                  text={nudge.text}
                  onDismiss={() => setNudge(null)}
                  onStop={() => {
                    const next = stopProactivity(pa);
                    writePersonalAgentState(next);
                    setPa(next);
                    setNudge(null);
                  }}
                />
              ) : null}
              <FocusStrip
                state={pa}
                onChange={setPa}
                onOpenProfile={() => router.push("/profile")}
              />
            </>
          ) : null}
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
