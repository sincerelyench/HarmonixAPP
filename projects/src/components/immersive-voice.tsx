"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { AIAura } from "@/components/aura";
import { apiPath } from "@/lib/base-path";
import { encodeWav, mergeFloat32 } from "@/lib/wav-encode";

interface ImmersiveVoiceProps {
  open: boolean;
  onClose: () => void;
  /** Commit one user utterance. Resolves after the assistant reply (including TTS). */
  onUtterance: (text: string) => Promise<void>;
  /** User started speaking while the assistant is still talking. */
  onBargeIn: () => void;
  assistantText: string;
  progress: number;
  progressLabel: string;
  /** chat: pause then reply and ask. listen: keep hearing, reply only after「我说完了」. */
  interaction?: "chat" | "listen";
  showProgress?: boolean;
}

type Phase = "listening" | "responding" | "error";

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

const SPEECH_RMS = 0.02;
const MIN_SPEECH_MS = 280;
const SILENCE_MS = 1000;
const MAX_UTTERANCE_MS = 18000;
const BARGE_ARM_MS = 500;

/**
 * Full-screen continuous conversation.
 * Mic stays in the session: listen → reply → listen, and a louder stretch of
 * speech during the reply interrupts (duplex). Not the text composer.
 * Transport is WAV ASR + the existing chat/TTS loop — not a Doubao realtime socket.
 */
export function ImmersiveVoice({
  open,
  onClose,
  onUtterance,
  onBargeIn,
  assistantText,
  progress,
  progressLabel,
  interaction = "chat",
  showProgress = true,
}: ImmersiveVoiceProps) {
  const [phase, setPhase] = useState<Phase>("listening");
  const [userCaption, setUserCaption] = useState("");
  const [error, setError] = useState("");
  const onUtteranceRef = useRef(onUtterance);
  const onBargeInRef = useRef(onBargeIn);
  const finishListenRef = useRef<(() => void) | null>(null);
  const interactionRef = useRef(interaction);
  onUtteranceRef.current = onUtterance;
  onBargeInRef.current = onBargeIn;
  interactionRef.current = interaction;

  useEffect(() => {
    if (!open) return;
    let alive = true;
    let gen = 0;
    let mode: "listen" | "respond" = "listen";
    let committing = false;
    let speechStartedAt = 0;
    let lastVoiceAt = 0;
    let utteranceStartedAt = Date.now();
    let transcript = "";
    let interim = "";
    let sampleRate = 16000;
    let baselineSum = 0;
    let baselineN = 0;
    let bargeHits = 0;
    let respondStartedAt = 0;
    const chunks: Float32Array[] = [];
    let recognition: SpeechRecognitionLike | null = null;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let processor: ScriptProcessorNode | null = null;

    const paintCaption = (text: string) => {
      if (!alive) return;
      setUserCaption(text.trim());
    };

    const stopRecognition = () => {
      const current = recognition;
      recognition = null;
      if (!current) return;
      current.onresult = null;
      current.onerror = null;
      current.onend = null;
      try {
        current.abort();
      } catch {
        /* ignore */
      }
    };

    const startRecognition = () => {
      stopRecognition();
      const ctor = (
        window as Window & {
          SpeechRecognition?: new () => SpeechRecognitionLike;
          webkitSpeechRecognition?: new () => SpeechRecognitionLike;
        }
      ).SpeechRecognition ||
        (window as Window & { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
          .webkitSpeechRecognition;
      if (!ctor) return;
      try {
        const next = new ctor();
        next.lang = "zh-CN";
        next.continuous = true;
        next.interimResults = true;
        next.onresult = (event) => {
          if (mode !== "listen") return;
          const finals: string[] = [];
          let partial = "";
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const result = event.results[i];
            const text = result?.[0]?.transcript;
            if (typeof text !== "string") continue;
            if (result.isFinal) finals.push(text);
            else partial += text;
          }
          if (finals.length > 0) {
            transcript = `${transcript} ${finals.join(" ")}`.trim();
          }
          interim = partial;
          const show = `${transcript} ${interim}`.trim();
          if (show) paintCaption(show);
        };
        next.onerror = () => {
          /* WAV ASR still commits the utterance */
        };
        next.onend = () => {
          if (!alive || recognition !== next || mode !== "listen") return;
          try {
            next.start();
          } catch {
            /* already running */
          }
        };
        recognition = next;
        next.start();
      } catch {
        recognition = null;
      }
    };

    const resetUtterance = () => {
      chunks.length = 0;
      transcript = "";
      interim = "";
      speechStartedAt = 0;
      lastVoiceAt = 0;
      utteranceStartedAt = Date.now();
    };

    const beginListen = () => {
      if (!alive) return;
      mode = "listen";
      committing = false;
      bargeHits = 0;
      baselineSum = 0;
      baselineN = 0;
      resetUtterance();
      startRecognition();
      setPhase("listening");
      setUserCaption("");
      setError("");
    };

    const bargeIn = () => {
      if (!alive || mode !== "respond") return;
      gen += 1;
      onBargeInRef.current();
      beginListen();
    };

    const commit = async (text: string) => {
      const my = ++gen;
      mode = "respond";
      committing = true;
      stopRecognition();
      respondStartedAt = Date.now();
      baselineSum = 0;
      baselineN = 0;
      bargeHits = 0;
      setPhase("responding");
      setUserCaption(text);
      try {
        await onUtteranceRef.current(text);
      } catch {
        if (alive && my === gen) setError("这句没送出去，可以再说一次");
      } finally {
        if (!alive || my !== gen) return;
        beginListen();
      }
    };

    finishListenRef.current = () => {
      void finalize();
    };

    const finalize = async () => {
      if (!alive || mode !== "listen" || committing) return;
      committing = true;
      mode = "respond";
      respondStartedAt = 0;
      stopRecognition();
      const spoken = `${transcript} ${interim}`.replace(/\s+/g, "").trim()
        ? `${transcript} ${interim}`.trim()
        : "";
      const pcm = mergeFloat32(chunks);
      let text = spoken;
      if (!text && pcm.length > sampleRate * 0.35) {
        setPhase("responding");
        try {
          text = await transcribeWav(pcm, sampleRate);
        } catch {
          text = "";
        }
      }
      if (!alive) return;
      if (!text.trim()) {
        beginListen();
        return;
      }
      await commit(text.trim());
    };

    const onAudio = (input: Float32Array) => {
      let sum = 0;
      for (let i = 0; i < input.length; i++) {
        const s = input[i] ?? 0;
        sum += s * s;
      }
      const rms = Math.sqrt(sum / Math.max(1, input.length));
      const now = Date.now();

      if (mode === "respond") {
        if (!respondStartedAt || now - respondStartedAt < BARGE_ARM_MS) {
          baselineSum += rms;
          baselineN += 1;
          return;
        }
        const avg = baselineN > 0 ? baselineSum / baselineN : 0.02;
        if (rms > Math.max(0.12, avg * 3.5)) bargeHits += 1;
        else bargeHits = 0;
        if (bargeHits >= 3) bargeIn();
        return;
      }

      if (chunks.length > 220) chunks.shift();
      chunks.push(new Float32Array(input));
      if (rms > SPEECH_RMS) {
        if (!speechStartedAt) speechStartedAt = now;
        lastVoiceAt = now;
        if (!transcript && !interim) paintCaption("正在聆听…");
      }
      if (interactionRef.current === "listen") return;
      const spokeLongEnough = speechStartedAt > 0 && now - speechStartedAt > MIN_SPEECH_MS;
      const paused = lastVoiceAt > 0 && now - lastVoiceAt > SILENCE_MS;
      const tooLong = speechStartedAt > 0 && now - utteranceStartedAt > MAX_UTTERANCE_MS;
      if ((spokeLongEnough && paused) || tooLong) {
        void finalize();
      }
    };

    const boot = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1,
          },
        });
        if (!alive) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) throw new Error("无法打开麦克风");
        ctx = new Ctx();
        sampleRate = ctx.sampleRate || 16000;
        if (ctx.state === "suspended") {
          try {
            await ctx.resume();
          } catch {
            /* ignore */
          }
        }
        const source = ctx.createMediaStreamSource(stream);
        processor = ctx.createScriptProcessor(4096, 1, 1);
        const mute = ctx.createGain();
        mute.gain.value = 0;
        processor.onaudioprocess = (event) => {
          onAudio(event.inputBuffer.getChannelData(0));
        };
        source.connect(processor);
        processor.connect(mute);
        mute.connect(ctx.destination);
        beginListen();
      } catch (err) {
        if (!alive) return;
        const denied = err instanceof DOMException && err.name === "NotAllowedError";
        setPhase("error");
        setError(denied ? "未授权使用麦克风" : "无法打开麦克风，可以改用文字");
      }
    };

    void boot();

    return () => {
      alive = false;
      gen += 1;
      stopRecognition();
      try {
        processor?.disconnect();
      } catch {
        /* ignore */
      }
      stream?.getTracks().forEach((t) => t.stop());
      if (ctx) {
        void ctx.close().catch(() => {});
      }
      finishListenRef.current = null;
    };
  }, [open]);

  if (!open) return null;

  const listeningQuietly = interaction === "listen";
  const status =
    phase === "error"
      ? error || "语音暂时不可用"
      : phase === "responding"
        ? listeningQuietly
          ? "我听完了，先回应你"
          : "回应中，开口就能打断"
        : listeningQuietly
          ? "倾听中，我先不打断"
          : "陪聊中，停一下我会接话，也会问你";

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0E0B1A] text-[#F2EDE5]">
      <div
        className="flex items-center justify-between px-5 pb-2"
        style={{ paddingTop: "calc(0.75rem + env(safe-area-inset-top, 0px))" }}
      >
        <div className="min-w-0 flex-1 pr-3">
          {showProgress ? (
            <>
              <div className="flex items-center justify-between text-[10px] text-[#9C95A8]">
                <span>对话进度</span>
                <span>
                  {Math.round(progress)}% · {progressLabel}
                </span>
              </div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#F5C9A8] to-[#9B7FE8]"
                  style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
                />
              </div>
            </>
          ) : (
            <p className="text-sm text-[#F2EDE5]">{progressLabel}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="ml-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-[#F2EDE5]"
          aria-label="结束连续对话"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-8">
        <AIAura
          size={168}
          state={phase === "responding" ? "speaking" : phase === "listening" ? "listening" : "idle"}
        />
        <p className="mt-2 text-center text-sm text-[#F5C9A8]">{status}</p>
        <div className="mt-8 w-full max-w-sm space-y-3">
          {userCaption ? (
            <p className="text-center text-base leading-relaxed text-[#F2EDE5]">{userCaption}</p>
          ) : null}
          {phase === "responding" && assistantText ? (
            <p className="text-center text-sm leading-relaxed text-[#9C95A8]">{assistantText}</p>
          ) : null}
          {error && phase !== "error" ? (
            <p className="text-center text-xs text-[#E8A0A0]">{error}</p>
          ) : null}
        </div>
      </div>

      <div
        className="px-6 text-center"
        style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom, 0px))" }}
      >
        {listeningQuietly ? (
          <button
            type="button"
            onClick={() => finishListenRef.current?.()}
            disabled={phase !== "listening"}
            className="mb-3 inline-flex h-11 w-full items-center justify-center rounded-full bg-[#F5C9A8] text-sm font-medium text-[#0E0B1A] disabled:opacity-40"
          >
            我说完了
          </button>
        ) : null}
        <p className="text-[11px] text-[#6B6578]">
          {listeningQuietly
            ? "我会一直听，不在中间插话。说完再点上面。"
            : "停顿时我会接话并问你。开口可以打断我。"}
        </p>
      </div>
    </div>
  );
}

async function transcribeWav(samples: Float32Array, sampleRate: number): Promise<string> {
  const blob = encodeWav(samples, sampleRate);
  const base64 = await blobToBase64(blob);
  const res = await fetch(apiPath("/api/asr"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ base64Data: base64, format: "wav" }),
  });
  const data = (await res.json().catch(() => ({}))) as { text?: string };
  return (data.text ?? "").trim();
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("读取录音失败"));
        return;
      }
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error("读取录音失败"));
    reader.readAsDataURL(blob);
  });
}
