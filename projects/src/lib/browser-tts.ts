"use client";

import { stopActivePlayback } from "@/lib/playback-session";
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
  stopActivePlayback();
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
    await el.play().catch(() => {
      URL.revokeObjectURL(url);
      failOrBrowser();
    });
  } catch {
    failOrBrowser();
  }
}
