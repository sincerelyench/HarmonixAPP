/**
 * Display-only cleanup for assistant replies. The chat model occasionally
 * leaks its internal protocol markup (`<seed:tool_call>…`, `<profile>…`) or
 * markdown emphasis as plain text; strip those so raw metadata never reaches
 * the chat bubble or the persisted transcript.
 */
const INTERNAL_BLOCK_TAGS = ["seed:tool_call", "profile"] as const;

export function sanitizeAssistantDisplayText(text: string): string {
  if (!text) return "";
  let out = text;
  for (const tag of INTERNAL_BLOCK_TAGS) {
    const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(
      new RegExp(`<${escaped}[^>]*>[\\s\\S]*?</${escaped}>`, "g"),
      "",
    );
    const open = out.search(new RegExp(`<${escaped}[^>]*>`));
    if (open >= 0) out = out.slice(0, open);
    out = out.replace(new RegExp(`</?${escaped}[^>]*>`, "g"), "");
  }
  // Markdown emphasis/headings are not rendered in chat bubbles; keep the words.
  out = out
    .replace(/^\s*#{1,6}\s+/gm, "")
    .replace(/\*\*([^*\n]+)\*\*/g, "$1")
    .replace(/\*\*/g, "");
  return out.trim();
}
