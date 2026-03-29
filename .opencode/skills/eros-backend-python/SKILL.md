---
name: harmonix-backend-python
description: FastAPI backend conventions, project structure, async patterns, error handling, and logging standards for the Harmonix dating application
license: MIT
compatibility: opencode
metadata:
  project: harmonix
  layer: backend
---

## Project Context

Harmonix backend is a FastAPI (async) application with Python 3.12. It serves as the API layer for an AI-native dating and relationship coaching app.

## Directory Layout

```
backend/
├── app/
│   ├── main.py          # FastAPI app instance, lifespan, CORS
│   ├── config.py        # pydantic-settings, all env vars
│   ├── api/             # Route handlers only — no business logic
│   ├── services/        # Business logic, one file per domain
│   ├── models/          # SQLAlchemy ORM models
│   ├── schemas/         # Pydantic request/response schemas
│   ├── db/              # Database + Redis clients
│   └── utils/           # Pure utility functions
├── requirements.txt
└── Dockerfile
```

## Code Conventions

### FastAPI Patterns

- Always use `async def` for route handlers and service methods
- Use `Annotated` + `Depends()` for dependency injection
- Route handlers must only call service methods — no direct DB queries in `api/`
- Return Pydantic response models explicitly via `response_model=`
- Use `HTTPException` with descriptive `detail` strings
- Group routes with `APIRouter`, prefix in `main.py`

```python
# Good
@router.get("/{user_id}", response_model=UserResponse)
async def get_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    cache: Redis = Depends(get_redis),
) -> UserResponse:
    return await user_service.get_by_id(user_id, db, cache)
```

### Service Layer

- One service file per domain: `user_modeling.py`, `match_engine.py`, etc.
- Services receive `db` and `cache` as parameters — never import global instances
- Services raise `ValueError` or domain-specific exceptions; routes catch and convert to `HTTPException`
- All public service functions must have type annotations

### Error Handling

```python
# In services: raise descriptive exceptions
raise ValueError(f"User {user_id} not found")

# In routes: catch and map
try:
    result = await service.do_thing(...)
except ValueError as e:
    raise HTTPException(status_code=404, detail=str(e))
```

- Always log exceptions before re-raising
- Never swallow exceptions silently
- Use `status_code=422` for validation errors, `404` for not found, `500` for unexpected

### Async SQLAlchemy

- Use `AsyncSession` everywhere
- Always use `select()` statements, never `session.query()`
- Use `await session.execute()` then `.scalars().first()` / `.scalars().all()`
- Wrap mutations in `try/except` with `await session.rollback()` on failure

```python
async def get_user(user_id: int, db: AsyncSession) -> User | None:
    result = await db.execute(select(User).where(User.id == user_id))
    return result.scalars().first()
```

### Pydantic Schemas

- Separate `Request` and `Response` schemas (e.g. `UserOnboardRequest`, `UserResponse`)
- Use `model_config = ConfigDict(from_attributes=True)` on response schemas
- Never expose internal DB fields (e.g. `embedding`, raw trait floats) in public schemas

### Logging

- Use structured logging via `structlog` or Python `logging` with JSON formatter
- Log at `INFO` for normal operations, `WARNING` for degraded states, `ERROR` for failures
- Always include `user_id` and relevant context in log entries
- Never log PII (names, phone numbers, raw chat content)

```python
logger.info("traits_extracted", user_id=user_id, trait_count=len(traits))
```

### Environment & Config

- All config via `pydantic-settings` `Settings` class in `config.py`
- Access via `from app.config import settings`
- Never hardcode URLs, keys, or connection strings
- Provide defaults only for non-sensitive dev values

## Redis Caching

Cache keys follow the pattern `{domain}:{id}`:
- `traits:{user_id}` — TTL 3600s
- `embedding:{user_id}` — TTL 86400s
- `matches:{user_id}` — TTL 900s
- `conv:{match_id}` — TTL 1800s

Use `cache.get` / `cache.setex` directly; invalidate on writes.

```python
cached = await cache.get(f"traits:{user_id}")
if cached:
    return json.loads(cached)
# ... compute ...
await cache.setex(f"traits:{user_id}", 3600, json.dumps(result))
```

## Testing

- Unit test all functions in `utils/` — they are pure Python
- Integration test service methods with a test DB (use `pytest-asyncio`)
- Test service methods as the primary layer; keep a small set of API contract tests for critical endpoints
- Use `pytest` with `anyio` backend

## Requirements

Key packages in `requirements.txt`:
```
fastapi
uvicorn[standard]
sqlalchemy[asyncio]
asyncpg
pydantic-settings
redis[hiredis]
openai          # Azure OpenAI SDK
pgvector
minio
structlog
pytest
pytest-asyncio
httpx           # for TestClient
```
