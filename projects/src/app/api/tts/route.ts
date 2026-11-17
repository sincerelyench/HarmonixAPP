import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDoubaoRealtimeTtsConfig } from "@/lib/ha2-ai-config";
import { toHttpTtsSpeaker } from "@/lib/tts-speaker";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface TTSRequestBody {
  text: string;
  voice?: string;
  speed?: number;
  format?: "mp3" | "wav" | "pcm" | "ogg_opus";
  sampleRate?: number;
  /** When true, flush each decoded audio chunk instead of buffering a full file. */
  stream?: boolean;
}

interface DoubaoTtsChunk {
  code?: number;
  message?: string;
  data?: unknown;
}

function clampInt(value: number | undefined, min: number, max: number, fallback: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(value)));
}

function pickFormat(body: TTSRequestBody): "mp3" | "wav" | "pcm" | "ogg_opus" {
  if (body.format === "mp3" || body.format === "wav" || body.format === "pcm" || body.format === "ogg_opus") {
    return body.format;
  }
  return "mp3";
}

function contentTypeForFormat(format: "mp3" | "wav" | "pcm" | "ogg_opus"): string {
  switch (format) {
    case "mp3":
      return "audio/mpeg";
    case "wav":
      return "audio/wav";
    case "pcm":
      return "audio/pcm";
    case "ogg_opus":
      return "audio/ogg";
    default:
      return "audio/mpeg";
  }
}

function extractAudioBytesFromChunk(chunk: DoubaoTtsChunk, format: string): Uint8Array | null {
  const rawData = chunk.data;
  if (!rawData || typeof rawData !== "object") return null;
  const payload = rawData as { audio_data?: unknown; audio?: unknown; base64?: unknown };
  const candidate =
    (payload as { audio_data?: unknown }).audio_data ??
    (payload as { audio?: unknown }).audio ??
    (payload as { base64?: unknown }).base64 ??
    rawData;
  if (typeof candidate === "string") {
    try {
      const buffer = Buffer.from(candidate, "base64");
      return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    } catch {
      return null;
    }
  }
  if (candidate instanceof Uint8Array) return candidate;
  if (candidate instanceof ArrayBuffer) return new Uint8Array(candidate);
  if (Buffer.isBuffer(candidate)) {
    return new Uint8Array(candidate.buffer, candidate.byteOffset, candidate.byteLength);
  }
  if (format === "pcm" && typeof candidate === "object") {
    const asArray = (candidate as { bytes?: unknown }).bytes;
    if (typeof asArray === "string") {
      try {
        const buffer = Buffer.from(asArray, "base64");
        return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
      } catch {
        return null;
      }
    }
  }
  return null;
}

function isOkTtsCode(code: number | undefined): boolean {
  return code === undefined || code === 0 || code === 20000000;
}

/**
 * Doubao unidirectional TTS already emits JSON lines with base64 audio.
 * Forward those bytes as soon as the first chunk exists so playback can start
 * before the utterance is fully synthesized.
 */
async function streamDoubaoAudio(
  upstream: Response,
  format: "mp3" | "wav" | "pcm" | "ogg_opus",
  sampleRate: number,
  timeoutId: ReturnType<typeof setTimeout>,
): Promise<Response> {
  const reader = upstream.body!.getReader();
  const decoder = new TextDecoder("utf-8");
  let tail = "";
  const parsed: DoubaoTtsChunk[] = [];

  const consumeLines = (flushTail: boolean) => {
    const lines = tail.split(/\r?\n/);
    tail = flushTail ? "" : (lines.pop() ?? "");
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      try {
        parsed.push(JSON.parse(line) as DoubaoTtsChunk);
      } catch {
        // ignore non-json noise
      }
    }
  };

  const nextChunk = async (): Promise<DoubaoTtsChunk | null> => {
    while (parsed.length === 0) {
      const { done, value } = await reader.read();
      if (value && value.byteLength > 0) {
        tail += decoder.decode(value, { stream: !done });
      }
      if (done) {
        tail += decoder.decode();
        consumeLines(true);
        break;
      }
      consumeLines(false);
    }
    return parsed.shift() ?? null;
  };

  const finish = () => clearTimeout(timeoutId);
  let first: Uint8Array | null = null;
  let failure: string | null = null;

  while (!first && !failure) {
    const chunk = await nextChunk();
    if (!chunk) {
      failure = "语音合成失败，未返回音频";
      break;
    }
    if (typeof chunk.code === "number" && !isOkTtsCode(chunk.code)) {
      failure = chunk.message
        ? `语音合成失败：${chunk.message}`
        : `语音合成失败：code=${chunk.code}`;
      break;
    }
    const audio = extractAudioBytesFromChunk(chunk, format);
    if (audio && audio.byteLength > 0) {
      first = audio;
      break;
    }
    if (chunk.code === 20000000) {
      failure = "语音合成失败，未返回音频";
      break;
    }
  }

  if (!first) {
    finish();
    await reader.cancel().catch(() => undefined);
    return NextResponse.json({ error: failure || "语音合成失败，未返回音频" }, { status: 502 });
  }

  const firstChunk = first;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        controller.enqueue(firstChunk);
        while (true) {
          const chunk = await nextChunk();
          if (!chunk) break;
          if (typeof chunk.code === "number" && !isOkTtsCode(chunk.code)) break;
          const audio = extractAudioBytesFromChunk(chunk, format);
          if (audio && audio.byteLength > 0) controller.enqueue(audio);
          if (chunk.code === 20000000) break;
        }
        controller.close();
      } catch {
        try {
          controller.close();
        } catch {
          // already closed
        }
      } finally {
        finish();
      }
    },
    cancel() {
      finish();
      void reader.cancel();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": format === "pcm" ? "audio/pcm" : contentTypeForFormat(format),
      "X-Audio-Format": format === "pcm" ? "pcm_s16le" : format,
      "X-Audio-Sample-Rate": String(sampleRate),
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      "X-Accel-Buffering": "no",
    },
  });
}

export async function POST(request: NextRequest) {
  const ttsConfig = getDoubaoRealtimeTtsConfig();

  try {
    const body = (await request.json()) as TTSRequestBody;
    const text = (body.text ?? "").trim();
    if (!text) {
      return NextResponse.json({ error: "text 不能为空" }, { status: 400 });
    }
    if (text.length > 1000) {
      return NextResponse.json({ error: "单次合成文本不超过 1000 字" }, { status: 400 });
    }

    if (!ttsConfig) {
      return NextResponse.json(
        { error: "当前环境暂未配置 TTS 服务" },
        { status: 501 },
      );
    }

    const format = pickFormat(body);
    const sampleRate =
      body.sampleRate && [8000, 16000, 22050, 24000, 32000, 44100, 48000].includes(body.sampleRate)
        ? body.sampleRate
        : 24000;
    const speechRate = clampInt(body.speed, -50, 100, 0);

    const requestId = randomUUID().replace(/-/g, "");
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), ttsConfig.timeoutMs);

    const upstream = await fetch(ttsConfig.synthesizeUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Api-App-Id": ttsConfig.appId,
        "X-Api-Access-Key": ttsConfig.accessToken,
        "X-Api-Resource-Id": ttsConfig.resourceId,
        "X-Api-Request-Id": requestId,
      },
      body: JSON.stringify({
        user: { uid: `ha2-${requestId.slice(0, 8)}` },
        // Unidirectional HTTP TTS; namespace is optional. Speaker must be
        // seed-tts-2.0 `*_uranus_bigtts` (iOS jupiter ids are mapped below).
        req_params: {
          text,
          speaker: toHttpTtsSpeaker(body.voice || ttsConfig.defaultSpeaker),
          audio_params: {
            format,
            sample_rate: sampleRate,
            speech_rate: speechRate,
            loudness_rate: 0,
          },
          additions: "{}",
        },
      }),
      signal: controller.signal,
    });

    if (!upstream.ok || !upstream.body) {
      clearTimeout(timeoutId);
      const textBody = await upstream.text().catch(() => "");
      const upstreamMsg = (() => {
        try {
          const parsed = JSON.parse(textBody || "{}") as { message?: unknown; error?: unknown };
          if (typeof parsed.message === "string" && parsed.message) return parsed.message;
          if (typeof parsed.error === "string" && parsed.error) return parsed.error;
        } catch {
          // ignore
        }
        return textBody.trim().slice(0, 160);
      })();
      return NextResponse.json(
        {
          error: upstreamMsg || "语音合成失败，请重试或改用浏览器朗读",
        },
        { status: upstream.status >= 400 ? upstream.status : 502 },
      );
    }

    if (body.stream === true) {
      return await streamDoubaoAudio(upstream, format, sampleRate, timeoutId);
    }

    clearTimeout(timeoutId);

    const reader = upstream.body.getReader();
    const decoder = new TextDecoder("utf-8");
    const rawChunks: Uint8Array[] = [];
    const resultChunks: Uint8Array[] = [];
    let tail = "";
    let finalCode: number | null = null;
    let finalMessage: string | null = null;
    let audioSeen = false;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.byteLength > 0) {
        rawChunks.push(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
      }
      tail += decoder.decode(value, { stream: true });
      const lines = tail.split(/\r?\n/);
      tail = lines.pop() ?? "";
      for (const raw of lines) {
        const line = raw.trim();
        if (!line) continue;
        let parsed: DoubaoTtsChunk | null = null;
        try {
          parsed = JSON.parse(line) as DoubaoTtsChunk;
        } catch {
          continue;
        }
        if (!parsed || typeof parsed !== "object") continue;
        if (typeof parsed.code === "number") finalCode = parsed.code;
        if (typeof parsed.message === "string") finalMessage = parsed.message;
        const audio = extractAudioBytesFromChunk(parsed, format);
        if (audio && audio.byteLength > 0) {
          audioSeen = true;
          resultChunks.push(audio);
        }
      }
    }

    if (tail) {
      const line = tail.trim();
      if (line) {
        try {
          const parsed = JSON.parse(line) as DoubaoTtsChunk;
          if (typeof parsed.code === "number") finalCode = parsed.code;
          if (typeof parsed.message === "string") finalMessage = parsed.message;
          const audio = extractAudioBytesFromChunk(parsed, format);
          if (audio && audio.byteLength > 0) {
            audioSeen = true;
            resultChunks.push(audio);
          }
        } catch {
          // ignore
        }
      }
    }

    // 容错：如果所有 chunk 都没有 base64 audio_data（常见于 endpoint 格式差异），
    // 但最终状态是 OK / 20000000（成功），那就把 raw bytes 直接当音频返回。
    if (!audioSeen && rawChunks.length > 0) {
      const succeeded = finalCode === 0 || finalCode === 20000000 || finalCode === null;
      if (succeeded) {
        audioSeen = true;
        resultChunks.push(...rawChunks);
      }
    }

    // 最终检查：如果成功且返回的字节以 "{" 开头（说明是 JSON events 被当成 raw 直接塞 resultChunks 了），
    // 就重新按行解析，所有行的 base64 data 解出来拼接，否则直接当二进制返回（兼容 raw audio 流）。
    if (audioSeen && resultChunks.length > 0) {
      const headBytes = (() => {
        for (const c of resultChunks) {
          if (c.byteLength > 0) return c.slice(0, 4);
        }
        return new Uint8Array(0);
      })();
      if (headBytes.length > 0 && headBytes[0] === 0x7b /* { */) {
        // 说明是 JSON 行事件 -> 从全部 raw bytes 里再解一次 base64 data 字段（上面 reader 解码按行 split 可能导致 base64 被截断在多行之间）
        const total = resultChunks.reduce((acc, c) => acc + c.byteLength, 0);
        const buf = new Uint8Array(total);
        let off = 0;
        for (const c of resultChunks) {
          buf.set(c, off);
          off += c.byteLength;
        }
        const text = new TextDecoder("utf-8").decode(buf);
        const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        const audioParts: Uint8Array[] = [];
        let foundAudioFromJsonLines = false;
        let lastCode: number | null = null;
        for (const line of lines) {
          try {
            const parsed = JSON.parse(line) as { code?: number; message?: string; data?: unknown };
            if (typeof parsed.code === "number") lastCode = parsed.code;
            const raw =
              (parsed as { audio_data?: unknown }).audio_data ??
              (parsed as { audio?: unknown }).audio ??
              (parsed as { base64?: unknown }).base64 ??
              (parsed as { data?: unknown }).data;
            if (typeof raw === "string" && raw.length > 0) {
              try {
                const b = Buffer.from(raw, "base64");
                if (b.byteLength > 0) {
                  audioParts.push(new Uint8Array(b.buffer, b.byteOffset, b.byteLength));
                  foundAudioFromJsonLines = true;
                }
              } catch {
                // ignore
              }
            }
          } catch {
            // ignore: 不是 JSON 行，那是音频 raw bytes 行就跳过
          }
        }
        if (foundAudioFromJsonLines) {
          const total2 = audioParts.reduce((a, b2) => a + b2.byteLength, 0);
          const merged2 = new Uint8Array(total2);
          let o2 = 0;
          for (const p of audioParts) {
            merged2.set(p, o2);
            o2 += p.byteLength;
          }
          return new NextResponse(
            merged2.buffer.slice(merged2.byteOffset, merged2.byteOffset + merged2.byteLength),
            {
              status: 200,
              headers: {
                "Content-Type": contentTypeForFormat(format),
                "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
              },
            }
          );
        }
        // 没解到 base64 audio，但 head 是 { -> JSON 事件流其实不带音频
        const codeError =
          lastCode !== null && lastCode !== 0 && lastCode !== 20000000 ? `code=${lastCode}` : "";
        const msg = (() => {
          for (const line of lines) {
            try {
              const p = JSON.parse(line) as { message?: string };
              if (typeof p.message === "string" && p.message) return p.message;
            } catch {
              // ignore
            }
          }
          return "";
        })();
        const detail = [codeError, msg].filter(Boolean).join(" ");
        return NextResponse.json(
          { error: detail ? `语音合成失败：${detail}` : "语音合成失败，未返回音频" },
          { status: 502 }
        );
      }
    }

    if (!audioSeen || resultChunks.length === 0) {
      const codeError =
        finalCode !== null && finalCode !== 0 && finalCode !== 20000000 ? `code=${finalCode}` : "";
      const detail = [codeError, finalMessage || ""].filter(Boolean).join(" ");
      return NextResponse.json(
        { error: detail ? `语音合成失败：${detail}` : "语音合成失败，未返回音频" },
        { status: 502 },
      );
    }

    const totalLen = resultChunks.reduce((acc, c) => acc + c.byteLength, 0);
    const merged = new Uint8Array(totalLen);
    let offset = 0;
    for (const chunk of resultChunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }

    return new NextResponse(merged.buffer.slice(merged.byteOffset, merged.byteOffset + merged.byteLength), {
      status: 200,
      headers: {
        "Content-Type": contentTypeForFormat(format),
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      },
    });
  } catch (err) {
    const msg =
      err instanceof Error && err.name === "AbortError"
        ? "语音合成超时，请重试"
        : err instanceof Error
          ? err.message
          : "未知错误";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
