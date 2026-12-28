/**
 * Server-side daily proactive "Today" message.
 *
 * Deterministically composes a companion message from the Today brief and
 * stores it per (user, date) in `ha2_proactive_messages` + appends it to the
 * companion thread so the bot proactively reaches out even before the user
 * opens the app. Deduplicated per user per day. LLM only phrases the brief;
 * no scoring / ranking / match state changes.
 */

import { ensureHa2Schema, getDbPool } from "@/lib/db";
import { todayDateKey, type TodayBrief } from "@/lib/today";
import { buildTodayBriefForUser } from "@/lib/today-server";

export function composeTodayProactiveMessage(brief: TodayBrief): string {
  const lines: string[] = ["早上好，今天的 Today 给你准备好了。"];
  if (brief.summary) lines.push(brief.summary);
  if (brief.focus?.title) lines.push(`你的 Focus：${brief.focus.title}`);
  if (brief.suggestions.length) {
    lines.push(
      brief.suggestions
        .slice(0, 3)
        .map((s) => `· ${s.category}：${s.title}——${s.body}`)
        .join("\n"),
    );
  }
  if (brief.task) {
    lines.push(`今天推荐做的一件事：${brief.task.title}`);
  }
  return lines.join("\n").slice(0, 1200);
}

export function shanghaiHour(date: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Shanghai",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const hour = parts.find((p) => p.type === "hour")?.value ?? "0";
  const n = Number(hour);
  return Number.isFinite(n) ? n % 24 : 0;
}

function asStoredMessages(value: unknown): Array<{ role: string; content: string }> {
  if (!Array.isArray(value)) return [];
  const out: Array<{ role: string; content: string }> = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const role = (item as { role?: string }).role;
    const content = (item as { content?: string }).content;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") continue;
    const text = content.trim();
    if (!text) continue;
    out.push({ role, content: text });
  }
  return out;
}

export async function appendProactiveThreadMessage(
  userId: string,
  mode: "companion" | "archive",
  content: string,
): Promise<void> {
  const pool = getDbPool();
  const current = await pool.query<{ messages: unknown }>(
    `SELECT messages FROM ha2_ai_threads WHERE user_id = $1 AND mode = $2`,
    [userId, mode],
  );
  const messages = asStoredMessages(current.rows[0]?.messages);
  if (messages.some((m) => m.role === "assistant" && m.content === content)) return;
  messages.push({ role: "assistant", content });
  const trimmed = messages.slice(-200);
  await pool.query(
    `INSERT INTO ha2_ai_threads (user_id, mode, messages)
     VALUES ($1, $2, $3::jsonb)
     ON CONFLICT (user_id, mode) DO UPDATE
       SET messages = EXCLUDED.messages, updated_at = NOW()`,
    [userId, mode, JSON.stringify(trimmed)],
  );
}

export async function dispatchTodayProactiveForUser(
  userId: string,
  opts?: { dateKey?: string },
): Promise<{ sent: boolean; reason?: string }> {
  await ensureHa2Schema();
  const pool = getDbPool();
  const dateKey = opts?.dateKey ?? todayDateKey();
  const existing = await pool.query(
    `SELECT 1 FROM ha2_proactive_messages
     WHERE user_id = $1 AND date_key = $2 AND bot_id = 'companion'`,
    [userId, dateKey],
  );
  if (existing.rows.length > 0) return { sent: false, reason: "already_sent" };

  const brief = await buildTodayBriefForUser(userId);
  const content = composeTodayProactiveMessage(brief);
  const inserted = await pool.query(
    `INSERT INTO ha2_proactive_messages (user_id, date_key, bot_id, kind, content)
     VALUES ($1, $2, 'companion', 'today', $3)
     ON CONFLICT (user_id, date_key, bot_id) DO NOTHING
     RETURNING date_key`,
    [userId, dateKey, content],
  );
  if (inserted.rows.length === 0) return { sent: false, reason: "already_sent" };
  await appendProactiveThreadMessage(userId, "companion", content).catch(() => undefined);
  return { sent: true };
}

export async function dispatchTodayProactive(opts?: {
  force?: boolean;
  limit?: number;
}): Promise<{ date: string; sent: number; failed: number; skipped?: string }> {
  await ensureHa2Schema();
  const dateKey = todayDateKey();
  if (!opts?.force && shanghaiHour() < 7) {
    return { date: dateKey, sent: 0, failed: 0, skipped: "before_07_shanghai" };
  }
  const pool = getDbPool();
  const limit = Math.max(1, Math.min(opts?.limit ?? 50, 200));
  const users = await pool.query<{ id: string }>(
    `SELECT u.id FROM ha2_users u
     WHERE u.profile ? 'city'
       AND lower(u.email) NOT LIKE '%@guest.ha2.local'
       AND NOT EXISTS (
         SELECT 1 FROM ha2_proactive_messages p
         WHERE p.user_id = u.id AND p.date_key = $1 AND p.bot_id = 'companion'
       )
     ORDER BY u.updated_at DESC NULLS LAST, u.created_at DESC
     LIMIT $2`,
    [dateKey, limit],
  );
  let sent = 0;
  let failed = 0;
  const batchSize = 3;
  const ids = users.rows.map((r) => r.id);
  for (let i = 0; i < ids.length; i += batchSize) {
    const batch = ids.slice(i, i + batchSize);
    const results = await Promise.all(
      batch.map(async (userId) => {
        try {
          const result = await dispatchTodayProactiveForUser(userId, { dateKey });
          return result.sent;
        } catch (error) {
          console.warn("[today-proactive] dispatch failed", userId, error);
          return null;
        }
      }),
    );
    for (const r of results) {
      if (r === true) sent += 1;
      else if (r === null) failed += 1;
    }
  }
  return { date: dateKey, sent, failed };
}
