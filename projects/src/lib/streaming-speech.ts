"use client";

import { stopAllPlayback } from "@/lib/browser-tts";
import { clearPlaybackStop, registerPlaybackStop } from "@/lib/playback-session";
import {
  consumeSseData,
  takeSpeakable,
  textFromSsePayload,
} from "@/lib/streaming-speech-core";
import { IOS_DEFAULT_TTS_SPEAKER } from "@/lib/tts-speaker";

let audioCtx: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx || audioCtx.state === "closed") audioCtx = new Ctor();
  return audioCtx;
}

/** Call from the click/tap that starts a reply, before any await. */
export function primeSpeechPlayback() {
  const ctx = audioContext();
  if (ctx && ctx.state === "suspended") void ctx.resume();
}

function concatBytes(left: Uint8Array, right: Uint8Array): Uint8Array {
  if (left.byteLength === 0) return right;
  const merged = new Uint8Array(left.byteLength + right.byteLength);
  merged.set(left, 0);
  merged.set(right, left.byteLength);
  return merged;
}

/**
 * Stream `/api/llm/chat` into `onDelta`, and start Doubao PCM playback on the
 * first speakable clause instead of waiting for the full reply and a full mp3.
 * Resolves when that reply's audio has finished or been stopped.
 */
export async function streamChatAndSpeak(opts: {
  url: string;
  body: unknown;
  voice?: string;
  signal?: AbortSignal;
  onDelta: (fullText: string) => void;
  onTextDone?: () => void;
  onAudible?: () => void;
  onQuiet?: () => void;
}): Promise<string> {
  primeSpeechPlayback();
  const local = new AbortController();
  const onParentAbort = () => local.abort();
  opts.signal?.addEventListener("abort", onParentAbort);

  const sources: AudioBufferSourceNode[] = [];
  let htmlAudio: HTMLAudioElement | null = null;
  let nextAt = 0;
  let audible = false;
  let quietSent = false;

  const markAudible = () => {
    if (audible || local.signal.aborted) return;
    audible = true;
    opts.onAudible?.();
  };

  const stopNodes = () => {
    for (const src of sources) {
      try {
        src.onended = null;
        src.stop();
      } catch {
        /* already stopped */
      }
    }
    sources.length = 0;
    nextAt = 0;
    if (htmlAudio) {
      htmlAudio.onended = null;
      htmlAudio.pause();
      htmlAudio = null;
    }
  };

  const finishQuiet = () => {
    if (quietSent) return;
    quietSent = true;
    opts.signal?.removeEventListener("abort", onParentAbort);
    if (!local.signal.aborted) opts.onQuiet?.();
  };

  // stopAllPlayback clears the previous utterance, including this module's stop handle.
  stopAllPlayback();
  const playbackId = registerPlaybackStop(() => {
    local.abort();
    stopNodes();
  });

  const schedulePcm = (bytes: Uint8Array) => {
    if (local.signal.aborted || bytes.byteLength < 2) return;
    const ctx = audioContext();
    if (!ctx) return;
    const samples = Math.floor(bytes.byteLength / 2);
    const view = new DataView(bytes.buffer, bytes.byteOffset, samples * 2);
    const floats = new Float32Array(samples);
    for (let i = 0; i < samples; i++) floats[i] = view.getInt16(i * 2, true) / 32768;
    const buffer = ctx.createBuffer(1, samples, 24000);
    buffer.copyToChannel(floats, 0);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    const start = Math.max(ctx.currentTime + 0.03, nextAt);
    src.start(start);
    nextAt = start + buffer.duration;
    sources.push(src);
    markAudible();
    src.onended = () => {
      const idx = sources.indexOf(src);
      if (idx >= 0) sources.splice(idx, 1);
    };
  };

  const playResponse = async (res: Response) => {
    if (local.signal.aborted) return;
    if (!res.ok || !res.body) throw new Error(`tts ${res.status}`);
    const type = (res.headers.get("content-type") || "").toLowerCase();
    if (type.includes("json")) throw new Error("tts json");
    if (type.includes("mpeg") || type.includes("wav") || type.includes("ogg")) {
      const blob = await res.blob();
      if (local.signal.aborted) return;
      const url = URL.createObjectURL(blob);
      const el = new Audio();
      htmlAudio = el;
      await new Promise<void>((resolve) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          URL.revokeObjectURL(url);
          if (htmlAudio === el) htmlAudio = null;
          resolve();
        };
        el.onended = done;
        el.onerror = done;
        el.src = url;
        void el
          .play()
          .then(() => {
            if (local.signal.aborted) {
              el.pause();
              done();
              return;
            }
            markAudible();
          })
          .catch(() => done());
      });
      return;
    }

    const reader = res.body.getReader();
    let odd = new Uint8Array(0);
    while (!local.signal.aborted) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      const merged = concatBytes(odd, value);
      const even = merged.byteLength - (merged.byteLength % 2);
      if (even >= 2) schedulePcm(merged.slice(0, even));
      odd = merged.slice(even);
    }
    if (local.signal.aborted) await reader.cancel().catch(() => undefined);
  };

  const voice = (opts.voice ?? "").trim() || IOS_DEFAULT_TTS_SPEAKER;
  const ttsUrl = opts.url.replace(/\/api\/llm\/chat\/?$/, "/api/tts");
  let chain = Promise.resolve();
  const enqueue = (piece: string) => {
    const text = piece.trim();
    if (!text || local.signal.aborted) return;
    const request = fetch(ttsUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: text.slice(0, 1000),
        voice,
        format: "pcm",
        stream: true,
        sampleRate: 24000,
      }),
      signal: local.signal,
    });
    chain = chain.then(async () => {
      if (local.signal.aborted) return;
      try {
        await playResponse(await request);
      } catch {
        /* this clause failed; later clauses still play */
      }
    });
  };

  let full = "";
  try {
    const res = await fetch(opts.url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(opts.body),
      signal: local.signal,
    });
    if (!res.ok || !res.body) throw new Error(`chat ${res.status}`);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let sseBuf = "";
    let speakBuf = "";
    while (!local.signal.aborted) {
      const { done, value } = await reader.read();
      if (done) break;
      sseBuf += decoder.decode(value, { stream: true });
      const parsed = consumeSseData(sseBuf);
      sseBuf = parsed.rest;
      for (const payload of parsed.payloads) {
        const event = textFromSsePayload(payload);
        if (event.error) throw new Error(event.error);
        if (!event.text) continue;
        full += event.text;
        speakBuf += event.text;
        opts.onDelta(full);
        const ready = takeSpeakable(speakBuf, false);
        speakBuf = ready.rest;
        for (const piece of ready.pieces) enqueue(piece);
      }
    }
    if (!local.signal.aborted && sseBuf.trim()) {
      const tail = consumeSseData(`${sseBuf}\n`);
      for (const payload of tail.payloads) {
        const event = textFromSsePayload(payload);
        if (event.error) throw new Error(event.error);
        if (!event.text) continue;
        full += event.text;
        speakBuf += event.text;
        opts.onDelta(full);
      }
    }
    if (!local.signal.aborted) {
      const rest = takeSpeakable(speakBuf, true);
      for (const piece of rest.pieces) enqueue(piece);
    }
    opts.onTextDone?.();
    await chain;
    const ctx = audioContext();
    if (!local.signal.aborted && ctx && nextAt > ctx.currentTime + 0.05) {
      const waitMs = Math.min(20000, (nextAt - ctx.currentTime) * 1000 + 80);
      await new Promise((resolve) => {
        const timer = window.setTimeout(resolve, waitMs);
        local.signal.addEventListener("abort", () => {
          window.clearTimeout(timer);
          resolve(undefined);
        });
      });
    }
    return full;
  } finally {
    clearPlaybackStop(playbackId);
    finishQuiet();
  }
}
