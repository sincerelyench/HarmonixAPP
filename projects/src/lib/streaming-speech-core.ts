/** Split a growing assistant reply into pieces that can be spoken now. */

const HARD_BREAK = /[。！？!?\n；;]/;

export function takeSpeakable(
  pending: string,
  flushAll = false,
): { pieces: string[]; rest: string } {
  const pieces: string[] = [];
  let buf = pending;
  while (buf) {
    const hardAt = buf.search(HARD_BREAK);
    if (hardAt >= 0) {
      const piece = buf.slice(0, hardAt + 1).trim();
      buf = buf.slice(hardAt + 1);
      if (piece) pieces.push(piece);
      continue;
    }
    const softAt = buf.search(/[，,、]/);
    if (softAt >= 12) {
      const piece = buf.slice(0, softAt + 1).trim();
      buf = buf.slice(softAt + 1);
      if (piece) pieces.push(piece);
      continue;
    }
    if (buf.length >= 40) {
      const piece = buf.slice(0, 40).trim();
      buf = buf.slice(40);
      if (piece) pieces.push(piece);
      continue;
    }
    break;
  }
  if (flushAll && buf.trim()) {
    pieces.push(buf.trim());
    buf = "";
  }
  return { pieces, rest: buf };
}

/** Pull complete SSE `data:` payloads. Keep a partial trailing line. */
export function consumeSseData(buffer: string): { payloads: string[]; rest: string } {
  const lines = buffer.split("\n");
  const rest = lines.pop() ?? "";
  const payloads: string[] = [];
  for (const line of lines) {
    const trimmed = line.replace(/\r$/, "").trim();
    if (!trimmed.startsWith("data:")) continue;
    const payload = trimmed.slice(5).trim();
    if (payload) payloads.push(payload);
  }
  return { payloads, rest };
}

export function textFromSsePayload(payload: string): {
  text?: string;
  done?: boolean;
  error?: string;
} {
  if (payload === "[DONE]") return { done: true };
  try {
    const parsed = JSON.parse(payload) as {
      content?: unknown;
      text?: unknown;
      error?: unknown;
      type?: unknown;
      message?: unknown;
    };
    if (typeof parsed.error === "string" && parsed.error) return { error: parsed.error };
    if (parsed.type === "error") {
      const message =
        typeof parsed.message === "string"
          ? parsed.message
          : typeof parsed.error === "string"
            ? parsed.error
            : "助手暂时无法回复";
      return { error: message };
    }
    if (typeof parsed.content === "string" && parsed.content) return { text: parsed.content };
    if (parsed.type === "delta" && typeof parsed.text === "string" && parsed.text) {
      return { text: parsed.text };
    }
    if (parsed.type === "done") return { done: true };
    return {};
  } catch {
    return {};
  }
}
