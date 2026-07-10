# Voice Ledger and Session Management

<cite>
**Referenced Files in This Document**
- [voice.py](file://backend/app/api/voice.py)
- [voice.py](file://backend/app/models/voice.py)
- [voice.py](file://backend/app/schemas/voice.py)
- [voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)
- [voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [test_voice_api.py](file://backend/tests/test_voice_api.py)
- [test_voice_ledger_service.py](file://backend/tests/test_voice_ledger_service.py)
- [schema.sql](file://backend/app/db/schema.sql)
- [database.py](file://backend/app/db/database.py)
- [redis.py](file://backend/app/db/redis.py)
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
This document provides comprehensive documentation for the voice ledger and session management systems within the harmonix backend. It covers the voice ledger service implementation, voice session tracking, and audio metadata management. The focus includes voice session lifecycle, session persistence, voice activity logging, session creation/update/cleanup processes, voice-related database models, session state management, and voice activity metrics. Practical examples demonstrate voice session operations, ledger maintenance, and voice data retrieval patterns.

## Project Structure
The voice system spans API handlers, models, schemas, services, and database components. The primary modules involved are:
- API layer: voice endpoint handlers and logging utilities
- Models: SQLAlchemy ORM definitions for voice sessions and turns
- Schemas: Pydantic models for request/response validation
- Services: Voice ledger and memory services implementing business logic
- Database: SQL schema and connection utilities
- Tests: Behavioral tests validating session lifecycle and operations

```mermaid
graph TB
API["API: voice.py<br/>Handlers and Logging"] --> Ledger["Service: voice_ledger_service.py<br/>Session Management"]
API --> Memory["Service: voice_memory_service.py<br/>Turn Extraction"]
Ledger --> Models["Models: voice.py<br/>VoiceSession, VoiceTurn"]
Memory --> Models
Models --> DB["Database: schema.sql<br/>SQL Schema"]
Models --> Conn["Database: database.py<br/>Connection Utilities"]
Models --> Redis["Redis: redis.py<br/>Caching Layer"]
Tests["Tests: test_voice_api.py<br/>Behavioral Tests"] --> API
Tests --> Ledger
```

**Diagram sources**
- [voice.py:1-100](file://backend/app/api/voice.py#L1-L100)
- [voice_ledger_service.py:1-60](file://backend/app/services/voice_ledger_service.py#L1-L60)
- [voice_memory_service.py:1-60](file://backend/app/services/voice_memory_service.py#L1-L60)
- [voice.py:1-60](file://backend/app/models/voice.py#L1-L60)
- [schema.sql:1-120](file://backend/app/db/schema.sql#L1-L120)
- [database.py:1-80](file://backend/app/db/database.py#L1-L80)
- [redis.py:1-80](file://backend/app/db/redis.py#L1-L80)
- [test_voice_api.py:1-120](file://backend/tests/test_voice_api.py#L1-L120)

**Section sources**
- [voice.py:1-120](file://backend/app/api/voice.py#L1-L120)
- [voice.py:1-60](file://backend/app/models/voice.py#L1-L60)
- [voice.py:1-130](file://backend/app/schemas/voice.py#L1-L130)
- [voice_ledger_service.py:1-60](file://backend/app/services/voice_ledger_service.py#L1-L60)
- [voice_memory_service.py:1-60](file://backend/app/services/voice_memory_service.py#L1-L60)
- [schema.sql:1-120](file://backend/app/db/schema.sql#L1-L120)
- [database.py:1-80](file://backend/app/db/database.py#L1-L80)
- [redis.py:1-80](file://backend/app/db/redis.py#L1-L80)
- [test_voice_api.py:1-120](file://backend/tests/test_voice_api.py#L1-L120)

## Core Components
This section outlines the core building blocks of the voice system: models, schemas, services, and API handlers.

- VoiceSession model: Represents a voice session with lifecycle state, timestamps, and metadata.
- VoiceTurn model: Represents individual voice turns within a session, capturing timing, payload, and extraction status.
- VoiceLedgerService: Central service managing session creation, reactivation, updates, and retrieval.
- VoiceMemoryService: Handles background extraction tasks for voice turns.
- API voice endpoints: Expose bootstrap, open session, commit turn, finalize session, and text turn operations with robust logging and mirroring integrations.
- Database schema: Defines tables and relationships for sessions and turns.
- Redis caching: Supports fast retrieval and temporary state during sessions.

**Section sources**
- [voice.py:1-60](file://backend/app/models/voice.py#L1-L60)
- [voice.py:1-130](file://backend/app/schemas/voice.py#L1-L130)
- [voice_ledger_service.py:1-120](file://backend/app/services/voice_ledger_service.py#L1-L120)
- [voice_memory_service.py:1-120](file://backend/app/services/voice_memory_service.py#L1-L120)
- [voice.py:100-220](file://backend/app/api/voice.py#L100-L220)
- [schema.sql:1-120](file://backend/app/db/schema.sql#L1-L120)
- [redis.py:1-80](file://backend/app/db/redis.py#L1-L80)

## Architecture Overview
The voice system follows a layered architecture:
- API layer validates requests, orchestrates operations, logs events, and mirrors voice turns to conversation/memory.
- Service layer encapsulates business logic for session and turn management.
- Model layer persists data via SQLAlchemy and integrates with Redis for caching.
- Database layer defines schema and connection utilities.

```mermaid
graph TB
subgraph "API Layer"
A1["voice.py<br/>bootstrap/open/commit/finalize/text_turn"]
A2["_voice_log/_voice_log_fields"]
end
subgraph "Service Layer"
S1["voice_ledger_service.py<br/>create/reactivate/get/list_recent"]
S2["voice_memory_service.py<br/>extract_for_turn/mirror_to_conversation"]
end
subgraph "Persistence Layer"
M1["models/voice.py<br/>VoiceSession/VoiceTurn"]
D1["db/schema.sql<br/>Tables and Constraints"]
C1["db/database.py<br/>Connection Utilities"]
R1["db/redis.py<br/>Caching"]
end
A1 --> S1
A1 --> S2
S1 --> M1
S2 --> M1
M1 --> D1
M1 --> C1
M1 --> R1
A2 --> A1
```

**Diagram sources**
- [voice.py:100-220](file://backend/app/api/voice.py#L100-L220)
- [voice_ledger_service.py:1-120](file://backend/app/services/voice_ledger_service.py#L1-L120)
- [voice_memory_service.py:1-120](file://backend/app/services/voice_memory_service.py#L1-L120)
- [voice.py:1-60](file://backend/app/models/voice.py#L1-L60)
- [schema.sql:1-120](file://backend/app/db/schema.sql#L1-L120)
- [database.py:1-80](file://backend/app/db/database.py#L1-L80)
- [redis.py:1-80](file://backend/app/db/redis.py#L1-L80)

## Detailed Component Analysis

### Voice Session Lifecycle
The voice session lifecycle encompasses bootstrap, open, turn commitment, finalization, and retrieval. The API orchestrates these steps while the ledger service manages persistence and state transitions.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "voice.py"
participant Ledger as "VoiceLedgerService"
participant Memory as "VoiceMemoryService"
participant DB as "Database"
Client->>API : "bootstrap"
API->>Ledger : "create_session or reactivate_session"
Ledger->>DB : "persist session"
DB-->>Ledger : "session persisted"
Ledger-->>API : "session_id"
API-->>Client : "bootstrap response"
Client->>API : "open_session"
API->>Ledger : "create_session or reactivate_session"
Ledger->>DB : "persist session"
DB-->>Ledger : "session persisted"
API-->>Client : "session opened"
Client->>API : "commit_turn"
API->>Ledger : "update session state"
API->>Memory : "extract_for_turn"
Memory->>DB : "mark extraction status"
API-->>Client : "turn committed"
Client->>API : "finalize_session"
API->>Ledger : "finalize session"
Ledger->>DB : "persist finalization"
API-->>Client : "finalized"
Client->>API : "get_session"
API->>Ledger : "get_session"
Ledger->>DB : "retrieve session"
API-->>Client : "session details"
```

**Diagram sources**
- [voice.py:300-520](file://backend/app/api/voice.py#L300-L520)
- [voice_ledger_service.py:1-120](file://backend/app/services/voice_ledger_service.py#L1-L120)
- [voice_memory_service.py:1-120](file://backend/app/services/voice_memory_service.py#L1-L120)

**Section sources**
- [voice.py:300-520](file://backend/app/api/voice.py#L300-L520)
- [voice_ledger_service.py:1-120](file://backend/app/services/voice_ledger_service.py#L1-L120)
- [test_voice_api.py:170-220](file://backend/tests/test_voice_api.py#L170-L220)

### Voice Session Tracking and Metadata
Voice sessions track identity, state, timestamps, and metadata. Voice turns capture payload, timing, and extraction outcomes. The API logs structured events for observability and mirrors voice turns to conversation/memory.

```mermaid
classDiagram
class VoiceSession {
+uuid session_id
+string state
+datetime created_at
+datetime updated_at
+json metadata
}
class VoiceTurn {
+uuid turn_id
+uuid session_id
+datetime recorded_at
+json payload
+bool extracted
+datetime extracted_at
+json extraction_error
}
VoiceSession "1" --> "many" VoiceTurn : "contains"
```

**Diagram sources**
- [voice.py:1-60](file://backend/app/models/voice.py#L1-L60)

**Section sources**
- [voice.py:1-60](file://backend/app/models/voice.py#L1-L60)
- [voice.py:50-130](file://backend/app/schemas/voice.py#L50-L130)
- [voice.py:100-140](file://backend/app/api/voice.py#L100-L140)

### Voice Activity Logging
The API provides structured logging for session and turn activities, enabling audit trails and operational insights. Logs include session identifiers, turn identifiers, outcomes, and error details.

```mermaid
flowchart TD
Start(["Log Event"]) --> BuildFields["Build Log Fields<br/>session_id, turn_id, outcome"]
BuildFields --> Emit["Emit Structured Log"]
Emit --> Mirror["Mirror to Conversation/Memory"]
Mirror --> End(["Complete"])
```

**Diagram sources**
- [voice.py:45-140](file://backend/app/api/voice.py#L45-L140)

**Section sources**
- [voice.py:45-140](file://backend/app/api/voice.py#L45-L140)

### Voice Ledger Service Implementation
The VoiceLedgerService centralizes session management:
- create_session: Initializes a new session with provided metadata and state.
- reactivate_session: Restores an existing session by ID.
- get_session: Retrieves a session by ID.
- list_recent_turns: Lists recent turns for a session up to a given limit.

```mermaid
classDiagram
class VoiceLedgerService {
+create_session(db, metadata, state) VoiceSession
+reactivate_session(db, session_id) VoiceSession
+get_session(db, session_id) VoiceSession
+list_recent_turns(db, session_id, limit) VoiceTurn[]
}
```

**Diagram sources**
- [voice_ledger_service.py:1-120](file://backend/app/services/voice_ledger_service.py#L1-L120)

**Section sources**
- [voice_ledger_service.py:1-120](file://backend/app/services/voice_ledger_service.py#L1-L120)
- [test_voice_ledger_service.py:1-120](file://backend/tests/test_voice_ledger_service.py#L1-L120)

### Voice Memory Service and Turn Extraction
The VoiceMemoryService handles background extraction for voice turns and mirrors processed turns to conversation/memory systems. It coordinates with the ledger to mark extraction status and timestamps.

```mermaid
sequenceDiagram
participant API as "voice.py"
participant Memory as "VoiceMemoryService"
participant Ledger as "VoiceLedgerService"
participant DB as "Database"
API->>Memory : "extract_for_turn(session_id, turn_id)"
Memory->>DB : "update extraction status"
DB-->>Memory : "status updated"
Memory-->>API : "extraction result"
API->>Ledger : "log extraction outcome"
```

**Diagram sources**
- [voice_memory_service.py:1-120](file://backend/app/services/voice_memory_service.py#L1-L120)
- [voice.py:100-140](file://backend/app/api/voice.py#L100-L140)

**Section sources**
- [voice_memory_service.py:1-120](file://backend/app/services/voice_memory_service.py#L1-L120)
- [voice.py:100-140](file://backend/app/api/voice.py#L100-L140)

### Voice Session Operations Examples
Common operations include:
- Bootstrap: Initialize or resume a voice session with provider context.
- Open Session: Create or reactivate a session for active listening.
- Commit Turn: Persist a turn with payload and timing, trigger extraction.
- Finalize Session: Close a session and persist final state.
- Get Latest Session: Retrieve the most recent session for a user.

These operations are exercised in behavioral tests covering success paths, conflict handling, validation failures, and mirroring scenarios.

**Section sources**
- [test_voice_api.py:70-120](file://backend/tests/test_voice_api.py#L70-L120)
- [test_voice_api.py:170-220](file://backend/tests/test_voice_api.py#L170-L220)
- [test_voice_api.py:520-580](file://backend/tests/test_voice_api.py#L520-L580)
- [test_voice_api.py:810-860](file://backend/tests/test_voice_api.py#L810-L860)

### Voice Data Retrieval Patterns
Retrieval patterns include:
- Listing recent turns for a session to support UI timelines and analytics.
- Fetching a specific session by ID for state inspection and continuation.
- Aggregating metrics from turn extraction outcomes and timings.

**Section sources**
- [voice.py:130-160](file://backend/app/api/voice.py#L130-L160)
- [voice_ledger_service.py:1-120](file://backend/app/services/voice_ledger_service.py#L1-L120)

## Dependency Analysis
The voice system exhibits clear separation of concerns:
- API depends on services for orchestration and on models for persistence.
- Services depend on models and database utilities for data access.
- Models depend on schema definitions and connection utilities.
- Redis supports caching for fast reads and transient state.

```mermaid
graph LR
API["API: voice.py"] --> LEDGER["Service: voice_ledger_service.py"]
API --> MEMORY["Service: voice_memory_service.py"]
LEDGER --> MODELS["Models: voice.py"]
MEMORY --> MODELS
MODELS --> SCHEMA["DB: schema.sql"]
MODELS --> CONN["DB: database.py"]
MODELS --> REDIS["DB: redis.py"]
```

**Diagram sources**
- [voice.py:100-220](file://backend/app/api/voice.py#L100-L220)
- [voice_ledger_service.py:1-120](file://backend/app/services/voice_ledger_service.py#L1-L120)
- [voice_memory_service.py:1-120](file://backend/app/services/voice_memory_service.py#L1-L120)
- [voice.py:1-60](file://backend/app/models/voice.py#L1-L60)
- [schema.sql:1-120](file://backend/app/db/schema.sql#L1-L120)
- [database.py:1-80](file://backend/app/db/database.py#L1-L80)
- [redis.py:1-80](file://backend/app/db/redis.py#L1-L80)

**Section sources**
- [voice.py:100-220](file://backend/app/api/voice.py#L100-L220)
- [voice_ledger_service.py:1-120](file://backend/app/services/voice_ledger_service.py#L1-L120)
- [voice_memory_service.py:1-120](file://backend/app/services/voice_memory_service.py#L1-L120)
- [voice.py:1-60](file://backend/app/models/voice.py#L1-L60)
- [schema.sql:1-120](file://backend/app/db/schema.sql#L1-L120)
- [database.py:1-80](file://backend/app/db/database.py#L1-L80)
- [redis.py:1-80](file://backend/app/db/redis.py#L1-L80)

## Performance Considerations
- Use Redis caching for frequently accessed sessions and recent turns to reduce database load.
- Batch extraction tasks and mirror operations to minimize synchronous latency.
- Index database tables on session_id and recorded_at for efficient queries.
- Limit recent turn lists with appropriate limits to control payload sizes.
- Monitor extraction error rates and retry failed extractions asynchronously.

## Troubleshooting Guide
Common issues and resolutions:
- Duplicate payload acceptance: The system tolerates duplicate payloads for idempotent commits.
- Validation failures: Payload validation errors surface actionable diagnostics for malformed requests.
- Mirroring failures: Mirror operations log failures but do not block successful responses.
- Conflict handling: Turn conflicts are detected and handled gracefully with appropriate error signaling.
- Time validation: Invalid turn timestamps are rejected to maintain temporal consistency.

Operational checks:
- Verify session existence before committing turns.
- Confirm extraction completion before finalizing sessions.
- Inspect logs for mirrored turn failures and reconcile manually if needed.

**Section sources**
- [test_voice_api.py:520-580](file://backend/tests/test_voice_api.py#L520-L580)
- [test_voice_api.py:920-970](file://backend/tests/test_voice_api.py#L920-L970)
- [test_voice_api.py:960-1000](file://backend/tests/test_voice_api.py#L960-L1000)
- [test_voice_api.py:730-760](file://backend/tests/test_voice_api.py#L730-L760)
- [voice.py:600-660](file://backend/app/api/voice.py#L600-L660)

## Conclusion
The voice ledger and session management system provides a robust foundation for voice-enabled interactions. It supports end-to-end session lifecycles, structured logging, background extraction, and reliable retrieval patterns. By leveraging clear service boundaries, ORM models, and caching, the system scales while maintaining operational visibility and resilience.