/**
 * Display-only cleanup for assistant replies. The chat model occasionally
 * leaks its internal `<seed:tool_call>…</seed:tool_call>` markup as plain
 * text; strip those blocks so raw protocol text never reaches the chat bubble
 * or the persisted transcript.
 */
export function sanitizeAssistantDisplayText(text: string): string {
  if (!text) return "";
  let out = text.replace(
    /<seed:tool_call[^>]*>[\s\S]*?<\/seed:tool_call>/g,
    "",
  );
  const open = out.search(/<seed:tool_call[^>]*>/);
  if (open >= 0) out = out.slice(0, open);
  out = out.replace(/<\/?seed:tool_call[^>]*>/g, "");
  return out.trim();
}
