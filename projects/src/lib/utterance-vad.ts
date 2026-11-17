/** Hands-free end-of-turn. Silence after real speech commits the utterance. */

export interface VadState {
  startedAt: number;
  lastTick: number;
  speechMs: number;
  silenceMs: number;
  heardSpeech: boolean;
}

export interface VadConfig {
  speechLevel: number;
  minSpeechMs: number;
  silenceEndMs: number;
  maxUtteranceMs: number;
  /** Drop the buffer and keep listening if nobody has spoken. */
  restartSilenceMs: number;
  ignoreLeadMs: number;
}

export const DEFAULT_VAD: VadConfig = {
  // Time-domain RMS, not a frequency-bin average. A full-spectrum average
  // stays under 0.03 while someone is talking, so the turn never ends.
  speechLevel: 0.02,
  minSpeechMs: 280,
  silenceEndMs: 900,
  maxUtteranceMs: 22000,
  restartSilenceMs: 28000,
  ignoreLeadMs: 360,
};

export type VadDecision = "wait" | "commit" | "restart";

export function createVad(now: number): VadState {
  return {
    startedAt: now,
    lastTick: now,
    speechMs: 0,
    silenceMs: 0,
    heardSpeech: false,
  };
}

export function stepVad(
  state: VadState,
  level: number,
  now: number,
  cfg: VadConfig = DEFAULT_VAD,
): { state: VadState; decision: VadDecision } {
  const dt = Math.min(120, Math.max(0, now - state.lastTick));
  const next: VadState = { ...state, lastTick: now };
  const elapsed = now - state.startedAt;
  if (elapsed < cfg.ignoreLeadMs) {
    return { state: next, decision: "wait" };
  }
  if (level >= cfg.speechLevel) {
    next.speechMs += dt;
    next.silenceMs = 0;
    if (next.speechMs >= cfg.minSpeechMs) next.heardSpeech = true;
  } else if (next.heardSpeech) {
    next.silenceMs += dt;
  }
  if (next.heardSpeech && next.silenceMs >= cfg.silenceEndMs) {
    return { state: next, decision: "commit" };
  }
  if (next.heardSpeech && elapsed >= cfg.maxUtteranceMs) {
    return { state: next, decision: "commit" };
  }
  if (!next.heardSpeech && elapsed >= cfg.restartSilenceMs) {
    return { state: next, decision: "restart" };
  }
  return { state: next, decision: "wait" };
}
