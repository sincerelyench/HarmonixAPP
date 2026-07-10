# Data Models and Database

<cite>
**Referenced Files in This Document**
- [schema.sql](file://backend/app/db/schema.sql)
- [database.py](file://backend/app/db/database.py)
- [models/__init__.py](file://backend/app/models/__init__.py)
- [models/user.py](file://backend/app/models/user.py)
- [models/conversation.py](file://backend/app/models/conversation.py)
- [models/chat.py](file://backend/app/models/chat.py)
- [models/match.py](file://backend/app/models/match.py)
- [models/event.py](file://backend/app/models/event.py)
- [models/verification.py](file://backend/app/models/verification.py)
- [models/voice.py](file://backend/app/models/voice.py)
</cite>

## Update Summary
**Changes Made**
- Updated schema documentation to reflect comprehensive database schema with new tables
- Added documentation for user settings table and its purpose
- Enhanced match preferences documentation with new preferred_gender field
- Expanded memory system documentation with user memories and memory summaries
- Added AI sessions and voice sessions documentation
- Updated entity relationship diagrams to include all new tables
- Enhanced performance considerations for new vector embeddings and memory tables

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
This document provides comprehensive data model documentation for the Harmonix PostgreSQL database schema and entity relationships. It covers all database entities, their fields, relationships, constraints, and indexes. The schema now includes comprehensive tables for users, user traits, user embeddings, matches, conversations, events, match preferences, user settings, user memories, and AI/voice session ledgers. It explains the data modeling approach, normalization strategies, indexing considerations, validation rules, and business logic constraints. Additionally, it documents the database initialization process, migration strategy, performance optimization techniques, and outlines data security, privacy, and access control considerations.

## Project Structure
The database layer is organized around a single schema definition script and SQLAlchemy declarative models that mirror the schema. The initialization flow applies the schema and manages sessions. The models are organized by domain: user management, matching, conversations, events, and specialized ledgers.

```mermaid
graph TB
subgraph "Database Layer"
SQL["schema.sql<br/>PostgreSQL DDL + migrations"]
DB["database.py<br/>Async engine + session factory"]
end
subgraph "ORM Models"
MI["models/__init__.py<br/>Exports"]
MU["models/user.py<br/>Users, Traits, Embeddings,<br/>Preferences, Settings, Memories"]
MC["models/conversation.py<br/>AI Sessions & Turns"]
MCH["models/chat.py<br/>Conversations"]
MM["models/match.py<br/>Matches & Heartbeat"]
ME["models/event.py<br/>Events"]
MV["models/verification.py<br/>User Documents"]
MO["models/voice.py<br/>Voice Sessions & Turns,<br/>Memory Summaries"]
end
SQL --> DB
DB --> MI
MI --> MU
MI --> MC
MI --> MCH
MI --> MM
MI --> ME
MI --> MV
MI --> MO
```

**Diagram sources**
- [schema.sql](file://backend/app/db/schema.sql)
- [database.py](file://backend/app/db/database.py)
- [models/__init__.py](file://backend/app/models/__init__.py)

**Section sources**
- [schema.sql](file://backend/app/db/schema.sql)
- [database.py](file://backend/app/db/database.py)
- [models/__init__.py](file://backend/app/models/__init__.py)

## Core Components
This section enumerates all entities, their fields, primary keys, foreign keys, indexes, and constraints. It also highlights normalization and business rules.

### Core Identity and Profile Tables
- **Users**
  - Purpose: Core identity and profile for individuals.
  - Fields: id (PK), openid (unique), nickname, gender, age, location, occupation, avatar_url, verification_status, onboarding_stage, heartbeat_match_id (FK), created_at, updated_at.
  - Constraints: openid unique; heartbeat_match_id FK to matches(id) with SET NULL on delete.
  - Notes: openid may be NULL for demo/seed users; B1 match-card fields introduced via migration guards.

- **User Traits**
  - Purpose: Store trait key-value pairs with confidence and timestamps.
  - Fields: id (PK), user_id (FK), trait_key, trait_value, trait_text, confidence, updated_at, last_validated_at.
  - Constraints: unique(user_id, trait_key); FK cascade delete.
  - Notes: last_validated_at supports memory freshness checks.

- **User Embeddings**
  - Purpose: Store vector embeddings for similarity/search.
  - Fields: user_id (PK, FK), embedding (VECTOR(2048)), updated_at.
  - Constraints: FK cascade delete; migration ensures dimension is 2048.

- **User Settings**
  - Purpose: Per-user account preferences for notifications and privacy.
  - Fields: user_id (PK, FK), notify_new_match, notify_message, notify_system, privacy_discoverable, privacy_show_avatar_to_unmatched, privacy_show_online_status, created_at, updated_at.
  - Constraints: FK cascade delete; all booleans default to TRUE for non-restrictive defaults.

### Relationship and Preference Tables
- **User Relationship Profiles**
  - Purpose: Self-profile, ideal partner profile, priorities, growth plan.
  - Fields: user_id (PK, FK), self_profile, ideal_partner_profile, relationship_priorities, growth_plan, source, created_at, updated_at.
  - Constraints: FK cascade delete.

- **Match Preferences**
  - Purpose: User-defined matching filters.
  - Fields: user_id (PK, FK), min_age, max_age, preferred_gender, preferred_locations, dealbreakers, priority_tags, created_at, updated_at.
  - Constraints: FK cascade delete; age range check constraint; preferred_gender added via migration.

### Matching and Communication Tables
- **Matches**
  - Purpose: Pairwise match records between users.
  - Fields: id (PK), user_low, user_high (FKs), score, status, score_breakdown, ai_reason_text, confirmed_by_low/high, interest_priority, wait_deadline, feedback_text, feedback_tags, created_at, updated_at.
  - Constraints: pair order check; unique(user_low, user_high); FK cascade deletes; FK from users.heartbeat_match_id to matches(id) with SET NULL.

- **Conversations**
  - Purpose: Canonical chat messages for text conversations.
  - Fields: id (PK), match_id (FK), user_id (FK), role, content, created_at.
  - Constraints: FK cascade deletes.

- **Heartbeat Messages**
  - Purpose: Periodic messages associated with a match.
  - Fields: id (PK), match_id (FK), sender_user_id (FK), content, created_at, read_at.
  - Constraints: FK cascade deletes.

### Memory and Document Tables
- **User Memories**
  - Purpose: Persistent episodic memory scoped per user or match.
  - Fields: id (PK), user_id (FK), match_id (FK), layer, memory_type, name, description, content, source, confidence, created_at, updated_at, last_validated_at, expires_at, is_deleted.
  - Constraints: FK cascade deletes; ENUM-like checks for layer and memory_type; soft-delete via is_deleted.

- **User Memory Summaries**
  - Purpose: Materialized summaries for bootstrap serving.
  - Fields: id (PK), user_id (FK), match_id (FK), scope, summary_text, memory_version, updated_at.
  - Constraints: FK cascade deletes; unique(user_id, match_id, scope); indexes on user_id, match_id.

- **User Documents**
  - Purpose: Verification and identity documents.
  - Fields: id (PK), user_id (FK), doc_type, file_url, status, reviewer_note, created_at, updated_at.
  - Constraints: FK cascade delete.

### Event and Audit Tables
- **Events**
  - Purpose: Audit/tracking events with optional user and target.
  - Fields: id (PK), user_id (FK), event_type, target_user_id, metadata, created_at.
  - Constraints: optional FK; no cascade delete implied.

### AI and Voice Session Tables
- **AI Sessions**
  - Purpose: Canonical session ledger for unified AI conversations.
  - Fields: id (PK), session_id (unique), user_id (FK), mode, status, title, match_id (FK), metadata_json, created_at, updated_at, finalized_at, last_turn_seq, last_turn_at.
  - Constraints: FK cascade deletes; unique session_id; indexes on user_id and (user_id, updated_at).

- **AI Turns**
  - Purpose: Canonical turn ledger for unified AI conversations.
  - Fields: id (PK), turn_id, session_id (FK), user_id (FK), match_id (FK), sequence_no, role, content, input_channel, interrupted, started_at, ended_at, provider_meta_json, created_at.
  - Constraints: FK cascade deletes; unique(session_id, turn_id); unique(session_id, sequence_no); indexes on session_id, user_id, match_id, (user_id, created_at).

- **Voice Sessions**
  - Purpose: Canonical session ledger for voice control plane.
  - Fields: id (PK), session_id (unique), user_id (FK), mode, match_id (FK), provider, provider_session_id, status, started_at, finalized_at, last_turn_seq, last_ingested_at.
  - Constraints: FK cascade deletes; unique session_id; indexes on user_id, match_id.

- **Voice Turns**
  - Purpose: Canonical committed turns for voice control plane.
  - Fields: id (PK), session_id (FK), turn_id, user_id (FK), match_id (FK), sequence_no, user_transcript_final, assistant_response_final, interrupted, started_at, ended_at, provider_latency_ms, provider_meta_json, ingested_at, extraction_status.
  - Constraints: FK cascade deletes; unique(session_id, turn_id); unique(session_id, sequence_no); indexes on user_id, (user_id, ingested_at), (session_id, sequence_no).

**Section sources**
- [schema.sql](file://backend/app/db/schema.sql)
- [models/user.py](file://backend/app/models/user.py)
- [models/conversation.py](file://backend/app/models/conversation.py)
- [models/chat.py](file://backend/app/models/chat.py)
- [models/match.py](file://backend/app/models/match.py)
- [models/event.py](file://backend/app/models/event.py)
- [models/verification.py](file://backend/app/models/verification.py)
- [models/voice.py](file://backend/app/models/voice.py)

## Architecture Overview
The data architecture centers on a comprehensive PostgreSQL schema with:
- A vector extension for embeddings.
- Strict FK relationships enforcing referential integrity across all tables.
- Extensive indexes supporting frequent queries by user, match, and time windows.
- Migration guards ensuring backward compatibility and schema evolution.
- Separate ledgers for AI and voice sessions, normalized to reduce duplication and improve auditability.
- Comprehensive memory system for persistent user experiences.

```mermaid
erDiagram
USERS {
bigint id PK
text openid UK
text nickname
text gender
int age
text location
text occupation
text avatar_url
text verification_status
text onboarding_stage
bigint heartbeat_match_id FK
timestamptz created_at
timestamptz updated_at
}
USER_TRAITS {
bigint id PK
bigint user_id FK
text trait_key
float trait_value
text trait_text
float confidence
timestamptz updated_at
timestamptz last_validated_at
}
USER_EMBEDDINGS {
bigint user_id PK,FK
vector embedding
timestamptz updated_at
}
USER_SETTINGS {
bigint user_id PK,FK
boolean notify_new_match
boolean notify_message
boolean notify_system
boolean privacy_discoverable
boolean privacy_show_avatar_to_unmatched
boolean privacy_show_online_status
timestamptz created_at
timestamptz updated_at
}
USER_RELATIONSHIP_PROFILES {
bigint user_id PK,FK
jsonb self_profile
jsonb ideal_partner_profile
jsonb relationship_priorities
jsonb growth_plan
varchar source
timestamptz created_at
timestamptz updated_at
}
MATCH_PREFERENCES {
bigint user_id PK,FK
int min_age
int max_age
text preferred_gender
jsonb preferred_locations
jsonb dealbreakers
jsonb priority_tags
timestamptz created_at
timestamptz updated_at
}
MATCHES {
bigint id PK
bigint user_low FK
bigint user_high FK
float score
text status
jsonb score_breakdown
text ai_reason_text
boolean confirmed_by_low
boolean confirmed_by_high
int interest_priority
timestamptz wait_deadline
text feedback_text
text[] feedback_tags
timestamptz created_at
timestamptz updated_at
}
CONVERSATIONS {
bigint id PK
bigint match_id FK
bigint user_id FK
text role
text content
timestamptz created_at
}
HEARTBEAT_MESSAGES {
bigint id PK
bigint match_id FK
bigint sender_user_id FK
text content
timestamptz created_at
timestamptz read_at
}
EVENTS {
bigint id PK
bigint user_id FK
text event_type
bigint target_user_id
jsonb metadata
timestamptz created_at
}
USER_MEMORIES {
bigint id PK
bigint user_id FK
bigint match_id FK
varchar layer
varchar memory_type
varchar name
varchar description
text content
varchar source
float confidence
timestamptz created_at
timestamptz updated_at
timestamptz last_validated_at
timestamptz expires_at
int is_deleted
}
USER_MEMORY_SUMMARIES {
bigint id PK
bigint user_id FK
bigint match_id FK
varchar scope
text summary_text
int memory_version
timestamptz updated_at
}
USER_DOCUMENTS {
bigint id PK
bigint user_id FK
text doc_type
text file_url
text status
text reviewer_note
timestamptz created_at
timestamptz updated_at
}
AI_SESSIONS {
bigint id PK
varchar session_id UK
bigint user_id FK
varchar mode
varchar status
varchar title
bigint match_id FK
jsonb metadata_json
timestamptz created_at
timestamptz updated_at
timestamptz finalized_at
int last_turn_seq
timestamptz last_turn_at
}
AI_TURNS {
bigint id PK
varchar turn_id
varchar session_id FK
bigint user_id FK
bigint match_id FK
int sequence_no
varchar role
text content
varchar input_channel
boolean interrupted
timestamptz started_at
timestamptz ended_at
jsonb provider_meta_json
timestamptz created_at
}
VOICE_SESSIONS {
bigint id PK
varchar session_id UK
bigint user_id FK
varchar mode
bigint match_id FK
varchar provider
varchar provider_session_id
varchar status
timestamptz started_at
timestamptz finalized_at
int last_turn_seq
timestamptz last_ingested_at
}
VOICE_TURNS {
bigint id PK
varchar session_id FK
varchar turn_id
bigint user_id FK
bigint match_id FK
int sequence_no
text user_transcript_final
text assistant_response_final
boolean interrupted
timestamptz started_at
timestamptz ended_at
int provider_latency_ms
jsonb provider_meta_json
timestamptz ingested_at
varchar extraction_status
}
USERS ||--o{ USER_TRAITS : "has"
USERS ||--o| USER_EMBEDDINGS : "has"
USERS ||--o| USER_SETTINGS : "has"
USERS ||--o| USER_RELATIONSHIP_PROFILES : "has"
USERS ||--o| MATCH_PREFERENCES : "has"
USERS ||--o{ USER_MEMORIES : "has"
USERS ||--o{ AI_SESSIONS : "participates"
USERS ||--o{ AI_TURNS : "participates"
USERS ||--o{ VOICE_SESSIONS : "participates"
USERS ||--o{ VOICE_TURNS : "participates"
MATCHES ||--o{ CONVERSATIONS : "contains"
MATCHES ||--o{ HEARTBEAT_MESSAGES : "contains"
MATCHES ||--o{ AI_TURNS : "involved"
MATCHES ||--o{ VOICE_TURNS : "involved"
MATCHES ||--o| USER_MEMORIES : "scoped_to"
MATCHES ||--o| USER_MEMORY_SUMMARIES : "summarizes"
MATCHES ||--o| USERS : "pair"
AI_SESSIONS ||--o{ AI_TURNS : "contains"
VOICE_SESSIONS ||--o{ VOICE_TURNS : "contains"
```

**Diagram sources**
- [schema.sql](file://backend/app/db/schema.sql)
- [models/user.py](file://backend/app/models/user.py)
- [models/conversation.py](file://backend/app/models/conversation.py)
- [models/chat.py](file://backend/app/models/chat.py)
- [models/match.py](file://backend/app/models/match.py)
- [models/event.py](file://backend/app/models/event.py)
- [models/verification.py](file://backend/app/models/verification.py)
- [models/voice.py](file://backend/app/models/voice.py)

## Detailed Component Analysis

### Users and Identity Management
- **Identity fields**: openid (unique), nickname, gender, age, location.
- **Profile fields**: occupation, avatar_url, verification_status, onboarding_stage.
- **Behavioral linkage**: heartbeat_match_id references a match; SET NULL on match deletion preserves user row.
- **Settings management**: user_settings table provides per-user notification and privacy preferences with sensible defaults.
- **Migration guards**: add missing columns safely, including B1 match-card profile fields and preferred_gender.

**Section sources**
- [schema.sql](file://backend/app/db/schema.sql)
- [models/user.py](file://backend/app/models/user.py)

### Traits, Embeddings, and Preferences
- **Traits**: keyed attributes with numeric/text values, confidence, and validation timestamps.
- **Embeddings**: fixed-dimension vector (2048) for similarity search; migration ensures dimension alignment.
- **Preferences**: comprehensive matching criteria including new preferred_gender field for inclusive dating.
- **Refresh pipeline**: user_trait_refresh_candidates captures proposed trait updates with evidence and status.
- **Settings**: per-user preferences for notifications and privacy controls.

**Section sources**
- [schema.sql](file://backend/app/db/schema.sql)
- [models/user.py](file://backend/app/models/user.py)

### Matching and Communication Systems
- **Matches**: ordered pair of users with enhanced features including interest_priority, wait_deadline, and feedback fields.
- **Conversations**: canonical text chat messages linked to matches and users.
- **Heartbeat**: periodic messages with read receipts for engagement tracking.
- **Events**: comprehensive audit trail with optional user and target references.

**Section sources**
- [schema.sql](file://backend/app/db/schema.sql)
- [models/match.py](file://backend/app/models/match.py)
- [models/chat.py](file://backend/app/models/chat.py)
- [models/event.py](file://backend/app/models/event.py)

### AI and Voice Session Management
- **AI Sessions**: unified session ledger with mode, status, match linkage, and turn counters.
- **AI Turns**: per-turn records with roles, channels, timing, and provider metadata; uniqueness maintained.
- **Voice Sessions/Turns**: analogous structure for voice channel with ingestion, latency metrics, and extraction status.
- **Memory integration**: sessions can be linked to memory scopes for context preservation.

**Section sources**
- [schema.sql](file://backend/app/db/schema.sql)
- [models/conversation.py](file://backend/app/models/conversation.py)
- [models/voice.py](file://backend/app/models/voice.py)

### Memory System and Document Management
- **User Memories**: layered and typed episodic storage with confidence thresholds, expiry, and soft-delete.
- **Memory Summaries**: materialized per-user/per-match summaries for efficient serving.
- **Documents**: verification artifacts with lifecycle status and reviewer notes.
- **Audit trail**: comprehensive event logging for all user actions and system events.

**Section sources**
- [schema.sql](file://backend/app/db/schema.sql)
- [models/user.py](file://backend/app/models/user.py)
- [models/verification.py](file://backend/app/models/verification.py)

## Dependency Analysis
The ORM models depend on the shared Base class and map directly to the schema. Initialization applies the schema script against the database. The models are organized by domain and export all entities for easy import.

```mermaid
graph LR
DB["database.py<br/>engine + session"] --> BASE["Base (declarative base)"]
BASE --> U["User"]
BASE --> UT["UserTrait"]
BASE --> UE["UserEmbedding"]
BASE --> US["UserSettings"]
BASE --> URP["UserRelationshipProfile"]
BASE --> MP["MatchPreferences"]
BASE --> M["Match"]
BASE --> C["Conversation"]
BASE --> HM["HeartbeatMessage"]
BASE --> E["Event"]
BASE --> UD["UserDocument"]
BASE --> UM["UserMemory"]
BASE --> UTR["UserTraitRefreshCandidate"]
BASE --> UMS["UserMemorySummary"]
BASE --> AS["AISession"]
BASE --> AT["AITurn"]
BASE --> VS["VoiceSession"]
BASE --> VT["VoiceTurn"]
INIT["init_db()"] --> SQL["schema.sql"]
SQL --> DB
```

**Diagram sources**
- [database.py](file://backend/app/db/database.py)
- [models/__init__.py](file://backend/app/models/__init__.py)

**Section sources**
- [database.py](file://backend/app/db/database.py)
- [models/__init__.py](file://backend/app/models/__init__.py)

## Performance Considerations
- **Indexes**
  - Single-column: user_id, match_id, session_id, trait_key, user_id, match_id, user_id, match_id.
  - Composite: (user_id, updated_at), (user_id, created_at), (session_id, sequence_no), (match_id, created_at), (user_id, is_deleted, expires_at), (user_id, doc_type).
  - Vector: embeddings stored as VECTOR(2048); ANN index strategy not enabled due to dimension constraints.
- **Query patterns**
  - User-centric reads: user_id filters, recent activity windows, preference queries.
  - Match-centric reads: match_id filters, confirmation flags, priority/deadline queries.
  - Session-centric reads: session_id uniqueness, sequence ordering, status filtering.
  - Memory queries: layered access patterns, expiration filtering, soft-delete handling.
- **Cost drivers**
  - Large JSONB fields (profiles, metadata) benefit from selective projection.
  - Vector similarity requires careful index selection; current schema avoids ANN index.
  - Memory tables benefit from composite indexes on (user_id, is_deleted, expires_at).
- **Recommendations**
  - Consider partitioning large tables by time for events and turns.
  - Evaluate pgvector index types (hnsw/ivfflat) when dimension remains at 2048.
  - Use LIMIT and cursor-based pagination for long lists (sessions, turns, memories).
  - Batch writes for embeddings and memory updates.
  - Monitor vector extension performance for similarity queries.

## Troubleshooting Guide
- **Schema initialization**
  - Connectivity verified before applying schema.
  - Schema applied via raw connection to ensure extension creation and DO blocks execute.
- **Migration guards**
  - Columns added only if missing; dimension reset for embeddings; FK constraints added conditionally; enum-like checks enforced via DO blocks.
  - Preferred_gender added to match_preferences via migration guard.
- **Common issues**
  - Missing vector extension: ensure vector extension is installed.
  - Dimension mismatch: embedding column reset to VECTOR(2048) during migration.
  - Timezone fields: all timestamps migrated to TIMESTAMPTZ.
  - Integrity errors: ensure FKs are respected; SET NULL on match deletion for heartbeat_match_id.
- **Validation failures**
  - Age range constraint in match preferences.
  - Enum-like constraints for memory layer and memory type.
  - Unique constraints on session+turn_id and session+sequence_no.
  - Status constraints in user_trait_refresh_candidates.

**Section sources**
- [database.py](file://backend/app/db/database.py)
- [schema.sql](file://backend/app/db/schema.sql)

## Conclusion
Harmonix employs a comprehensive, well-normalized, extensible relational schema with deliberate constraints and indexes to support identity, matching, conversational AI, voice control, memory, and analytics workloads. The schema now includes user settings, comprehensive memory management, AI/voice session ledgers, and enhanced matching capabilities. The initialization and migration strategy ensures safe evolution, while the separation of different session types improves maintainability and auditability. Performance tuning should focus on targeted indexing, vector strategy evaluation, and pagination/batching for large datasets.

## Appendices

### Database Initialization Flow
```mermaid
sequenceDiagram
participant App as "Application"
participant DB as "database.py"
participant Conn as "Async Engine"
participant Raw as "Raw Connection"
participant SQL as "schema.sql"
App->>DB : init_db()
DB->>Conn : connect
DB->>Conn : begin()
Conn-->>DB : connection ready
DB->>Conn : execute(SELECT 1)
DB->>Conn : get_raw_connection()
Conn-->>DB : Raw connection
DB->>Raw : driver_connection.execute(SQL)
Raw-->>DB : schema applied
DB-->>App : initialized
```

**Diagram sources**
- [database.py](file://backend/app/db/database.py)
- [schema.sql](file://backend/app/db/schema.sql)

### Data Validation and Business Rules
- **Users**
  - openid unique; heartbeat_match_id FK with SET NULL on delete.
- **Matches**
  - Pair ordering and uniqueness; per-user confirmation flags; optional priority/deadline; feedback fields.
- **Match Preferences**
  - Age range check; JSONB arrays for locations, dealbreakers, tags; preferred_gender support.
- **User Settings**
  - All boolean fields default to TRUE for non-restrictive defaults.
- **User Memories**
  - ENUM-like checks for layer and memory_type; confidence threshold; expiry and soft-delete.
- **AI/Voice Ledgers**
  - Uniqueness by session+turn_id and session+sequence_no; indexes for performance.
- **Status Constraints**
  - User trait refresh candidates limited to specific status values.
  - Memory summaries enforce unique scope per user/match combination.

**Section sources**
- [schema.sql](file://backend/app/db/schema.sql)
- [models/user.py](file://backend/app/models/user.py)
- [models/conversation.py](file://backend/app/models/conversation.py)
- [models/match.py](file://backend/app/models/match.py)
- [models/voice.py](file://backend/app/models/voice.py)

### Security, Privacy, and Access Control
- **Data protection**
  - All timestamp columns are TIMESTAMPTZ to prevent ambiguity.
  - Embeddings and sensitive content stored separately; access via controlled APIs.
  - User settings provide granular privacy controls.
- **Privacy**
  - User documents track status and reviewer notes; consider retention policies.
  - Soft-delete for memories preserves audit trails.
  - Privacy settings allow users to control discoverability and visibility.
- **Access control**
  - Enforce row-level access checks in application layer (not shown in schema).
  - Use least-privilege database credentials and limit exposure of admin endpoints.
  - Consider implementing row-level security policies for sensitive data.