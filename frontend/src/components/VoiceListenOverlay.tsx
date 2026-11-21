import { useCallback, useEffect, useRef, useState } from "react";
import { API_BASE_URL, ApiError } from "../api/client";
import {
  finalizeVoiceSession,
  openVoiceSession,
  streamVoiceTextTurn,
  type VoiceMode,
} from "../api/voice";
import { useAppStore } from "../store/app";
import { useToastStore } from "../store/toast";
import { startWavSession, type WavSession } from "../utils/wavRecorder";
import { ARCHIVE_ALL_TOPICS, ARCHIVE_TOPIC_LABELS } from "../utils/aiTab";

type OverlayMsg = { id: number; from: "ai" | "user"; text: string; streaming?: boolean };

type Props = {
  mode: VoiceMode;
  title: string;
  onClose: () => void;
};

interface BrowserSpeechRecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}

interface BrowserSpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<BrowserSpeechRecognitionResultLike>;
}

interface BrowserSpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: BrowserSpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function firstNewlyCovered(prev: string[], next: string[]): string | null {
  const oldSet = new Set(prev);
  for (const key of ARCHIVE_ALL_TOPICS) {
    if (next.includes(key) && !oldSet.has(key)) return key;
  }
  return null;
}

/**
 * Web voice surface approximating iOS VoiceChatView for:
 * - onboarding (倾听模式): continuous listen; 「我说完了」 ends utterance, keeps session
 * - listening_record: same continuous pattern
 * - companion: push-to-talk mic + send
 *
 * Uses /voice/session/open + ASR + /voice/text-turn (not Doubao realtime WS).
 * Live caption: Web Speech API interim results when available; else 「正在聆听…」 until file ASR.
 */
export function VoiceListenOverlay({ mode, title, onClose }: Props) {
  const pushToast = useToastStore((s) => s.push);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<OverlayMsg[]>([]);
  const [status, setStatus] = useState<"boot" | "listening" | "transcribing" | "thinking" | "idle" | "error">(
    "boot",
  );
  const [statusHint, setStatusHint] = useState("正在连接…");
  const [liveCaption, setLiveCaption] = useState("");
  const [hasInterimEngine, setHasInterimEngine] = useState(false);
  const [coverageTip, setCoverageTip] = useState<string | null>(null);
  const coveredRef = useRef<string[]>([]);
  const skipCoverageTipRef = useRef(true);
  const coverageTipTimerRef = useRef<number | null>(null);
  const wavRef = useRef<WavSession | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const speechRef = useRef<BrowserSpeechRecognitionLike | null>(null);
  const speechFinalsRef = useRef("");
  const captionActiveRef = useRef(false);
  const voiceBubbleIdRef = useRef<number | null>(null);
  const continuous = mode === "onboarding" || mode === "listening_record";
  const roomRef = useRef(false);
  const vadRef = useRef({
    opened: 0,
    phase: "wait" as "wait" | "talk",
    speech: 0,
    silence: 0,
    noise: 0.008,
    busy: false,
  });
  const commitRef = useRef<() => void>(() => {});

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, status, liveCaption]);

  const upsertVoiceBubble = useCallback((text: string, streaming = true) => {
    const show = (text || "").trim() || "正在聆听…";
    setMessages((prev) => {
      const id = voiceBubbleIdRef.current;
      if (id != null) {
        const idx = prev.findIndex((m) => m.id === id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], text: show, streaming };
          return next;
        }
      }
      const newId = Date.now();
      voiceBubbleIdRef.current = newId;
      return [...prev, { id: newId, from: "user", text: show, streaming }];
    });
  }, []);

  const dropEmptyVoiceBubble = useCallback(() => {
    const id = voiceBubbleIdRef.current;
    if (id == null) return;
    setMessages((prev) => {
      const idx = prev.findIndex((m) => m.id === id);
      if (idx < 0) return prev;
      const cur = prev[idx];
      if (
        cur.from === "user" &&
        cur.streaming &&
        (!cur.text.trim() || cur.text === "正在聆听…")
      ) {
        voiceBubbleIdRef.current = null;
        return prev.filter((_, i) => i !== idx);
      }
      return prev;
    });
  }, []);

  const stopLiveCaption = useCallback(() => {
    captionActiveRef.current = false;
    const rec = speechRef.current;
    speechRef.current = null;
    if (!rec) return;
    try {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      rec.stop();
    } catch {
      try {
        rec.abort();
      } catch {
        /* ignore */
      }
    }
  }, []);

  const startLiveCaption = useCallback(() => {
    stopLiveCaption();
    speechFinalsRef.current = "";
    captionActiveRef.current = true;
    setLiveCaption("正在聆听…");
    upsertVoiceBubble("正在聆听…", true);
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setHasInterimEngine(false);
      return;
    }
    setHasInterimEngine(true);
    try {
      const recognition = new Ctor();
      recognition.lang = "zh-CN";
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onresult = (event) => {
        if (!captionActiveRef.current) return;
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const piece = result?.[0]?.transcript;
          if (typeof piece !== "string") continue;
          if (result.isFinal) {
            speechFinalsRef.current = `${speechFinalsRef.current} ${piece}`.trim();
          } else {
            interim += piece;
          }
        }
        const display = `${speechFinalsRef.current} ${interim}`.trim();
        const show = display || "正在聆听…";
        setLiveCaption(show);
        upsertVoiceBubble(show, true);
      };
      recognition.onerror = () => {
        /* keep finals; file ASR remains primary */
      };
      recognition.onend = () => {
        if (!captionActiveRef.current) return;
        // Chrome often ends mid-utterance; restart while still listening
        try {
          recognition.start();
          speechRef.current = recognition;
        } catch {
          speechRef.current = null;
        }
      };
      speechRef.current = recognition;
      recognition.start();
    } catch {
      speechRef.current = null;
      setHasInterimEngine(false);
    }
  }, [stopLiveCaption, upsertVoiceBubble]);

  const startListening = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      roomRef.current = true;
      vadRef.current = { opened: performance.now(), phase: "wait", speech: 0, silence: 0, noise: 0.008, busy: false };
      wavRef.current = await startWavSession(stream, (samples, sampleRate) => {
        if (!roomRef.current || vadRef.current.busy) return;
        let sum = 0;
        for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
        const rms = Math.sqrt(sum / Math.max(1, samples.length));
        const dt = (samples.length / sampleRate) * 1000;
        const vad = vadRef.current;
        if (vad.phase === "wait" && performance.now() - vad.opened < 400) return;
        const talking = vad.phase === "talk";
        if (!talking) vad.noise = vad.noise * 0.98 + rms * 0.02;
        const floor = Math.max(0.018, vad.noise * 3);
        if (!talking) {
          if (rms >= floor) vad.speech += dt;
          else vad.speech = 0;
          if (vad.speech >= 260) {
            vad.phase = "talk";
            vad.silence = 0;
          }
          return;
        }
        if (rms >= floor) vad.silence = 0;
        else vad.silence += dt;
        if (vad.silence >= 680) {
          vad.phase = "wait";
          vad.speech = 0;
          vad.silence = 0;
          vad.busy = true;
          commitRef.current();
        }
      });
      setStatus("listening");
      setStatusHint("正在听");
      startLiveCaption();
    } catch {
      setStatus("error");
      setStatusHint("无法打开麦克风，请检查权限");
      setLiveCaption("");
      dropEmptyVoiceBubble();
      pushToast("error", "无法打开麦克风");
    }
  }, [continuous, pushToast, startLiveCaption, dropEmptyVoiceBubble]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const opened = await openVoiceSession(mode);
        if (cancelled) return;
        setSessionId(opened.session_id);
        const opening = opened.conversation_context?.opening_message?.trim();
        const seededCovered = opened.conversation_context?.covered_topics ?? [];
        skipCoverageTipRef.current = true;
        coveredRef.current = seededCovered;
        if (opening) {
          setMessages([{ id: Date.now(), from: "ai", text: opening }]);
        } else if (mode === "companion") {
          setMessages([{ id: Date.now(), from: "ai", text: "我在。想先听听你最近在感情或关系里，哪一件事最牵动情绪？" }]);
        } else if (mode === "onboarding") {
          setMessages([{ id: Date.now(), from: "ai", text: "你好，我们开始建立你的档案吧" }]);
        } else {
          setMessages([{ id: Date.now(), from: "ai", text: "我在听。停一下我就接。" }]);
        }
        // 不默认开麦：仅用户点麦克风才开始聆听。
        setStatus("idle");
        setStatusHint("点麦克风开始");
      } catch (err) {
        if (cancelled) return;
        setStatus("error");
        setStatusHint(err instanceof Error ? err.message : "语音会话启动失败");
        pushToast("error", "语音会话启动失败");
      }
    })();
    return () => {
      cancelled = true;
      abortRef.current?.abort();
      stopLiveCaption();
      void wavRef.current?.stop().catch(() => undefined);
      wavRef.current = null;
    };
  }, [mode, continuous, pushToast, stopLiveCaption]);

  async function transcribe(blob: Blob): Promise<string> {
    const token = useAppStore.getState().token;
    if (!token) throw new ApiError(401, { message: "请先登录" }, "unauthorized");
    const form = new FormData();
    form.append("file", blob, "audio.wav");
    form.append("format", "wav");
    const resp = await fetch(`${API_BASE_URL}/ai/speech-to-text`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    if (!resp.ok) {
      throw new ApiError(resp.status, { message: "语音识别失败" }, await resp.text());
    }
    const data = (await resp.json()) as { text?: string; result?: { text?: string } };
    return (data.result?.text || data.text || "").trim();
  }

  async function finishUtteranceAndReply() {
    if (!sessionId || status === "boot") return;
    const session = wavRef.current;
    if (!session && continuous) return;

    const captionSnapshot = liveCaption.trim();
    const speechFallback = speechFinalsRef.current.trim();
    stopLiveCaption();
    setStatus("transcribing");
    setStatusHint("正在识别…");
    if (captionSnapshot && captionSnapshot !== "正在聆听…") {
      setLiveCaption(captionSnapshot);
      upsertVoiceBubble(captionSnapshot, true);
    } else {
      setLiveCaption("正在识别…");
      upsertVoiceBubble("正在识别…", true);
    }

    try {
      let text = "";
      if (session) {
        const keepOpen = roomRef.current;
        const blob = keepOpen ? session.cutWav() : await session.stop();
        if (!keepOpen) wavRef.current = null;
        text = await transcribe(blob);
      }
      if (!text && speechFallback) text = speechFallback;
    if (!text) {
        pushToast("error", "没有听清，请再说一次");
        setLiveCaption("");
        dropEmptyVoiceBubble();
        setStatus("idle");
        setStatusHint("点麦克风开始");
        vadRef.current.busy = false;
        return;
      }

      const bubbleId = voiceBubbleIdRef.current;
      voiceBubbleIdRef.current = null;
      const userId = bubbleId ?? Date.now();
      const aiId = userId + 1;
      setMessages((prev) => {
        const withoutEmpty = prev.filter(
          (m) =>
            !(
              m.from === "user" &&
              m.streaming &&
              (!m.text.trim() || m.text === "正在聆听…") &&
              m.id !== userId
            ),
        );
        const idx = withoutEmpty.findIndex((m) => m.id === userId);
        if (idx >= 0) {
          const next = [...withoutEmpty];
          next[idx] = { id: userId, from: "user", text, streaming: false };
          return [...next, { id: aiId, from: "ai", text: "", streaming: true }];
        }
        return [
          ...withoutEmpty,
          { id: userId, from: "user", text },
          { id: aiId, from: "ai", text: "", streaming: true },
        ];
      });
      setLiveCaption("");
      setStatus("listening");
      setStatusHint("正在听");
      vadRef.current.busy = false;
      vadRef.current.phase = "wait";
      vadRef.current.opened = performance.now();

      abortRef.current?.abort();
      abortRef.current = streamVoiceTextTurn(
        sessionId,
        text,
        (chunk) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === aiId ? { ...m, text: m.text + chunk } : m)),
          );
        },
        async () => {
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== aiId) return m;
              const text = m.text.trim();
              return {
                ...m,
                streaming: false,
                text: text || "我听到了。你愿意的话，可以再多说一点。",
              };
            }),
          );
          setStatus(roomRef.current ? "listening" : "idle");
          setStatusHint(roomRef.current ? "正在听" : "点麦克风开始");
          vadRef.current.busy = false;
          vadRef.current.opened = performance.now();
        },
        async (errMsg) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === aiId ? { ...m, text: errMsg || "回复失败", streaming: false } : m,
            ),
          );
          pushToast("error", errMsg);
          setStatus(roomRef.current ? "listening" : "idle");
          setStatusHint(roomRef.current ? "正在听" : "点麦克风开始");
          vadRef.current.busy = false;
        },
        (meta) => {
          const next = meta.covered_topics ?? [];
          if (!next.length) return;
          if (!skipCoverageTipRef.current) {
            const newly = firstNewlyCovered(coveredRef.current, next);
            if (newly) {
              const label = ARCHIVE_TOPIC_LABELS[newly] ?? newly;
              setCoverageTip(`对你的「${label}」了解增加了`);
              if (coverageTipTimerRef.current != null) {
                window.clearTimeout(coverageTipTimerRef.current);
              }
              coverageTipTimerRef.current = window.setTimeout(() => {
                setCoverageTip(null);
                coverageTipTimerRef.current = null;
              }, 2600);
            }
          }
          skipCoverageTipRef.current = false;
          coveredRef.current = next;
        },
      );
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "语音处理失败");
      setLiveCaption("");
      setStatus(roomRef.current ? "listening" : "idle");
      setStatusHint(roomRef.current ? "正在听" : "点麦克风开始");
      vadRef.current.busy = false;
    }
  }

  commitRef.current = () => {
    void finishUtteranceAndReply();
  };

  async function endRoom() {
    roomRef.current = false;
    vadRef.current.busy = false;
    stopLiveCaption();
    try {
      await wavRef.current?.stop();
    } catch {
      /* ignore */
    }
    wavRef.current = null;
    setStatus("idle");
    setStatusHint("点麦克风开始");
  }

  async function toggleCompanionMic() {
    if (roomRef.current) {
      await endRoom();
      return;
    }
    if (status === "idle" || status === "error" || status === "listening") {
      await startListening();
    }
  }

  async function handleClose() {
    roomRef.current = false;
    abortRef.current?.abort();
    stopLiveCaption();
    try {
      await wavRef.current?.stop();
    } catch {
      /* ignore */
    }
    wavRef.current = null;
    if (sessionId) {
      try {
        await finalizeVoiceSession(sessionId);
      } catch {
        /* best effort */
      }
    }
    onClose();
  }

  return (
    <div className="absolute inset-0 z-40 flex flex-col" style={{ background: "#0F172A" }}>
      <div className="flex items-center justify-between px-4 py-3">
        <button
          type="button"
          onClick={() => void handleClose()}
          className="text-sm text-slate-300 px-3 py-1.5 rounded-full bg-white/10"
        >
          关闭
        </button>
        <div className="text-center">
          <p className="text-sm font-semibold text-white">{title}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">{statusHint}</p>
        </div>
        <div className="w-14" />
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex ${m.from === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className="max-w-[80%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed"
              style={
                m.from === "user"
                  ? { background: "#C4786B", color: "white" }
                  : { background: "rgba(255,255,255,0.08)", color: "#E2E8F0" }
              }
            >
              {m.text || (m.streaming ? (m.from === "user" ? "正在聆听…" : "…") : "")}
            </div>
          </div>
        ))}
      </div>

      {!hasInterimEngine && status === "listening" && (
        <div className="px-4 pb-2">
          <p className="text-[10px] text-slate-500 text-center">
            当前浏览器不支持实时字幕，说完后会显示识别结果
          </p>
        </div>
      )}

      {coverageTip && (
        <div className="px-4 pb-2">
          <div
            className="rounded-2xl px-4 py-3 text-sm font-semibold text-white"
            style={{
              background: "rgba(196,120,107,0.92)",
            }}
          >
            ✧ {coverageTip}
          </div>
        </div>
      )}

      <div className="px-5 pb-8 pt-4 flex flex-col items-center gap-4">
        {continuous ? (
          <button
            type="button"
            disabled={status === "boot"}
            onClick={() => {
              if (roomRef.current) {
                void endRoom();
                return;
              }
              void startListening();
            }}
            className="w-20 h-20 rounded-full flex items-center justify-center text-white text-2xl disabled:opacity-40"
            style={{
              background:
                status === "listening"
                  ? "radial-gradient(circle, #C4786B 0%, #8B3A3A 100%)"
                  : "rgba(255,255,255,0.15)",
              animation: status === "listening" ? "pulseOrb 1.4s ease-in-out infinite" : undefined,
            }}
            aria-label={status === "listening" ? "结束语音" : "麦克风"}
          >
            🎙
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void toggleCompanionMic()}
            disabled={status === "boot" || status === "transcribing" || status === "thinking"}
            className="w-20 h-20 rounded-full flex items-center justify-center text-white text-2xl disabled:opacity-40"
            style={{
              background:
                status === "listening"
                  ? "linear-gradient(135deg, #C4786B, #8B3A3A)"
                  : "rgba(255,255,255,0.15)",
            }}
            aria-label="麦克风"
          >
            🎙
          </button>
        )}
      </div>

      <style>{`
        @keyframes pulseOrb {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.08); opacity: 0.85; }
        }
      `}</style>
    </div>
  );
}
