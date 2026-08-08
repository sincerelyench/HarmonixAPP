"""Alembic scaffolding (P2-07).

Canonical schema remains `backend/app/db/schema.sql` (compose init + migration
guards). This package enables incremental Alembic revisions going forward.

Usage (from repo root, with DATABASE_URL set):

    PYTHONPATH=backend .venv/bin/alembic -c backend/alembic.ini revision -m "note"
    PYTHONPATH=backend .venv/bin/alembic -c backend/alembic.ini upgrade head

Do not auto-generate from empty metadata until models are fully aligned with
schema.sql; prefer hand-written revisions that mirror schema.sql guards.
"""

from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool, text

from app.config import get_settings

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

settings = get_settings()
# Alembic needs a sync driver URL.
db_url = settings.database_url.replace("postgresql+asyncpg://", "postgresql://")
config.set_main_option("sqlalchemy.url", db_url)

target_metadata = None


def run_migrations_offline() -> None:
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
