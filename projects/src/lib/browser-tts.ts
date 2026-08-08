"use client";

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
