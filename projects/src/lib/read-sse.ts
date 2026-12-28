/** Reassemble SSE across arbitrary ReadableStream chunks. Splitting on each chunk drops events. */

export interface SseJsonEvent {
  content?: unknown;
  error?: unknown;
  [key: string]: unknown;
}

export async function readSseJson(
  stream: ReadableStream<Uint8Array>,
  onEvent: (event: SseJsonEvent) => void,
): Promise<void> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      pending += decoder.decode(value ?? new Uint8Array(), { stream: !done });
      const lines = pending.split("\n");
      pending = done ? "" : (lines.pop() ?? "");
      for (const raw of lines) {
        const line = raw.trim();
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (!data || data === "[DONE]") continue;
        try {
          const parsed = JSON.parse(data) as SseJsonEvent;
          if (parsed && typeof parsed === "object") onEvent(parsed);
        } catch {
          // Wait for a later chunk only when the line itself was incomplete.
          // A complete line that is not JSON is ignored so raw protocol text
          // never lands in the chat bubble.
        }
      }
      if (done) break;
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // The stream may already have released the reader on close.
    }
  }
}

export function sseEventText(event: SseJsonEvent): string {
  const content = event.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) =>
        typeof part === "object" && part && "text" in part && typeof part.text === "string"
          ? part.text
          : "",
      )
      .join("");
  }
  return "";
}

export function sseEventError(event: SseJsonEvent): string {
  return typeof event.error === "string" ? event.error.trim() : "";
}
