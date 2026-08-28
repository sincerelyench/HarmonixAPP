import { useEffect, useRef, useState, useCallback } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import {
  onboardUser,
  getOnboardSession,
  streamOnboardChat,
  type OnboardChatMeta,
  type OnboardSessionHistoryItem,
  type OnboardSessionInfo,
} from "../api/user";
import { ApiError, API_BASE_URL } from "../api/client";
import { useAppStore } from "../store/app";
import { useToastStore } from "../store/toast";

// ── Voice recording helpers ──────────────────────────────────────────────────
// Doubao file ASR accepts wav/mp3/m4a/ogg_opus. Chrome MediaRecorder webm/opus
// is NOT valid ogg_opus — uploading it yields 503 "audio convert failed".
// So we capture PCM via AudioContext and upload a real WAV (16-bit mono).
type VoiceStatus = "idle" | "recording" | "transcribing" | "error";

type BrowserSpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: {
    resultIndex: number;
    results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
  }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const numChannels = 1;
  const bitsPerSample = 16;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;
  const dataSize = samples.length * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: "audio/wav" });
}

type WavSession = {
  stream: MediaStream;
  stop: () => Promise<Blob>;
};

async function startWavSession(stream: MediaStream): Promise<WavSession> {
  const w = window as Window & {
    webkitAudioContext?: typeof AudioContext;
  };
  const Ctx = window.AudioContext || w.webkitAudioContext;
  if (!Ctx) throw new Error("AudioContext unavailable");

  const ctx = new Ctx({ sampleRate: 16000 });
  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      /* ignore */
    }
  }
  const source = ctx.createMediaStreamSource(stream);
  // ScriptProcessor is deprecated but widely available; gain=0 avoids speaker echo.
  const processor = ctx.createScriptProcessor(4096, 1, 1);
  const mute = ctx.createGain();
  mute.gain.value = 0;
  const chunks: Float32Array[] = [];

  processor.onaudioprocess = (event) => {
    const input = event.inputBuffer.getChannelData(0);
    chunks.push(new Float32Array(input));
  };
  source.connect(processor);
  processor.connect(mute);
  mute.connect(ctx.destination);

  return {
    stream,
    stop: async () => {
      try {
        processor.disconnect();
        source.disconnect();
        mute.disconnect();
      } catch {
        /* ignore */
      }
      const sampleRate = ctx.sampleRate || 16000;
      try {
        await ctx.close();
      } catch {
        /* ignore */
      }
      stream.getTracks().forEach((t) => t.stop());
      const total = chunks.reduce((n, c) => n + c.length, 0);
      const merged = new Float32Array(total);
      let offset = 0;
      for (const c of chunks) {
        merged.set(c, offset);
        offset += c.length;
      }
      return encodeWav(merged, sampleRate);
    },
  };
}

function getSpeechRecognitionCtor(): (new () => BrowserSpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & {
    SpeechRecognition?: new () => BrowserSpeechRecognitionLike;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

async function transcribeBlob(blob: Blob): Promise<string> {
  const token = useAppStore.getState().token;
  if (!token) {
    throw new ApiError(401, { message: "请先登录后再使用语音输入" }, "unauthorized");
  }

  const form = new FormData();
  form.append("file", blob, "audio.wav");
  form.append("format", "wav");

  const resp = await fetch(`${API_BASE_URL}/ai/speech-to-text`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });

  if (!resp.ok) {
    const raw = await resp.text();
    let msg = "";
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed?.detail === "string") msg = parsed.detail;
      else if (typeof parsed?.error === "string") msg = parsed.error;
      else if (parsed?.detail?.message) msg = parsed.detail.message;
    } catch {
      /* ignore */
    }
    const configuredUnavailable =
      msg.includes("即将上线") ||
      msg.includes("功能即将上线") ||
      msg.includes("未配置") ||
      msg.includes("ASR_UNAVAILABLE");
    if (resp.status === 401 || resp.status === 403) {
      throw new ApiError(resp.status, { message: "登录已失效，请刷新页面后重试语音输入" }, raw);
    }
    if (resp.status === 501 || configuredUnavailable) {
      throw new ApiError(
        resp.status,
        { message: msg || "语音输入暂时不可用，请改用文字输入" },
        raw,
      );
    }
    throw new ApiError(
      resp.status,
      { message: msg || "语音识别失败，请重试或改用文字输入" },
      raw,
    );
  }

  const data = (await resp.json()) as { text?: string } | { result?: { text?: string } };
  if ((data as { result?: { text?: string } }).result?.text) {
    return ((data as { result: { text: string } }).result.text || "").trim();
  }
  return ((data as { text?: string }).text || "").trim();
}

// ── Counsellor-paced 引导 (Live LLM) ────────────────────────────────────
// Architecture:
//   • On mount: GET /user/onboard-session → personalised opening message (LLM)
//   • Each user message: POST /user/onboard-chat → SSE stream (LLM)
//   • Topic tracking & can_extract gate: driven by backend meta events
//   • Every 10 turns: backend runs steering check internally (transparent to UI)
//   • Extract button: calls existing POST /user/onboard (unchanged)
//   • Session is persisted in Redis (24h); resumable on refresh

type Message = {
  id: number;
  from: "ai" | "user";
  text: string;
  streaming?: boolean;
};

// ── Nudge chip topic → Chinese suggestion text ────────────────────────────────
const NUDGE_CHIP_MAP: Record<string, string> = {
  work_identity: "聊聊我的工作、日常节奏和现在的生活状态",
  relationship_vision: "聊聊我期待怎样的亲密关系和相处方式",
  conflict_approach: "聊聊我遇到分歧时通常怎么沟通和处理",
  lifestyle_values: "聊聊我的生活方式、价值观和长期看重的东西",
  family_timeline: "聊聊我对婚姻、家庭和时间节奏的期待",
  self_awareness: "聊聊我对自己性格、优点和盲点的认识",
};

// All known topics in the order we prefer to suggest them
const TOPIC_ORDER = Object.keys(NUDGE_CHIP_MAP);

const TOPIC_LABEL_MAP: Record<string, string> = {
  work_identity: "工作与日常",
  relationship_vision: "理想关系",
  conflict_approach: "处理矛盾",
  lifestyle_values: "生活方式与价值观",
  family_timeline: "家庭与婚姻期待",
  self_awareness: "自我认识",
};

const TOPIC_DISPLAY_ORDER = [
  "conflict_approach",
  "self_awareness",
  "family_timeline",
  "relationship_vision",
  "lifestyle_values",
  "work_identity",
];

type ExtractionStage = "collecting" | "extracting" | "preparing";

function IconSparkle() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="white" stroke="none">
      <path d="M12 2l2.09 6.26L20 10l-5.91 1.74L12 18l-2.09-6.26L4 10l5.91-1.74z" />
    </svg>
  );
}

function IconMic() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="23" />
      <line x1="8" y1="23" x2="16" y2="23" />
    </svg>
  );
}

function TypingIndicator() {
  return (
    <div className="flex items-end gap-2 mb-3">
      <div
        className="flex items-center justify-center rounded-full shrink-0"
        style={{ width: "32px", height: "32px", background: "linear-gradient(135deg, #C4786B, #8B3A3A)" }}
      >
        <IconSparkle />
      </div>
      <div
        className="px-4 py-3 rounded-2xl rounded-bl-sm text-sm"
        style={{ background: "white", boxShadow: "0 2px 8px rgba(15,23,42,0.08)" }}
      >
        <div className="flex gap-1 items-center h-4">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="w-1.5 h-1.5 rounded-full"
              style={{
                background: "#C4786B",
                animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite`,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function OnboardingPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);
  const userId = useAppStore((s) => s.currentUserId);

  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [canExtract, setCanExtract] = useState(false);
  const [messageCount, setMessageCount] = useState(0);
  const [coveredTopics, setCoveredTopics] = useState<string[]>([]);
  const [insights, setInsights] = useState<string[]>([]);
  const [insightToast, setInsightToast] = useState<string[]>([]);
  const [insightJustUpdated, setInsightJustUpdated] = useState(false);
  const [nudgeChips, setNudgeChips] = useState<string[]>([]);
  const [extractionStage, setExtractionStage] = useState<ExtractionStage>("collecting");
  const [extractionError, setExtractionError] = useState<string | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>("idle");

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const streamingMsgIdRef = useRef<number | null>(null);
  const extractionTimersRef = useRef<number[]>([]);
  const insightCountRef = useRef(0);
  const insightPulseTimerRef = useRef<number | null>(null);
  const wavSessionRef = useRef<WavSession | null>(null);
  const speechRecognitionRef = useRef<BrowserSpeechRecognitionLike | null>(null);
  const browserTranscriptRef = useRef("");

  // ── Auto-scroll ────────────────────────────────────────────────────────────
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, isStreaming]);

  // ── Compute nudge chips from covered topics gap ────────────────────────────
  const computeNudgeChips = useCallback((covered: string[]): string[] => {
    return TOPIC_ORDER
      .filter((t) => !covered.includes(t))
      .slice(0, 2)
      .map((t) => NUDGE_CHIP_MAP[t]);
  }, []);

  // ── Load session on mount / user change ───────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    // Abort any in-flight stream when user switches
    abortRef.current?.abort();
    abortRef.current = null;

    setMessages([]);
    setDraft("");
    setIsStreaming(false);
    setSessionId(null);
    setCanExtract(false);
    setMessageCount(0);
    setCoveredTopics([]);
    setInsights([]);
    setInsightToast([]);
    setNudgeChips([]);
    setSessionLoading(true);
    setExtractionError(null);
    setVoiceStatus("idle");

    const timeoutId = window.setTimeout(() => {
      if (!cancelled) {
        console.warn("[ha-onboarding] getOnboardSession timed out after 10s → fall back to sessionLoaded=false");
        cancelled = true;
        setMessages([
          {
            id: Date.now(),
            from: "ai",
            text: "你好，很高兴认识你。接下来我会通过几轮轻松对话了解你的性格、关系期待和生活方式，先从你最近的生活节奏和状态聊起也可以。",
          },
        ]);
        setSessionLoading(false);
      }
    }, 10_000);

    getOnboardSession()
      .then((info: OnboardSessionInfo) => {
        window.clearTimeout(timeoutId);
        if (cancelled) return;
        setSessionId(info.session_id);
        setCanExtract(info.can_extract);
        setMessageCount(info.message_count);
        setCoveredTopics(info.covered_topics ?? []);
        const nextInsights = info.insights ?? [];
        setInsights(nextInsights);
        insightCountRef.current = nextInsights.length;
        setNudgeChips(computeNudgeChips(info.covered_topics ?? []));

        if (info.history && info.history.length > 0) {
          setMessages(historyToMessages(info.history));
        } else if (info.opening_message) {
          setMessages([{ id: Date.now(), from: "ai", text: info.opening_message }]);
        }
        setSessionLoading(false);
        inputRef.current?.focus();
      })
      .catch((err) => {
        window.clearTimeout(timeoutId);
        console.warn("[ha-onboarding] getOnboardSession catch. err=", err);
        if (cancelled) return;
        setMessages([
          {
            id: Date.now(),
            from: "ai",
            text: "你好，很高兴认识你。接下来我会通过几轮轻松对话了解你的性格、关系期待和生活方式，先从你最近的生活节奏和状态聊起也可以。",
          },
        ]);
        setSessionLoading(false);
      });

    return () => {
      window.clearTimeout(timeoutId);
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => () => {
    extractionTimersRef.current.forEach((timer) => window.clearTimeout(timer));
    extractionTimersRef.current = [];
    if (insightPulseTimerRef.current != null) {
      window.clearTimeout(insightPulseTimerRef.current);
      insightPulseTimerRef.current = null;
    }
  }, []);

  // ── Handle meta event from stream ─────────────────────────────────────────
  const handleMeta = useCallback((meta: OnboardChatMeta) => {
    setCanExtract(meta.can_extract);
    setMessageCount(meta.message_count);
    if (meta.covered_topics) {
      setCoveredTopics((prev) => {
        const newly = TOPIC_ORDER.find((k) => meta.covered_topics!.includes(k) && !prev.includes(k));
        if (newly) {
          const label = TOPIC_LABEL_MAP[newly] ?? newly;
          setInsightToast([`对你的「${label}」了解增加了`]);
          setInsightJustUpdated(true);
          if (insightPulseTimerRef.current != null) {
            window.clearTimeout(insightPulseTimerRef.current);
          }
          insightPulseTimerRef.current = window.setTimeout(() => {
            setInsightJustUpdated(false);
            setInsightToast([]);
            insightPulseTimerRef.current = null;
          }, 2600);
        }
        return meta.covered_topics!;
      });
    }
    if (meta.insights) {
      setInsights(meta.insights);
      insightCountRef.current = meta.insights.length;
    }
  }, []);

  const interruptStreamingReply = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    streamingMsgIdRef.current = null;
    setIsStreaming(false);
    setMessages((prev) => prev.map((m) => (m.streaming ? { ...m, streaming: false } : m)));
  }, []);

  // ── Send message ──────────────────────────────────────────────────────────
  const handleSend = (text?: string) => {
    const textToSend = (text ?? draft).trim();
    if (!textToSend || extractMutation.isPending || sessionLoading) return;

    if (isStreaming) {
      interruptStreamingReply();
    }

    // Clear nudge chips while streaming
    setNudgeChips([]);

    // Append user message
    const userMsgId = Date.now();
    setMessages((prev) => [...prev, { id: userMsgId, from: "user", text: textToSend }]);
    setDraft("");

    // Create placeholder AI message for streaming
    const aiMsgId = userMsgId + 1;
    streamingMsgIdRef.current = aiMsgId;
    setMessages((prev) => [
      ...prev,
      { id: aiMsgId, from: "ai", text: "", streaming: true },
    ]);
    setIsStreaming(true);

    // Abort any previous stream
    abortRef.current?.abort();

    abortRef.current = streamOnboardChat(
      textToSend,
      sessionId,
      // onDelta
      (chunk) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === aiMsgId
              ? { ...m, text: m.text + chunk }
              : m
          )
        );
      },
      // onMeta
      handleMeta,
      // onDone: show nudge chips based on covered_topics gap
      () => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === aiMsgId ? { ...m, streaming: false } : m
          )
        );
        setIsStreaming(false);
        streamingMsgIdRef.current = null;
        inputRef.current?.focus();
        // Show nudge chips after AI reply completes
        setCoveredTopics((covered) => {
          const chips = computeNudgeChips(covered);
          setNudgeChips(chips);
          return covered;
        });
      },
      // onError
      (errMsg) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === aiMsgId
              ? { ...m, text: errMsg || "助手暂时不可用，请稍后再试", streaming: false }
              : m
          )
        );
        setIsStreaming(false);
        streamingMsgIdRef.current = null;
      },
    );
  };

  // ── Chip click: fill draft and auto-send ──────────────────────────────────
  const handleChipClick = (chipText: string) => {
    setNudgeChips([]);
    handleSend(chipText);
  };

  // ── Trait extraction ───────────────────────────────────────────────────────
  const extractMutation = useMutation({
    mutationFn: ({ submitUserId }: { submitUserId: number }) => {
      void submitUserId;
      return onboardUser("（使用对话记录提炼）");
    },
    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["user", variables.submitUserId] });
      await queryClient.invalidateQueries({ queryKey: ["matches", variables.submitUserId] });
      if (variables.submitUserId !== useAppStore.getState().currentUserId) return;
      pushToast("success", "性格特质提取成功 ✨");
      navigate("/review");
    },
    onError: (error) => {
      const err = error as Error;
      const message = friendlyExtractionError(err);
      setExtractionError(message);
      pushToast("error", message);
    },
  });

  const handleExtract = () => {
    extractionTimersRef.current.forEach((timer) => window.clearTimeout(timer));
    extractionTimersRef.current = [];
    setExtractionError(null);
    setExtractionStage("collecting");
    extractionTimersRef.current.push(
      window.setTimeout(() => setExtractionStage("extracting"), 2500),
      window.setTimeout(() => setExtractionStage("preparing"), 5000),
    );
    extractMutation.mutate({ submitUserId: userId });
  };

  // ── Voice input: WAV capture + ASR, with Web Speech fallback ───────────────
  const stopBrowserRecognition = useCallback(() => {
    const rec = speechRecognitionRef.current;
    speechRecognitionRef.current = null;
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

  const startBrowserRecognition = useCallback(() => {
    stopBrowserRecognition();
    browserTranscriptRef.current = "";
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    try {
      const recognition = new Ctor();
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
          browserTranscriptRef.current = `${browserTranscriptRef.current} ${finalParts.join(" ")}`.trim();
        }
        const display = `${browserTranscriptRef.current} ${interim}`.trim();
        if (display) {
          setDraft(display);
        }
      };
      recognition.onerror = () => {
        /* keep whatever finals we already have */
      };
      recognition.onend = () => {
        if (speechRecognitionRef.current === recognition) {
          speechRecognitionRef.current = null;
        }
      };
      speechRecognitionRef.current = recognition;
      recognition.start();
    } catch {
      speechRecognitionRef.current = null;
    }
  }, [stopBrowserRecognition]);

  const finishVoiceWithText = useCallback(
    (text: string, emptyHint?: string) => {
      const trimmed = text.trim();
      if (trimmed) {
        // Replace draft with final transcript (interim already streamed into draft).
        setDraft(trimmed);
      } else if (emptyHint) {
        pushToast("info", emptyHint);
      }
      setVoiceStatus("idle");
      window.setTimeout(() => inputRef.current?.focus(), 0);
    },
    [pushToast],
  );

  const stopRecordingAndTranscribe = useCallback(async () => {
    const session = wavSessionRef.current;
    if (!session) {
      setVoiceStatus("idle");
      return;
    }
    wavSessionRef.current = null;
    setVoiceStatus("transcribing");
    stopBrowserRecognition();
    const browserText = browserTranscriptRef.current.trim();

    try {
      const blob = await session.stop();
      console.log("[ha-voice] wav ready. size=", blob.size);
      if (blob.size < 1000) {
        if (browserText) {
          finishVoiceWithText(browserText);
          return;
        }
        finishVoiceWithText("", "没听到有效语音，请靠近麦克风再说一次");
        return;
      }
      try {
        const text = await transcribeBlob(blob);
        console.log("[ha-voice] asr done. length=", text.length, "preview=", text.slice(0, 80));
        if (text) {
          finishVoiceWithText(text);
          return;
        }
        if (browserText) {
          finishVoiceWithText(browserText);
          return;
        }
        finishVoiceWithText("", "没识别出文字，请再说清楚一点或改用文字输入");
      } catch (err) {
        console.warn("[ha-voice] asr failed. err=", err);
        if (browserText) {
          finishVoiceWithText(browserText);
          return;
        }
        const msg = (err as Error)?.message || "语音识别失败，请重试或改用文字输入";
        pushToast("error", msg);
        setVoiceStatus("idle");
      }
    } catch (err) {
      console.warn("[ha-voice] stop/encode failed. err=", err);
      if (browserText) {
        finishVoiceWithText(browserText);
        return;
      }
      pushToast("error", "录音失败，请重试或改用文字输入");
      setVoiceStatus("idle");
    }
  }, [finishVoiceWithText, pushToast, stopBrowserRecognition]);

  const handleVoiceClick = async () => {
    const VOICE_TAG = "[ha-voice]";
    console.log(
      VOICE_TAG,
      "onClick. voiceStatus=",
      voiceStatus,
      "sessionLoading=",
      sessionLoading,
      "hasToken=",
      Boolean(useAppStore.getState().token),
    );

    if (isStreaming) {
      interruptStreamingReply();
    }

    const gum = navigator.mediaDevices?.getUserMedia?.bind(navigator.mediaDevices) as
      | ((c: MediaStreamConstraints) => Promise<MediaStream>)
      | undefined;

    if (voiceStatus === "recording") {
      console.log(VOICE_TAG, "click → stop recording");
      await stopRecordingAndTranscribe();
      return;
    }

    if (voiceStatus === "transcribing") {
      console.log(VOICE_TAG, "click → abort transcribing");
      stopBrowserRecognition();
      const session = wavSessionRef.current;
      wavSessionRef.current = null;
      if (session) {
        try {
          session.stream.getTracks().forEach((t) => t.stop());
          await session.stop();
        } catch {
          /* ignore */
        }
      }
      setVoiceStatus("idle");
      pushToast("info", "已取消语音输入");
      return;
    }

    if (voiceStatus === "error") {
      setVoiceStatus("idle");
    }

    const flashVoiceError = (message: string) => {
      pushToast("error", message);
      setVoiceStatus("error");
      window.setTimeout(() => {
        setVoiceStatus((s) => (s === "error" ? "idle" : s));
      }, 900);
    };

    const hasAudioCtx =
      typeof window.AudioContext !== "undefined" ||
      typeof (window as Window & { webkitAudioContext?: unknown }).webkitAudioContext !== "undefined";
    if (!gum || !hasAudioCtx) {
      const insecure =
        window.isSecureContext === false &&
        !["localhost", "127.0.0.1"].includes(window.location.hostname);
      if (insecure) {
        flashVoiceError("录音需要 HTTPS。请打开 https://yqchen.blog/ha/ 后重试，或改用文字输入");
      } else {
        flashVoiceError("当前浏览器不支持录音，请改用文字输入");
      }
      return;
    }

    if (!useAppStore.getState().token) {
      // 引导 route is not behind RouteGate — voice can be clicked before/without login.
      // Always show toast + button shake; never a silent no-op.
      flashVoiceError("登录未完成，请刷新页面后再试语音，或先用文字输入");
      return;
    }

    // Immediate spinner so the click never feels dead.
    console.log(VOICE_TAG, "click → request mic…");
    setVoiceStatus("transcribing");

    try {
      const stream = await gum({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      console.log(VOICE_TAG, "mic granted, tracks=", stream.getAudioTracks().length);
      startBrowserRecognition();
      const session = await startWavSession(stream);
      wavSessionRef.current = session;
      console.log(VOICE_TAG, "wav session started");
      setVoiceStatus("recording");
    } catch (err) {
      console.warn(VOICE_TAG, "startup catch. err=", err);
      stopBrowserRecognition();
      wavSessionRef.current = null;

      const name = (err as Error | undefined)?.name || "";
      const msg = (err as Error)?.message || "";
      const isMicPermission =
        name === "NotAllowedError" ||
        name === "PermissionDeniedError" ||
        msg.includes("denied") ||
        msg.includes("NotAllowedError") ||
        msg.includes("权限");

      if (isMicPermission) {
        pushToast("error", "麦克风权限被拒绝，请改用文字输入");
        setVoiceStatus("idle");
        return;
      }

      pushToast("error", "无法开始录音，请重试或改用文字输入");
      setVoiceStatus("error");
      window.setTimeout(() => {
        setVoiceStatus((s) => (s === "error" ? "idle" : s));
      }, 750);
    }
  };

  useEffect(() => {
    return () => {
      stopBrowserRecognition();
      const session = wavSessionRef.current;
      wavSessionRef.current = null;
      if (session) {
        try {
          session.stream.getTracks().forEach((t) => t.stop());
          void session.stop();
        } catch {
          /* ignore */
        }
      }
    };
  }, [stopBrowserRecognition]);

  const isExtracting = extractMutation.isPending;
  const isInputDisabled = isExtracting || sessionLoading;
  const progressLabel = `${coveredTopics.length}/${TOPIC_ORDER.length}`;
  const progressPercent = Math.min(
    100,
    Math.round((coveredTopics.length / TOPIC_ORDER.length) * 100),
  );

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      {/* Header */}
      <div
        className="px-4 pt-4 pb-3 shrink-0 flex items-center justify-between"
        style={{
          borderBottom: "1px solid rgba(0,0,0,0.05)",
          background: "rgba(255,255,255,0.8)",
          backdropFilter: "blur(8px)",
        }}
      >
        <div className="flex items-center gap-3">
          <div
            className="flex items-center justify-center rounded-full shrink-0"
            style={{
              width: "40px",
              height: "40px",
              background: "linear-gradient(135deg, #C4786B, #8B3A3A)",
              boxShadow: "0 4px 12px rgba(139,58,58,0.3)",
            }}
          >
            <IconSparkle />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">认识真实的你</p>
            <p className="text-[11px]" style={{ color: "#C4786B" }}>
              {sessionLoading
                ? "正在准备..."
                : `已覆盖 ${progressLabel} · 已聊 ${messageCount} 条${canExtract ? " · 可以提炼了" : ""}`}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate("/")}
          className="text-xs text-slate-400 hover:text-slate-600 transition px-2 py-1"
        >
          跳过
        </button>
      </div>

      {!sessionLoading && messages.length <= 1 && (
        <div className="px-4 pt-3 pb-2 shrink-0">
          <div
            className="px-4 py-3 rounded-2xl text-sm leading-relaxed text-slate-600"
            style={{ background: "rgba(196,120,107,0.08)", border: "1px solid rgba(196,120,107,0.2)" }}
          >
            我们会慢慢了解工作节奏、理想关系、矛盾处理、生活方式、家庭期待与自我认识等方面；默认从语音开始，说到自然即可。
          </div>
        </div>
      )}

      {/* Message area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 pt-4 pb-2">
        <div className="min-h-full flex flex-col justify-end">
          {!sessionLoading && messages.length <= 1 && (
            <div
              className="mb-4 px-4 py-3 rounded-2xl text-sm leading-relaxed text-slate-600 flex items-start gap-2"
              style={{ background: "rgba(196,120,107,0.08)", border: "1px solid rgba(196,120,107,0.2)" }}
            >
              <span className="text-base shrink-0">👂</span>
              <span>默认从语音开始，像倾诉一样自然地说。你每多讲一点，我就更懂你的需求、故事和理想对象。</span>
            </div>
          )}

          {sessionLoading && messages.length === 0 && <TypingIndicator />}

          {messages.map((msg) =>
            msg.from === "ai" ? (
              <div key={msg.id} className="flex items-end gap-2 mb-3">
                <div
                  className="flex items-center justify-center rounded-full shrink-0"
                  style={{
                    width: "32px",
                    height: "32px",
                    background: "linear-gradient(135deg, #C4786B, #8B3A3A)",
                  }}
                >
                  <IconSparkle />
                </div>
                <div
                  className="max-w-[78%] px-4 py-3 rounded-2xl rounded-bl-sm text-sm leading-relaxed text-slate-700 whitespace-pre-wrap"
                  style={{ background: "white", boxShadow: "0 2px 8px rgba(15,23,42,0.08)" }}
                >
                  {msg.text}
                  {msg.streaming && (
                    <span
                      className="inline-block w-0.5 h-3.5 ml-0.5 rounded-sm align-text-bottom"
                      style={{
                        background: "#C4786B",
                        animation: "blink 0.9s ease-in-out infinite",
                      }}
                    />
                  )}
                </div>
              </div>
            ) : (
              <div key={msg.id} className="flex justify-end mb-3">
                <div
                  className="max-w-[78%] px-4 py-3 rounded-2xl rounded-br-sm text-sm leading-relaxed text-white whitespace-pre-wrap"
                  style={{ background: "linear-gradient(135deg, #C4786B, #8B3A3A)" }}
                >
                  {msg.text}
                </div>
              </div>
            )
          )}

          {/* Typing indicator (streaming placeholder) */}
          {isStreaming && streamingMsgIdRef.current !== null && messages.find(
            (m) => m.id === streamingMsgIdRef.current && m.text === ""
          ) && <TypingIndicator />}

          {/* Nudge chips — shown after AI reply completes, max 2 */}
          {nudgeChips.length > 0 && !isStreaming && (
            <div className="flex flex-wrap gap-2 mb-3 justify-end">
              {nudgeChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleChipClick(chip)}
                  className="px-3 py-2 rounded-full text-xs font-medium transition active:scale-95"
                  style={{
                    background: "rgba(196,120,107,0.10)",
                    color: "#8B3A3A",
                    border: "1px solid rgba(196,120,107,0.30)",
                  }}
                >
                  {chip} →
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Extract CTA */}
      {!sessionLoading && (
        <div className="px-4 pt-2 shrink-0">
          {isExtracting && (
            <div
              className="mb-3 rounded-2xl p-4"
              style={{ background: "white", boxShadow: "0 2px 12px rgba(15,23,42,0.07)", border: "1px solid rgba(196,120,107,0.2)" }}
            >
              <div className="flex items-center gap-2 mb-2">
                <span className="text-sm animate-spin">◌</span>
                <p className="text-sm font-semibold text-slate-900">正在为你生成特质档案</p>
              </div>
              <p className="text-xs text-slate-500 mb-3">我们会基于刚刚的对话提炼你的性格、价值观和关系期待，这通常需要几秒。</p>
              <div className="space-y-2">
                {[
                  { key: "collecting", label: "收集对话" },
                  { key: "extracting", label: "提炼特质" },
                  { key: "preparing", label: "准备匹配" },
                ].map((step, index) => {
                  const order: ExtractionStage[] = ["collecting", "extracting", "preparing"];
                  const currentIndex = order.indexOf(extractionStage);
                  const completed = currentIndex > index;
                  const current = currentIndex === index;
                  return (
                    <div key={step.key} className="flex items-center gap-2 text-xs">
                      <span style={{ color: completed || current ? "#8B3A3A" : "#94a3b8" }}>
                        {completed ? "✓" : current ? "●" : "○"}
                      </span>
                      <span className={completed || current ? "text-slate-800" : "text-slate-400"}>{step.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {extractionError && !isExtracting && (
            <div
              className="mb-3 rounded-2xl p-4"
              style={{ background: "white", boxShadow: "0 2px 12px rgba(15,23,42,0.07)" }}
            >
              <div className="flex items-center gap-2 mb-2">
                <span>⚠️</span>
                <p className="text-sm font-semibold text-slate-900">特质提炼未完成</p>
              </div>
              <p className="text-xs text-slate-500 mb-3">{extractionError}</p>
              <button
                type="button"
                onClick={handleExtract}
                className="px-3 py-2 rounded-xl text-xs font-semibold"
                style={{ background: "rgba(196,120,107,0.10)", color: "#8B3A3A" }}
              >
                再试一次
              </button>
            </div>
          )}

          {canExtract && (
          <button
            type="button"
            onClick={handleExtract}
            disabled={isExtracting || isStreaming}
            className="w-full py-3.5 rounded-2xl text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-60"
            style={{
              background: "linear-gradient(135deg, #C4786B, #8B3A3A)",
              boxShadow: "0 6px 20px rgba(139,58,58,0.25)",
            }}
          >
            {isExtracting ? "正在提取性格特质..." : "✨ 提炼我的特质，开始匹配"}
          </button>
          )}
        </div>
      )}

      {/* Input bar */}
      <div
        className="mx-4 my-3 flex items-center gap-2 px-4 py-3 rounded-2xl shrink-0 relative"
        style={{
          background: "white",
          boxShadow: "0 2px 12px rgba(15,23,42,0.08)",
          border: "1px solid rgba(0,0,0,0.06)",
        }}
      >
        <input
          ref={inputRef}
          className="flex-1 bg-transparent text-sm outline-none text-slate-800 placeholder-slate-400"
          placeholder={isStreaming ? "助手正在回复，你也可以继续说…" : "说点关于你的事…"}
          value={draft}
          disabled={isInputDisabled}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && draft.trim()) {
              e.preventDefault();
              handleSend();
            }
          }}
        />

        {/* Voice input — real recording, with animation + error micro-feedback */}
        <div className="relative">
          <button
            type="button"
            onClick={handleVoiceClick}
            onPointerDown={() => console.log("[ha-voice] RAW POINTER DOWN on mic button")}
            className="flex items-center justify-center rounded-full transition-transform transition-colors active:scale-95"
            style={{
              width: "44px",
              height: "44px",
              color:
                voiceStatus === "recording"
                  ? "white"
                  : voiceStatus === "transcribing"
                  ? "#C4786B"
                  : voiceStatus === "error"
                  ? "white"
                  : "#94a3b8",
              flexShrink: 0,
              cursor: "pointer",
              background:
                voiceStatus === "recording"
                  ? "#C0392B"
                  : voiceStatus === "transcribing"
                  ? "rgba(196,120,107,0.10)"
                  : voiceStatus === "error"
                  ? "#D97706"
                  : "rgba(148,163,184,0.06)",
              border:
                voiceStatus === "error"
                  ? "2px solid rgba(217,119,6,0.85)"
                  : voiceStatus === "recording"
                  ? "2px solid rgba(192,57,43,0.9)"
                  : "2px solid rgba(148,163,184,0.18)",
              boxShadow:
                voiceStatus === "recording"
                  ? "0 0 0 10px rgba(192,57,43,0.10), 0 0 0 18px rgba(192,57,43,0.05)"
                  : voiceStatus === "error"
                  ? "0 0 0 6px rgba(217,119,6,0.18)"
                  : undefined,
              animation:
                voiceStatus === "recording"
                  ? "voicePulse 1.05s ease-in-out infinite"
                  : voiceStatus === "error"
                  ? "voiceShake 0.5s ease-in-out 1"
                  : undefined,
            }}
            title={
              voiceStatus === "recording"
                ? "停止录音并识别"
                : voiceStatus === "transcribing"
                ? "点击取消"
                : "语音输入"
            }
          >
            {voiceStatus === "transcribing" ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ animation: "spin 0.85s linear infinite", transformOrigin: "50% 50%" }}>
                <path d="M21 12a9 9 0 1 1-6.2-8.55" />
                <path d="M21 3v6h-6" />
              </svg>
            ) : (
              <IconMic />
            )}
          </button>

          {voiceStatus === "recording" && (
            <div className="absolute -top-9 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2 py-1 rounded-full z-10"
                 style={{ background: "rgba(192,57,43,0.95)" }}>
              {[0, 1, 2].map((i) => (
                <span key={i} className="inline-block w-1 rounded-full"
                      style={{
                        height: `${10 + i * 2}px`,
                        background: "#fecaca",
                        transformOrigin: "bottom",
                        animation: `voiceWave 0.7s ease-in-out ${i * 0.15}s infinite`,
                      }}
                />
              ))}
              <span className="text-[10px] font-medium text-white/95 ml-1 whitespace-nowrap">
                点击停止
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => handleSend()}
          disabled={!draft.trim() || isInputDisabled}
          className="flex items-center justify-center rounded-full transition active:scale-95 disabled:opacity-40"
          style={{ width: "36px", height: "36px", background: "#8B3A3A", flexShrink: 0 }}
          title={isStreaming ? "发送并打断上一条回复" : "发送"}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="white" stroke="none">
            <path d="M22 2L11 13" stroke="white" strokeWidth="2" strokeLinecap="round" fill="none" />
            <path d="M22 2L15 22l-4-9-9-4 20-7z" />
          </svg>
        </button>
      </div>

      {insightToast.length > 0 && (
        <div className="pointer-events-none absolute left-4 right-4 bottom-24 z-20">
          <div
            className="rounded-2xl px-4 py-3 shadow-lg"
            style={{
              background: "rgba(255,255,255,0.96)",
              border: insightJustUpdated ? "1px solid rgba(196,120,107,0.45)" : "1px solid rgba(15,23,42,0.08)",
              boxShadow: "0 10px 28px rgba(15,23,42,0.14)",
              backdropFilter: "blur(10px)",
            }}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="text-sm" style={{ color: "#8B3A3A" }}>✧</span>
              <p className="text-xs font-semibold text-slate-900">
                {insightToast[0] ?? "对你的了解增加了"}
              </p>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes bounce {
          0%, 60%, 100% { transform: translateY(0); }
          30% { transform: translateY(-5px); }
        }
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
        @keyframes voicePulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.82; transform: scale(1.10); }
        }
        @keyframes voiceShake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-3px); }
          40% { transform: translateX(3px); }
          60% { transform: translateX(-2px); }
          80% { transform: translateX(2px); }
        }
        @keyframes voiceWave {
          0%, 100% { transform: scaleY(0.4); opacity: 0.7; }
          50% { transform: scaleY(1.2); opacity: 1; }
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

function historyToMessages(history: OnboardSessionHistoryItem[]): Message[] {
  return history.map((item, index) => ({
    id: index + 1,
    from: item.role === "assistant" ? "ai" : "user",
    text: item.content,
  }));
}

function friendlyExtractionError(error: Error): string {
  if (error instanceof ApiError) {
    if (error.code === "USER_ONBOARD_AI_UNAVAILABLE") {
      return "助手现在有点忙，特质提炼还没完成。你可以稍等几秒再试。";
    }
    if (error.code === "USER_ONBOARD_VALIDATION_FAILED") {
      return "现在的信息还不够完整，再多聊一点，我们才能更准确地提炼你的特质。";
    }
    if (error.code === "ONBOARD_SESSION_UNAVAILABLE") {
      return "当前对话还没准备好，请退出后重新进入或稍后再试。";
    }
  }

  return error.message || "提取失败，请重试";
}
