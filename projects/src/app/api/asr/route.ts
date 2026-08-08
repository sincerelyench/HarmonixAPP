import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDoubaoSpeechAsrConfig } from "@/lib/ha2-ai-config";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface ASRRequestBody {
  base64Data?: string;
  url?: string;
  format?: "wav" | "mp3" | "ogg_opus" | "m4a" | "webm";
}

function normalizeAudioFormat(format?: ASRRequestBody["format"]) {
  if (format === "mp3" || format === "m4a" || format === "wav" || format === "ogg_opus") {
    return format;
  }
  if (format === "webm") {
    return "ogg_opus";
  }
  return undefined;
}

function inferFromMime(mimeOrFilename: string): ASRRequestBody["format"] {
  const t = (mimeOrFilename || "").toLowerCase();
  if (t.includes("mpeg") || t.includes("mp3")) return "mp3";
  if (t.includes("aac") || t.includes("m4a") || t.includes("mp4")) return "m4a";
  if (t.includes("opus") || t.includes("ogg") || t.includes("webm")) return "ogg_opus";
  if (t.includes("wav") || t.includes("wave")) return "wav";
  return undefined;
}

function inferFromFilename(filename: string): ASRRequestBody["format"] {
  const f = (filename || "").toLowerCase();
  if (f.endsWith(".mp3")) return "mp3";
  if (f.endsWith(".m4a") || f.endsWith(".aac") || f.endsWith(".mp4")) return "m4a";
  if (f.endsWith(".wav")) return "wav";
  if (f.endsWith(".ogg") || f.endsWith(".opus") || f.endsWith(".webm")) return "ogg_opus";
  return "ogg_opus";
}

/** Collapse exact 2× concatenations Doubao sometimes returns as one string. */
function collapseRepeatedAsr(text: string): string {
  const t = text.trim();
  if (t.length < 4) return t;
  if (t.length % 2 === 0) {
    const half = t.length / 2;
    if (t.slice(0, half) === t.slice(half)) return t.slice(0, half);
  }
  return t;
}

function joinUtteranceTexts(utterances: unknown): string {
  if (!Array.isArray(utterances)) return "";
  const parts: string[] = [];
  for (const item of utterances) {
    if (!item || typeof item !== "object") continue;
    const text = (item as { text?: unknown }).text;
    if (typeof text === "string" && text.trim()) {
      const next = text.trim();
      if (parts.length === 0 || parts[parts.length - 1] !== next) parts.push(next);
    }
  }
  return parts.join("");
}

/**
 * Prefer Doubao's already-complete `result.text`.
 * Do NOT also concatenate nested `utterances[].text` — that duplicates the full transcript
 * (e.g. result.text="你好世界" + utterances=["你好","世界"] → "你好世界你好世界").
 */
function extractText(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const root = payload as Record<string, unknown>;
  const result =
    root.result && typeof root.result === "object"
      ? (root.result as Record<string, unknown>)
      : null;
  const data =
    root.data && typeof root.data === "object"
      ? (root.data as Record<string, unknown>)
      : null;

  const primaryCandidates = [root.text, result?.text, data?.text, root.transcript, result?.transcript];
  for (const c of primaryCandidates) {
    if (typeof c === "string" && c.trim()) {
      return collapseRepeatedAsr(c.trim());
    }
  }

  const fromUtterances =
    joinUtteranceTexts(result?.utterances) ||
    joinUtteranceTexts(data?.utterances) ||
    joinUtteranceTexts(root.utterances);
  if (fromUtterances) return collapseRepeatedAsr(fromUtterances);

  return "";
}

const NOT_CONFIGURED_MESSAGE =
  "语音输入功能即将上线，请继续使用文字输入";

export async function POST(request: NextRequest) {
  try {
    const contentType = (request.headers.get("content-type") || "").toLowerCase();
    let base64: string = "";
    let format: ASRRequestBody["format"] = undefined;

    if (contentType.startsWith("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!file || !(file instanceof File)) {
        return NextResponse.json(
          { error: "multipart/form-data 模式下 `file` 字段必填" },
          { status: 400 },
        );
      }
      const rawFormat = (form.get("format") as string | null)?.trim();
      format = normalizeAudioFormat(
        (rawFormat as ASRRequestBody["format"]) || inferFromMime(file.type || file.name),
      );
      if (!format) {
        format = inferFromFilename(file.name);
      }
      const arr = new Uint8Array(await file.arrayBuffer());
      let bin = "";
      for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
      base64 = btoa(bin);
    } else if (contentType.includes("application/json")) {
      const body = (await request.json()) as ASRRequestBody;
      if (!body.base64Data && !body.url) {
        return NextResponse.json(
          { error: "base64Data 或 url 必填一项" },
          { status: 400 },
        );
      }
      if (!body.base64Data) {
        return NextResponse.json({ error: "当前仅支持 base64 音频上传" }, { status: 400 });
      }
      base64 = body.base64Data.includes(",")
        ? body.base64Data.split(",").pop() ?? body.base64Data
        : body.base64Data;
      format = normalizeAudioFormat(body.format);
    } else {
      return NextResponse.json(
        { error: "Content-Type 仅支持 multipart/form-data 或 application/json" },
        { status: 400 },
      );
    }

    const asrConfig = getDoubaoSpeechAsrConfig();
    if (!asrConfig) {
      return NextResponse.json({ error: NOT_CONFIGURED_MESSAGE }, { status: 503 });
    }
    const { apiKey, resourceId, recognizeUrl, timeoutMs } = asrConfig;
    const audioFormat = format;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const response = await fetch(recognizeUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Api-Key": apiKey,
        "X-Api-Resource-Id": resourceId,
        "X-Api-Request-Id": randomUUID().replace(/-/g, ""),
        "X-Api-Sequence": "1",
      },
      body: JSON.stringify({
        user: { uid: "ha2-web" },
        audio: {
          data: base64,
          ...(audioFormat ? { format: audioFormat } : {}),
        },
        request: {
          model_name: "bigmodel",
          enable_itn: true,
        },
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    const result = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    const apiStatusCode = response.headers.get("x-api-status-code");
    const apiMessage = response.headers.get("x-api-message");

    const isGrantError =
      (typeof result.message === "string" &&
        (result.message.includes("resource not granted") ||
          result.message.includes("resource_id"))) ||
      (apiStatusCode && /^450000/.test(apiStatusCode));

    if (!response.ok || isGrantError) {
      const upstream =
        (typeof result.message === "string" && result.message) ||
        (typeof result.error === "string" && result.error) ||
        "";
      const error = isGrantError ? NOT_CONFIGURED_MESSAGE : upstream || "语音识别失败，请重试或改用文字输入";
      return NextResponse.json({ error }, { status: 503 });
    }

    if (apiStatusCode && apiStatusCode !== "20000000") {
      if (apiStatusCode === "20000003" || apiMessage?.includes("no valid speech")) {
        const durationSec =
          result.audio_info &&
          typeof (result.audio_info as { duration?: unknown }).duration === "number"
            ? ((result.audio_info as { duration: number }).duration / 1000)
            : null;
        return NextResponse.json({ text: "", duration: durationSec });
      }
      return NextResponse.json(
        {
          error: apiMessage || "语音识别失败，请重试或改用文字输入",
        },
        { status: 503 },
      );
    }

    const durationRaw =
      (result.audio_info &&
        typeof (result.audio_info as { duration?: unknown }).duration === "number")
        ? ((result.audio_info as { duration: number }).duration / 1000)
        : typeof (result.result as { duration?: unknown } | undefined)?.duration === "number"
          ? ((result.result as { duration: number }).duration as unknown as number)
          : null;

    return NextResponse.json({
      text: extractText(result),
      duration: durationRaw,
    });
  } catch (err) {
    const msg =
      err instanceof Error && err.name === "AbortError"
        ? "语音识别超时，请重试或改用文字输入"
        : err instanceof Error
          ? err.message
          : "未知错误";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
