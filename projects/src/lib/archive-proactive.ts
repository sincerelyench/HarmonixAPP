/**
 * Server-side daily proactive "self-discovery" (archive) message.
 *
 * When the user's 婚恋档案 is still insufficient (self-discovery probes < 24
 * and V1.1 profile fields not fully settled), the 自我发现 main bot proactively
 * summarizes archive progress, opens with a short themed story/thought, and
 * asks one next interesting question daily. No news / SMS / Today brief / Focus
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

function zhDateLabel(dateKey: string): string {
  const parts = dateKey.split("-");
  if (parts.length !== 3) return dateKey;
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isFinite(month) || !Number.isFinite(day)) return dateKey;
  return `${month}月${day}日`;
}

/** Short themed story/thought openers — rotate by progress, never user data. */
const ARCHIVE_STORY_OPENERS: Record<string, string[]> = {
  relationship_vision: [
    "想起一句话：我们爱上的，常常不是条件表上的人，而是某个瞬间让心里「咯噔」一下的人。",
    "有时候心动讲不出道理，但回头看，它总藏在某个很小的画面里。",
  ],
  self_awareness: [
    "认识自己这件事，往往不是从优点开始，而是从一个小小的反问开始。",
    "每个人身上都有一些自己没察觉的模式，只有被轻轻问一句时才会浮上来。",
  ],
  conflict_approach: [
    "两个人之间最难的，常常不是吵架，而是吵完以后怎么走回来。",
    "关系里真正拉开距离的，往往不是那件小事，而是小事之后各自的沉默。",
  ],
  lifestyle_values: [
    "日子怎么过，比去哪儿过更能看出两个人合不合拍。",
    "普通的一天怎么安排，其实藏着一个人最真实的生活底色。",
  ],
  family_timeline: [
    "原生家庭像一间住过很久的房子：有人想搬出去，有人想留一盏灯。",
    "我们对婚姻的想象，常常一半来自见过的样子，一半来自不想重复的样子。",
  ],
  work_identity: [
    "工作不只是名片上的一行字，它也悄悄塑造着我们怎么看自己。",
    "一天里待得最久的地方，多少会留下一点它在你身上的影子。",
  ],
};

const GENERIC_STORY_OPENERS = [
  "有些答案不用急着想清楚，讲一个真实的片段就好。",
  "今天不讲道理，只想听你讲一个属于你的小故事。",
];

function pickStoryOpener(facet: string, probesDone: number): string {
  const list = ARCHIVE_STORY_OPENERS[facet] ?? GENERIC_STORY_OPENERS;
  if (!list.length) return "";
  return list[Math.abs(probesDone) % list.length];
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
}): string {
  const lines: string[] = [`早上好，我是「自我发现」。今天是 ${zhDateLabel(info.dateKey)}。`];
  const opener = pickStoryOpener(info.facet ?? "", info.probesDone);
  if (opener) lines.push(opener);
  const fieldBit =
    info.totalFields > 0
      ? `，已确认档案字段 ${info.settledFields}/${info.totalFields}`
      : "";
  lines.push(
    `档案进展：自我发现细节 ${info.probesDone}/${info.probesTotal}${fieldBit}。`,
  );
  lines.push(`今天想听你讲个故事（${info.topicLabel}）：`);
  lines.push(`「${info.probeAsk}」`);
  lines.push("不用写很多，一两句真实的就好；不想聊这个，回「换一个」我换一题。");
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

  const content = composeArchiveProactiveMessage({
    dateKey,
    probeAsk: nextProbe.ask,
    topicLabel: archiveTopicLabel(nextProbe.facet),
    facet: nextProbe.facet,
    probesDone: depth.done,
    probesTotal: depth.total,
    settledFields,
    totalFields: matrix.total_fields,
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
