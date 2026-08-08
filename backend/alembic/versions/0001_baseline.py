"""Baseline stamp — schema is applied via schema.sql on first DB init.

This revision documents that existing databases already match schema.sql.
New incremental changes should be added as subsequent Alembic revisions.
"""

from typing import Sequence, Union

revision: str = "0001_baseline"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # No-op: baseline is schema.sql (docker init + migration guards).
    pass


def downgrade() -> None:
    pass
