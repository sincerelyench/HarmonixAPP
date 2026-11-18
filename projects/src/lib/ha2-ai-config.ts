import { existsSync } from "fs";
import path from "path";
import { config as loadDotenv } from "dotenv";
import { IOS_DEFAULT_TTS_SPEAKER } from "@/lib/tts-speaker";

export { IOS_DEFAULT_TTS_SPEAKER } from "@/lib/tts-speaker";

let envLoaded = false;

function loadProjectEnv() {
  if (envLoaded) return;
  const candidates = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "../.env"),
  ];
  for (const envPath of candidates) {
    if (existsSync(envPath)) {
      loadDotenv({ path: envPath, override: false });
    }
  }
  envLoaded = true;
}

export function getDoubaoSdkConfig() {
  loadProjectEnv();
  const apiKey = process.env.DOUBAO_API_KEY;
  const modelBaseUrl = process.env.DOUBAO_BASE_URL;
  if (!apiKey || !modelBaseUrl) {
    throw new Error("DOUBAO_API_KEY 或 DOUBAO_BASE_URL 未配置");
  }
  return {
    apiKey,
    baseUrl: modelBaseUrl,
    modelBaseUrl,
  };
}

/** Chat/summary/insight model. lite/mini endpoints can be closed while pro stays open. */
export function getDoubaoChatModel() {
  loadProjectEnv();
  return process.env.DOUBAO_LLM_MODEL?.trim() || "doubao-seed-2-0-pro-260215";
}

export function getDoubaoSpeechAsrConfig() {
  loadProjectEnv();
  const apiKey = process.env.DOUBAO_SPEECH_API_KEY;
  const resourceId =
    process.env.DOUBAO_SPEECH_RESOURCE_ID || "volc.seedasr.sauc.duration";
  const recognizeUrl =
    process.env.DOUBAO_SPEECH_RECOGNIZE_URL ||
    "https://openspeech.bytedance.com/api/v3/auc/bigmodel/recognize/flash";
  const timeoutSeconds = Number(process.env.DOUBAO_SPEECH_TIMEOUT_SECONDS || "25");

  if (!apiKey || !resourceId) {
    return null;
  }

  return {
    apiKey,
    resourceId,
    recognizeUrl,
    timeoutMs: Number.isFinite(timeoutSeconds) ? Math.max(timeoutSeconds, 1) * 1000 : 25000,
  };
}

export function getDoubaoSaucAsrConfig() {
  loadProjectEnv();
  const wsUrl = process.env.DOUBAO_SAUC_ASR_WS_URL;
  const apiKey = process.env.DOUBAO_SAUC_ASR_API_KEY;
  const resourceId =
    process.env.DOUBAO_SAUC_ASR_RESOURCE_ID || "volc.seedasr.sauc.duration";

  if (!wsUrl || !apiKey || !resourceId) {
    return null;
  }

  return {
    wsUrl,
    apiKey,
    resourceId,
  };
}

export function getDoubaoRealtimeTtsConfig() {
  loadProjectEnv();
  const appId = process.env.DOUBAO_REALTIME_APP_ID;
  const accessToken = process.env.DOUBAO_REALTIME_ACCESS_TOKEN;
  const resourceId =
    process.env.DOUBAO_TTS_RESOURCE_ID ||
    process.env.DOUBAO_REALTIME_TTS_RESOURCE_ID ||
    "seed-tts-2.0";
  const synthesizeUrl =
    process.env.DOUBAO_TTS_SYNTHESIZE_URL ||
    "https://openspeech.bytedance.com/api/v3/tts/unidirectional";
  // Logical default = iOS VoiceToneOption.default (vv / jupiter). `/api/tts`
  // maps jupiter → uranus via `toHttpTtsSpeaker` for seed-tts-2.0 HTTP.
  const defaultSpeaker =
    process.env.DOUBAO_TTS_SPEAKER ||
    process.env.DOUBAO_REALTIME_TTS_SPEAKER ||
    IOS_DEFAULT_TTS_SPEAKER;
  const timeoutSeconds = Number(process.env.DOUBAO_TTS_TIMEOUT_SECONDS || "30");

  if (!appId || !accessToken) {
    return null;
  }

  return {
    appId,
    accessToken,
    resourceId,
    synthesizeUrl,
    defaultSpeaker,
    timeoutMs: Number.isFinite(timeoutSeconds) ? Math.max(timeoutSeconds, 1) * 1000 : 30000,
  };
}

export function getBackendApiBase() {
  loadProjectEnv();
  const origin = (process.env.HA2_BACKEND_ORIGIN || "http://127.0.0.1:8000").replace(/\/+$/, "");
  const prefix = (process.env.API_PREFIX || "/ha/api/v1").replace(/\/+$/, "");
  return `${origin}${prefix}`;
}
