from collections.abc import AsyncGenerator
from pathlib import Path

from sqlalchemy import text
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.config import get_settings

settings = get_settings()
_SCHEMA_SQL = Path(__file__).with_name("schema.sql").read_text(encoding="utf-8")


class Base(DeclarativeBase):
    pass


engine = create_async_engine(
    settings.database_url,
    pool_pre_ping=True,
)

SessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)


async def init_db() -> None:
    # Verify connectivity first, then apply the repo-native schema script.
    async with engine.begin() as conn:
        await conn.execute(text("SELECT 1"))
        raw_conn = await conn.get_raw_connection()
        driver = raw_conn.driver_connection
        if driver is None:
            raise RuntimeError("database driver connection unavailable")
        await driver.execute(_SCHEMA_SQL)


async def close_db() -> None:
    await engine.dispose()


async def get_db_session() -> AsyncGenerator[AsyncSession, None]:
    # R-M8: The async context manager already rolls back on exception;
    # an explicit try/except rollback is redundant and has been removed.
    async with SessionLocal() as session:
        yield session
