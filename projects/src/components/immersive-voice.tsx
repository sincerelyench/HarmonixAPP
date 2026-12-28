"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { AIAura } from "@/components/aura";
import { apiPath } from "@/lib/base-path";
import { downsampleFloat32, encodeWav, mergeFloat32 } from "@/lib/wav-encode";

interface ImmersiveVoiceProps {
  open: boolean;
  onClose: () => void;
  /** Commit one user utterance. Resolves after the assistant reply (including TTS). */
  onUtterance: (text: string) => Promise<void>;
  /** User started speaking while the assistant is still talking. */
  onBargeIn: () => void;
  /** Kept for callers; voice UI no longer renders assistant captions. */
  assistantText: string;
  /** Kept for callers; voice UI no longer renders progress text. */
  progress: number;
  progressLabel: string;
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
const SILENCE_MS = 420;
const MAX_UTTERANCE_MS = 18000;
const BARGE_ARM_MS = 500;

/**
 * Full-screen continuous conversation.
 * Mic stays in the session: listen → reply → listen, and a louder stretch of
 * speech during the reply interrupts (duplex). Not the text composer.
 * Transport is WAV ASR + the existing chat/TTS loop — not a Doubao realtime socket.
 * UI: Aura speak/listen animation + audio only (no captions / status / progress text).
 */
export function ImmersiveVoice({
  open,
  onClose,
  onUtterance,
  onBargeIn,
}: ImmersiveVoiceProps) {
  const [phase, setPhase] = useState<Phase>("listening");
  const onUtteranceRef = useRef(onUtterance);
  const onBargeInRef = useRef(onBargeIn);
  onUtteranceRef.current = onUtterance;
  onBargeInRef.current = onBargeIn;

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
      try {
        await onUtteranceRef.current(text);
      } catch {
        /* keep listening; no on-screen error copy in voice UI */
      } finally {
        if (!alive || my !== gen) return;
        beginListen();
      }
    };

    const finalize = async () => {
      if (!alive || mode !== "listen" || committing) return;
      const heardGen = gen;
      committing = true;
      mode = "respond";
      respondStartedAt = Date.now();
      stopRecognition();
      setPhase("responding");
      const spoken = `${transcript} ${interim}`.replace(/\s+/g, "").trim()
        ? `${transcript} ${interim}`.trim()
        : "";
      const pcm = mergeFloat32(chunks);
      let text = spoken;
      if (!text && pcm.length > sampleRate * 0.35) {
        try {
          text = await transcribeWav(pcm, sampleRate);
        } catch {
          text = "";
        }
      }
      if (!alive || heardGen !== gen) return;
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
      }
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
      } catch {
        if (!alive) return;
        setPhase("error");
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
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0E0B1A] text-[#F2EDE5]">
      <div
        className="flex items-center justify-end px-5 pb-2"
        style={{ paddingTop: "calc(0.75rem + env(safe-area-inset-top, 0px))" }}
      >
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-[#F2EDE5]"
          aria-label="结束连续对话"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div
        className="flex min-h-0 flex-1 flex-col items-center justify-center px-8"
        style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom, 0px))" }}
      >
        <AIAura
          size={168}
          state={phase === "responding" ? "speaking" : phase === "listening" ? "listening" : "idle"}
        />
      </div>
    </div>
  );
}

async function transcribeWav(samples: Float32Array, sampleRate: number): Promise<string> {
  const rate = sampleRate > 16000 ? 16000 : sampleRate;
  const audio = rate === sampleRate ? samples : downsampleFloat32(samples, sampleRate, rate);
  const blob = encodeWav(audio, rate);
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
