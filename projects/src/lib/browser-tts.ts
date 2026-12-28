"use client";

import { IOS_DEFAULT_TTS_SPEAKER } from "@/lib/tts-speaker";

interface SpeakOptions {
  rate?: number;
  pitch?: number;
  voiceHint?: string;
  onEnd?: () => void;
  onError?: () => void;
}

export function stopBrowserSpeech() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* ignore */
  }
}

export function stopAllPlayback(audioRef?: { current: HTMLAudioElement | null } | null) {
  stopBrowserSpeech();
  try {
    const el = audioRef?.current;
    if (el && typeof el.pause === "function") {
      el.pause();
      try {
        el.currentTime = 0;
      } catch {
        /* ignore */
      }
    }
  } catch {
    /* ignore */
  }
}

function pickChineseVoice(hint?: string): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  try {
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;
    const zh = voices.filter((v) => /zh|cmn|Chinese/i.test(v.lang + " " + v.name));
    if (zh.length === 0) return null;
    if (hint) {
      const matched = zh.find((v) => v.name.includes(hint));
      if (matched) return matched;
    }
    const preferred = zh.find(
      (v) =>
        /Tingting|Sinji|Meijia|Yaoyao|Xiaoxiao/i.test(v.name) ||
        /zh[-_]?CN/i.test(v.lang),
    );
    return preferred ?? zh[0];
  } catch {
    return null;
  }
}

export function speakWithBrowser(text: string, options: SpeakOptions = {}) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    options.onError?.();
    return false;
  }

  const content = text.trim();
  if (!content) {
    options.onError?.();
    return false;
  }

  try {
    const utterance = new SpeechSynthesisUtterance(content);
    utterance.lang = "zh-CN";
    utterance.rate = options.rate ?? 1;
    utterance.pitch = options.pitch ?? 1.02;
    const voice = pickChineseVoice(options.voiceHint);
    if (voice) utterance.voice = voice;
    utterance.onend = () => options.onEnd?.();
    utterance.onerror = () => options.onError?.();

    stopBrowserSpeech();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    options.onError?.();
    return false;
  }
}

/**
 * Prefer ha2 `/api/tts` (Doubao; pass iOS `VoiceToneOption` id / `speakerForUserGender`).
 * Browser speechSynthesis is opt-in only — system voices sound nothing like Doubao
 * and previously hid HTTP TTS failures (jupiter vs uranus resource mismatch).
 */
export async function playHa2Tts(
  text: string,
  opts: {
    apiPath: (path: string) => string;
    audioRef?: { current: HTMLAudioElement | null };
    /** iOS VoiceToneOption / jupiter id; `/api/tts` maps to HTTP uranus — defaults to 维维 */
    voice?: string;
    /** Default false: fail closed for iOS timbre parity. Pass true only for demos. */
    allowBrowserFallback?: boolean;
    onEnd?: () => void;
    onError?: () => void;
    /** Resolve when playback ends, not when play() starts. */
    untilEnded?: boolean;
    isCancelled?: () => boolean;
  },
): Promise<void> {
  const content = text.trim();
  const voice = (opts.voice ?? "").trim() || IOS_DEFAULT_TTS_SPEAKER;
  const allowBrowser = opts.allowBrowserFallback === true;

  const failOrBrowser = () => {
    if (allowBrowser) {
      const started = speakWithBrowser(content, {
        onEnd: opts.onEnd,
        onError: opts.onError,
      });
      if (!started) opts.onError?.();
      return;
    }
    opts.onError?.();
  };

  if (!content) {
    opts.onError?.();
    return;
  }

  try {
    stopAllPlayback(opts.audioRef);
    const res = await fetch(opts.apiPath("/api/tts"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: content, voice }),
    });
    if (!res.ok) {
      failOrBrowser();
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const el = opts.audioRef?.current ?? new Audio();
    if (opts.audioRef) opts.audioRef.current = el;
    el.onended = () => {
      URL.revokeObjectURL(url);
      opts.onEnd?.();
    };
    el.onerror = () => {
      URL.revokeObjectURL(url);
      failOrBrowser();
    };
    el.src = url;
    if (!opts.untilEnded) {
      await el.play().catch(() => {
        URL.revokeObjectURL(url);
        failOrBrowser();
      });
      return;
    }
    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      el.onended = () => {
        URL.revokeObjectURL(url);
        opts.onEnd?.();
        done();
      };
      el.onerror = () => {
        URL.revokeObjectURL(url);
        failOrBrowser();
        done();
      };
      el.onpause = () => {
        if (opts.isCancelled?.()) done();
      };
      void el.play().catch(() => {
        URL.revokeObjectURL(url);
        failOrBrowser();
        done();
      });
    });
  } catch {
    failOrBrowser();
  }
}

function playBlobUntilEnded(
  blob: Blob,
  audioRef: { current: HTMLAudioElement | null } | undefined,
  isCancelled: () => boolean,
): Promise<void> {
  stopAllPlayback(audioRef);
  const url = URL.createObjectURL(blob);
  const el = audioRef?.current ?? new Audio();
  if (audioRef) audioRef.current = el;
  el.src = url;
  return new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(url);
      resolve();
    };
    el.onended = () => done();
    el.onerror = () => done();
    el.onpause = () => {
      if (isCancelled()) done();
    };
    void el.play().catch(() => done());
  });
}

/**
 * Start speaking as soon as the first clause arrives, then queue the rest.
 * The full reply is no longer synthesized before the first sound.
 */
export function createReplySpeaker(opts: {
  apiPath: (path: string) => string;
  audioRef?: { current: HTMLAudioElement | null };
  voice?: string;
}): { push: (chunk: string) => void; finish: () => Promise<void>; cancel: () => void } {
  let buf = "";
  let chain = Promise.resolve();
  let cancelled = false;

  const enqueue = (sentence: string) => {
    const text = sentence.trim();
    if (!text || cancelled) return;
    const voice = (opts.voice ?? "").trim() || IOS_DEFAULT_TTS_SPEAKER;
    // Fetch the next clause while the previous one is still playing.
    const ready = fetch(opts.apiPath("/api/tts"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voice }),
    })
      .then((res) => (res.ok ? res.blob() : null))
      .catch(() => null);
    chain = chain.then(async () => {
      if (cancelled) return;
      const blob = await ready;
      if (!blob || cancelled) return;
      await playBlobUntilEnded(blob, opts.audioRef, () => cancelled);
    });
  };

  const drain = (force: boolean) => {
    while (buf.trim()) {
      const end = /[。！？!?]/.exec(buf);
      if (end) {
        enqueue(buf.slice(0, end.index + 1));
        buf = buf.slice(end.index + 1);
        continue;
      }
      const comma = /[，、；;]/.exec(buf);
      if (comma && comma.index >= 6) {
        enqueue(buf.slice(0, comma.index + 1));
        buf = buf.slice(comma.index + 1);
        continue;
      }
      if (!force && buf.length < 28) return;
      enqueue(buf);
      buf = "";
    }
  };

  return {
    push(chunk: string) {
      if (cancelled || !chunk) return;
      buf += chunk;
      drain(false);
    },
    async finish() {
      drain(true);
      await chain;
    },
    cancel() {
      cancelled = true;
      buf = "";
      stopAllPlayback(opts.audioRef);
    },
  };
}
