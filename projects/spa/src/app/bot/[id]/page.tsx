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
  SPA_ARCHIVE_TOPIC_CHIPS,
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
  mergeRelationshipProfile,
  streamCompanionChat,
  type ChatMessage,
} from "@/lib/harmonix-api";
import { withBasePath } from "@/lib/base-path";
import {
  ensureDemoMatchInterest,
  markBotReplied,
  markBotSeen,
  pushBotProactive,
} from "@/lib/bot-status";
import {
  ARCHIVE_SYNC_MESSAGE,
  appendArchiveSyncMessages,
  consumeDueArchiveSyncMessages,
  depositArchiveMemory,
  idealPortraitRoundFingerprint,
  marriageChatFingerprint,
  portraitPrefsToArchiveLines,
  priorityLinesFromChat,
  scheduleArchiveDeepenNudge,
  storyLinesFromChat,
} from "@/lib/archive-sync";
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
const SPA_ARCHIVE_THREAD_KEY = "spa_archive_thread_v1";

function readSpaArchiveThread(): ChatMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SPA_ARCHIVE_THREAD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatMessage[];
    return Array.isArray(parsed) ? parsed.slice(-40) : [];
  } catch {
    return [];
  }
}

function writeSpaArchiveThread(messages: ChatMessage[]) {
  if (typeof window === "undefined") return;
  try {
    // Persist assistant sync lines (+ recent turns) so reopen shows deposits.
    const slim = messages
      .filter((m) => m.content?.trim())
      .slice(-40);
    localStorage.setItem(SPA_ARCHIVE_THREAD_KEY, JSON.stringify(slim));
  } catch {
    /* ignore */
  }
}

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
  /** diary: 随手记今天，之后也可以继续聊 */
  const [diaryPhase, setDiaryPhase] = useState<"record" | "free">("record");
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
  const messagesRef = useRef<ChatMessage[]>([]);
  const isDiary = id === "diary";
  const isArchive = id === "archive";

  useEffect(() => {
    sessionIdRef.current = sessionId;
  }, [sessionId]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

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

    setDiaryPhase("record");
    const opening = botOpening(id, p);
    if (id === "archive") {
      const due = consumeDueArchiveSyncMessages({ forceAll: true });
      const stored = readSpaArchiveThread();
      const base: ChatMessage[] = stored.length
        ? stored
        : [{ role: "assistant", content: opening }];
      const withSync = appendArchiveSyncMessages(base, due);
      // Ensure opening exists once at the head when thread was empty sync-only.
      const headOk =
        withSync[0]?.role === "assistant" && withSync[0]?.content === opening;
      const seeded: ChatMessage[] = headOk
        ? withSync
        : appendArchiveSyncMessages(
            [
              { role: "assistant", content: opening },
              ...withSync.filter((m) => m.content !== opening),
            ],
            [],
          );
      setMessages(seeded);
      writeSpaArchiveThread(seeded);
    } else {
      setMessages([{ role: "assistant", content: opening }]);
    }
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
    let transcript: ChatMessage[] = [
      ...messagesRef.current,
      { role: "user", content: trimmed },
      { role: "assistant", content: "" },
    ];
    messagesRef.current = transcript;
    setMessages(transcript);

    let assistant = "";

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
        transcript = transcript.map((m, i) =>
          i === transcript.length - 1 && m.role === "assistant"
            ? { role: "assistant", content: assistant }
            : m,
        );
        messagesRef.current = transcript;
        setMessages(transcript);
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
        transcript = transcript.map((m, i) =>
          i === transcript.length - 1
            ? {
                role: "assistant",
                content: `暂时无法回复：${result.error}`,
              }
            : m,
        );
        messagesRef.current = transcript;
        setMessages(transcript);
      }
    } else if (!assistant) {
      transcript = transcript.map((m, i) =>
        i === transcript.length - 1
          ? { role: "assistant", content: "（没有收到回复内容）" }
          : m,
      );
      messagesRef.current = transcript;
      setMessages(transcript);
    }

    const latest = transcript;
    if (id === "archive") {
      writeSpaArchiveThread(latest);
    }

    // marriage_* OCP-like rounds → write archive pillars + delayed 婚恋档案 nudge
    if (id === "marriage_priority" || id === "marriage_story") {
      const fingerprint = marriageChatFingerprint(id, latest);
      if (fingerprint) {
        if (id === "marriage_priority") {
          const lines = priorityLinesFromChat(latest);
          depositArchiveMemory({
            source: "marriage_priority",
            relationship_priorities: lines,
          });
          void mergeRelationshipProfile({ relationship_priorities: lines });
        } else {
          const lines = storyLinesFromChat(latest);
          depositArchiveMemory({
            source: "marriage_story",
            self_profile: lines,
          });
          void mergeRelationshipProfile({ self_profile: lines });
        }
        scheduleArchiveDeepenNudge({
          source: id,
          fingerprint,
          pushProactive: (input) => void pushBotProactive(input),
          onDeliver: (msg) => {
            const text = msg.trim() || ARCHIVE_SYNC_MESSAGE;
            const thread = appendArchiveSyncMessages(readSpaArchiveThread(), [
              text,
            ]);
            writeSpaArchiveThread(thread);
            void consumeDueArchiveSyncMessages({ forceAll: true });
          },
        });
      }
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
                ? diaryPhase === "record"
                  ? "随手记今天 · 开心或不开心的都可以"
                  : "记好了 · 也可以继续聊聊"
                : isArchive
                  ? "合拍 AI · 你的（找人场景之一）"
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
              const ideal = portraitPrefsToIdealProfile(next);
              const archiveLines = portraitPrefsToArchiveLines(next);
              depositArchiveMemory({
                source: "ideal_girlfriend",
                ideal_partner_profile: archiveLines,
              });
              // Persist preference tags into local PA memory shape (no match scoring).
              try {
                const raw = localStorage.getItem("someone_ideal_profile_v1");
                const prev = raw ? JSON.parse(raw) : {};
                localStorage.setItem(
                  "someone_ideal_profile_v1",
                  JSON.stringify({
                    ...prev,
                    ...ideal,
                    preference_tags: archiveLines.slice(0, 12),
                    updatedAt: Date.now(),
                  }),
                );
              } catch {
                /* ignore */
              }
              void mergeRelationshipProfile({
                ideal_partner_profile: archiveLines,
              });
              const fingerprint = idealPortraitRoundFingerprint(next);
              if (fingerprint) {
                scheduleArchiveDeepenNudge({
                  source: "ideal_girlfriend",
                  fingerprint,
                  pushProactive: (input) => void pushBotProactive(input),
                  onDeliver: (msg) => {
                    const text = msg.trim() || ARCHIVE_SYNC_MESSAGE;
                    const thread = appendArchiveSyncMessages(
                      readSpaArchiveThread(),
                      [text],
                    );
                    writeSpaArchiveThread(thread);
                    void consumeDueArchiveSyncMessages({ forceAll: true });
                  },
                });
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

        {isDiary && diaryPhase === "record" ? (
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
                  记好了 · 也可以继续聊聊
                </p>
                <button
                  type="button"
                  className="text-xs text-[var(--accent)]"
                  disabled={busy}
                  onClick={() => setDiaryPhase("record")}
                >
                  再记一笔
                </button>
              </div>
            ) : null}
            {isArchive ? (
              <div className="mb-2 flex gap-2 overflow-x-auto pb-0.5 [&::-webkit-scrollbar]:hidden">
                {SPA_ARCHIVE_TOPIC_CHIPS.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    disabled={busy}
                    onClick={() => void sendText(chip.sendText)}
                    className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] transition-colors disabled:opacity-40 ${
                      chip.kind === "topic"
                        ? "bg-[var(--accent)]/15 text-[var(--accent)] hover:bg-[var(--accent)]/25"
                        : "bg-white/[0.06] text-[var(--muted-foreground)] hover:bg-white/[0.1]"
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            ) : null}
            <div className="flex w-full min-w-0 max-w-full items-end gap-2">
              <textarea
                className="h-12 max-h-28 min-w-0 flex-1 resize-none rounded-xl border border-[var(--border)] bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-[var(--ring)]"
                placeholder={isDiary ? "想说什么都可以…" : isIdealPortrait ? "描述偏好，或问我怎么对比…" : "说点什么…"}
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
