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
  readSpaWelcomeSeen,
  WelcomeOrbitFlow,
} from "@/components/welcome-orbit";
import {
  useVisualViewportLock,
  visualViewportShellStyle,
} from "@/hooks/use-visual-viewport-lock";
import {
  emptySpaBotPrefs,
  readSpaBotPrefs,
  type SpaBotDef,
  type SpaBotPrefs,
} from "@/lib/home-bots";
import {
  COMPANION_REVEAL_MS,
  FULL_REVEAL_MS,
  markHomeArrived,
  migrateArchiveOnboardIfNeeded,
  readArchiveOnboardState,
  resolveRevealTier,
  shouldForceArchiveOnboard,
  type ArchiveOnboardState,
  type RevealTier,
} from "@/lib/home-bot-unlock";
import {
  ensureDemoMatchInterest,
  fetchBotStatus,
  getLocalBotPreview,
  markLocalProactive,
  statusMapFromRows,
  type BotStatusRow,
} from "@/lib/bot-status";
import { readDiaryEntries, readToken } from "@/lib/harmonix-api";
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

function buildPreviews(statusRows: BotStatusRow[]): BotListPreview[] {
  const map = statusMapFromRows(statusRows);
  const entries = readDiaryEntries();
  const out: BotListPreview[] = [];
  if (entries[0]) {
    const diaryStatus = map.get("diary");
    out.push({
      id: "diary",
      preview: diaryStatus?.preview || entries[0].whatHappened,
      timeLabel: new Date(entries[0].createdAt).toLocaleTimeString("zh-CN", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      statusDot: diaryStatus?.dot ?? null,
    });
  }
  for (const row of statusRows) {
    if (row.bot_id === "diary" && entries[0]) continue;
    if (row.bot_id !== "recommend" && row.bot_id !== "match" && row.bot_id !== "diary") {
      if (!row.dot && !row.preview) continue;
    }
    const id = (row.bot_id === "match" ? "recommend" : row.bot_id) as BotListPreview["id"];
    if (out.some((p) => p.id === id)) continue;
    out.push({
      id,
      preview: row.preview || getLocalBotPreview(id) || undefined,
      statusDot: row.dot,
    });
  }
  return out;
}

export default function HomePage() {
  const router = useRouter();
  const viewport = useVisualViewportLock();
  const [prefs, setPrefs] = useState<SpaBotPrefs>(emptySpaBotPrefs());
  const [pa, setPa] = useState<PersonalAgentState>(emptyPersonalAgentState());
  const [nudge, setNudge] = useState<ProactiveNudge | null>(null);
  const [previews, setPreviews] = useState<BotListPreview[]>([]);
  const [ready, setReady] = useState(false);
  const [showWelcome, setShowWelcome] = useState<boolean | null>(null);
  const [onboard, setOnboard] = useState<ArchiveOnboardState | null>(null);
  const [revealTier, setRevealTier] = useState<RevealTier>("full");

  useEffect(() => {
    setPrefs(readSpaBotPrefs());
    const state = readPersonalAgentState();
    setPa(state);
    setShowWelcome(!readSpaWelcomeSeen());

    // JWT / demo login counts as durable enough to skip first-land trap.
    const migrated = migrateArchiveOnboardIfNeeded(Boolean(readToken()));
    setOnboard(migrated);
    setRevealTier(resolveRevealTier(migrated));
    setReady(true);

    void (async () => {
      await ensureDemoMatchInterest();
      const rows = await fetchBotStatus();
      setPreviews(buildPreviews(rows));
    })();

    const onVis = () => {
      if (document.visibilityState !== "visible") return;
      const latest = readPersonalAgentState();
      const nextNudge = maybeBuildVisibilityNudge(latest);
      if (nextNudge) {
        const marked = markNudgeShown(latest);
        writePersonalAgentState(marked);
        setPa(marked);
        setNudge(nextNudge);
        // Always-on focus nudge → diary bot attention (proactive unread).
        markLocalProactive("diary", nextNudge.text, {
          event_kind: "focus_nudge",
          event_id: `focus_nudge_${Math.floor(Date.now() / (6 * 60 * 60 * 1000))}`,
        });
        void fetchBotStatus().then((rows) => setPreviews(buildPreviews(rows)));
      }
    };
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // After welcome: force 婚恋档案 before full bot list.
  useEffect(() => {
    if (!ready || showWelcome || showWelcome === null || !onboard) return;
    if (shouldForceArchiveOnboard(onboard)) {
      router.replace("/bot/archive?onboard=1");
      return;
    }
    const arrived = markHomeArrived();
    setOnboard(arrived);
    setRevealTier(resolveRevealTier(arrived));
  }, [ready, showWelcome, onboard, router]);

  useEffect(() => {
    if (!onboard?.done || showWelcome) return;
    const refresh = () => {
      const latest = readArchiveOnboardState();
      setOnboard(latest);
      setRevealTier(resolveRevealTier(latest));
    };
    const id = window.setInterval(refresh, 5_000);
    const t1 = window.setTimeout(refresh, COMPANION_REVEAL_MS + 50);
    const t2 = window.setTimeout(refresh, FULL_REVEAL_MS + 50);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [onboard?.done, showWelcome]);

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

  if (showWelcome === null || !ready) {
    return (
      <main style={visualViewportShellStyle(viewport)}>
        <div className="flex h-full items-center justify-center text-sm text-[var(--muted-foreground)]">
          加载中…
        </div>
      </main>
    );
  }

  if (showWelcome) {
    return (
      <main style={visualViewportShellStyle(viewport)}>
        <div className="mx-auto h-full w-full max-w-lg">
          <WelcomeOrbitFlow onComplete={() => setShowWelcome(false)} />
        </div>
      </main>
    );
  }

  // While redirecting to archive onboard, keep a quiet shell.
  if (onboard && shouldForceArchiveOnboard(onboard)) {
    return (
      <main style={visualViewportShellStyle(viewport)}>
        <div className="flex h-full items-center justify-center text-sm text-[var(--muted-foreground)]">
          正在进入婚恋档案…
        </div>
      </main>
    );
  }

  return (
    <main style={visualViewportShellStyle(viewport)}>
      <div className="mx-auto flex h-full w-full max-w-lg flex-col">
        <div className="shrink-0 px-4 pt-2">
          <DemoUserBar />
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
              revealTier={revealTier}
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
