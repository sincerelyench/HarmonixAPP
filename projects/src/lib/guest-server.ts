import { ensureHa2Schema, getDbPool } from "@/lib/db";

/**
 * Merge a pre-registration guest's rows into a real account on register/login.
 * Conflicts keep the target account's existing data; the guest row is removed.
 */
export async function migrateGuestDataToUser(
  guestUserId: string,
  targetUserId: string,
): Promise<boolean> {
  if (!guestUserId || !targetUserId || guestUserId === targetUserId) return false;
  await ensureHa2Schema();
  const pool = getDbPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const guest = await client.query(
      `SELECT id FROM ha2_users
       WHERE id = $1 AND lower(email) LIKE '%@guest.ha2.local'
       FOR UPDATE`,
      [guestUserId],
    );
    if (guest.rows.length === 0) {
      await client.query("ROLLBACK");
      return false;
    }

    // Profile JSONB: guest fills missing keys, target account wins on conflict.
    await client.query(
      `UPDATE ha2_users t
       SET profile = COALESCE(g.profile, '{}'::jsonb) || COALESCE(t.profile, '{}'::jsonb),
           updated_at = NOW()
       FROM ha2_users g
       WHERE t.id = $2 AND g.id = $1`,
      [guestUserId, targetUserId],
    );

    // profile fields (UNIQUE user_id, field_key)
    await client.query(
      `DELETE FROM ha2_user_profile_fields g
       WHERE g.user_id = $1
         AND EXISTS (
           SELECT 1 FROM ha2_user_profile_fields t
           WHERE t.user_id = $2 AND t.field_key = g.field_key
         )`,
      [guestUserId, targetUserId],
    );
    await client.query(
      `UPDATE ha2_user_profile_fields SET user_id = $2 WHERE user_id = $1`,
      [guestUserId, targetUserId],
    );

    await client.query(
      `UPDATE ha2_user_profile_field_events SET user_id = $2 WHERE user_id = $1`,
      [guestUserId, targetUserId],
    );

    // consents (PK user_id)
    await client.query(
      `DELETE FROM ha2_user_profile_consents g
       WHERE g.user_id = $1
         AND EXISTS (SELECT 1 FROM ha2_user_profile_consents t WHERE t.user_id = $2)`,
      [guestUserId, targetUserId],
    );
    await client.query(
      `UPDATE ha2_user_profile_consents SET user_id = $2 WHERE user_id = $1`,
      [guestUserId, targetUserId],
    );

    await client.query(
      `UPDATE ha2_onboarding_sessions SET user_id = $2 WHERE user_id = $1`,
      [guestUserId, targetUserId],
    );

    // AI threads (PK user_id, mode)
    await client.query(
      `DELETE FROM ha2_ai_threads g
       WHERE g.user_id = $1
         AND EXISTS (
           SELECT 1 FROM ha2_ai_threads t
           WHERE t.user_id = $2 AND t.mode = g.mode
         )`,
      [guestUserId, targetUserId],
    );
    await client.query(
      `UPDATE ha2_ai_threads SET user_id = $2 WHERE user_id = $1`,
      [guestUserId, targetUserId],
    );

    // global focus (PK user_id)
    await client.query(
      `DELETE FROM ha2_global_focus g
       WHERE g.user_id = $1
         AND EXISTS (SELECT 1 FROM ha2_global_focus t WHERE t.user_id = $2)`,
      [guestUserId, targetUserId],
    );
    await client.query(
      `UPDATE ha2_global_focus SET user_id = $2 WHERE user_id = $1`,
      [guestUserId, targetUserId],
    );

    // connectors + memory
    await client.query(
      `DELETE FROM ha2_connector_settings g
       WHERE g.user_id = $1
         AND EXISTS (SELECT 1 FROM ha2_connector_settings t WHERE t.user_id = $2)`,
      [guestUserId, targetUserId],
    );
    await client.query(
      `UPDATE ha2_connector_settings SET user_id = $2 WHERE user_id = $1`,
      [guestUserId, targetUserId],
    );

    await client.query(
      `DELETE FROM ha2_connector_scopes g
       WHERE g.user_id = $1
         AND EXISTS (
           SELECT 1 FROM ha2_connector_scopes t
           WHERE t.user_id = $2
             AND t.connector_id = g.connector_id
             AND t.scope_id = g.scope_id
         )`,
      [guestUserId, targetUserId],
    );
    await client.query(
      `UPDATE ha2_connector_scopes SET user_id = $2 WHERE user_id = $1`,
      [guestUserId, targetUserId],
    );

    await client.query(
      `UPDATE ha2_memory_items SET user_id = $2 WHERE user_id = $1`,
      [guestUserId, targetUserId],
    );

    // daily briefs (PK user_id, date_key)
    await client.query(
      `DELETE FROM ha2_daily_briefs g
       WHERE g.user_id = $1
         AND EXISTS (
           SELECT 1 FROM ha2_daily_briefs t
           WHERE t.user_id = $2 AND t.date_key = g.date_key
         )`,
      [guestUserId, targetUserId],
    );
    await client.query(
      `UPDATE ha2_daily_briefs SET user_id = $2 WHERE user_id = $1`,
      [guestUserId, targetUserId],
    );

    // proactive messages (PK user_id, date_key, bot_id)
    await client.query(
      `DELETE FROM ha2_proactive_messages g
       WHERE g.user_id = $1
         AND EXISTS (
           SELECT 1 FROM ha2_proactive_messages t
           WHERE t.user_id = $2
             AND t.date_key = g.date_key
             AND t.bot_id = g.bot_id
         )`,
      [guestUserId, targetUserId],
    );
    await client.query(
      `UPDATE ha2_proactive_messages SET user_id = $2 WHERE user_id = $1`,
      [guestUserId, targetUserId],
    );

    // match / crush side (UNIQUE user_id + candidate)
    await client.query(
      `DELETE FROM ha2_crushes g
       WHERE g.user_id = $1
         AND EXISTS (
           SELECT 1 FROM ha2_crushes t
           WHERE t.user_id = $2 AND t.candidate_id = g.candidate_id
         )`,
      [guestUserId, targetUserId],
    );
    await client.query(
      `UPDATE ha2_crushes SET user_id = $2 WHERE user_id = $1`,
      [guestUserId, targetUserId],
    );

    await client.query(
      `DELETE FROM ha2_photo_unlocks g
       WHERE g.user_id = $1
         AND EXISTS (
           SELECT 1 FROM ha2_photo_unlocks t
           WHERE t.user_id = $2 AND t.candidate_id = g.candidate_id
         )`,
      [guestUserId, targetUserId],
    );
    await client.query(
      `UPDATE ha2_photo_unlocks SET user_id = $2 WHERE user_id = $1`,
      [guestUserId, targetUserId],
    );

    await client.query(
      `DELETE FROM ha2_harmony_threads g
       WHERE g.user_id = $1
         AND EXISTS (
           SELECT 1 FROM ha2_harmony_threads t
           WHERE t.user_id = $2 AND t.candidate_id = g.candidate_id
         )`,
      [guestUserId, targetUserId],
    );
    await client.query(
      `UPDATE ha2_harmony_threads SET user_id = $2 WHERE user_id = $1`,
      [guestUserId, targetUserId],
    );
    await client.query(
      `UPDATE ha2_harmony_messages SET user_id = $2 WHERE user_id = $1`,
      [guestUserId, targetUserId],
    );
    await client.query(
      `UPDATE ha2_authenticity_files SET user_id = $2 WHERE user_id = $1`,
      [guestUserId, targetUserId],
    );
    await client.query(
      `UPDATE ha2_match_memberships SET user_id = $2 WHERE user_id = $1`,
      [guestUserId, targetUserId],
    );
    await client.query(
      `UPDATE ha2_match_slot_purchases SET user_id = $2 WHERE user_id = $1`,
      [guestUserId, targetUserId],
    );

    await client.query(`DELETE FROM ha2_users WHERE id = $1`, [guestUserId]);
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
