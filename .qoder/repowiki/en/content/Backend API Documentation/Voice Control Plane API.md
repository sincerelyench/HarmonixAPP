# Voice Control Plane API

<cite>
**Referenced Files in This Document**
- [backend/app/api/voice.py](file://backend/app/api/voice.py)
- [backend/app/models/voice.py](file://backend/app/models/voice.py)
- [backend/app/schemas/voice.py](file://backend/app/schemas/voice.py)
- [backend/app/services/voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)
- [backend/app/services/voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [backend/app/services/provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [backend/app/services/asr_service.py](file://backend/app/services/asr_service.py)
- [backend/app/db/schema.sql](file://backend/app/db/schema.sql)
- [backend/app/config.py](file://backend/app/config.py)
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
This document describes the Voice Control Plane API that manages voice sessions, audio streaming, and real-time voice control operations. It covers:
- Voice session lifecycle and synchronization
- Audio streaming protocol integration (WebSocket-based providers)
- ASR/TTS integration via external providers
- Voice ledger tracking and memory summarization
- Real-time voice control flows and error handling
- Examples for voice UI integration and audio stream management

The API exposes endpoints for bootstrapping voice sessions, committing turns, performing text-driven voice replies, and retrieving session details. It integrates with provider session brokers, voice memory services, and optional ASR capabilities.

## Project Structure
The voice control plane spans API routes, domain models, Pydantic schemas, services, and database schema definitions. The following diagram shows the high-level structure and key modules involved in voice control.

```mermaid
graph TB
subgraph "API Layer"
VAPI["voice.py<br/>FastAPI router"]
end
subgraph "Services"
VLS["voice_ledger_service.py<br/>VoiceLedgerService"]
VMS["voice_memory_service.py<br/>VoiceMemoryService"]
PSB["provider_session_broker.py<br/>ProviderSessionBroker"]
ASR["asr_service.py<br/>ASRService"]
end
subgraph "Domain Models"
VMOD["models/voice.py<br/>VoiceSession, VoiceTurn, UserMemorySummary"]
end
subgraph "Persistence"
SCHEMA["db/schema.sql<br/>voice_sessions, voice_turns, user_memory_summaries"]
end
subgraph "Configuration"
CFG["config.py<br/>Settings"]
end
VAPI --> VLS
VAPI --> VMS
VAPI --> PSB
VAPI --> ASR
VLS --> VMOD
VMS --> VMOD
VLS --> SCHEMA
VMS --> SCHEMA
PSB --> CFG
```

**Diagram sources**
- [backend/app/api/voice.py:1-1013](file://backend/app/api/voice.py#L1-L1013)
- [backend/app/services/voice_ledger_service.py:1-303](file://backend/app/services/voice_ledger_service.py#L1-L303)
- [backend/app/services/voice_memory_service.py:1-248](file://backend/app/services/voice_memory_service.py#L1-L248)
- [backend/app/services/provider_session_broker.py:1-222](file://backend/app/services/provider_session_broker.py#L1-L222)
- [backend/app/services/asr_service.py:1-142](file://backend/app/services/asr_service.py#L1-L142)
- [backend/app/models/voice.py:1-98](file://backend/app/models/voice.py#L1-L98)
- [backend/app/db/schema.sql:370-427](file://backend/app/db/schema.sql#L370-L427)
- [backend/app/config.py:1-91](file://backend/app/config.py#L1-L91)

**Section sources**
- [backend/app/api/voice.py:1-1013](file://backend/app/api/voice.py#L1-L1013)
- [backend/app/models/voice.py:1-98](file://backend/app/models/voice.py#L1-L98)
- [backend/app/schemas/voice.py:1-133](file://backend/app/schemas/voice.py#L1-L133)
- [backend/app/services/voice_ledger_service.py:1-303](file://backend/app/services/voice_ledger_service.py#L1-L303)
- [backend/app/services/voice_memory_service.py:1-248](file://backend/app/services/voice_memory_service.py#L1-L248)
- [backend/app/services/provider_session_broker.py:1-222](file://backend/app/services/provider_session_broker.py#L1-L222)
- [backend/app/services/asr_service.py:1-142](file://backend/app/services/asr_service.py#L1-L142)
- [backend/app/db/schema.sql:370-427](file://backend/app/db/schema.sql#L370-L427)
- [backend/app/config.py:1-91](file://backend/app/config.py#L1-L91)

## Core Components
- Voice API Router: Exposes endpoints for voice session bootstrap, open, turn commit, text turn, and session detail retrieval.
- Voice Ledger Service: Manages voice session creation, reactivation, turn commits, and session finalization. Tracks ingestion and sequence numbers.
- Voice Memory Service: Provides bootstrap memory context, extracts insights from turns, refreshes memory summaries, and computes discovery metrics.
- Provider Session Broker: Issues provider session metadata for client-managed SDK or direct WebSocket connections (e.g., Doubao realtime and SAUC ASR).
- ASR Service: Performs offline speech-to-text transcription against configured provider endpoints.
- Domain Models and Schema: Define voice session and turn entities, memory summaries, and request/response DTOs.
- Database Schema: Declares voice session and turn tables, memory summaries, and related indices.

**Section sources**
- [backend/app/api/voice.py:289-498](file://backend/app/api/voice.py#L289-L498)
- [backend/app/services/voice_ledger_service.py:28-302](file://backend/app/services/voice_ledger_service.py#L28-L302)
- [backend/app/services/voice_memory_service.py:22-247](file://backend/app/services/voice_memory_service.py#L22-L247)
- [backend/app/services/provider_session_broker.py:37-221](file://backend/app/services/provider_session_broker.py#L37-L221)
- [backend/app/services/asr_service.py:20-141](file://backend/app/services/asr_service.py#L20-L141)
- [backend/app/models/voice.py:20-98](file://backend/app/models/voice.py#L20-L98)
- [backend/app/schemas/voice.py:7-133](file://backend/app/schemas/voice.py#L7-L133)
- [backend/app/db/schema.sql:370-427](file://backend/app/db/schema.sql#L370-L427)

## Architecture Overview
The Voice Control Plane follows a layered architecture:
- API layer validates requests, orchestrates service calls, and streams responses.
- Service layer encapsulates business logic for voice ledger, memory, and provider session management.
- Persistence layer stores voice sessions, turns, and memory summaries.
- Configuration layer supplies provider endpoints and runtime settings.

```mermaid
sequenceDiagram
participant Client as "Client App"
participant API as "Voice API"
participant Ledger as "VoiceLedgerService"
participant Memory as "VoiceMemoryService"
participant Broker as "ProviderSessionBroker"
participant DB as "PostgreSQL"
Client->>API : POST /voice/session/bootstrap
API->>Broker : issue_session(user_id, mode, provider, match_id)
Broker-->>API : ProviderSession (ws_url/ws_uri, tokens)
API->>Ledger : create_session(...) or reactivate_session(...)
Ledger->>DB : persist VoiceSession
API->>Memory : get_bootstrap_context(user_id, match_id)
Memory->>DB : read UserMemorySummary
API-->>Client : VoiceBootstrapResponse (session_id, provider_session, memory_context)
Note over Client,DB : Subsequent voice streaming handled by client SDK/WebSocket
```

**Diagram sources**
- [backend/app/api/voice.py:289-449](file://backend/app/api/voice.py#L289-L449)
- [backend/app/services/voice_ledger_service.py:29-118](file://backend/app/services/voice_ledger_service.py#L29-L118)
- [backend/app/services/voice_memory_service.py:23-61](file://backend/app/services/voice_memory_service.py#L23-L61)
- [backend/app/services/provider_session_broker.py:45-117](file://backend/app/services/provider_session_broker.py#L45-L117)

## Detailed Component Analysis

### Voice Session Management
Endpoints:
- POST /voice/session/bootstrap: Bootstraps a voice session and provider connection metadata. Supports resuming existing sessions by ID.
- POST /voice/session/open: Creates a new voice session without provider session binding.
- GET /voice/session/detail/{session_id}: Returns session detail, recent turns, and memory context.

Key behaviors:
- Session status transitions: active, finalized, expired, failed.
- Provider session binding: either client-managed SDK or direct WebSocket for ASR-only modes.
- Conversation mirroring: voice turns are mirrored into the canonical conversation ledger.

```mermaid
flowchart TD
Start(["POST /voice/session/bootstrap"]) --> CheckExisting["Lookup existing session by ID"]
CheckExisting --> Exists{"Exists and belongs to user?"}
Exists --> |No| RaiseNotFound["Raise 404 VOICE_SESSION_NOT_FOUND"]
Exists --> |Yes| Reactivate["Rebind provider_session_id and activate"]
Reactivate --> IssueProvider["ProviderSessionBroker.issue_session()"]
CheckExisting --> |No| CreateNew["Create new VoiceSession"]
CreateNew --> IssueProvider
IssueProvider --> LoadMemory["Load bootstrap memory context"]
LoadMemory --> BuildResponse["Build VoiceBootstrapResponse"]
BuildResponse --> End(["Return response"])
```

**Diagram sources**
- [backend/app/api/voice.py:289-449](file://backend/app/api/voice.py#L289-L449)
- [backend/app/services/voice_ledger_service.py:29-118](file://backend/app/services/voice_ledger_service.py#L29-L118)
- [backend/app/services/voice_memory_service.py:23-61](file://backend/app/services/voice_memory_service.py#L23-L61)
- [backend/app/services/provider_session_broker.py:45-117](file://backend/app/services/provider_session_broker.py#L45-L117)

**Section sources**
- [backend/app/api/voice.py:289-498](file://backend/app/api/voice.py#L289-L498)
- [backend/app/services/voice_ledger_service.py:29-118](file://backend/app/services/voice_ledger_service.py#L29-L118)
- [backend/app/services/voice_memory_service.py:23-61](file://backend/app/services/voice_memory_service.py#L23-L61)
- [backend/app/services/provider_session_broker.py:45-117](file://backend/app/services/provider_session_broker.py#L45-L117)

### Voice Turn Commit and Real-Time Control
Endpoint:
- POST /voice/turns: Commits a voice turn with transcripts and timing metadata. Enforces monotonic sequence numbers and prevents conflicts.

Processing logic:
- Validates session ownership and active status.
- Prevents backwards ended_at < started_at.
- Commits turn to ledger; duplicates with identical payload are accepted without conflict.
- Conflicting turns (same turn_id, different payload) raise TURN_CONFLICT.
- Triggers background extraction and mirrors turn into canonical conversation.

```mermaid
sequenceDiagram
participant Client as "Client App"
participant API as "Voice API"
participant Ledger as "VoiceLedgerService"
participant Memory as "VoiceMemoryService"
participant Conv as "Conversation Service"
Client->>API : POST /voice/turns
API->>API : validate session and time range
API->>Ledger : commit_turn(...)
alt Conflict detected
Ledger-->>API : ValueError("TURN_CONFLICT")
API-->>Client : 409 Conflict
else Accepted
Ledger-->>API : TurnCommitResult
API->>Memory : extract_for_turn(session_id, turn_id)
API->>Conv : mirror voice turn to conversation
API-->>Client : VoiceTurnCommitResponse
end
```

**Diagram sources**
- [backend/app/api/voice.py:501-666](file://backend/app/api/voice.py#L501-L666)
- [backend/app/services/voice_ledger_service.py:120-258](file://backend/app/services/voice_ledger_service.py#L120-L258)
- [backend/app/services/voice_memory_service.py:109-162](file://backend/app/services/voice_memory_service.py#L109-L162)

**Section sources**
- [backend/app/api/voice.py:501-666](file://backend/app/api/voice.py#L501-L666)
- [backend/app/services/voice_ledger_service.py:120-258](file://backend/app/services/voice_ledger_service.py#L120-L258)
- [backend/app/services/voice_memory_service.py:109-162](file://backend/app/services/voice_memory_service.py#L109-L162)

### Text-Based Voice Reply (Streaming)
Endpoint:
- POST /voice/text-turn: Streams assistant replies for a user text input. Behavior varies by session mode:
  - onboarding: streams from onboard chat service.
  - listening_record: no AI reply.
  - companion: streams replies from companion service.

```mermaid
sequenceDiagram
participant Client as "Client App"
participant API as "Voice API"
participant Mode as "Session Mode"
participant Onboard as "OnboardChatService"
participant Companion as "CompanionService"
Client->>API : POST /voice/text-turn
API->>Mode : check mode
alt mode == "onboarding"
API->>Onboard : stream_chat_turn(...)
Onboard-->>API : SSE deltas
else mode == "listening_record"
API-->>Client : empty/no reply
else mode == "companion"
API->>Companion : stream_reply_for_history(...)
Companion-->>API : token deltas
end
API-->>Client : SSE stream of deltas
```

**Diagram sources**
- [backend/app/api/voice.py:669-800](file://backend/app/api/voice.py#L669-L800)
- [backend/app/services/companion_service.py:1-200](file://backend/app/services/companion_service.py#L1-L200)
- [backend/app/services/onboard_chat_service.py:1-200](file://backend/app/services/onboard_chat_service.py#L1-L200)

**Section sources**
- [backend/app/api/voice.py:669-800](file://backend/app/api/voice.py#L669-L800)

### ASR/TTS Integration
- ASR Service: Transcribes audio files to text using configured provider endpoints. Supports format detection and error propagation.
- Provider Session Broker: Supplies provider connection metadata for client-managed SDK or direct WebSocket connections. Supports Doubao realtime and SAUC streaming ASR.

```mermaid
classDiagram
class ASRService {
+transcribe_oneshot(audio_bytes, content_type, filename, user_id) str
}
class ProviderSessionBroker {
+issue_session(user_id, mode, provider, match_id) ProviderSession
}
class Settings {
+doubao_speech_* settings
+doubao_realtime_* settings
+doubao_sauc_asr_* settings
}
ASRService --> Settings : "reads"
ProviderSessionBroker --> Settings : "reads"
```

**Diagram sources**
- [backend/app/services/asr_service.py:20-141](file://backend/app/services/asr_service.py#L20-L141)
- [backend/app/services/provider_session_broker.py:37-221](file://backend/app/services/provider_session_broker.py#L37-L221)
- [backend/app/config.py:40-74](file://backend/app/config.py#L40-L74)

**Section sources**
- [backend/app/services/asr_service.py:20-141](file://backend/app/services/asr_service.py#L20-L141)
- [backend/app/services/provider_session_broker.py:37-221](file://backend/app/services/provider_session_broker.py#L37-L221)
- [backend/app/config.py:40-74](file://backend/app/config.py#L40-L74)

### Voice Ledger Tracking and Memory
- VoiceLedgerService: Ensures monotonic sequence numbers, deduplicates identical turns, and raises conflicts for divergent updates. Updates session ingestion timestamps and last turn sequence.
- VoiceMemoryService: Builds bootstrap memory context, refreshes memory summaries, extracts insights from turns, and computes discovery counts and latest discoveries.

```mermaid
erDiagram
VOICE_SESSIONS {
varchar session_id PK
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
bool interrupted
timestamptz started_at
timestamptz ended_at
int provider_latency_ms
jsonb provider_meta_json
timestamptz ingested_at
varchar extraction_status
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
VOICE_SESSIONS ||--o{ VOICE_TURNS : "contains"
USERS ||--o{ VOICE_SESSIONS : "owns"
MATCHES ||--o{ VOICE_SESSIONS : "involved_in"
```

**Diagram sources**
- [backend/app/db/schema.sql:370-427](file://backend/app/db/schema.sql#L370-L427)
- [backend/app/models/voice.py:20-98](file://backend/app/models/voice.py#L20-L98)

**Section sources**
- [backend/app/services/voice_ledger_service.py:120-258](file://backend/app/services/voice_ledger_service.py#L120-L258)
- [backend/app/services/voice_memory_service.py:23-162](file://backend/app/services/voice_memory_service.py#L23-L162)
- [backend/app/db/schema.sql:370-427](file://backend/app/db/schema.sql#L370-L427)
- [backend/app/models/voice.py:20-98](file://backend/app/models/voice.py#L20-L98)

## Dependency Analysis
- API depends on VoiceLedgerService, VoiceMemoryService, ProviderSessionBroker, and Conversation/Onboard services for mirroring.
- VoiceLedgerService and VoiceMemoryService depend on SQLAlchemy ORM and PostgreSQL schema.
- ProviderSessionBroker depends on Settings for provider endpoint configuration.
- ASRService depends on Settings for provider credentials and endpoints.

```mermaid
graph LR
API["voice.py"] --> LEDGER["voice_ledger_service.py"]
API --> MEMORY["voice_memory_service.py"]
API --> BROKER["provider_session_broker.py"]
API --> ASR["asr_service.py"]
LEDGER --> MODELS["models/voice.py"]
MEMORY --> MODELS
LEDGER --> SCHEMA["db/schema.sql"]
MEMORY --> SCHEMA
BROKER --> CFG["config.py"]
ASR --> CFG
```

**Diagram sources**
- [backend/app/api/voice.py:1-1013](file://backend/app/api/voice.py#L1-L1013)
- [backend/app/services/voice_ledger_service.py:1-303](file://backend/app/services/voice_ledger_service.py#L1-L303)
- [backend/app/services/voice_memory_service.py:1-248](file://backend/app/services/voice_memory_service.py#L1-L248)
- [backend/app/services/provider_session_broker.py:1-222](file://backend/app/services/provider_session_broker.py#L1-L222)
- [backend/app/services/asr_service.py:1-142](file://backend/app/services/asr_service.py#L1-L142)
- [backend/app/models/voice.py:1-98](file://backend/app/models/voice.py#L1-L98)
- [backend/app/db/schema.sql:370-427](file://backend/app/db/schema.sql#L370-L427)
- [backend/app/config.py:1-91](file://backend/app/config.py#L1-L91)

**Section sources**
- [backend/app/api/voice.py:1-1013](file://backend/app/api/voice.py#L1-L1013)
- [backend/app/services/voice_ledger_service.py:1-303](file://backend/app/services/voice_ledger_service.py#L1-L303)
- [backend/app/services/voice_memory_service.py:1-248](file://backend/app/services/voice_memory_service.py#L1-L248)
- [backend/app/services/provider_session_broker.py:1-222](file://backend/app/services/provider_session_broker.py#L1-L222)
- [backend/app/services/asr_service.py:1-142](file://backend/app/services/asr_service.py#L1-L142)
- [backend/app/models/voice.py:1-98](file://backend/app/models/voice.py#L1-L98)
- [backend/app/db/schema.sql:370-427](file://backend/app/db/schema.sql#L370-L427)
- [backend/app/config.py:1-91](file://backend/app/config.py#L1-L91)

## Performance Considerations
- Background extraction: Turn extraction runs asynchronously to avoid blocking commit responses.
- Streaming responses: Text-turn endpoint streams deltas to reduce perceived latency.
- Indexing: PostgreSQL indices on voice sessions and turns optimize lookups for recent turns and ingestion ordering.
- Provider configuration: Ensure provider endpoints and credentials are configured to minimize bootstrap failures and retries.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common errors and handling:
- VOICE_SESSION_NOT_FOUND: Occurs when session ID is missing or belongs to another user.
- VOICE_SESSION_CLOSED: Occurs when attempting to commit turns on a finalized session.
- TURN_TIME_INVALID: Raised when ended_at precedes started_at.
- TURN_CONFLICT: Raised when committing a conflicting turn (same turn_id, different payload).
- PROVIDER_NOT_CONFIGURED: Raised when required provider settings are missing.
- ASR_UNAVAILABLE: Raised when ASR endpoints or credentials are not configured.

Operational tips:
- Verify provider settings in configuration for realtime and ASR endpoints.
- Monitor voice ledger logs for accepted/duplicate/conflict outcomes.
- Ensure client respects monotonic sequence numbers and unique turn IDs.

**Section sources**
- [backend/app/api/voice.py:507-574](file://backend/app/api/voice.py#L507-L574)
- [backend/app/services/voice_ledger_service.py:171-189](file://backend/app/services/voice_ledger_service.py#L171-L189)
- [backend/app/services/provider_session_broker.py:66-84](file://backend/app/services/provider_session_broker.py#L66-L84)
- [backend/app/services/asr_service.py:21-27](file://backend/app/services/asr_service.py#L21-L27)

## Conclusion
The Voice Control Plane API provides a robust foundation for managing voice sessions, integrating provider streaming protocols, and maintaining synchronized conversation memory. Its modular design separates concerns across API orchestration, ledger persistence, memory summarization, and provider configuration, enabling scalable real-time voice experiences.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### API Reference Summary
- POST /voice/session/bootstrap
  - Purpose: Bootstrap a voice session and provider connection metadata.
  - Request: VoiceBootstrapRequest
  - Response: VoiceBootstrapResponse
- POST /voice/session/open
  - Purpose: Create a new voice session without provider binding.
  - Request: VoiceSessionOpenRequest
  - Response: VoiceSessionOpenResponse
- POST /voice/turns
  - Purpose: Commit a voice turn with transcripts and timing.
  - Request: VoiceTurnCommitRequest
  - Response: VoiceTurnCommitResponse
- POST /voice/text-turn
  - Purpose: Stream assistant reply for a user text input.
  - Request: VoiceTextTurnRequest
  - Response: Server-sent stream of deltas
- GET /voice/session/detail/{session_id}
  - Purpose: Retrieve session detail, recent turns, and memory context.
  - Response: VoiceSessionDetailResponse

**Section sources**
- [backend/app/api/voice.py:289-498](file://backend/app/api/voice.py#L289-L498)
- [backend/app/api/voice.py:501-666](file://backend/app/api/voice.py#L501-L666)
- [backend/app/api/voice.py:669-800](file://backend/app/api/voice.py#L669-L800)
- [backend/app/schemas/voice.py:7-133](file://backend/app/schemas/voice.py#L7-L133)

### Voice UI Integration Examples
- Real-time voice chat:
  - Use bootstrap response to connect client SDK or WebSocket to provider endpoints.
  - Stream incoming audio frames and send outgoing audio frames according to provider protocol.
  - Commit turns via POST /voice/turns after capturing user transcript and assistant response.
- Listening record mode:
  - Use SAUC ASR WebSocket for continuous recognition without LLM replies.
  - Record topics or mirror turns to onboard/listening records as needed.
- Text fallback:
  - Use POST /voice/text-turn for text-based interactions when voice is unavailable.

**Section sources**
- [backend/app/api/voice.py:289-449](file://backend/app/api/voice.py#L289-L449)
- [backend/app/services/provider_session_broker.py:119-179](file://backend/app/services/provider_session_broker.py#L119-L179)
- [backend/app/services/asr_service.py:104-138](file://backend/app/services/asr_service.py#L104-L138)