# Harmonix — Implementation Plan

## Product Overview

Harmonix is an AI-native dating and relationship coaching application. The core flow:

1. **Onboarding** — AI guides users through structured self-reflection to extract personality traits, life goals, and marriage priorities
2. **Coaching** — AI acts as a personalized relationship coach, providing growth suggestions and tracking progress
3. **Matching** — Algorithm-driven matching using deep user models; AI explains *why* two people are compatible
4. **Heartbeat** — When a high-confidence match is found, both users confirm mutual interest and enter an exclusive focus mode
5. **Facilitation** — AI coaches both parties through the relationship journey, improving success probability

---

## Architecture

```
Frontend (React + TypeScript + Vite + Tailwind)
    ↓
API Gateway (FastAPI)
    ↓
------------------------------------------------
Core Services:
  User Modeling Service   (LLM: trait extraction)
  Match Engine            (Algorithm: recall + scoring)
  Chat Assistant          (LLM: suggestions only, never auto-sent)
  Decision Engine         (Hybrid: rules + LLM explanation)
  Verification Service    (Upload + manual review)
------------------------------------------------
    ↓
Data Layer:
  PostgreSQL + pgvector   (primary store + ANN vector search)
  Redis                   (trait cache, embedding cache, match cache)
  MinIO                   (local S3-compatible file storage)
```

**Key architectural principle:** LLM is used exclusively for:
1. Trait extraction from conversation
2. Match explanation generation
3. Chat reply suggestions (user decides whether to send)

All matching, scoring, and decision logic uses deterministic algorithms — no LLM in the hot path of matching.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend framework | FastAPI (async) |
| Language | Python 3.12 |
| ORM | SQLAlchemy 2.0 (async) |
| Database | PostgreSQL 16 + pgvector |
| Cache | Redis 7 |
| File storage | MinIO (S3-compatible) |
| LLM provider | Qwen (DashScope OpenAI-compatible API) |
| Frontend | React 18 + TypeScript + Vite + Tailwind CSS |
| UI style | Mobile-first, iOS/WeChat Mini Program aesthetic |
| Container | Docker Compose |

---

## Directory Structure

```
Harmonix/
├── backend/
│   ├── app/
│   │   ├── main.py                    # FastAPI app, lifespan, CORS
│   │   ├── config.py                  # pydantic-settings, env vars
│   │   ├── api/
│   │   │   ├── __init__.py
│   │   │   ├── user.py                # POST /user/onboard, GET /user/{id}, PATCH /user/{id}
│   │   │   ├── match.py               # GET /match/{user_id}, POST /match/{id}/confirm
│   │   │   ├── chat.py                # POST /chat/suggest, GET /chat/stream (SSE)
│   │   │   ├── decision.py            # GET /decision/{match_id}, POST /decision/{match_id}/heartbeat
│   │   │   └── verification.py        # POST /verify/upload, GET /verify/status/{user_id}
│   │   ├── services/
│   │   │   ├── llm_service.py         # Qwen wrapper: generate, structured_output, stream
│   │   │   ├── user_modeling.py       # Trait extraction pipeline + trait storage
│   │   │   ├── match_engine.py        # ANN recall (pgvector) + deterministic scoring
│   │   │   ├── decision_engine.py     # Rule-based stage transitions + LLM explanations
│   │   │   ├── chat_service.py        # Conversation context management + reply suggestions
│   │   │   └── verification_service.py# MinIO upload, document record management
│   │   ├── models/                    # SQLAlchemy ORM models
│   │   │   ├── user.py
│   │   │   ├── match.py
│   │   │   ├── chat.py
│   │   │   ├── event.py
│   │   │   └── verification.py
│   │   ├── schemas/                   # Pydantic request/response schemas
│   │   │   ├── user.py
│   │   │   ├── match.py
│   │   │   ├── chat.py
│   │   │   └── decision.py
│   │   ├── db/
│   │   │   ├── database.py            # Async SQLAlchemy engine + session factory
│   │   │   ├── redis.py               # Redis client + cache decorator
│   │   │   └── schema.sql             # Full DDL
│   │   └── utils/
│   │       ├── embedding.py           # Qwen embedding calls + Redis caching
│   │       ├── scoring.py             # Pure-Python trait scoring functions
│   │       └── logging.py             # Structured JSON logging
│   ├── requirements.txt
│   └── Dockerfile
│
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Onboarding.tsx         # Multi-step AI-guided onboarding chat
│   │   │   ├── Profile.tsx            # User profile + verification status badges
│   │   │   ├── Matches.tsx            # Match list with AI compatibility reasons
│   │   │   ├── Chat.tsx               # In-app messaging with AI suggestion panel
│   │   │   └── Decision.tsx           # Heartbeat confirmation + exclusive mode screen
│   │   ├── components/
│   │   │   ├── ChatBubble.tsx
│   │   │   ├── MatchCard.tsx
│   │   │   ├── TraitBadge.tsx
│   │   │   ├── VerificationBadge.tsx
│   │   │   └── StreamingText.tsx      # SSE streaming text renderer
│   │   ├── api/                       # Typed API client (fetch + React Query)
│   │   │   ├── client.ts
│   │   │   ├── user.ts
│   │   │   ├── match.ts
│   │   │   ├── chat.ts
│   │   │   └── decision.ts
│   │   ├── store/                     # Zustand global state
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
│
├── docker-compose.yml
├── .env.example
├── Makefile
└── PLAN.md
```

---

## Database Schema

```sql
-- Core user profiles
CREATE TABLE users (
  id                  BIGSERIAL PRIMARY KEY,
  openid              TEXT UNIQUE,          -- WeChat openid (null in dev)
  nickname            TEXT,
  gender              TEXT,
  age                 INT,
  location            TEXT,
  onboarding_stage    TEXT DEFAULT 'init',  -- init | traits_extracted | confirmed | active
  heartbeat_match_id  BIGINT,               -- the active exclusive match (if any)
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW()
);

-- Extracted personality traits (LLM output, normalized floats or text)
CREATE TABLE user_traits (
  id            BIGSERIAL PRIMARY KEY,
  user_id       BIGINT REFERENCES users(id) ON DELETE CASCADE,
  trait_key     TEXT NOT NULL,
  trait_value   FLOAT,          -- numeric traits (0-1 scale)
  trait_text    TEXT,           -- categorical / free-text traits
  confidence    FLOAT,          -- LLM confidence score
  updated_at    TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, trait_key)
);

-- Dense embedding vectors for ANN candidate recall
CREATE TABLE user_embeddings (
  user_id     BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  embedding   VECTOR(1024),     -- text-embedding-3-small dimension (actual: 1024)
  updated_at  TIMESTAMP DEFAULT NOW()
);

-- Match records with lifecycle status
CREATE TABLE matches (
  id                  BIGSERIAL PRIMARY KEY,
  user_low            BIGINT REFERENCES users(id),
  user_high           BIGINT REFERENCES users(id),
  score               FLOAT,
  status              TEXT DEFAULT 'pending',   -- pending | mutual | heartbeat | closed
  score_breakdown     JSONB,       -- deterministic per-factor scoring result
  ai_reason_text      TEXT,        -- LLM-generated human explanation (cached in Redis reason:{id})
  confirmed_by_low    BOOLEAN DEFAULT FALSE,
  confirmed_by_high   BOOLEAN DEFAULT FALSE,
  interest_priority   INT,         -- user-defined priority rank (lower = higher priority)
  wait_deadline       TIMESTAMPTZ, -- set to NOW()+7d when status transitions to 'mutual'
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT matches_pair_order CHECK (user_low < user_high),
  UNIQUE(user_low, user_high)
);

-- Persistent conversation messages
CREATE TABLE conversations (
  id          BIGSERIAL PRIMARY KEY,
  match_id    BIGINT REFERENCES matches(id) ON DELETE CASCADE,
  user_id     BIGINT REFERENCES users(id),
  role        TEXT,             -- user | assistant | system
  content     TEXT NOT NULL,
  created_at  TIMESTAMP DEFAULT NOW()
);

-- Append-only event stream (analytics + future ML)
CREATE TABLE events (
  id              BIGSERIAL PRIMARY KEY,
  user_id         BIGINT REFERENCES users(id),
  event_type      TEXT NOT NULL,    -- onboard_complete | match_viewed | heartbeat_confirmed | ...
  target_user_id  BIGINT,
  metadata        JSONB,
  created_at      TIMESTAMP DEFAULT NOW()
);

-- Verification documents
CREATE TABLE user_documents (
  id              BIGSERIAL PRIMARY KEY,
  user_id         BIGINT REFERENCES users(id) ON DELETE CASCADE,
  doc_type        TEXT NOT NULL,    -- photo | degree | salary | video | id_card
  file_url        TEXT NOT NULL,
  status          TEXT DEFAULT 'pending',  -- pending | approved | rejected
  reviewer_note   TEXT,
  created_at      TIMESTAMP DEFAULT NOW(),
  updated_at      TIMESTAMP DEFAULT NOW()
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

---

## Trait Dimensions (10 total)

| Trait Key | Type | Description |
|---|---|---|
| `extroversion` | Float 0–1 | Social energy level |
| `attachment_style` | Enum | `secure` / `anxious` / `avoidant` / `disorganized` |
| `communication_style` | Enum | `direct` / `indirect` / `expressive` / `reserved` |
| `love_language` | Enum | `words` / `acts` / `gifts` / `time` / `touch` |
| `conflict_style` | Enum | `collaborative` / `avoidant` / `competitive` / `accommodating` |
| `financial_attitude` | Enum | `saver` / `spender` / `balanced` / `risk_taker` |
| `family_vision` | Text | Desired family structure (free text, LLM summary) |
| `lifestyle` | Enum | `adventurous` / `homebody` / `balanced` / `social` |
| `marriage_priority` | Float 0–1 | Urgency of finding a marriage partner |
| `values` | Text | Top 3 life values (free text, comma-separated) |

---

## Service Layer Design

### LLM Service (`llm_service.py`)

- Client: `openai` SDK with OpenAI-compatible configuration (Qwen endpoint)
- Methods:
  - `generate(prompt, max_tokens)` → `str`
  - `structured_output(prompt, schema)` → `dict` (JSON schema validation + JSON retry fallback)
  - `stream(prompt)` → `AsyncGenerator[str]` (for SSE endpoints)
- Fallback: on JSON parse failure, retry once with corrective prompt
- Token budgets: trait extraction ≤ 1000 tokens, explanation ≤ 500, suggestion ≤ 300

### User Modeling Pipeline (`user_modeling.py`)

```
chat_history (str)
    → LLM: extract 10 traits → JSON
    → normalize + validate (Pydantic)
    → upsert into user_traits table
    → generate embedding of trait summary text
    → upsert into user_embeddings table
    → invalidate Redis cache keys
```

### Match Engine (`match_engine.py`)

```
user_id
    → check Redis cache (TTL 15min)
    → miss: pgvector ANN search → top-50 candidates (cosine similarity)
    → for each candidate: compute_score(user_a_traits, user_b_traits)
    → rank by score, take top-10
    → store results in matches table
    → cache in Redis
    → return with per-score breakdown
```

**Scoring weights (configurable):**

| Factor | Weight |
|---|---|
| Attachment style compatibility matrix | 25% |
| Extroversion difference (closer = better) | 15% |
| Communication style compatibility | 15% |
| Love language compatibility | 10% |
| Conflict style compatibility | 15% |
| Financial attitude alignment | 10% |
| Marriage priority alignment | 10% |

### Decision Engine (`decision_engine.py`)

- **Rules (deterministic):**
  - `score > 0.80` AND both users have `status = active` → eligible for heartbeat prompt
  - Both users confirm → match `status` transitions to `heartbeat`
  - On `heartbeat`: remove both users from other matches' active candidate pools
- **LLM (explanation only, never for state transitions):**
  - Input: traits of both users + top scoring factors
  - Output: `{ why_compatible: str, growth_areas: [str], risk_flags: [str] }`

### Chat Service (`chat_service.py`)

- Loads last 20 messages from `conversations` table (Redis-cached, TTL 30min)
- `/chat/suggest`: LLM reads context + sender's traits → returns suggestion string (NOT auto-sent)
- `/chat/stream`: SSE — LLM streams coaching advice or reply suggestion token by token
- Fallback strategy: if SSE fails (proxy/network/client limits), client degrades to short-interval polling endpoint

### Verification Service (`verification_service.py`)

- Upload file → MinIO bucket → create `user_documents` record (`status = pending`)
- Status endpoint aggregates all doc types for a user with current approval state
- Admin review: PATCH endpoint to set `approved` / `rejected` with optional note
- MVP security gate (no full auth yet): admin review endpoints require `X-Admin-Key` header

---

## Caching Strategy (Redis)

| Key | Content | TTL |
|---|---|---|
| `traits:{user_id}` | Full trait dict (JSON) | 1 hour |
| `embedding:{user_id}` | Serialized vector | 24 hours |
| `matches:{user_id}` | Ranked match list (JSON) | 15 minutes |
| `conv:{match_id}` | Last 20 messages (JSON) | 30 minutes |
| `reason:{match_id}` | LLM-generated ai_reason_text (str) | 1 hour |

Cache invalidation:
- Trait/embedding cache invalidated on each `user_modeling` run
- Match cache invalidated when traits update or heartbeat is confirmed

---

## API Endpoints

### User
| Method | Path | Description |
|---|---|---|
| POST | `/auth/wx_login` | WeChat login (or dev bypass: code = user id string) → JWT |
| POST | `/user/onboard` | Submit onboarding chat, extract traits (JWT required) |
| GET | `/user/me` | Get own profile + trait summary (JWT) |
| GET | `/user/{id}` | Get any user's profile (JWT) |
| PATCH | `/user/me` | Update basic profile fields (JWT) |

### Match
| Method | Path | Description |
|---|---|---|
| GET | `/match/` | Get ranked matches with AI reasons (JWT) |
| GET | `/match/received-interests` | Get matches where the other side confirmed interest (JWT) |
| POST | `/match/{id}/confirm` | Confirm interest in a match (JWT) |
| PATCH | `/match/{id}/priority` | Persist interest_priority rank (JWT) |

### Chat
| Method | Path | Description |
|---|---|---|
| POST | `/chat/suggest` | Get AI reply suggestion for current conversation (JWT) |
| GET | `/chat/stream` | SSE stream of AI coaching message (`?token=` for EventSource) |

### Decision
| Method | Path | Description |
|---|---|---|
| GET | `/decision/{match_id}` | Get relationship stage analysis (JWT) |
| POST | `/decision/{match_id}/heartbeat` | Confirm mutual heartbeat (JWT) |

### Verification
| Method | Path | Description |
|---|---|---|
| POST | `/verify/upload` | Upload a verification document (JWT) |
| GET | `/verify/status` | Get own verification status per doc type (JWT) |
| GET | `/verify/status/{user_id}` | Get any user's verification status (JWT) |
| PATCH | `/verify/{doc_id}/review` | Admin: approve/reject document (requires `X-Admin-Key`) |

---

## Implementation Phases

### Phase 1 — Infrastructure & Core Backend
- [ ] `docker-compose.yml`: PostgreSQL + pgvector, Redis, MinIO, FastAPI
- [ ] `schema.sql`: full DDL as above
- [ ] `config.py`: pydantic-settings with all env vars
- [ ] `database.py`: async SQLAlchemy engine + session
- [ ] `redis.py`: Redis client + `@cached` decorator
- [ ] `.env.example`: all required env vars documented

### Phase 2 — LLM Service
- [ ] `llm_service.py`: Qwen wrapper
  - `generate()`, `structured_output()`, `stream()`
  - JSON parse retry fallback
  - Token budget enforcement
  - Structured logging per call

### Phase 3 — User Modeling
- [ ] `user_modeling.py`: trait extraction pipeline
- [ ] `embedding.py`: embed trait summary, cache in Redis + pgvector
- [ ] `api/user.py`: `/user/onboard`, `/user/{id}`
- [ ] `schemas/user.py`: request/response models

### Phase 4 — Match Engine
- [ ] `scoring.py`: all scoring functions (pure Python, unit-testable)
- [ ] `match_engine.py`: ANN recall + deterministic scoring + Redis cache
- [ ] `api/match.py`: `/match/{user_id}`, `/match/{id}/confirm`

### Phase 5 — Decision Engine
- [ ] `decision_engine.py`: rule-based stage machine + LLM explanation
- [ ] `api/decision.py`: decision and heartbeat endpoints

### Phase 6 — Chat Service
- [ ] `chat_service.py`: context management + suggestion
- [ ] `api/chat.py`: `/chat/suggest` + SSE `/chat/stream`

### Phase 7 — Verification Service
- [ ] MinIO bucket setup in docker-compose
- [ ] `verification_service.py`: upload + status
- [ ] `api/verification.py`: all verification endpoints

### Phase 8 — Frontend
- [ ] Vite + React + TypeScript + Tailwind scaffold
- [ ] Typed API client with React Query
- [ ] Pages: Onboarding → Profile → Matches → Chat → Decision
- [ ] Components: ChatBubble, MatchCard, TraitBadge, VerificationBadge, StreamingText

---

## Environment Variables

```env
# Database
DATABASE_URL=postgresql+asyncpg://harmonix:harmonix@localhost:5432/harmonix

# Redis
REDIS_URL=redis://localhost:6379/0

# Qwen (DashScope OpenAI-compatible)
LLM_ENDPOINT=https://dashscope.aliyuncs.com/compatible-mode/v1
LLM_API_KEY=<dashscope-api-key>
LLM_MODEL=qwen-plus
EMBEDDING_ENDPOINT=https://dashscope.aliyuncs.com/compatible-mode/v1
EMBEDDING_API_KEY=<dashscope-api-key>
EMBEDDING_MODEL=text-embedding-v4
EMBEDDING_VECTOR_DIM=1024

# MinIO
MINIO_ENDPOINT=localhost:9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
MINIO_BUCKET=harmonix-docs

# JWT / Auth
JWT_SECRET=<strong-random-secret>
JWT_ALGORITHM=HS256
JWT_EXPIRE_MINUTES=10080    # 7 days

# WeChat (leave blank in dev to use dev bypass mode)
WECHAT_APP_ID=
WECHAT_APP_SECRET=

# App
APP_ENV=development
LOG_LEVEL=INFO
ADMIN_REVIEW_KEY=<strong-random-secret>
```

---

## Key Design Decisions & Rationale

| Decision | Rationale |
|---|---|
| LLM excluded from matching hot path | Matching must be deterministic, explainable, and fast. LLM latency (~1–3s) is unacceptable for scoring 50 candidates |
| pgvector HNSW index for recall | HNSW gives sub-millisecond ANN at MVP scale; no separate vector DB needed |
| Redis for trait/embedding/match cache | Trait extraction and embedding are expensive LLM calls; caching eliminates redundant calls |
| MinIO for file storage | S3-compatible locally; swap URL/credentials for AWS S3 in production with zero code change |
| Scoring weights in config | Allows tuning without code deploys; enables A/B testing in future |
| SSE for streaming | Native browser support, no WebSocket overhead for one-directional AI output |
| Heartbeat = mutual exclusive mode | Core product differentiator: forces intentional commitment, reduces paradox of choice |
| Mobile-first Web UI (not desktop) | Target end-state is WeChat Mini Program; mobile-web is fastest path to validate with lowest migration cost |
| Canonical match pair (`user_low`, `user_high`) | Prevents duplicate rows like `(A,B)` and `(B,A)` and simplifies unique constraints |
| Deterministic score vs generated reason split | Store `score_breakdown` separately from `ai_reason_text` for auditability and explainability |

---

## Frontend UI Strategy

### Target end-state vs. MVP

| | MVP (Phase 1) | Production |
|---|---|---|
| Platform | Mobile-first Web (React) | WeChat Mini Program |
| Runtime | Browser | WeChat client |
| Styling | Tailwind CSS | wxss |
| Components | React JSX | WXML components |
| Routing | React Router | Mini Program page stack |
| API calls | `fetch` / React Query | `wx.request` |

### MVP UI Design Principles

The MVP web demo is intentionally designed to **look and feel like a Mini Program / iOS app**, not a traditional desktop website. This minimizes visual rework when migrating to Mini Program.

**Layout:**
- Fixed 390px wide centered container (iPhone 14 viewport width)
- On desktop: centered with neutral background, simulating a phone frame
- Full-height pages, no horizontal scrolling

**Navigation:**
- Bottom TabBar (4 items: 发现 / 匹配 / 消息 / 我的) — mirrors Mini Program `tabBar` config
- Page transitions: horizontal slide animation, matching iOS navigation stack

**Visual style (iOS / Mini Program conventions):**
- Large rounded corners (`rounded-2xl` / `rounded-3xl`)
- Card-based layouts with soft shadows
- System-native font stack (`-apple-system, BlinkMacSystemFont, 'PingFang SC'`)
- Generous whitespace, minimal chrome
- Primary color: warm rose/red tones (brand-appropriate for dating)
- No hover-state-only interactions (touch-first)

**Component mapping to Mini Program equivalents:**

| React Component | Mini Program Equivalent |
|---|---|
| `<div>` / `<section>` | `<view>` |
| `<span>` / `<p>` | `<text>` |
| `<img>` | `<image>` |
| `<input>` | `<input>` |
| React Router `<Link>` | `wx.navigateTo()` |
| SSE `EventSource` | `wx.request` with chunked transfer |
| File `<input>` | `wx.chooseMedia()` |

### Migration Path (Web → Mini Program)

When migrating to Mini Program, the effort is limited to:
1. Replace HTML tags with WXML equivalents
2. Replace Tailwind classes with wxss stylesheet
3. Replace `fetch`/React Query with `wx.request`
4. Replace React Router with Mini Program page stack (`app.json` routes)
5. Replace MinIO direct upload with WeChat cloud storage or backend-proxied upload

Business logic, API client code, and component structure can be reused directly.
