"""Add user_ideal_girlfriend_profiles for AI Tab virtual ideal girlfriend.

Revision ID: 0002_ideal_girlfriend
Revises: 0001_baseline
"""

from typing import Sequence, Union

from alembic import op

revision: str = "0002_ideal_girlfriend"
down_revision: Union[str, None] = "0001_baseline"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS user_ideal_girlfriend_profiles (
          user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
          description TEXT NOT NULL DEFAULT '',
          personality_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
          personality_text TEXT NOT NULL DEFAULT '',
          photo_url TEXT,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        )
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS user_ideal_girlfriend_profiles")
