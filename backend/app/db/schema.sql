CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  openid TEXT UNIQUE,                  -- WeChat openid; NULL for demo/seed users
  nickname TEXT,                       -- display name set on first login
  gender TEXT,
  age INT,
  location TEXT,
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
  embedding VECTOR(1024),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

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
CREATE INDEX IF NOT EXISTS idx_matches_user_low ON matches(user_low);
CREATE INDEX IF NOT EXISTS idx_matches_user_high ON matches(user_high);
CREATE INDEX IF NOT EXISTS idx_conversations_match_id ON conversations(match_id);
CREATE INDEX IF NOT EXISTS idx_events_user_event ON events(user_id, event_type);
CREATE INDEX IF NOT EXISTS idx_user_documents_user_doc_type ON user_documents(user_id, doc_type);
CREATE INDEX IF NOT EXISTS idx_user_embeddings_hnsw ON user_embeddings USING hnsw (embedding vector_cosine_ops);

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

  ALTER TABLE matches
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
    ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';

  ALTER TABLE conversations
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC';

  ALTER TABLE events
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC';

  ALTER TABLE user_documents
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
    ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';
END
$$;
