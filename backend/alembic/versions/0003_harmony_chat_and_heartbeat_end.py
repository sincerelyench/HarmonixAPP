"""合拍 chat flags, heartbeat close reason, and harmony messages.

Revision ID: 0003_harmony_chat
Revises: 0002_ideal_girlfriend
"""

from typing import Sequence, Union

from alembic import op

revision: str = "0003_harmony_chat"
down_revision: Union[str, None] = "0002_ideal_girlfriend"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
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
        """
    )


def downgrade() -> None:
    op.execute(
        """
        DROP TABLE IF EXISTS harmony_messages;
        ALTER TABLE matches DROP COLUMN IF EXISTS chat_requested_by_high;
        ALTER TABLE matches DROP COLUMN IF EXISTS chat_requested_by_low;
        ALTER TABLE matches DROP COLUMN IF EXISTS close_reason;
        """
    )
