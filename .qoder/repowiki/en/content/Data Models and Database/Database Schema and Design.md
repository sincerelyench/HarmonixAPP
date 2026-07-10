# Database Schema and Design

<cite>
**Referenced Files in This Document**
- [schema.sql](file://backend/app/db/schema.sql)
- [database.py](file://backend/app/db/database.py)
- [redis.py](file://backend/app/db/redis.py)
- [user.py](file://backend/app/models/user.py)
- [match.py](file://backend/app/models/match.py)
- [conversation.py](file://backend/app/models/conversation.py)
- [chat.py](file://backend/app/models/chat.py)
- [event.py](file://backend/app/models/event.py)
- [verification.py](file://backend/app/models/verification.py)
- [voice.py](file://backend/app/models/voice.py)
- [user_modeling.py](file://backend/app/services/user_modeling.py)
- [test_database_init.py](file://backend/tests/test_database_init.py)
- [SKILL.md](file://.opencode/skills/harmonix-database/SKILL.md)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Dependency Analysis](#dependency-analysis)
7. [Performance Considerations](#performance-considerations)
8. [Troubleshooting Guide](#troubleshooting-guide)
9. [Conclusion](#conclusion)
10. [Appendices](#appendices)

## Introduction
This document provides comprehensive database schema documentation for Harmonix, covering the PostgreSQL schema with pgvector extensions, Redis data structures, and their integration patterns. It explains relational design choices, normalization strategies, indexing patterns, initialization scripts, migration procedures, schema evolution strategies, performance considerations, query optimization techniques, and maintenance procedures.

## Project Structure
Harmonix organizes database assets under the backend application:
- PostgreSQL schema definition and initialization script
- SQLAlchemy async database engine and connection management
- Redis client and caching utilities
- Pydantic models representing domain entities
- Tests validating database initialization and schema execution

```mermaid
graph TB
subgraph "Backend"
DB["app/db/"]
MODELS["app/models/"]
TESTS["tests/"]
end
DB --> |"schema.sql"| SCHEMA["PostgreSQL Schema"]
DB --> |"database.py"| ENGINE["SQLAlchemy Async Engine"]
DB --> |"redis.py"| REDIS["Redis Client"]
MODELS --> |"ORM models"| SCHEMA
TESTS --> |"init_db()"| SCHEMA
```

**Diagram sources**
- [database.py](file://backend/app/db/database.py)
- [redis.py](file://backend/app/db/redis.py)
- [schema.sql](file://backend/app/db/schema.sql)

**Section sources**
- [database.py](file://backend/app/db/database.py)
- [redis.py](file://backend/app/db/redis.py)
- [schema.sql](file://backend/app/db/schema.sql)

## Core Components
- PostgreSQL schema with pgvector extension for ANN vector search
- Redis for caching embeddings, traits, matches, and conversations
- SQLAlchemy 2.0 async ORM with AsyncSession for database operations
- Alembic-based migrations for schema evolution
- Canonical pair rule for match records to prevent duplication

**Section sources**
- [SKILL.md](file://.opencode/skills/harmonix-database/SKILL.md)
- [schema.sql](file://backend/app/db/schema.sql)
- [database.py](file://backend/app/db/database.py)
- [redis.py](file://backend/app/db/redis.py)

## Architecture Overview
Harmonix uses a hybrid persistence model:
- Primary storage: PostgreSQL with pgvector for similarity search
- Caching: Redis for hot-path reads and computed features
- ORM: SQLAlchemy async for type-safe queries
- Migration: Alembic for controlled schema evolution

```mermaid
graph TB
subgraph "Application Layer"
APP["Services and APIs"]
end
subgraph "Data Access"
ORM["SQLAlchemy Async ORM"]
REDIS["Redis Cache"]
end
subgraph "Persistence"
PG["PostgreSQL + pgvector"]
end
APP --> ORM
APP --> REDIS
ORM --> PG
REDIS --> PG
```

**Diagram sources**
- [database.py](file://backend/app/db/database.py)
- [redis.py](file://backend/app/db/redis.py)
- [schema.sql](file://backend/app/db/schema.sql)

## Detailed Component Analysis

### PostgreSQL Schema (Tables, Fields, Types, Constraints)
The schema defines seven core tables with explicit constraints and relationships. Below is a consolidated ER view of the schema.

```mermaid
erDiagram
USERS {
int id PK
varchar email UK
varchar username
varchar hashed_password
smallint onboarding_stage
timestamptz created_at
timestamptz updated_at
}
USER_TRAITS {
int id PK
int user_id FK
jsonb traits_json
varchar traits_text
timestamptz created_at
timestamptz updated_at
}
USER_EMBEDDINGS {
int id PK
int user_id UK
vector embedding
timestamptz updated_at
}
MATCHES {
int id PK
int user_a
int user_b
varchar status
timestamptz created_at
timestamptz updated_at
}
CONVERSATIONS {
int id PK
int match_id FK
int sender_id
text message
timestamptz sent_at
}
EVENTS {
int id PK
varchar event_type
jsonb payload
timestamptz occurred_at
}
USER_DOCUMENTS {
int id PK
int user_id FK
varchar doc_type
varchar s3_key
jsonb metadata
timestamptz created_at
}
USERS ||--o{ USER_TRAITS : "has"
USERS ||--o{ USER_EMBEDDINGS : "has"
USERS ||--o{ USER_DOCUMENTS : "uploads"
MATCHES ||--o{ CONVERSATIONS : "contains"
```

**Diagram sources**
- [schema.sql](file://backend/app/db/schema.sql)

**Section sources**
- [schema.sql](file://backend/app/db/schema.sql)

### Users Table
- Purpose: Core user profiles and onboarding state
- Key constraints: Unique email; auto timestamps
- Typical fields: identifiers, credentials, onboarding stage

**Section sources**
- [schema.sql](file://backend/app/db/schema.sql)
- [user.py](file://backend/app/models/user.py)

### User Traits Table
- Purpose: LLM-extracted personality traits stored as JSON and text
- Key constraints: Foreign key to users; auto timestamps
- Typical fields: traits JSON, traits text

**Section sources**
- [schema.sql](file://backend/app/db/schema.sql)
- [user.py](file://backend/app/models/user.py)

### User Embeddings Table
- Purpose: Dense vectors for ANN candidate recall
- Key constraints: Unique user_id; vector dimension aligned with embedding service
- Typical fields: embedding vector, updated_at

**Section sources**
- [schema.sql](file://backend/app/db/schema.sql)
- [user_modeling.py](file://backend/app/services/user_modeling.py)

### Matches Table
- Purpose: Match lifecycle with normalized user pairs
- Key constraints: Canonical pair rule enforced via application logic; status enumeration
- Typical fields: user_a, user_b, status, timestamps

```mermaid
flowchart TD
Start(["Insert Match"]) --> Normalize["Normalize pair (min,max)"]
Normalize --> Validate{"Pair valid?"}
Validate --> |No| Error["Raise error (self-match)"]
Validate --> |Yes| Upsert["Upsert match row"]
Upsert --> Done(["Done"])
Error --> Done
```

**Diagram sources**
- [SKILL.md](file://.opencode/skills/harmonix-database/SKILL.md)

**Section sources**
- [schema.sql](file://backend/app/db/schema.sql)
- [match.py](file://backend/app/models/match.py)
- [SKILL.md](file://.opencode/skills/harmonix-database/SKILL.md)

### Conversations Table
- Purpose: Persistent chat messages per match
- Key constraints: Foreign key to matches; sender_id; sent_at ordering
- Typical fields: match_id, sender_id, message, sent_at

**Section sources**
- [schema.sql](file://backend/app/db/schema.sql)
- [conversation.py](file://backend/app/models/conversation.py)
- [chat.py](file://backend/app/models/chat.py)

### Events Table
- Purpose: Append-only event stream for analytics
- Key constraints: Event type and payload as JSONB; timestamped events
- Typical fields: event_type, payload, occurred_at

**Section sources**
- [schema.sql](file://backend/app/db/schema.sql)
- [event.py](file://backend/app/models/event.py)

### User Documents Table
- Purpose: Verification uploads with metadata
- Key constraints: Foreign key to users; S3 key uniqueness per document type per user
- Typical fields: doc_type, s3_key, metadata, created_at

**Section sources**
- [schema.sql](file://backend/app/db/schema.sql)
- [verification.py](file://backend/app/models/verification.py)

### Redis Data Structures and Caching Strategy
- Embeddings cache: user_id → vector for fast nearest neighbor retrieval
- Traits cache: user_id → traits JSON/text for quick rendering
- Match cache: match canonical pair → match metadata/status
- Conversation cache: match_id → recent messages for real-time chat
- Expiration policies: TTL aligned with update cadence and session lifetimes

```mermaid
graph LR
U["User"] --> E["Embeddings Cache (Redis)"]
U --> T["Traits Cache (Redis)"]
M["Match"] --> MC["Match Cache (Redis)"]
M --> CC["Conversation Cache (Redis)"]
E --> PGV["PostgreSQL Vector"]
T --> PGT["PostgreSQL Traits"]
MC --> PGM["PostgreSQL Matches"]
CC --> PGC["PostgreSQL Conversations"]
```

**Diagram sources**
- [redis.py](file://backend/app/db/redis.py)
- [user_modeling.py](file://backend/app/services/user_modeling.py)
- [SKILL.md](file://.opencode/skills/harmonix-database/SKILL.md)

**Section sources**
- [redis.py](file://backend/app/db/redis.py)
- [user_modeling.py](file://backend/app/services/user_modeling.py)
- [SKILL.md](file://.opencode/skills/harmonix-database/SKILL.md)

### Database Initialization and Schema Execution
- The initialization routine executes a readiness probe followed by the schema SQL
- Tests confirm that the schema SQL is executed against the engine during init

```mermaid
sequenceDiagram
participant Test as "Test"
participant DB as "database.init_db()"
participant Engine as "SQLAlchemy Engine"
participant Schema as "schema.sql"
Test->>DB : "init_db()"
DB->>Engine : "execute(SELECT 1)"
DB->>Schema : "read schema SQL"
DB->>Engine : "exec_driver_sql(schema)"
Engine-->>DB : "OK"
DB-->>Test : "Initialized"
```

**Diagram sources**
- [test_database_init.py](file://backend/tests/test_database_init.py)
- [database.py](file://backend/app/db/database.py)
- [schema.sql](file://backend/app/db/schema.sql)

**Section sources**
- [test_database_init.py](file://backend/tests/test_database_init.py)
- [database.py](file://backend/app/db/database.py)
- [schema.sql](file://backend/app/db/schema.sql)

### Migration Procedures and Schema Evolution
- Alembic is used for migrations; autogenerate after model changes
- Migration files are placed under alembic/versions
- Never edit applied migrations; create new ones instead

**Section sources**
- [SKILL.md](file://.opencode/skills/harmonix-database/SKILL.md)

## Dependency Analysis
- Application services depend on SQLAlchemy async sessions for database operations
- Redis client is injected into services for caching hot-path data
- Models define ORM mappings that align with the schema
- Tests validate initialization and schema execution

```mermaid
graph TB
SVC["Services"] --> ORM["SQLAlchemy AsyncSession"]
SVC --> REDIS["Redis Client"]
ORM --> DB["PostgreSQL"]
REDIS --> DB
MODELS["ORM Models"] --> DB
```

**Diagram sources**
- [database.py](file://backend/app/db/database.py)
- [redis.py](file://backend/app/db/redis.py)
- [user.py](file://backend/app/models/user.py)
- [match.py](file://backend/app/models/match.py)
- [conversation.py](file://backend/app/models/conversation.py)
- [event.py](file://backend/app/models/event.py)
- [verification.py](file://backend/app/models/verification.py)
- [voice.py](file://backend/app/models/voice.py)

**Section sources**
- [database.py](file://backend/app/db/database.py)
- [redis.py](file://backend/app/db/redis.py)
- [user.py](file://backend/app/models/user.py)
- [match.py](file://backend/app/models/match.py)
- [conversation.py](file://backend/app/models/conversation.py)
- [event.py](file://backend/app/models/event.py)
- [verification.py](file://backend/app/models/verification.py)
- [voice.py](file://backend/app/models/voice.py)

## Performance Considerations
- Vector Indexing: Use ivfflat or hnsw indexes on the embedding column for efficient ANN search
- Query Patterns: Prefer equality filters on user_id and match canonical pairs; leverage indexes on foreign keys
- Caching: Cache embeddings and traits in Redis with appropriate TTL to reduce DB load
- Batch Operations: Batch inserts for conversations and events to improve throughput
- Connection Pooling: Configure pool_size and max_overflow appropriately for async workloads
- Maintenance: Regularly vacuum and analyze; monitor slow queries and missing indexes

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Initialization Failures: Confirm schema.sql executes successfully and SELECT 1 passes before schema execution
- Vector Search Issues: Verify pgvector extension is enabled and index exists on the embedding column
- Cache Misses: Validate Redis connectivity and TTL settings; ensure cache keys match canonical forms
- Concurrency: Use INSERT ... ON CONFLICT DO UPDATE for embeddings to handle race conditions
- Self-Match Errors: Ensure canonical_pair normalization prevents (A,B)/(B,A) duplicates

**Section sources**
- [test_database_init.py](file://backend/tests/test_database_init.py)
- [user_modeling.py](file://backend/app/services/user_modeling.py)
- [SKILL.md](file://.opencode/skills/harmonix-database/SKILL.md)

## Conclusion
Harmonix employs a robust, scalable database design combining PostgreSQL with pgvector for semantic search and Redis for high-throughput caching. The schema emphasizes normalization, explicit constraints, and canonical pairing for matches. Alembic-driven migrations ensure safe evolution, while caching and indexing strategies optimize performance for real-time experiences.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### A. Canonical Pair Rule
Always normalize user pairs before writing match rows to avoid duplicates.

```mermaid
flowchart TD
A["user_x, user_y"] --> B{"user_x == user_y?"}
B --> |Yes| E["Error: self-match"]
B --> |No| C["(min,max)"]
C --> D["Write/Upsert match"]
```

**Diagram sources**
- [SKILL.md](file://.opencode/skills/harmonix-database/SKILL.md)

**Section sources**
- [SKILL.md](file://.opencode/skills/harmonix-database/SKILL.md)