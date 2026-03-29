---
name: harmonix-database
description: PostgreSQL + pgvector + Redis schema, SQLAlchemy async patterns, migration conventions, and caching strategy for the Harmonix application
license: MIT
compatibility: opencode
metadata:
  project: harmonix
  layer: data
---

## Stack

- **PostgreSQL 16** with **pgvector** extension — primary data store + ANN vector search
- **Redis 7** — trait/embedding/match/conversation caching
- **SQLAlchemy 2.0 async** — ORM with `AsyncSession`
- **asyncpg** — async PostgreSQL driver

## Schema Overview

7 tables:

| Table | Purpose |
|---|---|
| `users` | Core user profiles, onboarding stage |
| `user_traits` | LLM-extracted personality traits (normalized floats + text) |
| `user_embeddings` | 1536-dim dense vectors for ANN candidate recall |
| `matches` | Match records with lifecycle status |
| `conversations` | Persistent chat messages per match |
| `events` | Append-only event stream for analytics |
| `user_documents` | Verification uploads (photo, degree, salary, video, ID) |

## Full DDL (`db/schema.sql`)

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE users (
  id               BIGSERIAL PRIMARY KEY,
  gender           TEXT,
  age              INT,
  location         TEXT,
  onboarding_stage TEXT DEFAULT 'init',
  -- stages: init | traits_extracted | confirmed | active
  created_at       TIMESTAMP DEFAULT NOW(),
  updated_at       TIMESTAMP DEFAULT NOW()
);

CREATE TABLE user_traits (
  id           BIGSERIAL PRIMARY KEY,
  user_id      BIGINT REFERENCES users(id) ON DELETE CASCADE,
  trait_key    TEXT NOT NULL,
  trait_value  FLOAT,         -- numeric traits (0-1 scale)
  trait_text   TEXT,          -- categorical / free-text traits
  confidence   FLOAT,
  updated_at   TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, trait_key)
);

CREATE TABLE user_embeddings (
  user_id    BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  embedding  VECTOR(1536),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE matches (
  id         BIGSERIAL PRIMARY KEY,
  user_low   BIGINT REFERENCES users(id),
  user_high  BIGINT REFERENCES users(id),
  score      FLOAT,
  status     TEXT DEFAULT 'pending',
  -- statuses: pending | mutual | heartbeat | closed
  score_breakdown JSONB,
  ai_reason_text  TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT matches_pair_order CHECK (user_low < user_high),
  UNIQUE(user_low, user_high)
);

CREATE TABLE conversations (
  id         BIGSERIAL PRIMARY KEY,
  match_id   BIGINT REFERENCES matches(id) ON DELETE CASCADE,
  user_id    BIGINT REFERENCES users(id),
  role       TEXT,   -- user | assistant | system
  content    TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE events (
  id             BIGSERIAL PRIMARY KEY,
  user_id        BIGINT REFERENCES users(id),
  event_type     TEXT NOT NULL,
  target_user_id BIGINT,
  metadata       JSONB,
  created_at     TIMESTAMP DEFAULT NOW()
);

CREATE TABLE user_documents (
  id            BIGSERIAL PRIMARY KEY,
  user_id       BIGINT REFERENCES users(id) ON DELETE CASCADE,
  doc_type      TEXT NOT NULL,
  -- types: photo | degree | salary | video | id_card
  file_url      TEXT NOT NULL,
  status        TEXT DEFAULT 'pending',
  -- statuses: pending | approved | rejected
  reviewer_note TEXT,
  created_at    TIMESTAMP DEFAULT NOW(),
  updated_at    TIMESTAMP DEFAULT NOW()
);

-- Indexes
CREATE INDEX ON user_traits(user_id);
CREATE INDEX ON matches(user_low);
CREATE INDEX ON matches(user_high);
CREATE INDEX ON conversations(match_id);
CREATE INDEX ON events(user_id, event_type);
CREATE INDEX ON user_documents(user_id, doc_type);
CREATE INDEX ON user_embeddings USING hnsw (embedding vector_cosine_ops);
```

## SQLAlchemy ORM Conventions

```python
# Base pattern for all models
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from sqlalchemy import func
import datetime

class Base(DeclarativeBase):
    pass

class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    gender: Mapped[str | None]
    age: Mapped[int | None]
    location: Mapped[str | None]
    onboarding_stage: Mapped[str] = mapped_column(default="init")
    created_at: Mapped[datetime.datetime] = mapped_column(server_default=func.now())
    updated_at: Mapped[datetime.datetime] = mapped_column(
        server_default=func.now(), onupdate=func.now()
    )
```

- Use `Mapped[T]` annotations — required for SQLAlchemy 2.0
- Use `mapped_column()` not `Column()`
- `Mapped[str | None]` for nullable columns
- Always define `__tablename__` explicitly

## Async Session Pattern

```python
# db/database.py
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker

engine = create_async_engine(settings.database_url, echo=False, pool_size=10)
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False)

async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
```

## pgvector Usage

```python
from pgvector.sqlalchemy import Vector

class UserEmbedding(Base):
    __tablename__ = "user_embeddings"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), primary_key=True)
    embedding: Mapped[list[float]] = mapped_column(Vector(1536))

# ANN query — cosine similarity, top 50 candidates
from sqlalchemy import text

async def find_candidates(user_id: int, embedding: list[float], db: AsyncSession) -> list[int]:
    result = await db.execute(
        text("""
            SELECT user_id
            FROM user_embeddings
            WHERE user_id != :user_id
            ORDER BY embedding <=> CAST(:embedding AS vector)
            LIMIT 50
        """),
        {"user_id": user_id, "embedding": str(embedding)},
    )
    return [row[0] for row in result]
```

- `<=>` = cosine distance (use with HNSW index)
- `<#>` = negative inner product
- `<->` = L2 distance
- Always use HNSW index for production ANN search

## Redis Caching

```python
# db/redis.py
import redis.asyncio as aioredis

redis_client: aioredis.Redis | None = None

async def get_redis() -> aioredis.Redis:
    return redis_client  # initialized in lifespan

# Cache key conventions
TRAIT_TTL = 3600        # 1 hour
EMBEDDING_TTL = 86400   # 24 hours
MATCH_TTL = 900         # 15 minutes
CONV_TTL = 1800         # 30 minutes
```

Cache invalidation rules:
- Invalidate `traits:{user_id}` and `embedding:{user_id}` on every `user_modeling` run
- Invalidate `matches:{user_id}` when user traits update or heartbeat is confirmed
- Never cache PII or raw LLM prompts

## Migrations

- Use **Alembic** for schema migrations
- Run `alembic revision --autogenerate -m "description"` after model changes
- Always review autogenerated migrations before applying
- Never edit applied migrations; create new ones instead
- Migration files live in `backend/alembic/versions/`

## Docker Compose Services

```yaml
postgres:
  image: pgvector/pgvector:pg16
  environment:
    POSTGRES_DB: harmonix
    POSTGRES_USER: harmonix
    POSTGRES_PASSWORD: harmonix
  ports:
    - "5432:5432"

redis:
  image: redis:7-alpine
  ports:
    - "6379:6379"
```

The `pgvector/pgvector:pg16` image includes the pgvector extension pre-installed.

## Canonical Pair Rule for Matches

Always normalize user pairs before writing match rows:

```python
def canonical_pair(user_x: int, user_y: int) -> tuple[int, int]:
    if user_x == user_y:
        raise ValueError("self-match is not allowed")
    return (user_x, user_y) if user_x < user_y else (user_y, user_x)
```

Use `canonical_pair()` for insert, upsert, query, and cache invalidation to avoid `(A,B)` / `(B,A)` duplicates.
