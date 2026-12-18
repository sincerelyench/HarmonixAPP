"""V1.1 field-level onboarding profile coverage, evidence and consent.

Revision ID: 0004_profile_fields
Revises: 0003_harmony_chat
"""

from typing import Sequence, Union

from alembic import op

revision: str = "0004_profile_fields"
down_revision: Union[str, None] = "0003_harmony_chat"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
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
        """
    )


def downgrade() -> None:
    op.execute(
        """
        DROP TABLE IF EXISTS user_profile_consents;
        DROP TABLE IF EXISTS user_profile_field_events;
        DROP INDEX IF EXISTS idx_user_profile_fields_user_status;
        DROP TABLE IF EXISTS user_profile_fields;
        """
    )
