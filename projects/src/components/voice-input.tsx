"use client";

import { Mic, MicOff, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { apiPath } from "@/lib/base-path";
import { createVad, stepVad, type VadState } from "@/lib/utterance-vad";

const COMING_SOON_MESSAGE =
  "语音输入功能即将上线，请继续使用文字输入";

interface VoiceInputProps {
  onTranscript: (text: string) => void;
  /** Live partial / interim caption while recording (Web Speech when available). */
  onInterimTranscript?: (text: string) => void;
  onStatusChange?: (status: Status) => void;
  onError?: (msg: string) => void;
  onBeforeStart?: () => void;
  onBeforeStop?: () => void;
  disabled?: boolean;
  variant?: "default" | "compact";
  forceComingSoon?: boolean;
  comingSoonMessage?: string;
  className?: string;
  /** Increment to force-stop recording (e.g.「我说完了」button). */
  finishSignal?: number;
  /** When true, start recording on mount (进入陪聊/倾听/通话默认输入态). */
  autoStart?: boolean;
  /**
   * Hands-free session. `listenToken` opens the mic; silence ends the turn.
   * The caller bumps the token again after the spoken reply.
   */
  continuous?: boolean;
  listenToken?: number;
  /** Fired when a take had no words, so the session can listen again. */
  onNoSpeech?: () => void;
  /** User started a phrase. Parent should stop assistant audio so they can talk over it. */
  onSpeechStart?: () => void;
  /** Assistant audio is playing. Barge-in then needs a louder voice than speaker echo. */
  assistantSpeaking?: boolean;
  /** Continuous sessions can hide the tap target. The mic stays open either way. */
  chrome?: boolean;
}

type Status =
  | "idle"
  | "requesting"
  | "recording"
  | "transcribing"
  | "error"
  | "coming-soon";

export type { Status };

interface BrowserSpeechRecognitionResultLike {
  isFinal: boolean;
  0: {
    transcript: string;
  };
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

const PHRASES: Record<Status, string> = {
  idle: "点击开始说话",
  requesting: "正在请求麦克风…",
  recording: "正在听你说话…",
  transcribing: "正在理解…",
  error: "出错了，点击重试",
  "coming-soon": "点击开始说话",
};

interface DuplexSession {
  processor: ScriptProcessorNode;
  gain: GainNode;
  source: MediaStreamAudioSourceNode;
  ring: Float32Array;
  write: number;
  samples: number;
  openedAt: number;
  phase: "wait" | "talk";
  speechMs: number;
  silenceMs: number;
  talkStart: number;
  noise: number;
  sampleRate: number;
}

let primedAudioContext: AudioContext | null = null;

function copyRing(
  ring: Float32Array,
  total: number,
  start: number,
  end: number,
): Float32Array {
  const available = Math.max(total - ring.length, 0);
  const from = Math.max(start, available);
  const count = Math.max(0, end - from);
  const out = new Float32Array(count);
  for (let i = 0; i < count; i++) out[i] = ring[(from + i) % ring.length];
  return out;
}

function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const write = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  write(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, samples.length * 2, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: "audio/wav" });
}

/** Call from the tap that enters a voice session so iOS will resume audio. */
export function primeMicAudio() {
  if (typeof window === "undefined") return;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return;
  if (!primedAudioContext || primedAudioContext.state === "closed") {
    primedAudioContext = new Ctor();
  }
  void primedAudioContext.resume();
}

export function VoiceInput({
  onTranscript,
  onInterimTranscript,
  onStatusChange,
  onError,
  onBeforeStart,
  onBeforeStop,
  disabled = false,
  variant = "default",
  className,
  finishSignal = 0,
  autoStart = false,
  continuous = false,
  listenToken = 0,
  onNoSpeech,
  onSpeechStart,
  assistantSpeaking = false,
  chrome = true,
}: VoiceInputProps) {
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [analyserLevel, setAnalyserLevel] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const browserRecognitionRef = useRef<BrowserSpeechRecognitionLike | null>(null);
  const browserTranscriptRef = useRef("");
  const browserTranscriptPromiseRef = useRef<Promise<string> | null>(null);
  const browserTranscriptResolveRef = useRef<((text: string) => void) | null>(null);
  const statusRef = useRef<Status>("idle");
  const stopRef = useRef<() => void>(() => {});
  const vadRef = useRef<VadState | null>(null);
  const discardStopRef = useRef(false);
  const analyserReadyRef = useRef(false);
  const continuousRef = useRef(continuous);
  const disabledRef = useRef(disabled);
  const onNoSpeechRef = useRef(onNoSpeech);
  const onSpeechStartRef = useRef(onSpeechStart);
  const assistantSpeakingRef = useRef(assistantSpeaking);
  const duplexRef = useRef<DuplexSession | null>(null);
  continuousRef.current = continuous;
  disabledRef.current = disabled;
  onNoSpeechRef.current = onNoSpeech;
  onSpeechStartRef.current = onSpeechStart;
  assistantSpeakingRef.current = assistantSpeaking;

  const setAndNotifyStatus = (s: Status) => {
    statusRef.current = s;
    setStatus(s);
    onStatusChange?.(s);
  };

  useEffect(() => {
    return () => {
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopRecognition = () => {
    if (browserRecognitionRef.current) {
      browserRecognitionRef.current.onresult = null;
      browserRecognitionRef.current.onerror = null;
      browserRecognitionRef.current.onend = null;
      browserRecognitionRef.current.abort();
      browserRecognitionRef.current = null;
    }
    resolveBrowserTranscript();
  };

  const releaseHardware = () => {
    const duplex = duplexRef.current;
    duplexRef.current = null;
    if (duplex) {
      duplex.processor.onaudioprocess = null;
      try {
        duplex.processor.disconnect();
        duplex.gain.disconnect();
        duplex.source.disconnect();
      } catch {
        /* already torn down */
      }
    }
    analyserReadyRef.current = false;
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current) {
      const ctx = audioContextRef.current;
      audioContextRef.current = null;
      if (primedAudioContext === ctx) primedAudioContext = null;
      ctx.close().catch(() => {});
    }
    mediaRecorderRef.current = null;
  };

  const cleanup = () => {
    stopRecognition();
    releaseHardware();
  };

  const resolveBrowserTranscript = () => {
    const text = browserTranscriptRef.current.trim();
    browserTranscriptResolveRef.current?.(text);
    browserTranscriptResolveRef.current = null;
    browserTranscriptPromiseRef.current = null;
  };

  const startBrowserRecognition = () => {
    if (typeof window === "undefined") return;
    const recognitionCtor = (
      window as Window & {
        SpeechRecognition?: new () => BrowserSpeechRecognitionLike;
        webkitSpeechRecognition?: new () => BrowserSpeechRecognitionLike;
      }
    ).SpeechRecognition ||
      (
        window as Window & {
          webkitSpeechRecognition?: new () => BrowserSpeechRecognitionLike;
        }
      ).webkitSpeechRecognition;

    if (!recognitionCtor) return;

    browserTranscriptRef.current = "";
    browserTranscriptPromiseRef.current = new Promise<string>((resolve) => {
      browserTranscriptResolveRef.current = resolve;
    });

    try {
      const recognition = new recognitionCtor();
      recognition.lang = "zh-CN";
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onresult = (event) => {
        const finalParts: string[] = [];
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          if (typeof result?.[0]?.transcript !== "string") continue;
          if (result.isFinal) {
            finalParts.push(result[0].transcript);
          } else {
            interim += result[0].transcript;
          }
        }
        if (finalParts.length > 0) {
          browserTranscriptRef.current = `${browserTranscriptRef.current} ${finalParts.join(" ")}`
            .trim();
        }
        const display = `${browserTranscriptRef.current} ${interim}`.trim();
        onInterimTranscript?.(display || "正在聆听…");
      };
      recognition.onerror = () => {
        resolveBrowserTranscript();
      };
      recognition.onend = () => {
        if (browserRecognitionRef.current === recognition) {
          browserRecognitionRef.current = null;
        }
        resolveBrowserTranscript();
      };
      browserRecognitionRef.current = recognition;
      recognition.start();
      onInterimTranscript?.("正在聆听…");
    } catch {
      resolveBrowserTranscript();
    }
  };

  const waitForBrowserTranscript = async () => {
    const existing = browserTranscriptRef.current.trim();
    if (existing) return existing;
    if (!browserTranscriptPromiseRef.current) return "";

    return Promise.race([
      browserTranscriptPromiseRef.current,
      new Promise<string>((resolve) => {
        window.setTimeout(() => resolve(browserTranscriptRef.current.trim()), 1200);
      }),
    ]);
  };

  const ensureAnalyser = (stream: MediaStream, ctx: AudioContext) => {
    if (analyserReadyRef.current) return;
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    const tick = () => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const sample = (data[i] - 128) / 128;
        sum += sample * sample;
      }
      const rms = Math.sqrt(sum / data.length);
      setAnalyserLevel(Math.min(1, rms * 4));
      if (continuousRef.current && vadRef.current && statusRef.current === "recording") {
        const stepped = stepVad(vadRef.current, rms, performance.now());
        vadRef.current = stepped.state;
        if (stepped.decision === "commit") {
          stopRef.current();
        } else if (stepped.decision === "restart") {
          discardStopRef.current = true;
          stopRef.current();
        }
      }
      animFrameRef.current = requestAnimationFrame(tick);
    };
    analyserReadyRef.current = true;
    tick();
  };

  const transcribeRef = useRef<(blob: Blob) => Promise<void>>(async () => {});

  const beginDuplex = (stream: MediaStream, ctx: AudioContext) => {
    if (duplexRef.current) return;
    const sampleRate = ctx.sampleRate || 48000;
    const ring = new Float32Array(sampleRate * 24);
    const source = ctx.createMediaStreamSource(stream);
    const processor = ctx.createScriptProcessor(4096, 1, 1);
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const session: DuplexSession = {
      processor,
      gain,
      source,
      ring,
      write: 0,
      samples: 0,
      openedAt: performance.now(),
      phase: "wait",
      speechMs: 0,
      silenceMs: 0,
      talkStart: 0,
      noise: 0.008,
      sampleRate,
    };
    processor.onaudioprocess = (event) => {
      const live = duplexRef.current;
      if (!live || live !== session) return;
      const input = event.inputBuffer.getChannelData(0);
      let sum = 0;
      for (let i = 0; i < input.length; i++) {
        const sample = input[i];
        live.ring[live.write] = sample;
        live.write = (live.write + 1) % live.ring.length;
        live.samples += 1;
        sum += sample * sample;
      }
      const rms = Math.sqrt(sum / Math.max(1, input.length));
      const dt = (input.length / live.sampleRate) * 1000;
      if (live.phase === "wait" && performance.now() - live.openedAt < 400) return;
      const talking = live.phase === "talk";
      if (!talking && !assistantSpeakingRef.current) {
        live.noise = live.noise * 0.98 + rms * 0.02;
      }
      const floor = Math.max(0.018, live.noise * 3);
      const loud = assistantSpeakingRef.current && !talking;
      const level = loud ? Math.max(0.06, floor * 1.8) : floor;
      const minSpeech = loud ? 420 : 260;
      const silenceEnd = 680;
      if (!talking) {
        if (rms >= level) live.speechMs += dt;
        else live.speechMs = 0;
        if (live.speechMs >= minSpeech) {
          live.phase = "talk";
          live.silenceMs = 0;
          live.talkStart = live.samples - Math.floor((live.speechMs / 1000) * live.sampleRate);
          onSpeechStartRef.current?.();
        }
        return;
      }
      if (rms >= floor) live.silenceMs = 0;
      else live.silenceMs += dt;
      const elapsed = ((live.samples - live.talkStart) / live.sampleRate) * 1000;
      if (live.silenceMs < silenceEnd && elapsed < 22000) return;
      const end = live.samples - Math.floor((Math.max(0, live.silenceMs - 120) / 1000) * live.sampleRate);
      const preroll = Math.floor(0.24 * live.sampleRate);
      const audio = copyRing(live.ring, live.samples, live.talkStart - preroll, end);
      live.phase = "wait";
      live.speechMs = 0;
      live.silenceMs = 0;
      if (audio.length < live.sampleRate * 0.2) return;
      void transcribeRef.current(encodeWav(audio, live.sampleRate));
    };
    source.connect(processor);
    processor.connect(gain);
    gain.connect(ctx.destination);
    duplexRef.current = session;
    setAndNotifyStatus("recording");
  };

  const start = async () => {
    if (disabledRef.current) return;
    if (duplexRef.current) return;
    if (statusRef.current === "requesting" || statusRef.current === "recording") return;
    try {
      onBeforeStart?.();
    } catch {
      /* ignore */
    }
    setErrorMsg(null);
    setAndNotifyStatus("requesting");
    try {
      let stream = streamRef.current;
      const liveTrack = stream?.getAudioTracks().some((t) => t.readyState === "live");
      if (!stream || !liveTrack) {
        if (animFrameRef.current) {
          cancelAnimationFrame(animFrameRef.current);
          animFrameRef.current = null;
        }
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        streamRef.current = stream;
        analyserReadyRef.current = false;
      }
      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      let ctx = audioContextRef.current ?? primedAudioContext;
      if (!ctx || ctx.state === "closed") {
        ctx = new AudioContextCtor();
        primedAudioContext = ctx;
      }
      audioContextRef.current = ctx;
      if (ctx.state === "suspended") await ctx.resume();
      if (continuousRef.current && typeof ctx.createScriptProcessor === "function") {
        beginDuplex(stream, ctx);
        return;
      }
      ensureAnalyser(stream, ctx);
      chunksRef.current = [];
      startBrowserRecognition();
      const recorder = new MediaRecorder(stream, {
        mimeType: pickMimeType(),
      });
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        const discard = discardStopRef.current;
        discardStopRef.current = false;
        stopRecognition();
        mediaRecorderRef.current = null;
        if (!continuousRef.current) releaseHardware();
        if (discard) {
          setAndNotifyStatus("idle");
          if (continuousRef.current && !disabledRef.current) {
            void startRef.current();
          }
          return;
        }
        await transcribe(blob);
      };
      recorder.start();
      vadRef.current = continuousRef.current ? createVad(performance.now()) : null;
      setAndNotifyStatus("recording");
    } catch (err) {
      cleanup();
      const msg =
        err instanceof Error
          ? err.name === "NotAllowedError"
            ? "未授权使用麦克风"
            : err.message
          : "无法访问麦克风";
      setErrorMsg(msg);
      setAndNotifyStatus("error");
      onError?.(msg);
    }
  };

  const stop = () => {
    try {
      onBeforeStop?.();
    } catch {
      /* ignore */
    }
    browserRecognitionRef.current?.stop();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
      setAndNotifyStatus("transcribing");
    } else {
      discardStopRef.current = false;
    }
  };
  stopRef.current = stop;

  useEffect(() => {
    if (!finishSignal) return;
    if (statusRef.current === "recording") {
      stopRef.current();
    }
  }, [finishSignal]);

  const startRef = useRef<() => Promise<void>>(async () => {});
  startRef.current = start;

  useEffect(() => {
    if (!autoStart || disabled) return;
    if (statusRef.current !== "idle" && statusRef.current !== "error") return;
    void startRef.current();
    // Prefer callers pass autoStart={false}; mic should start only on explicit tap.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  useEffect(() => {
    if (!continuous || !listenToken || disabled) return;
    const timer = window.setTimeout(() => {
      if (disabledRef.current) return;
      if (
        statusRef.current === "recording" ||
        statusRef.current === "requesting" ||
        statusRef.current === "transcribing"
      ) {
        return;
      }
      void startRef.current();
    }, 400);
    return () => window.clearTimeout(timer);
  }, [continuous, listenToken, disabled]);

  const transcribe = async (blob: Blob) => {
    try {
      const base64 = await blobToBase64(blob);
      const format = inferDoubaoFormat(blob.type || "");
      const res = await fetch(apiPath("/api/asr"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ base64Data: base64, format }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        text?: string;
        error?: string;
      };
      if (!res.ok) {
        const isSilent =
          res.status === 401 ||
          res.status === 403 ||
          res.status === 404 ||
          res.status === 501 ||
          res.status === 503 ||
          (typeof data.error === "string" &&
            (data.error.includes("即将上线") ||
              data.error.includes("未授权") ||
              data.error.includes("权限")));
        const browserText = await waitForBrowserTranscript();
        if (browserText) {
          setAndNotifyStatus(duplexRef.current ? "recording" : "idle");
          onTranscript(browserText);
          return;
        }
        setErrorMsg(null);
        setAndNotifyStatus(duplexRef.current ? "recording" : "idle");
        if (continuousRef.current && isSilent) onNoSpeechRef.current?.();
        // Only surface true network / server-fault errors (e.g. timeouts > 500).
        // Everything that can be "ASR not ready / not logged in" is silent.
        if (!isSilent) {
          const message =
            typeof data.error === "string" && data.error
              ? data.error
              : "语音识别失败，请重试或改用文字输入";
          onError?.(message);
        }
        return;
      }
      const text = (data.text ?? "").trim();
      const browserText = text ? "" : await waitForBrowserTranscript();
      const spoken = text || browserText;
      setAndNotifyStatus(duplexRef.current ? "recording" : "idle");
      if (spoken) onTranscript(spoken);
      else if (continuousRef.current) onNoSpeechRef.current?.();
    } catch (err) {
      const browserText = await waitForBrowserTranscript();
      if (browserText) {
        setAndNotifyStatus(duplexRef.current ? "recording" : "idle");
        onTranscript(browserText);
        return;
      }
      const isSilent =
        err instanceof DOMException &&
        (err.name === "NotAllowedError" || err.name === "NotFoundError");
      const msg = err instanceof Error
        ? err.message
        : "语音识别失败，请重试或改用文字输入";
      setErrorMsg(null);
      setAndNotifyStatus(duplexRef.current ? "recording" : "idle");
      if (!isSilent) onError?.(msg);
    }
  };
  transcribeRef.current = transcribe;

  const onPress = () => {
    if (status === "recording") {
      stop();
    } else {
      try {
        onBeforeStart?.();
      } catch {
        /* ignore */
      }
      start();
    }
  };

  return (
    <div
      className={cn(
        "flex flex-col items-center",
        variant === "compact" ? "gap-0" : "gap-5",
        className,
      )}
    >
      {continuous && !chrome ? (
        errorMsg ? <p className="text-center text-sm text-destructive">{errorMsg}</p> : null
      ) : (
      <>
      {/* 波形 / 按钮 */}
      <div
        className={cn(
          "relative flex items-center justify-center",
          variant === "compact" ? "h-10 w-10" : "h-36",
        )}
      >
        {status === "recording" && (
          <div className="absolute inset-0 flex items-center justify-center gap-1.5">
            {Array.from({ length: 18 }).map((_, i) => {
              const factor = 0.4 + Math.sin(i * 0.5) * 0.3;
              return (
                <div
                  key={i}
                  className="hp-wave-bar w-1 rounded-full bg-primary/80"
                  style={{
                    height: `${Math.max(20, analyserLevel * 100 * factor * 2 + 24)}px`,
                    animationDelay: `${i * 50}ms`,
                  }}
                />
              );
            })}
          </div>
        )}
        <button
          type="button"
          onClick={onPress}
          disabled={
            disabled ||
            status === "requesting" ||
            status === "transcribing"
          }
          className={cn(
            "relative z-10 flex items-center justify-center rounded-full transition-all duration-300",
            variant === "compact" ? "h-10 w-10" : "h-24 w-24",
            status === "recording"
              ? "bg-primary text-primary-foreground hp-pulse-soft"
              : status === "transcribing" || status === "requesting"
                ? "bg-muted text-muted-foreground"
                : status === "error"
                  ? "bg-destructive/20 text-destructive"
                  : "bg-primary/15 text-primary hover:bg-primary/25"
          )}
          aria-label={
            continuous
              ? status === "recording"
                ? "正在听"
                : status === "transcribing" || status === "requesting"
                  ? "正在理解"
                  : "麦克风"
              : PHRASES[status]
          }
          title={continuous ? undefined : PHRASES[status]}
        >
          {status === "transcribing" || status === "requesting" ? (
            <Loader2 className="h-8 w-8 animate-spin" />
          ) : status === "recording" ? (
            <MicOff className="h-8 w-8" />
          ) : (
            <Mic className="h-8 w-8" />
          )}
        </button>
      </div>
      {variant !== "compact" && !continuous ? (
        <div className="text-center">
          <p className="text-sm text-muted-foreground">
            {errorMsg ?? PHRASES[status]}
          </p>
        </div>
      ) : errorMsg ? (
        <p className="text-center text-sm text-destructive">{errorMsg}</p>
      ) : null}
      </>
      )}
    </div>
  );
}

function pickMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "audio/webm;codecs=opus";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/ogg;codecs=opus",
    "audio/mp4;codecs=mp4a.40.2",
    "audio/mp4;codecs=aac",
    "audio/mp4",
    "audio/mpeg",
    "audio/webm",
    "audio/ogg",
  ];
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c)) return c;
    } catch {
      // ignore unsupported query
    }
  }
  return "audio/webm";
}

function inferDoubaoFormat(mimeType: string): "wav" | "mp3" | "m4a" | "ogg_opus" {
  const t = mimeType.toLowerCase();
  if (t.includes("mpeg") || t.includes("mp3")) return "mp3";
  if (t.includes("aac") || t.includes("mp4") || t.includes("m4a")) return "m4a";
  if (t.includes("opus")) return "ogg_opus";
  if (t.includes("ogg") || t.includes("webm")) return "ogg_opus";
  if (t.includes("wav") || t.includes("wave")) return "wav";
  return "ogg_opus";
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("FileReader 返回非字符串"));
        return;
      }
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error("读取失败"));
    reader.readAsDataURL(blob);
  });
}
