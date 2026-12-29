/**
 * Server-side daily proactive "self-discovery" (archive) message.
 *
 * When the user's 婚恋档案 is still insufficient (self-discovery probes < 24
 * and V1.1 profile fields not fully settled), the 自我发现 main bot proactively
 * sends a short note with self-discovery progress, archive progress,
 * remaining topics, and the next question. No news / SMS / Today brief / Focus
 * content. Deduplicated per (user, date). Deterministic assembly; never scores /
 * ranks / changes match state.
 */

import { ensureHa2Schema, getDbPool } from "@/lib/db";
import { todayDateKey } from "@/lib/today";
import {
  ARCHIVE_PROBES,
  archiveDepthFromMessages,
  archiveTopicLabel,
} from "@/lib/ai-tab";
import { buildCoverageMatrix } from "@/lib/profile-fields";
import { getStoredProfileFields } from "@/lib/profile-field-db";
import {
  appendProactiveThreadMessage,
  shanghaiHour,
} from "@/lib/today-proactive";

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

export function composeArchiveProactiveMessage(info: {
  dateKey: string;
  probeAsk: string;
  topicLabel: string;
  facet?: string;
  probesDone: number;
  probesTotal: number;
  settledFields: number;
  totalFields: number;
  remainingTopics?: string[];
}): string {
  const fieldBit =
    info.totalFields > 0
      ? `${info.settledFields}/${info.totalFields}`
      : "还在收集";
  const remaining =
    info.remainingTopics && info.remainingTopics.length > 0
      ? info.remainingTopics.slice(0, 4).join("、")
      : info.topicLabel;
  const lines = [
    `自我发现 ${info.probesDone}/${info.probesTotal}`,
    `档案 ${fieldBit}`,
    `还可以聊：${remaining}`,
    info.probeAsk,
  ];
  return lines.join("\n").slice(0, 1200);
}

async function buildArchiveProactiveForUser(
  userId: string,
  dateKey: string,
): Promise<{ sufficient: boolean; content?: string }> {
  const pool = getDbPool();
  const threadRes = await pool.query<{ messages: unknown }>(
    `SELECT messages FROM ha2_ai_threads WHERE user_id = $1 AND mode = 'archive'`,
    [userId],
  );
  const messages = asStoredMessages(threadRes.rows[0]?.messages);
  const depth = archiveDepthFromMessages(messages);
  const covered = new Set(depth.probeIds);

  const stored = await getStoredProfileFields(userId);
  const matrix = buildCoverageMatrix(stored);
  const settledFields =
    matrix.counts.confirmed + matrix.counts.skipped + matrix.counts.not_applicable;
  const fieldsSufficient =
    matrix.required_fields > 0 && settledFields >= matrix.required_fields;
  const probesSufficient = depth.total > 0 && depth.done >= depth.total;
  if (fieldsSufficient || probesSufficient) return { sufficient: true };

  const nextProbe = ARCHIVE_PROBES.find((probe) => !covered.has(probe.id));
  if (!nextProbe) return { sufficient: true };

  const remainingTopics = [
    ...new Set(
      ARCHIVE_PROBES.filter((probe) => !covered.has(probe.id)).map((probe) =>
        archiveTopicLabel(probe.facet),
      ),
    ),
  ];

  const content = composeArchiveProactiveMessage({
    dateKey,
    probeAsk: nextProbe.ask,
    topicLabel: archiveTopicLabel(nextProbe.facet),
    facet: nextProbe.facet,
    probesDone: depth.done,
    probesTotal: depth.total,
    settledFields,
    totalFields: matrix.total_fields,
    remainingTopics,
  });
  return { sufficient: false, content };
}

export async function dispatchArchiveProactiveForUser(
  userId: string,
  opts?: { dateKey?: string },
): Promise<{ sent: boolean; reason?: string }> {
  await ensureHa2Schema();
  const pool = getDbPool();
  const dateKey = opts?.dateKey ?? todayDateKey();
  const existing = await pool.query(
    `SELECT 1 FROM ha2_proactive_messages
     WHERE user_id = $1 AND date_key = $2 AND bot_id = 'archive'`,
    [userId, dateKey],
  );
  if (existing.rows.length > 0) return { sent: false, reason: "already_sent" };

  const built = await buildArchiveProactiveForUser(userId, dateKey);
  if (built.sufficient || !built.content) {
    // Marker row so the daily scheduler does not re-check a sufficient archive.
    await pool.query(
      `INSERT INTO ha2_proactive_messages (user_id, date_key, bot_id, kind, content)
       VALUES ($1, $2, 'archive', 'archive_done', '')
       ON CONFLICT (user_id, date_key, bot_id) DO NOTHING`,
      [userId, dateKey],
    );
    return { sent: false, reason: "archive_sufficient" };
  }

  const inserted = await pool.query(
    `INSERT INTO ha2_proactive_messages (user_id, date_key, bot_id, kind, content)
     VALUES ($1, $2, 'archive', 'archive_question', $3)
     ON CONFLICT (user_id, date_key, bot_id) DO NOTHING
     RETURNING date_key`,
    [userId, dateKey, built.content],
  );
  if (inserted.rows.length === 0) return { sent: false, reason: "already_sent" };
  await appendProactiveThreadMessage(userId, "archive", built.content).catch(
    () => undefined,
  );
  return { sent: true };
}

export async function dispatchArchiveProactive(opts?: {
  force?: boolean;
  limit?: number;
}): Promise<{
  date: string;
  sent: number;
  failed: number;
  sufficient: number;
  skipped?: string;
}> {
  await ensureHa2Schema();
  const dateKey = todayDateKey();
  if (!opts?.force && shanghaiHour() < 7) {
    return {
      date: dateKey,
      sent: 0,
      failed: 0,
      sufficient: 0,
      skipped: "before_07_shanghai",
    };
  }
  const pool = getDbPool();
  const limit = Math.max(1, Math.min(opts?.limit ?? 50, 200));
  const users = await pool.query<{ id: string }>(
    `SELECT u.id FROM ha2_users u
     WHERE u.profile IS NOT NULL AND u.profile <> '{}'::jsonb
       AND lower(u.email) NOT LIKE '%@guest.ha2.local'
       AND NOT EXISTS (
         SELECT 1 FROM ha2_proactive_messages p
         WHERE p.user_id = u.id AND p.date_key = $1 AND p.bot_id = 'archive'
       )
     ORDER BY u.updated_at DESC NULLS LAST, u.created_at DESC
     LIMIT $2`,
    [dateKey, limit],
  );
  let sent = 0;
  let failed = 0;
  let sufficient = 0;
  const batchSize = 3;
  const ids = users.rows.map((r) => r.id);
  for (let i = 0; i < ids.length; i += batchSize) {
    const batch = ids.slice(i, i + batchSize);
    const results = await Promise.all(
      batch.map(async (userId) => {
        try {
          return await dispatchArchiveProactiveForUser(userId, { dateKey });
        } catch (error) {
          console.warn("[archive-proactive] dispatch failed", userId, error);
          return null;
        }
      }),
    );
    for (const r of results) {
      if (r === null) failed += 1;
      else if (r.sent) sent += 1;
      else if (r.reason === "archive_sufficient") sufficient += 1;
    }
  }
  return { date: dateKey, sent, failed, sufficient };
}
