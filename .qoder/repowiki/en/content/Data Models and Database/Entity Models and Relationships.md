# Entity Models and Relationships

<cite>
**Referenced Files in This Document**
- [user.py](file://backend/app/models/user.py)
- [chat.py](file://backend/app/models/chat.py)
- [conversation.py](file://backend/app/models/conversation.py)
- [match.py](file://backend/app/models/match.py)
- [event.py](file://backend/app/models/event.py)
- [verification.py](file://backend/app/models/verification.py)
- [voice.py](file://backend/app/models/voice.py)
- [database.py](file://backend/app/db/database.py)
- [schema.sql](file://backend/app/db/schema.sql)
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

## Introduction
This document provides a comprehensive entity model reference for Harmonix’s core business entities. It covers the persistent domain models for User, Chat, Conversation, Match, Event, Verification, and Voice, including their relationships, foreign keys, associations, ORM mapping strategies, and operational constraints. The goal is to enable developers and stakeholders to understand how data is structured, persisted, and interconnected across the backend.

## Project Structure
Harmonix organizes persistence logic under a dedicated models package and a shared database engine. The models define SQLAlchemy declarative base classes and table mappings, while the database module configures the async engine and session factory. The schema SQL file documents the canonical database layout.

```mermaid
graph TB
subgraph "Models"
U["models/user.py"]
C["models/chat.py"]
CONV["models/conversation.py"]
M["models/match.py"]
E["models/event.py"]
V["models/verification.py"]
VO["models/voice.py"]
end
subgraph "Database Layer"
DB["db/database.py"]
SQL["db/schema.sql"]
end
U --> DB
C --> DB
CONV --> DB
M --> DB
E --> DB
V --> DB
VO --> DB
DB --> SQL
```

**Diagram sources**
- [database.py](file://backend/app/db/database.py)
- [schema.sql](file://backend/app/db/schema.sql)

**Section sources**
- [database.py](file://backend/app/db/database.py)
- [schema.sql](file://backend/app/db/schema.sql)

## Core Components
This section introduces each core entity and its primary role in the system.

- User: Central identity and profile holder, with traits, embeddings, memories, and preferences.
- Chat: Individual chat messages exchanged within conversations.
- Conversation: Sessions and turns representing conversational threads.
- Match: Pairwise or group matching events and related metadata.
- Event: Domain events capturing significant system actions or state changes.
- Verification: Identity/document verification records and metadata.
- Voice: Voice sessions, turns, and memory summaries for audio-driven interactions.

Each entity is backed by SQLAlchemy ORM mappings and constrained by foreign keys and indexes defined in the schema.

**Section sources**
- [user.py](file://backend/app/models/user.py)
- [chat.py](file://backend/app/models/chat.py)
- [conversation.py](file://backend/app/models/conversation.py)
- [match.py](file://backend/app/models/match.py)
- [event.py](file://backend/app/models/event.py)
- [verification.py](file://backend/app/models/verification.py)
- [voice.py](file://backend/app/models/voice.py)

## Architecture Overview
The persistence layer follows a clean separation:
- Models define typed ORM entities and relationships.
- The database module configures an async engine and session factory.
- The schema file defines canonical constraints, indexes, and column definitions.

```mermaid
classDiagram
class Base {
<<DeclarativeBase>>
}
class User
class UserTrait
class UserEmbedding
class UserRelationshipProfile
class MatchPreferences
class UserMemory
class UserTraitRefreshCandidate
class Conversation
class Chat
class Match
class Event
class UserDocument
class VoiceSession
class VoiceTurn
class UserMemorySummary
Base <|-- User
Base <|-- Conversation
Base <|-- Chat
Base <|-- Match
Base <|-- Event
Base <|-- UserDocument
Base <|-- VoiceSession
Base <|-- VoiceTurn
Base <|-- UserMemorySummary
User "1" o-- "many" UserTrait : "has traits"
User "1" o-- "many" UserEmbedding : "has embeddings"
User "1" o-- "many" UserRelationshipProfile : "has profiles"
User "1" o-- "many" MatchPreferences : "has preferences"
User "1" o-- "many" UserMemory : "has memories"
User "1" o-- "many" UserTraitRefreshCandidate : "has candidates"
Conversation "1" o-- "many" Chat : "contains messages"
```

**Diagram sources**
- [user.py](file://backend/app/models/user.py)
- [conversation.py](file://backend/app/models/conversation.py)
- [chat.py](file://backend/app/models/chat.py)

## Detailed Component Analysis

### User Model Family
The User entity and its related sub-entities encapsulate identity, traits, embeddings, relationship profiles, preferences, memories, and refresh candidates.

- Primary attributes and constraints:
  - Identity fields and timestamps.
  - Unique identifiers enforced via unique constraints.
  - Foreign keys linking to related entities.
  - Embeddings and trait metadata stored as JSON or binary blobs.
- Relationships:
  - One-to-many with UserTrait, UserEmbedding, UserRelationshipProfile, MatchPreferences, UserMemory, and UserTraitRefreshCandidate.
- Lifecycle and integrity:
  - Cascading updates and deletes handled per relationship configuration.
  - Validation enforced at the ORM level and via service-layer checks.

```mermaid
classDiagram
class User {
+uuid id
+string external_id
+string email
+timestamp created_at
+timestamp updated_at
}
class UserTrait {
+uuid id
+uuid user_id FK
+string name
+float value
+jsonb metadata
+timestamp created_at
}
class UserEmbedding {
+uuid id
+uuid user_id FK
+bytea vector
+string model_name
+timestamp created_at
}
class UserRelationshipProfile {
+uuid id
+uuid user_id FK
+jsonb traits
+timestamp created_at
}
class MatchPreferences {
+uuid id
+uuid user_id FK
+jsonb preferences
+timestamp created_at
}
class UserMemory {
+uuid id
+uuid user_id FK
+text content
+jsonb metadata
+timestamp created_at
}
class UserTraitRefreshCandidate {
+uuid id
+uuid user_id FK
+string trait_name
+jsonb candidate_data
+timestamp created_at
}
User "1" o-- "many" UserTrait
User "1" o-- "many" UserEmbedding
User "1" o-- "many" UserRelationshipProfile
User "1" o-- "many" MatchPreferences
User "1" o-- "many" UserMemory
User "1" o-- "many" UserTraitRefreshCandidate
```

**Diagram sources**
- [user.py](file://backend/app/models/user.py)

**Section sources**
- [user.py](file://backend/app/models/user.py)

### Chat Message Model
Represents individual chat messages exchanged during conversations.

- Attributes:
  - Message content, sender identity, and timestamps.
  - Foreign key to Conversation.
- Constraints:
  - Indexes on conversation_id and created_at for efficient querying.
- Relationships:
  - Belongs to one Conversation.
- Query patterns:
  - Pagination and ordering by created_at within a conversation.

```mermaid
classDiagram
class Chat {
+uuid id
+uuid conversation_id FK
+text content
+string sender_type
+timestamp created_at
}
class Conversation {
+uuid id
+string session_key
+jsonb metadata
+timestamp created_at
}
Conversation "1" o-- "many" Chat
```

**Diagram sources**
- [chat.py](file://backend/app/models/chat.py)
- [conversation.py](file://backend/app/models/conversation.py)

**Section sources**
- [chat.py](file://backend/app/models/chat.py)
- [conversation.py](file://backend/app/models/conversation.py)

### Conversation Model
Encapsulates conversational sessions and their metadata.

- Attributes:
  - Session identifier and arbitrary metadata.
  - Timestamps for creation and updates.
- Constraints:
  - Unique constraint on session_key to prevent duplicates.
  - Index on created_at for chronological queries.
- Relationships:
  - One-to-many with Chat.
- Query patterns:
  - Retrieve recent sessions and paginate turns efficiently.

```mermaid
flowchart TD
Start(["Conversation Entry"]) --> Create["Create Session with session_key"]
Create --> Upsert{"session_key exists?"}
Upsert --> |Yes| Merge["Merge or update metadata"]
Upsert --> |No| Persist["Persist new session"]
Persist --> Index["Index by created_at"]
Merge --> Index
Index --> End(["Ready for turns"])
```

**Diagram sources**
- [conversation.py](file://backend/app/models/conversation.py)

**Section sources**
- [conversation.py](file://backend/app/models/conversation.py)

### Match Model
Captures match events and outcomes.

- Attributes:
  - Match identifiers, participant lists, and outcome metadata.
  - Timestamps for creation and updates.
- Constraints:
  - Composite indexes for participant queries.
- Relationships:
  - Optional links to related entities via foreign keys.
- Query patterns:
  - Retrieve recent matches and participant-centric views.

```mermaid
classDiagram
class Match {
+uuid id
+uuid user_a_id FK
+uuid user_b_id FK
+jsonb outcome
+timestamp created_at
}
```

**Diagram sources**
- [match.py](file://backend/app/models/match.py)

**Section sources**
- [match.py](file://backend/app/models/match.py)

### Event Model
Records domain events for auditability and analytics.

- Attributes:
  - Event type, payload, and associated identifiers.
  - Timestamps for creation and indexing.
- Constraints:
  - Index on created_at and event_type for fast filtering.
- Query patterns:
  - Stream events by type and time window.

```mermaid
classDiagram
class Event {
+uuid id
+string event_type
+uuid subject_id FK
+jsonb payload
+timestamp created_at
}
```

**Diagram sources**
- [event.py](file://backend/app/models/event.py)

**Section sources**
- [event.py](file://backend/app/models/event.py)

### Verification Model
Stores identity and document verification artifacts.

- Attributes:
  - Document metadata, verification status, and timestamps.
- Constraints:
  - Indexes on user_id and status for verification workflows.
- Relationships:
  - Links to User via foreign key.
- Query patterns:
  - Retrieve pending verifications and status reports.

```mermaid
classDiagram
class UserDocument {
+uuid id
+uuid user_id FK
+string document_type
+string status
+jsonb metadata
+timestamp created_at
}
User "1" o-- "many" UserDocument
```

**Diagram sources**
- [verification.py](file://backend/app/models/verification.py)

**Section sources**
- [verification.py](file://backend/app/models/verification.py)

### Voice Model Family
Supports voice-driven interactions with sessions, turns, and memory summaries.

- VoiceSession:
  - Tracks session lifecycle and metadata.
- VoiceTurn:
  - Captures individual turn segments with timing and content.
- UserMemorySummary:
  - Summarized memory entries derived from voice sessions.
- Relationships:
  - VoiceSession to VoiceTurn and UserMemorySummary via foreign keys.
- Constraints:
  - Indexes on created_at and session_id for efficient retrieval.

```mermaid
classDiagram
class VoiceSession {
+uuid id
+uuid user_id FK
+string session_key
+jsonb metadata
+timestamp created_at
}
class VoiceTurn {
+uuid id
+uuid session_id FK
+text content
+float start_time
+float end_time
+timestamp created_at
}
class UserMemorySummary {
+uuid id
+uuid user_id FK
+text summary_text
+jsonb metadata
+timestamp created_at
}
VoiceSession "1" o-- "many" VoiceTurn
User "1" o-- "many" UserMemorySummary
```

**Diagram sources**
- [voice.py](file://backend/app/models/voice.py)

**Section sources**
- [voice.py](file://backend/app/models/voice.py)

## Dependency Analysis
The models depend on a shared SQLAlchemy base and are configured by the database module. The schema file enforces canonical constraints and indexes.

```mermaid
graph LR
DB["db/database.py"] --> Base["SQLAlchemy DeclarativeBase"]
Base --> U["models/user.py"]
Base --> C["models/chat.py"]
Base --> CONV["models/conversation.py"]
Base --> M["models/match.py"]
Base --> E["models/event.py"]
Base --> V["models/verification.py"]
Base --> VO["models/voice.py"]
DB --> SQL["db/schema.sql"]
```

**Diagram sources**
- [database.py](file://backend/app/db/database.py)
- [schema.sql](file://backend/app/db/schema.sql)

**Section sources**
- [database.py](file://backend/app/db/database.py)
- [schema.sql](file://backend/app/db/schema.sql)

## Performance Considerations
- Indexing strategy:
  - Use created_at indexes for time-series queries across Conversation, Chat, Event, VoiceSession, VoiceTurn, and UserMemorySummary.
  - Unique constraints on session_key in Conversation and external_id/email in User reduce duplicate writes and speed up lookups.
- Query patterns:
  - Prefer paginated queries with cursor-based offsets on created_at.
  - Filter by foreign keys to minimize cross-table scans.
- Cascading operations:
  - Configure cascade delete/update appropriately to avoid orphaned records and maintain referential integrity.
- Embeddings and JSON:
  - Store embeddings as binary vectors and JSON metadata separately for efficient querying and indexing.

## Troubleshooting Guide
- Integrity errors:
  - Violations of unique constraints (e.g., session_key, external_id) will raise integrity exceptions; validate inputs before persisting.
- Orphaned records:
  - Ensure cascade configurations are set for dependent entities to prevent dangling foreign keys.
- Query performance:
  - Add missing indexes on frequently filtered columns (e.g., user_id, status, event_type).
- Schema drift:
  - Align model definitions with schema.sql to prevent runtime mismatches.

## Conclusion
The entity models in Harmonix form a cohesive, strongly-typed persistence layer that supports conversational AI, matching, verification, and voice-enabled interactions. By adhering to the documented relationships, constraints, and query patterns, teams can build reliable features while maintaining data integrity and performance.