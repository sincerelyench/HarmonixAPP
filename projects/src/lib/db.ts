import { existsSync } from "fs";
import path from "path";
import { config as loadDotenv } from "dotenv";
import { Pool } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __ha2Pool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __ha2SchemaPromise: Promise<void> | undefined;
}

let envLoaded = false;

function loadProjectEnv() {
  if (envLoaded) return;
  const candidates = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "../.env"),
  ];
  for (const envPath of candidates) {
    if (existsSync(envPath)) {
      loadDotenv({ path: envPath, override: false });
    }
  }
  envLoaded = true;
}

function normalizeDatabaseUrl(url: string): string {
  return url.replace(/^postgresql\+asyncpg:\/\//, "postgresql://");
}

export function getDbPool(): Pool {
  loadProjectEnv();
  if (!globalThis.__ha2Pool) {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error("DATABASE_URL 未配置");
    }
    globalThis.__ha2Pool = new Pool({
      connectionString: normalizeDatabaseUrl(databaseUrl),
      max: 10,
      idleTimeoutMillis: 30_000,
    });
  }
  return globalThis.__ha2Pool;
}

export async function ensureHa2Schema(): Promise<void> {
  if (!globalThis.__ha2SchemaPromise) {
    globalThis.__ha2SchemaPromise = (async () => {
      const pool = getDbPool();
      await pool.query(`
        CREATE TABLE IF NOT EXISTS ha2_users (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          nickname TEXT,
          age INTEGER,
          gender TEXT,
          profile JSONB DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS ha2_onboarding_sessions (
          id TEXT PRIMARY KEY,
          user_id TEXT REFERENCES ha2_users(id) ON DELETE SET NULL,
          nickname TEXT,
          age INTEGER,
          gender TEXT,
          status TEXT NOT NULL DEFAULT 'in_progress',
          messages JSONB NOT NULL DEFAULT '[]'::jsonb,
          cognitive_cards JSONB NOT NULL DEFAULT '[]'::jsonb,
          profile JSONB,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS ha2_onboarding_sessions_user_id_idx
          ON ha2_onboarding_sessions(user_id, created_at DESC);

        CREATE TABLE IF NOT EXISTS ha2_crushes (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES ha2_users(id) ON DELETE CASCADE,
          candidate_id TEXT NOT NULL,
          candidate_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
          status TEXT NOT NULL DEFAULT 'interested',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          UNIQUE (user_id, candidate_id)
        );

        CREATE TABLE IF NOT EXISTS ha2_crush_conversations (
          id TEXT PRIMARY KEY,
          crush_id TEXT NOT NULL REFERENCES ha2_crushes(id) ON DELETE CASCADE,
          role TEXT NOT NULL,
          content TEXT NOT NULL,
          ai_tool TEXT,
          ai_message TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS ha2_crush_conversations_crush_id_idx
          ON ha2_crush_conversations(crush_id, created_at ASC);

        CREATE TABLE IF NOT EXISTS ha2_photo_unlocks (
          user_id TEXT NOT NULL REFERENCES ha2_users(id) ON DELETE CASCADE,
          candidate_id TEXT NOT NULL,
          price_yuan NUMERIC(10, 2) NOT NULL,
          payment_mode TEXT NOT NULL DEFAULT 'demo',
          unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (user_id, candidate_id)
        );

        CREATE INDEX IF NOT EXISTS ha2_photo_unlocks_user_id_idx
          ON ha2_photo_unlocks(user_id, unlocked_at DESC);

        CREATE TABLE IF NOT EXISTS ha2_match_memberships (
          id BIGSERIAL PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES ha2_users(id) ON DELETE CASCADE,
          plan_code TEXT NOT NULL,
          price_yuan NUMERIC(10, 2) NOT NULL,
          payment_mode TEXT NOT NULL DEFAULT 'demo',
          started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          expires_at TIMESTAMPTZ,
          refund_promise BOOLEAN NOT NULL DEFAULT FALSE,
          refund_status TEXT NOT NULL DEFAULT 'none',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS ha2_match_memberships_user_idx
          ON ha2_match_memberships(user_id, started_at DESC);

        CREATE TABLE IF NOT EXISTS ha2_match_slot_purchases (
          id BIGSERIAL PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES ha2_users(id) ON DELETE CASCADE,
          slots_added INT NOT NULL DEFAULT 1,
          price_yuan NUMERIC(10, 2) NOT NULL DEFAULT 10,
          payment_mode TEXT NOT NULL DEFAULT 'demo',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS ha2_match_slot_purchases_user_idx
          ON ha2_match_slot_purchases(user_id, created_at DESC);

        CREATE TABLE IF NOT EXISTS ha2_ai_threads (
          user_id TEXT NOT NULL REFERENCES ha2_users(id) ON DELETE CASCADE,
          mode TEXT NOT NULL,
          messages JSONB NOT NULL DEFAULT '[]'::jsonb,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (user_id, mode)
        );

        ALTER TABLE ha2_crushes ADD COLUMN IF NOT EXISTS close_reason TEXT;

        CREATE TABLE IF NOT EXISTS ha2_harmony_threads (
          user_id TEXT NOT NULL REFERENCES ha2_users(id) ON DELETE CASCADE,
          candidate_id TEXT NOT NULL,
          requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (user_id, candidate_id)
        );

        CREATE TABLE IF NOT EXISTS ha2_harmony_messages (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES ha2_users(id) ON DELETE CASCADE,
          candidate_id TEXT NOT NULL,
          content TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS ha2_harmony_messages_pair_idx
          ON ha2_harmony_messages(user_id, candidate_id, created_at ASC);

        CREATE TABLE IF NOT EXISTS ha2_authenticity_files (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES ha2_users(id) ON DELETE CASCADE,
          slot TEXT NOT NULL,
          file_name TEXT NOT NULL,
          mime TEXT NOT NULL,
          size INTEGER NOT NULL,
          bytes BYTEA NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS ha2_authenticity_files_user_idx
          ON ha2_authenticity_files(user_id, slot);

        ALTER TABLE ha2_onboarding_sessions ADD COLUMN IF NOT EXISTS entry_key TEXT;
        ALTER TABLE ha2_onboarding_sessions ADD COLUMN IF NOT EXISTS current_field_key TEXT;
        ALTER TABLE ha2_onboarding_sessions ADD COLUMN IF NOT EXISTS last_turn_id TEXT;
        ALTER TABLE ha2_onboarding_sessions ADD COLUMN IF NOT EXISTS safety_flags JSONB NOT NULL DEFAULT '[]'::jsonb;
        ALTER TABLE ha2_onboarding_sessions ADD COLUMN IF NOT EXISTS coverage_snapshot JSONB;
        ALTER TABLE ha2_onboarding_sessions ADD COLUMN IF NOT EXISTS prompt_version TEXT;

        CREATE TABLE IF NOT EXISTS ha2_user_profile_fields (
          id BIGSERIAL PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES ha2_users(id) ON DELETE CASCADE,
          field_key TEXT NOT NULL,
          profile_layer TEXT NOT NULL,
          value JSONB,
          status TEXT NOT NULL DEFAULT 'unknown',
          source_type TEXT NOT NULL DEFAULT 'D',
          evidence_turn_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
          consent_scope JSONB NOT NULL DEFAULT '[]'::jsonb,
          visibility TEXT NOT NULL DEFAULT 'match_summary',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          UNIQUE (user_id, field_key)
        );

        CREATE INDEX IF NOT EXISTS ha2_user_profile_fields_user_status_idx
          ON ha2_user_profile_fields(user_id, status);

        CREATE TABLE IF NOT EXISTS ha2_user_profile_field_events (
          id BIGSERIAL PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES ha2_users(id) ON DELETE CASCADE,
          field_key TEXT NOT NULL,
          event_type TEXT NOT NULL,
          old_value JSONB,
          new_value JSONB,
          old_status TEXT,
          new_status TEXT,
          source_type TEXT,
          evidence_turn_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
          actor TEXT NOT NULL DEFAULT 'user',
          session_id TEXT,
          note TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS ha2_user_profile_field_events_user_field_idx
          ON ha2_user_profile_field_events(user_id, field_key, created_at DESC);

        CREATE TABLE IF NOT EXISTS ha2_user_profile_consents (
          user_id TEXT PRIMARY KEY REFERENCES ha2_users(id) ON DELETE CASCADE,
          allowed_scopes JSONB NOT NULL DEFAULT '["onboarding", "matching", "ai_coaching"]'::jsonb,
          revoked_scopes JSONB NOT NULL DEFAULT '[]'::jsonb,
          ai_processing_allowed BOOLEAN NOT NULL DEFAULT TRUE,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS ha2_global_focus (
          user_id TEXT PRIMARY KEY REFERENCES ha2_users(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          detail TEXT,
          source_mode TEXT,
          source_text TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS ha2_daily_briefs (
          user_id TEXT NOT NULL REFERENCES ha2_users(id) ON DELETE CASCADE,
          date_key TEXT NOT NULL,
          brief JSONB NOT NULL DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (user_id, date_key)
        );

        CREATE TABLE IF NOT EXISTS ha2_proactive_messages (
          user_id TEXT NOT NULL REFERENCES ha2_users(id) ON DELETE CASCADE,
          date_key TEXT NOT NULL,
          bot_id TEXT NOT NULL DEFAULT 'companion',
          kind TEXT NOT NULL DEFAULT 'today',
          content TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          seen_at TIMESTAMPTZ,
          PRIMARY KEY (user_id, date_key, bot_id)
        );

        CREATE TABLE IF NOT EXISTS ha2_connector_settings (
          user_id TEXT PRIMARY KEY REFERENCES ha2_users(id) ON DELETE CASCADE,
          region TEXT NOT NULL DEFAULT 'cn',
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS ha2_connector_scopes (
          user_id TEXT NOT NULL REFERENCES ha2_users(id) ON DELETE CASCADE,
          connector_id TEXT NOT NULL,
          scope_id TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'not_requested',
          reason TEXT,
          requested_at TIMESTAMPTZ,
          decided_at TIMESTAMPTZ,
          granted_at TIMESTAMPTZ,
          revoked_at TIMESTAMPTZ,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (user_id, connector_id, scope_id)
        );

        CREATE INDEX IF NOT EXISTS ha2_connector_scopes_user_status_idx
          ON ha2_connector_scopes(user_id, status);

        CREATE TABLE IF NOT EXISTS ha2_memory_items (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES ha2_users(id) ON DELETE CASCADE,
          source TEXT NOT NULL,
          connector_id TEXT,
          scope_id TEXT,
          kind TEXT NOT NULL DEFAULT 'context',
          content TEXT NOT NULL,
          confirmed BOOLEAN NOT NULL DEFAULT TRUE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS ha2_memory_items_user_source_idx
          ON ha2_memory_items(user_id, source, updated_at DESC);
      `);
    })();
  }

  await globalThis.__ha2SchemaPromise;
}
