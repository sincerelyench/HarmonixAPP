CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  openid TEXT UNIQUE,                  -- WeChat openid; NULL for demo/seed users
  phone TEXT,                          -- WeChat-bound mobile (P1-06); NULL until bound
  nickname TEXT,                       -- display name set on first login
  gender TEXT,
  age INT,
  location TEXT,
  occupation TEXT,                     -- B1: shown on match cards; NULL until provided
  avatar_url TEXT,                     -- B1: profile photo URL; NULL until provided
  verification_status TEXT DEFAULT 'unverified',  -- B1: 'unverified' | 'verified'
  onboarding_stage TEXT DEFAULT 'init',
  heartbeat_match_id BIGINT,          -- set when this user has confirmed heartbeat; references matches(id)
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Migration guard: add openid column if table was created before this change.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'openid'
  ) THEN
    ALTER TABLE users ADD COLUMN openid TEXT UNIQUE;
  END IF;
END
$$;

-- Migration guard: WeChat phone binding (P1-06).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'phone'
  ) THEN
    ALTER TABLE users ADD COLUMN phone TEXT;
  END IF;
END
$$;

-- Migration guard: add nickname column (P0-6).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'nickname'
  ) THEN
    ALTER TABLE users ADD COLUMN nickname TEXT;
  END IF;
END
$$;

-- Migration guard: add B1 match-card profile columns to pre-existing tables.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'occupation'
  ) THEN
    ALTER TABLE users ADD COLUMN occupation TEXT;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'avatar_url'
  ) THEN
    ALTER TABLE users ADD COLUMN avatar_url TEXT;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'verification_status'
  ) THEN
    ALTER TABLE users ADD COLUMN verification_status TEXT DEFAULT 'unverified';
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS user_traits (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  trait_key TEXT NOT NULL,
  trait_value FLOAT,
  trait_text TEXT,
  confidence FLOAT,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, trait_key)
);

CREATE TABLE IF NOT EXISTS user_embeddings (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  embedding VECTOR(2048),
  model_name VARCHAR(128) NOT NULL DEFAULT 'legacy',
  embedding_dim INT NOT NULL DEFAULT 2048,
  content_hash VARCHAR(64) NOT NULL DEFAULT '',
  schema_version INT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_relationship_profiles (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  self_profile JSONB NOT NULL DEFAULT '[]'::jsonb,
  ideal_partner_profile JSONB NOT NULL DEFAULT '[]'::jsonb,
  relationship_priorities JSONB NOT NULL DEFAULT '[]'::jsonb,
  growth_plan JSONB NOT NULL DEFAULT '[]'::jsonb,
  source VARCHAR(32) NOT NULL DEFAULT 'derived',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- AI Tab「虚拟理想女友」：用户自定义理想对象档案（描述+性格+可选照片）。
-- 独立于匹配用 ideal_partner_profile；不做评分/排名/状态流转。
CREATE TABLE IF NOT EXISTS user_ideal_girlfriend_profiles (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  description TEXT NOT NULL DEFAULT '',
  personality_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  personality_text TEXT NOT NULL DEFAULT '',
  photo_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS match_preferences (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  min_age INT,
  max_age INT,
  preferred_gender TEXT,                -- 'male' | 'female' | 'any'; NULL => heterosexual default
  preferred_locations JSONB NOT NULL DEFAULT '[]'::jsonb,
  dealbreakers JSONB NOT NULL DEFAULT '[]'::jsonb,
  priority_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT chk_match_preferences_age_range CHECK (
    min_age IS NULL OR max_age IS NULL OR min_age <= max_age
  )
);

-- Migration guard: add preferred_gender to pre-existing match_preferences tables.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'match_preferences' AND column_name = 'preferred_gender'
  ) THEN
    ALTER TABLE match_preferences ADD COLUMN preferred_gender TEXT;
  END IF;
END
$$;

-- Per-user account settings: notification + privacy toggles. All default to TRUE
-- so new users start non-restrictive; rows are created lazily on first read/patch.
CREATE TABLE IF NOT EXISTS user_settings (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  notify_new_match BOOLEAN NOT NULL DEFAULT TRUE,
  notify_message BOOLEAN NOT NULL DEFAULT TRUE,
  notify_system BOOLEAN NOT NULL DEFAULT TRUE,
  privacy_discoverable BOOLEAN NOT NULL DEFAULT TRUE,
  privacy_show_avatar_to_unmatched BOOLEAN NOT NULL DEFAULT TRUE,
  privacy_show_online_status BOOLEAN NOT NULL DEFAULT TRUE,
  consent_share_photo BOOLEAN NOT NULL DEFAULT FALSE,
  consent_share_avatar BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Migration guard: intro consent columns (P1-02).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_settings' AND column_name = 'consent_share_photo'
  ) THEN
    ALTER TABLE user_settings ADD COLUMN consent_share_photo BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_settings' AND column_name = 'consent_share_avatar'
  ) THEN
    ALTER TABLE user_settings ADD COLUMN consent_share_avatar BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;
END
$$;

-- Migration guard: reset embedding column to VECTOR(2048) for clean provider unification.
DO $$
DECLARE
  current_dim INT;
BEGIN
  SELECT a.atttypmod
  INTO current_dim
  FROM pg_attribute a
  JOIN pg_class c ON c.oid = a.attrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'user_embeddings'
    AND a.attname = 'embedding'
    AND a.attnum > 0
    AND NOT a.attisdropped;

  IF current_dim IS DISTINCT FROM 2048 THEN
    ALTER TABLE user_embeddings DROP COLUMN embedding;
    ALTER TABLE user_embeddings ADD COLUMN embedding VECTOR(2048);
  END IF;
END
$$;

ALTER TABLE user_embeddings
  ADD COLUMN IF NOT EXISTS model_name VARCHAR(128) NOT NULL DEFAULT 'legacy',
  ADD COLUMN IF NOT EXISTS embedding_dim INT NOT NULL DEFAULT 2048,
  ADD COLUMN IF NOT EXISTS content_hash VARCHAR(64) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS schema_version INT NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS matches (
  id BIGSERIAL PRIMARY KEY,
  user_low BIGINT REFERENCES users(id) ON DELETE CASCADE,
  user_high BIGINT REFERENCES users(id) ON DELETE CASCADE,
  score FLOAT,
  status TEXT DEFAULT 'pending',
  score_breakdown JSONB,
  ai_reason_text TEXT,
  -- R-C2: per-user interest confirmation flags (replaces _confirmed_ids in score_breakdown)
  confirmed_by_low BOOLEAN NOT NULL DEFAULT FALSE,
  confirmed_by_high BOOLEAN NOT NULL DEFAULT FALSE,
  -- EI: per-user decline flags (recipient passed on the other side's expressed interest)
  declined_by_low BOOLEAN NOT NULL DEFAULT FALSE,
  declined_by_high BOOLEAN NOT NULL DEFAULT FALSE,
  -- EI: when each user last viewed the OTHER side's expressed interest (read receipt).
  -- seen_by_low_at = when user_low saw user_high's interest, and vice versa.
  seen_by_low_at TIMESTAMPTZ,
  seen_by_high_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT matches_pair_order CHECK (user_low < user_high),
  UNIQUE(user_low, user_high)
);

CREATE TABLE IF NOT EXISTS conversations (
  id BIGSERIAL PRIMARY KEY,
  match_id BIGINT REFERENCES matches(id) ON DELETE CASCADE,
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS heartbeat_messages (
  id BIGSERIAL PRIMARY KEY,
  match_id BIGINT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  sender_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  read_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS events (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id),
  event_type TEXT NOT NULL,
  target_user_id BIGINT,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_documents (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  doc_type TEXT NOT NULL,
  file_url TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  reviewer_note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_traits_user_id ON user_traits(user_id);
CREATE INDEX IF NOT EXISTS idx_user_relationship_profiles_user_id ON user_relationship_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_match_preferences_user_id ON match_preferences(user_id);
CREATE INDEX IF NOT EXISTS idx_matches_user_low ON matches(user_low);
CREATE INDEX IF NOT EXISTS idx_matches_user_high ON matches(user_high);
CREATE INDEX IF NOT EXISTS idx_conversations_match_id ON conversations(match_id);
CREATE INDEX IF NOT EXISTS idx_heartbeat_messages_match_created ON heartbeat_messages(match_id, created_at);
CREATE INDEX IF NOT EXISTS idx_events_user_event ON events(user_id, event_type);
CREATE INDEX IF NOT EXISTS idx_user_documents_user_doc_type ON user_documents(user_id, doc_type);
-- Note: pgvector ANN indexes (hnsw/ivfflat) have dimension limits below 2048.
-- For 2048-d vectors we currently run without ANN index until a compatible index strategy is chosen.

-- R-L4: Add FK from users.heartbeat_match_id → matches(id) after both tables exist.
-- Use SET NULL on delete so users row is not lost if the match is deleted.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'fk_users_heartbeat_match'
      AND conrelid = 'users'::regclass
  ) THEN
    ALTER TABLE users
      ADD CONSTRAINT fk_users_heartbeat_match
      FOREIGN KEY (heartbeat_match_id) REFERENCES matches(id) ON DELETE SET NULL;
  END IF;
END
$$;

-- Migration guard: add interest_priority + wait_deadline columns to matches (P1-5).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'matches' AND column_name = 'interest_priority'
  ) THEN
    ALTER TABLE matches ADD COLUMN interest_priority INT;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'matches' AND column_name = 'wait_deadline'
  ) THEN
    ALTER TABLE matches ADD COLUMN wait_deadline TIMESTAMPTZ;
  END IF;
END
$$;

-- Migration guard: add feedback_text + feedback_tags columns to matches (M5).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'matches' AND column_name = 'feedback_text'
  ) THEN
    ALTER TABLE matches ADD COLUMN feedback_text TEXT;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'matches' AND column_name = 'feedback_tags'
  ) THEN
    ALTER TABLE matches ADD COLUMN feedback_tags TEXT[];
  END IF;
END
$$;

-- Migration guard: add last_validated_at column to user_traits (P4 memory freshness).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_traits' AND column_name = 'last_validated_at'
  ) THEN
    ALTER TABLE user_traits ADD COLUMN last_validated_at TIMESTAMPTZ;
  END IF;
END
$$;

-- Migration guard: add read_at column to heartbeat_messages (read receipts).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'heartbeat_messages' AND column_name = 'read_at'
  ) THEN
    ALTER TABLE heartbeat_messages ADD COLUMN read_at TIMESTAMPTZ;
  END IF;
END
$$;

-- Migration guard: add decline + seen-receipt columns to matches (EI: expressed-interests feed).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'matches' AND column_name = 'declined_by_low'
  ) THEN
    ALTER TABLE matches ADD COLUMN declined_by_low BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'matches' AND column_name = 'declined_by_high'
  ) THEN
    ALTER TABLE matches ADD COLUMN declined_by_high BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'matches' AND column_name = 'seen_by_low_at'
  ) THEN
    ALTER TABLE matches ADD COLUMN seen_by_low_at TIMESTAMPTZ;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'matches' AND column_name = 'seen_by_high_at'
  ) THEN
    ALTER TABLE matches ADD COLUMN seen_by_high_at TIMESTAMPTZ;
  END IF;
END
$$;

-- P4: User memory table — persistent episodic memory per user / match pair.
CREATE TABLE IF NOT EXISTS user_memories (
  id                BIGSERIAL PRIMARY KEY,
  user_id           BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  match_id          BIGINT REFERENCES matches(id) ON DELETE CASCADE,  -- NULL = user-scoped
  layer             VARCHAR(32) NOT NULL,      -- user | relationship | private
  memory_type       VARCHAR(32) NOT NULL,      -- preference | feedback | context | reference
  name              VARCHAR(200) NOT NULL,
  description       VARCHAR(500) NOT NULL,     -- one-line retrieval hook with searchable keywords
  content           TEXT NOT NULL,
  source            VARCHAR(64) NOT NULL,      -- chat_extraction | match_feedback | …
  confidence        FLOAT NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_validated_at TIMESTAMPTZ,
  expires_at        TIMESTAMPTZ,              -- NULL = never expires (preference/feedback)
  is_deleted        INT NOT NULL DEFAULT 0    -- soft-delete; 0 = active, 1 = deleted
);

CREATE INDEX IF NOT EXISTS idx_user_memories_user_id   ON user_memories(user_id);
CREATE INDEX IF NOT EXISTS idx_user_memories_match_id  ON user_memories(match_id);
CREATE INDEX IF NOT EXISTS idx_user_memories_lookup    ON user_memories(user_id, is_deleted, expires_at);

-- Trait refresh candidates from non-onboarding committed turns.
CREATE TABLE IF NOT EXISTS user_trait_refresh_candidates (
  id                    BIGSERIAL PRIMARY KEY,
  user_id               BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id            VARCHAR(64) NOT NULL,
  source_mode           VARCHAR(32) NOT NULL,
  trait_key             VARCHAR(64) NOT NULL,
  proposed_value_text   TEXT,
  proposed_value_number FLOAT,
  confidence            FLOAT NOT NULL,
  evidence_snippet      TEXT NOT NULL,
  evidence_turn_ids     JSONB,
  status                VARCHAR(16) NOT NULL DEFAULT 'pending',
  first_seen_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_trait_refresh_user_status
  ON user_trait_refresh_candidates(user_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_trait_refresh_user_trait_status
  ON user_trait_refresh_candidates(user_id, trait_key, status);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_trait_refresh_status'
      AND conrelid = 'user_trait_refresh_candidates'::regclass
  ) THEN
    ALTER TABLE user_trait_refresh_candidates
      ADD CONSTRAINT chk_trait_refresh_status
      CHECK (status IN ('pending', 'confirmed', 'rejected', 'applied'));
  END IF;
END
$$;

-- Unified AI conversation: canonical session ledger.
CREATE TABLE IF NOT EXISTS ai_sessions (
  id            BIGSERIAL PRIMARY KEY,
  session_id    VARCHAR(64) NOT NULL UNIQUE,
  user_id       BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode          VARCHAR(32) NOT NULL DEFAULT 'companion',
  status        VARCHAR(16) NOT NULL DEFAULT 'active',
  title         VARCHAR(200),
  match_id      BIGINT REFERENCES matches(id) ON DELETE CASCADE,
  metadata_json JSONB,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finalized_at  TIMESTAMPTZ,
  last_turn_seq INT NOT NULL DEFAULT 0,
  last_turn_at  TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_ai_sessions_user_id ON ai_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_sessions_match_id ON ai_sessions(match_id);
CREATE INDEX IF NOT EXISTS idx_ai_session_user_updated ON ai_sessions(user_id, updated_at);

-- Unified AI conversation: canonical final-turn ledger.
CREATE TABLE IF NOT EXISTS ai_turns (
  id                 BIGSERIAL PRIMARY KEY,
  turn_id            VARCHAR(64) NOT NULL,
  session_id         VARCHAR(64) NOT NULL REFERENCES ai_sessions(session_id) ON DELETE CASCADE,
  user_id            BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  match_id           BIGINT REFERENCES matches(id) ON DELETE CASCADE,
  sequence_no        INT NOT NULL,
  role               VARCHAR(16) NOT NULL,
  content            TEXT NOT NULL,
  input_channel      VARCHAR(16) NOT NULL DEFAULT 'text',
  interrupted        BOOLEAN NOT NULL DEFAULT FALSE,
  started_at         TIMESTAMPTZ NOT NULL,
  ended_at           TIMESTAMPTZ NOT NULL,
  provider_meta_json JSONB,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_ai_turn_session_turn UNIQUE (session_id, turn_id),
  CONSTRAINT uq_ai_turn_session_seq UNIQUE (session_id, sequence_no)
);

CREATE INDEX IF NOT EXISTS idx_ai_turns_session_id ON ai_turns(session_id);
CREATE INDEX IF NOT EXISTS idx_ai_turns_user_id ON ai_turns(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_turns_match_id ON ai_turns(match_id);
CREATE INDEX IF NOT EXISTS idx_ai_turn_user_created ON ai_turns(user_id, created_at);

-- Voice control plane: canonical session ledger.
CREATE TABLE IF NOT EXISTS voice_sessions (
  id                  BIGSERIAL PRIMARY KEY,
  session_id          VARCHAR(64) NOT NULL UNIQUE,
  user_id             BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode                VARCHAR(32) NOT NULL DEFAULT 'companion',
  match_id            BIGINT REFERENCES matches(id) ON DELETE CASCADE,
  provider            VARCHAR(64) NOT NULL,
  provider_session_id VARCHAR(128),
  status              VARCHAR(16) NOT NULL DEFAULT 'active',
  started_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finalized_at        TIMESTAMPTZ,
  last_turn_seq       INT NOT NULL DEFAULT 0,
  last_ingested_at    TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_voice_sessions_user_id ON voice_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_voice_sessions_match_id ON voice_sessions(match_id);

-- Voice control plane: canonical committed turn ledger.
CREATE TABLE IF NOT EXISTS voice_turns (
  id                       BIGSERIAL PRIMARY KEY,
  session_id               VARCHAR(64) NOT NULL REFERENCES voice_sessions(session_id) ON DELETE CASCADE,
  turn_id                  VARCHAR(64) NOT NULL,
  user_id                  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  match_id                 BIGINT REFERENCES matches(id) ON DELETE CASCADE,
  sequence_no              INT NOT NULL,
  user_transcript_final    TEXT NOT NULL,
  assistant_response_final TEXT,
  interrupted              BOOLEAN NOT NULL DEFAULT FALSE,
  started_at               TIMESTAMPTZ NOT NULL,
  ended_at                 TIMESTAMPTZ NOT NULL,
  provider_latency_ms      INT,
  provider_meta_json       JSONB,
  ingested_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  extraction_status        VARCHAR(16) NOT NULL DEFAULT 'pending',
  CONSTRAINT uq_voice_turn_session_turn UNIQUE (session_id, turn_id),
  CONSTRAINT uq_voice_turn_session_seq UNIQUE (session_id, sequence_no)
);

CREATE INDEX IF NOT EXISTS idx_voice_turns_user_ingested ON voice_turns(user_id, ingested_at);
CREATE INDEX IF NOT EXISTS idx_voice_turns_session_seq ON voice_turns(session_id, sequence_no);

-- Materialized summary for bootstrap serving.
CREATE TABLE IF NOT EXISTS user_memory_summaries (
  id             BIGSERIAL PRIMARY KEY,
  user_id        BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  match_id       BIGINT REFERENCES matches(id) ON DELETE CASCADE,
  scope          VARCHAR(32) NOT NULL DEFAULT 'user',
  summary_text   TEXT NOT NULL,
  memory_version INT NOT NULL DEFAULT 1,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_user_memory_summary_scope UNIQUE (user_id, match_id, scope)
);

CREATE INDEX IF NOT EXISTS idx_user_memory_summaries_user ON user_memory_summaries(user_id);
CREATE INDEX IF NOT EXISTS idx_user_memory_summaries_match ON user_memory_summaries(match_id);

-- Migration guard: add CHECK constraints for layer and memory_type enum values.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_user_memories_layer'
      AND conrelid = 'user_memories'::regclass
  ) THEN
    ALTER TABLE user_memories
      ADD CONSTRAINT chk_user_memories_layer
      CHECK (layer IN ('user', 'relationship', 'private'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_user_memories_memory_type'
      AND conrelid = 'user_memories'::regclass
  ) THEN
    ALTER TABLE user_memories
      ADD CONSTRAINT chk_user_memories_memory_type
      CHECK (memory_type IN ('preference', 'feedback', 'context', 'reference'));
  END IF;
END
$$;

-- Migration guard: ensure all audit timestamps are timezone-aware.
DO $$
BEGIN
  ALTER TABLE users
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
    ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';

  ALTER TABLE user_traits
    ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';

  ALTER TABLE user_embeddings
    ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';

  ALTER TABLE user_relationship_profiles
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
    ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';

  ALTER TABLE match_preferences
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
    ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';

  ALTER TABLE matches
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
    ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';

  ALTER TABLE conversations
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC';

  ALTER TABLE heartbeat_messages
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC';

  ALTER TABLE events
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC';

  ALTER TABLE user_documents
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
    ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';
END
$$;

-- Match monetization (demo-pay ready). Modes:
-- A guarantee_3y ¥2000: covers photo/view/add for 3y; UI refund promise if unmarried
-- C lifetime ¥500: covers photo/view/add forever; NO refund promise
-- B per_action ¥10: unlock one candidate photo OR buy one extra match slot
CREATE TABLE IF NOT EXISTS match_billing_memberships (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_code VARCHAR(32) NOT NULL,
  price_yuan NUMERIC(10, 2) NOT NULL,
  payment_mode VARCHAR(16) NOT NULL DEFAULT 'demo',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  refund_promise BOOLEAN NOT NULL DEFAULT FALSE,
  refund_status VARCHAR(32) NOT NULL DEFAULT 'none',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_match_billing_plan CHECK (plan_code IN ('guarantee_3y', 'lifetime'))
);

CREATE INDEX IF NOT EXISTS idx_match_billing_memberships_user
  ON match_billing_memberships(user_id, started_at DESC);

CREATE TABLE IF NOT EXISTS match_photo_unlocks (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  candidate_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  price_yuan NUMERIC(10, 2) NOT NULL DEFAULT 10,
  payment_mode VARCHAR(16) NOT NULL DEFAULT 'demo',
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, candidate_user_id)
);

CREATE INDEX IF NOT EXISTS idx_match_photo_unlocks_user
  ON match_photo_unlocks(user_id, unlocked_at DESC);

CREATE TABLE IF NOT EXISTS match_slot_purchases (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slots_added INT NOT NULL DEFAULT 1,
  price_yuan NUMERIC(10, 2) NOT NULL DEFAULT 10,
  payment_mode VARCHAR(16) NOT NULL DEFAULT 'demo',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_match_slot_purchases_user
  ON match_slot_purchases(user_id, created_at DESC);

-- 合拍 chat + heartbeat end (success / exit). Status stays pending → mutual → heartbeat → closed.
ALTER TABLE matches ADD COLUMN IF NOT EXISTS close_reason TEXT;
ALTER TABLE matches ADD COLUMN IF NOT EXISTS chat_requested_by_low BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE matches ADD COLUMN IF NOT EXISTS chat_requested_by_high BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS harmony_messages (
  id BIGSERIAL PRIMARY KEY,
  match_id BIGINT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  sender_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_harmony_messages_match_created
  ON harmony_messages(match_id, created_at);

-- V1.1 onboarding field-level coverage, evidence and consent (P0).
CREATE TABLE IF NOT EXISTS user_profile_fields (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  field_key VARCHAR(64) NOT NULL,
  profile_layer VARCHAR(2) NOT NULL,
  value JSONB,
  status VARCHAR(20) NOT NULL DEFAULT 'unknown',
  source_type VARCHAR(16) NOT NULL DEFAULT 'D',
  evidence_turn_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  consent_scope JSONB NOT NULL DEFAULT '[]'::jsonb,
  visibility VARCHAR(32) NOT NULL DEFAULT 'match_summary',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT uq_user_profile_fields_user_field UNIQUE (user_id, field_key)
);
CREATE INDEX IF NOT EXISTS idx_user_profile_fields_user_status
  ON user_profile_fields(user_id, status);

CREATE TABLE IF NOT EXISTS user_profile_field_events (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  field_key VARCHAR(64) NOT NULL,
  event_type VARCHAR(32) NOT NULL,
  old_value JSONB,
  new_value JSONB,
  old_status VARCHAR(20),
  new_status VARCHAR(20),
  source_type VARCHAR(16),
  evidence_turn_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  actor VARCHAR(16) NOT NULL DEFAULT 'user',
  session_id VARCHAR(128),
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_user_profile_field_events_user_field
  ON user_profile_field_events(user_id, field_key, created_at);

CREATE TABLE IF NOT EXISTS user_profile_consents (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  allowed_scopes JSONB NOT NULL DEFAULT '["onboarding", "matching", "ai_coaching"]'::jsonb,
  revoked_scopes JSONB NOT NULL DEFAULT '[]'::jsonb,
  ai_processing_allowed BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Phone data portrait: consent-gated aggregated device summary + generated portrait.
-- Only stores counts / keywords / app usage minutes / user-confirmed name & address.
CREATE TABLE IF NOT EXISTS user_device_profiles (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  consents JSONB NOT NULL DEFAULT '{}'::jsonb,
  facts JSONB NOT NULL DEFAULT '{}'::jsonb,
  profile_text TEXT NOT NULL DEFAULT '',
  generated_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
