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
  botAgentContext,
  botOpening,
  botTitle,
  emptySpaBotPrefs,
  isCustomBotId,
  readSpaBotPrefs,
  writeSpaBotPrefs,
  type SpaBotId,
  type SpaBotPrefs,
} from "@/lib/home-bots";
import {
  appendDiaryEntry,
  fetchViewerGender,
  formatDiaryAsMessage,
  streamCompanionChat,
  type ChatMessage,
} from "@/lib/harmonix-api";
import { withBasePath } from "@/lib/base-path";
import { ensureDemoMatchInterest, markBotReplied, markBotSeen } from "@/lib/bot-status";
import {
  completeArchiveOnboard,
  markHomeArrived,
  recordArchiveUserTurn,
  shouldForceArchiveOnboard,
  readArchiveOnboardState,
} from "@/lib/home-bot-unlock";
import {
  enrichAgentBrief,
  readPersonalAgentState,
  recordDiaryAlignment,
  writePersonalAgentState,
} from "@/lib/personal-agent";
import {
  dismissProgressiveTip,
  emptyProgressiveTipState,
  markProgressiveBotCreated,
  readProgressiveTipState,
  resolveProgressiveBotTip,
  spaArchiveProgressFromMessages,
  spaPrefsHasProgressiveBot,
  writeCachedArchiveProgress,
  writeProgressiveTipState,
  type ProgressiveBotTip,
  type ProgressiveTipState,
} from "@/lib/progressive-bot-tips";
import { ProgressiveBotCreateTip } from "@/components/progressive-bot-create-tip";
import { IdealPartnerPortraitPanel } from "@/components/ideal-partner-portrait-panel";
import {
  buildIdealPortraitGuideSystemPrompt,
  emptyIdealPartnerPortraitPrefs,
  portraitPrefsToIdealProfile,
  readIdealPartnerPortraitPrefs,
  writeIdealPartnerPortraitPrefs,
  type IdealPartnerPortraitPrefs,
} from "@/lib/ideal-partner-portrait";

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
  /** diary: structured riji questions first, then free chat */
  const [diaryPhase, setDiaryPhase] = useState<"structured" | "free">("structured");
  const [archiveOnboardGate, setArchiveOnboardGate] = useState(false);
  const [archiveProgress, setArchiveProgress] = useState(0);
  const [archiveDetailLabel, setArchiveDetailLabel] = useState("0/24");
  const [tipState, setTipState] = useState<ProgressiveTipState>(() =>
    emptyProgressiveTipState(),
  );
  const [progressiveTip, setProgressiveTip] = useState<ProgressiveBotTip | null>(null);
  const [portraitPrefs, setPortraitPrefs] = useState<IdealPartnerPortraitPrefs>(() =>
    emptyIdealPartnerPortraitPrefs(),
  );
  const [viewerGender, setViewerGender] = useState<string | null>(null);
  const isIdealPortrait = id === "ideal_girlfriend";
  const listRef = useRef<HTMLDivElement>(null);
  const seededRef = useRef(false);
  const sessionIdRef = useRef<string | null>(null);
  const isDiary = id === "diary";
  const isArchive = id === "archive";

  useEffect(() => {
    sessionIdRef.current = sessionId;
  }, [sessionId]);

  useEffect(() => {
    void markBotSeen(id);
  }, [id]);

  useEffect(() => {
    if (id !== "ideal_girlfriend") return;
    setPortraitPrefs(readIdealPartnerPortraitPrefs());
    void fetchViewerGender().then(setViewerGender);
  }, [id]);

  useEffect(() => {
    const p = readSpaBotPrefs();
    setPrefs(p);
    let storedSession: string | null = null;
    try {
      storedSession = sessionStorage.getItem(`${SESSION_KEY}:${id}`);
    } catch {
      storedSession = null;
    }
    setSessionId(storedSession);

    const paramsQs =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : null;
    const wantOnboard =
      id === "archive" &&
      (paramsQs?.get("onboard") === "1" ||
        shouldForceArchiveOnboard(readArchiveOnboardState()));
    setArchiveOnboardGate(Boolean(wantOnboard));

    const wantSeed =
      paramsQs?.get("seed") === "1" && isCustomBotId(id);
    const req = wantSeed
      ? p.customBots.find((b) => b.id === id)?.requirement?.trim()
      : "";

    if (wantSeed && req && !seededRef.current) {
      seededRef.current = true;
      setMessages([]);
      // Drop ?seed=1 so refresh does not re-fire the invent kickoff.
      router.replace(`/bot/${id}`);
      void (async () => {
        await runTurn(req, p, storedSession);
      })();
      return;
    }

    if (wantOnboard && paramsQs?.get("onboard") === "1") {
      router.replace(`/bot/${id}`);
    }

    setDiaryPhase("structured");
    const opening = botOpening(id, p);
    setMessages([{ role: "assistant", content: opening }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  function goHomeAfterArchiveOnboard() {
    completeArchiveOnboard({
      archiveUserTurns: readArchiveOnboardState().archiveUserTurns,
    });
    markHomeArrived();
    setArchiveOnboardGate(false);
    void ensureDemoMatchInterest();
    router.push("/");
  }

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  useEffect(() => {
    setTipState(readProgressiveTipState());
  }, []);

  useEffect(() => {
    if (!isArchive) {
      setArchiveProgress(0);
      setProgressiveTip(null);
      return;
    }
    const depth = spaArchiveProgressFromMessages(messages);
    setArchiveProgress(depth.percent);
    setArchiveDetailLabel(`${depth.done}/${depth.total}`);
    writeCachedArchiveProgress(depth.percent);
    setProgressiveTip(
      resolveProgressiveBotTip(depth.percent, {
        state: tipState,
        hasBot: (botId) => spaPrefsHasProgressiveBot(botId, prefs),
      }),
    );
  }, [isArchive, messages, tipState, prefs]);

  function applyTipState(next: ProgressiveTipState) {
    writeProgressiveTipState(next);
    setTipState(next);
  }

  function createProgressiveCatalogBot(tip: ProgressiveBotTip) {
    const nextPrefs: SpaBotPrefs = {
      ...prefs,
      addedIds: Array.from(new Set([...prefs.addedIds, tip.botId])),
      removedIds: prefs.removedIds.filter((x) => x !== tip.botId),
    };
    writeSpaBotPrefs(nextPrefs);
    setPrefs(nextPrefs);
    applyTipState(markProgressiveBotCreated(tipState, tip.botId));
    router.push(`/bot/${tip.botId}`);
  }

  async function runTurn(
    text: string,
    prefsSnap: SpaBotPrefs,
    currentSession: string | null,
  ) {
    const trimmed = text.trim();
    if (!trimmed) return;
    setBusy(true);
    setError(null);
    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);

    let assistant = "";
    setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

    const ctx = botAgentContext(id, prefsSnap);
    const paState = readPersonalAgentState();
    let baseBrief = ctx.agentBrief;
    if (id === "ideal_girlfriend") {
      const portrait = readIdealPartnerPortraitPrefs();
      baseBrief = buildIdealPortraitGuideSystemPrompt({ prefs: portrait });
    }
    const agentBrief = enrichAgentBrief(baseBrief, paState, {
      nowIso: new Date().toISOString(),
      newInput: trimmed,
    });
    const result = await streamCompanionChat({
      message: trimmed,
      sessionId: currentSession,
      agentBrief,
      agentTitle: ctx.agentTitle,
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
          sessionIdRef.current = meta.session_id;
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
      sessionIdRef.current = result.sessionId;
      try {
        sessionStorage.setItem(`${SESSION_KEY}:${id}`, result.sessionId);
      } catch {
        /* ignore */
      }
    }

    if (result.error) {
      setError(result.error);
      if (!assistant) {
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = {
            role: "assistant",
            content: `暂时无法回复：${result.error}`,
          };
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

  async function sendText(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setInput("");
    void markBotReplied(id);
    if (isArchive) {
      const next = recordArchiveUserTurn();
      if (next.done) setArchiveOnboardGate(false);
    }
    await runTurn(trimmed, readSpaBotPrefs(), sessionIdRef.current);
  }

  return (
    <main style={visualViewportShellStyle(viewport)}>
      <div className="mx-auto flex h-full w-full min-w-0 max-w-lg flex-col overflow-x-hidden">
        <header
          className="flex shrink-0 items-center gap-2 border-b border-[var(--border)] px-2 pb-2"
          style={{ paddingTop: "calc(0.5rem + env(safe-area-inset-top))" }}
        >
          <button
            type="button"
            className="rounded-full p-2 hover:bg-white/10"
            onClick={() => {
              if (isArchive && (archiveOnboardGate || shouldForceArchiveOnboard(readArchiveOnboardState()))) {
                goHomeAfterArchiveOnboard();
                return;
              }
              router.push("/");
            }}
            aria-label="返回"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-medium">{botTitle(id, prefs)}</h1>
            <p className="truncate text-xs text-[var(--muted-foreground)]">
              {isDiary
                ? diaryPhase === "structured"
                  ? "记录一天 · 结构化问题"
                  : "记录一天 · 自由聊"
                : isArchive
                  ? "合拍 AI · 婚恋档案（找人场景之一）"
                  : isIdealPortrait
                    ? "对比或描述 · 沉淀找人偏好"
                    : isCustomBotId(id)
                      ? "自定义助手 · personal 社交 agent"
                      : "合拍 AI · personal 社交 agent"}
            </p>
          </div>
          {(archiveOnboardGate ||
            (isArchive && shouldForceArchiveOnboard(readArchiveOnboardState()))) && (
            <button
              type="button"
              className="shrink-0 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--accent)]"
              onClick={goHomeAfterArchiveOnboard}
            >
              先去主页
            </button>
          )}
        </header>

        {isArchive ? (
          <div className="mx-3 mb-2 shrink-0 rounded-2xl border border-[var(--border)] bg-black/20 px-3 py-2.5">
            <div className="flex items-center justify-between text-[10px] text-[var(--muted-foreground)]">
              <span>对话进度</span>
              <span>
                {archiveProgress}% · {archiveDetailLabel}
              </span>
            </div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/5">
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
                style={{ width: `${archiveProgress}%` }}
              />
            </div>
            {progressiveTip ? (
              <ProgressiveBotCreateTip
                tip={progressiveTip}
                onCreate={() => createProgressiveCatalogBot(progressiveTip)}
                onDismiss={() =>
                  applyTipState(
                    dismissProgressiveTip(tipState, progressiveTip.milestone),
                  )
                }
              />
            ) : null}
          </div>
        ) : null}

        {isIdealPortrait ? (
          <IdealPartnerPortraitPanel
            prefs={portraitPrefs}
            onChange={setPortraitPrefs}
            viewerGender={viewerGender}
            withBasePath={withBasePath}
            onPersist={(next) => {
              writeIdealPartnerPortraitPrefs(next);
              setPortraitPrefs(next);
              // Persist preference tags into local PA memory shape (no match scoring).
              try {
                const ideal = portraitPrefsToIdealProfile(next);
                const raw = localStorage.getItem("someone_ideal_profile_v1");
                const prev = raw ? JSON.parse(raw) : {};
                localStorage.setItem(
                  "someone_ideal_profile_v1",
                  JSON.stringify({ ...prev, ...ideal, updatedAt: Date.now() }),
                );
              } catch {
                /* ignore */
              }
            }}
            onSeedChat={(text) => {
              void sendText(text);
            }}
          />
        ) : null}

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

        {isDiary && diaryPhase === "structured" ? (
          <DiaryComposer
            disabled={busy}
            onSubmit={(entry) => {
              const saved = appendDiaryEntry(entry);
              // Diary → alignment signal (plan influence only; never authorization).
              writePersonalAgentState(
                recordDiaryAlignment(
                  readPersonalAgentState(),
                  saved.whatHappened || formatDiaryAsMessage(saved),
                ),
              );
              setDiaryPhase("free");
              void sendText(formatDiaryAsMessage(saved));
            }}
          />
        ) : (
          <div
            className="w-full min-w-0 max-w-full shrink-0 overflow-x-hidden border-t border-[var(--border)] bg-black/25 px-3 pt-2"
            style={{
              paddingBottom: `calc(0.5rem + max(0px, env(safe-area-inset-bottom, 0px) - ${viewport.keyboardInset}px))`,
            }}
          >
            {isDiary ? (
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs text-[var(--muted-foreground)]">
                  结构化已完成 · 可以自由聊
                </p>
                <button
                  type="button"
                  className="text-xs text-[var(--accent)]"
                  disabled={busy}
                  onClick={() => setDiaryPhase("structured")}
                >
                  再写一篇
                </button>
              </div>
            ) : null}
            <div className="flex w-full min-w-0 max-w-full items-end gap-2">
              <textarea
                className="h-12 max-h-28 min-w-0 flex-1 resize-none rounded-xl border border-[var(--border)] bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-[var(--ring)]"
                placeholder={isDiary ? "继续聊聊今天…" : isIdealPortrait ? "描述偏好，或问我怎么对比…" : "说点什么…"}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onFocus={() => {
                  if (typeof window !== "undefined") window.scrollTo(0, 0);
                }}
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
                className="shrink-0 rounded-xl bg-[var(--accent)] p-3 text-[var(--accent-foreground)] disabled:opacity-45"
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
