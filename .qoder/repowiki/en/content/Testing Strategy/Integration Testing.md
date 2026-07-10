# Integration Testing

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [docker-compose.yml](file://docker-compose.yml)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/api/conversation.py](file://backend/app/api/conversation.py)
- [backend/app/api/match.py](file://backend/app/api/match.py)
- [backend/app/api/voice.py](file://backend/app/api/voice.py)
- [backend/app/api/heartbeat.py](file://backend/app/api/heartbeat.py)
- [backend/app/api/deps.py](file://backend/app/api/deps.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/services/auth_service.py](file://backend/app/services/auth_service.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [backend/app/services/conversation_service.py](file://backend/app/services/conversation_service.py)
- [backend/app/services/match_engine.py](file://backend/app/services/match_engine.py)
- [backend/app/services/llm_service.py](file://backend/app/services/llm_service.py)
- [backend/app/services/asr_service.py](file://backend/app/services/asr_service.py)
- [backend/app/services/provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [backend/app/utils/embedding.py](file://backend/app/utils/embedding.py)
- [backend/app/utils/scoring.py](file://backend/app/utils/scoring.py)
- [backend/scripts/smoke_e2e.py](file://backend/scripts/smoke_e2e.py)
- [backend/scripts/seed_demo.py](file://backend/scripts/seed_demo.py)
- [backend/tests/test_database_init.py](file://backend/tests/test_database_init.py)
- [backend/tests/test_health.py](file://backend/tests/test_health.py)
- [backend/tests/test_heartbeat_api.py](file://backend/tests/test_heartbeat_api.py)
- [backend/tests/test_user_api.py](file://backend/tests/test_user_api.py)
- [backend/tests/test_conversation_api.py](file://backend/tests/test_conversation_api.py)
- [backend/tests/test_match_preferences_api.py](file://backend/tests/test_match_preferences_api.py)
- [backend/tests/test_voice_api.py](file://backend/tests/test_voice_api.py)
- [backend/tests/test_onboard_chat_service.py](file://backend/tests/test_onboard_chat_service.py)
- [backend/tests/test_conversation_extraction_service.py](file://backend/tests/test_conversation_extraction_service.py)
- [backend/tests/test_match_card_profile.py](file://backend/tests/test_match_card_profile.py)
- [backend/tests/test_trait_refresh_api.py](file://backend/tests/test_trait_refresh_api.py)
- [backend/tests/test_provider_session_broker.py](file://backend/tests/test_provider_session_broker.py)
- [backend/tests/test_embedding_service.py](file://backend/tests/test_embedding_service.py)
- [backend/tests/test_scoring.py](file://backend/tests/test_scoring.py)
- [backend/tests/test_asr_service.py](file://backend/tests/test_asr_service.py)
- [backend/tests/test_voice_ledger_service.py](file://backend/tests/test_voice_ledger_service.py)
- [backend/tests/test_companion_service.py](file://backend/tests/test_companion_service.py)
- [backend/tests/test_conversation_service.py](file://backend/tests/test_conversation_service.py)
- [backend/tests/test_match_engine_authz.py](file://backend/tests/test_match_engine_authz.py)
- [backend/tests/test_decision_engine_authz.py](file://backend/tests/test_decision_engine_authz.py)
- [backend/tests/test_config_settings.py](file://backend/tests/test_config_settings.py)
- [backend/tests/test_doubao_base_url.py](file://backend/tests/test_doubao_base_url.py)
- [backend/tests/test_verify_doubao_stack.py](file://backend/tests/test_verify_doubao_stack.py)
- [backend/tests/test_ngrok_diagnostics.py](file://backend/tests/test_ngrok_diagnostics.py)
- [backend/tests/test_logging.py](file://backend/tests/test_logging.py)
- [backend/tests/test_heartbeat_service.py](file://backend/tests/test_heartbeat_service.py)
- [backend/tests/test_profile_avatar_api.py](file://backend/tests/test_profile_avatar_api.py)
- [backend/tests/test_relationship_profile_api.py](file://backend/tests/test_relationship_profile_api.py)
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
This document provides comprehensive integration testing guidance for the Harmonix system. It focuses on validating end-to-end flows across the backend API, database, Redis cache, and external AI/voice services. It covers authentication flows, chat service integration, voice processing pipeline, and match engine functionality. It also documents environment setup, test database management, cross-service communication, and testing of external dependencies such as AI services and third-party APIs.

## Project Structure
Harmonix is a multi-service Python FastAPI application with supporting scripts and a comprehensive test suite. The backend exposes REST endpoints grouped by domain (authentication, chat, conversation, match, voice, heartbeat), integrates with PostgreSQL via SQLAlchemy and Redis for caching, and orchestrates AI/LLM and ASR services through dedicated service modules. The repository includes:
- Backend API and services under backend/app
- Tests under backend/tests
- Scripts for smoke tests and demo seeding under backend/scripts
- Docker Compose for local orchestration

```mermaid
graph TB
subgraph "Backend"
API["API Layer<br/>auth.py, chat.py, conversation.py, match.py, voice.py, heartbeat.py"]
DEPS["Dependencies<br/>deps.py"]
CFG["Config<br/>config.py"]
DB["PostgreSQL<br/>database.py"]
REDIS["Redis<br/>redis.py"]
SRV_AUTH["Auth Service<br/>auth_service.py"]
SRV_CHAT["Chat Service<br/>chat_service.py"]
SRV_CONV["Conversation Service<br/>conversation_service.py"]
SRV_MATCH["Match Engine<br/>match_engine.py"]
SRV_LLM["LLM Service<br/>llm_service.py"]
SRV_ASR["ASR Service<br/>asr_service.py"]
SRV_BROKER["Provider Session Broker<br/>provider_session_broker.py"]
end
subgraph "External Systems"
AI["AI Provider APIs"]
VOICE["Voice Infrastructure"]
end
API --> DEPS
API --> SRV_AUTH
API --> SRV_CHAT
API --> SRV_CONV
API --> SRV_MATCH
API --> SRV_LLM
API --> SRV_ASR
API --> SRV_BROKER
SRV_CHAT --> DB
SRV_CONV --> DB
SRV_MATCH --> DB
SRV_AUTH --> DB
SRV_CHAT --> REDIS
SRV_CONV --> REDIS
SRV_MATCH --> REDIS
SRV_LLM --> AI
SRV_ASR --> VOICE
```

**Diagram sources**
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/api/conversation.py](file://backend/app/api/conversation.py)
- [backend/app/api/match.py](file://backend/app/api/match.py)
- [backend/app/api/voice.py](file://backend/app/api/voice.py)
- [backend/app/api/heartbeat.py](file://backend/app/api/heartbeat.py)
- [backend/app/api/deps.py](file://backend/app/api/deps.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/services/auth_service.py](file://backend/app/services/auth_service.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [backend/app/services/conversation_service.py](file://backend/app/services/conversation_service.py)
- [backend/app/services/match_engine.py](file://backend/app/services/match_engine.py)
- [backend/app/services/llm_service.py](file://backend/app/services/llm_service.py)
- [backend/app/services/asr_service.py](file://backend/app/services/asr_service.py)
- [backend/app/services/provider_session_broker.py](file://backend/app/services/provider_session_broker.py)

**Section sources**
- [README.md](file://README.md)
- [docker-compose.yml](file://docker-compose.yml)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/config.py](file://backend/app/config.py)

## Core Components
This section outlines the primary integration testing targets and their roles:
- Authentication API and service: validates JWT issuance, session lifecycle, and protected routes.
- Chat and conversation APIs/services: validates message persistence, retrieval, and extraction pipelines.
- Match API/service: validates candidate generation, preferences, and authorization checks.
- Voice API/service: validates audio ingestion, ASR integration, and ledger updates.
- Heartbeat API/service: validates health endpoints and periodic tasks.
- LLM and ASR services: validates external AI provider integrations and fallback behavior.
- Database and Redis: validates schema initialization, transactions, and caching behavior.

**Section sources**
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/api/conversation.py](file://backend/app/api/conversation.py)
- [backend/app/api/match.py](file://backend/app/api/match.py)
- [backend/app/api/voice.py](file://backend/app/api/voice.py)
- [backend/app/api/heartbeat.py](file://backend/app/api/heartbeat.py)
- [backend/app/services/auth_service.py](file://backend/app/services/auth_service.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [backend/app/services/conversation_service.py](file://backend/app/services/conversation_service.py)
- [backend/app/services/match_engine.py](file://backend/app/services/match_engine.py)
- [backend/app/services/llm_service.py](file://backend/app/services/llm_service.py)
- [backend/app/services/asr_service.py](file://backend/app/services/asr_service.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)

## Architecture Overview
The integration test architecture centers on the FastAPI application server, which depends on:
- Database connections for persistent state
- Redis for caching and session metadata
- External AI services for LLM and ASR
- Provider session broker for routing and coordination

```mermaid
graph TB
Client["Test Runner / Integration Test Suite"]
App["FastAPI App<br/>main.py"]
AuthAPI["Auth API<br/>auth.py"]
ChatAPI["Chat API<br/>chat.py"]
ConvAPI["Conversation API<br/>conversation.py"]
MatchAPI["Match API<br/>match.py"]
VoiceAPI["Voice API<br/>voice.py"]
HeartbeatAPI["Heartbeat API<br/>heartbeat.py"]
DB["PostgreSQL"]
Cache["Redis"]
LLM["LLM Provider"]
ASR["ASR Provider"]
Broker["Provider Session Broker"]
Client --> App
App --> AuthAPI
App --> ChatAPI
App --> ConvAPI
App --> MatchAPI
App --> VoiceAPI
App --> HeartbeatAPI
ChatAPI --> DB
ConvAPI --> DB
MatchAPI --> DB
AuthAPI --> DB
ChatAPI --> Cache
ConvAPI --> Cache
MatchAPI --> Cache
ChatAPI --> LLM
ConvAPI --> LLM
VoiceAPI --> ASR
AuthAPI --> Broker
MatchAPI --> Broker
```

**Diagram sources**
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/api/conversation.py](file://backend/app/api/conversation.py)
- [backend/app/api/match.py](file://backend/app/api/match.py)
- [backend/app/api/voice.py](file://backend/app/api/voice.py)
- [backend/app/api/heartbeat.py](file://backend/app/api/heartbeat.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/services/llm_service.py](file://backend/app/services/llm_service.py)
- [backend/app/services/asr_service.py](file://backend/app/services/asr_service.py)
- [backend/app/services/provider_session_broker.py](file://backend/app/services/provider_session_broker.py)

## Detailed Component Analysis

### Authentication Integration Testing
Key objectives:
- Validate login/logout flows and JWT issuance
- Ensure protected endpoints enforce authentication
- Verify session lifecycle and Redis-backed session storage
- Confirm provider session broker integration for federated sessions

Recommended patterns:
- Use a test client against the auth API to simulate login and capture tokens
- Call protected endpoints with Authorization headers
- Verify Redis entries for session keys and TTLs
- Validate error responses for invalid credentials

```mermaid
sequenceDiagram
participant T as "Test"
participant A as "Auth API"
participant S as "Auth Service"
participant D as "Database"
participant R as "Redis"
T->>A : "POST /auth/login"
A->>S : "authenticate(credentials)"
S->>D : "lookup user"
D-->>S : "user record"
S->>S : "verify password"
S->>R : "store session(key, payload)"
S-->>A : "JWT token"
A-->>T : "200 OK {token}"
T->>A : "GET /protected (with token)"
A->>S : "decode and validate token"
S-->>A : "user info"
A-->>T : "200 OK"
```

**Diagram sources**
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/services/auth_service.py](file://backend/app/services/auth_service.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)

**Section sources**
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/services/auth_service.py](file://backend/app/services/auth_service.py)
- [backend/tests/test_user_api.py](file://backend/tests/test_user_api.py)
- [backend/tests/test_provider_session_broker.py](file://backend/tests/test_provider_session_broker.py)

### Chat Service Integration Testing
Key objectives:
- Validate message creation, retrieval, and pagination
- Ensure conversation boundaries and archival
- Verify embedding and scoring pipelines for relevance
- Confirm Redis caching for hot paths

Patterns:
- Seed minimal conversation data
- Post messages via chat API and assert persisted state
- Retrieve messages and verify ordering and filtering
- Trigger embedding and scoring steps and assert downstream effects

```mermaid
sequenceDiagram
participant T as "Test"
participant C as "Chat API"
participant CS as "Chat Service"
participant CONV as "Conversation Service"
participant EMB as "Embedding Utility"
participant SC as "Scoring Utility"
participant DB as "Database"
participant R as "Redis"
T->>C : "POST /chat/messages"
C->>CS : "create_message(payload)"
CS->>DB : "insert message"
DB-->>CS : "success"
CS->>CONV : "update conversation state"
CONV->>EMB : "generate embeddings"
EMB-->>CONV : "embeddings"
CONV->>SC : "compute scores"
SC-->>CONV : "scores"
CONV->>R : "cache recent messages"
R-->>CONV : "cached"
CONV-->>CS : "updated conversation"
CS-->>C : "message + metadata"
C-->>T : "201 Created"
```

**Diagram sources**
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [backend/app/services/conversation_service.py](file://backend/app/services/conversation_service.py)
- [backend/app/utils/embedding.py](file://backend/app/utils/embedding.py)
- [backend/app/utils/scoring.py](file://backend/app/utils/scoring.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)

**Section sources**
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [backend/app/services/conversation_service.py](file://backend/app/services/conversation_service.py)
- [backend/tests/test_conversation_api.py](file://backend/tests/test_conversation_api.py)
- [backend/tests/test_onboard_chat_service.py](file://backend/tests/test_onboard_chat_service.py)
- [backend/tests/test_conversation_extraction_service.py](file://backend/tests/test_conversation_extraction_service.py)
- [backend/tests/test_embedding_service.py](file://backend/tests/test_embedding_service.py)
- [backend/tests/test_scoring.py](file://backend/tests/test_scoring.py)

### Conversation Extraction Pipeline
Key objectives:
- Validate extraction of structured insights from raw conversations
- Ensure extraction triggers align with conversation state transitions
- Confirm caching and re-use of extracted results

Patterns:
- Create a conversation with sufficient turns
- Trigger extraction endpoint or service method
- Assert presence of extracted traits/profiles
- Verify cache hit for subsequent reads

**Section sources**
- [backend/app/api/conversation.py](file://backend/app/api/conversation.py)
- [backend/app/services/conversation_extraction_service.py](file://backend/app/services/conversation_extraction_service.py)
- [backend/tests/test_conversation_extraction_service.py](file://backend/tests/test_conversation_extraction_service.py)

### Match Engine Integration Testing
Key objectives:
- Validate candidate generation against preferences and filters
- Ensure authorization checks for match visibility
- Confirm match card profile composition and caching

Patterns:
- Seed users with profiles and preferences
- Invoke match endpoints or services
- Assert candidate lists meet criteria
- Validate authorization gates and privacy controls

```mermaid
flowchart TD
Start(["Start Match Flow"]) --> LoadPrefs["Load User Preferences"]
LoadPrefs --> QueryDB["Query Candidates"]
QueryDB --> Filter["Apply Filters & Scoring"]
Filter --> Authz["Authorization Checks"]
Authz --> CacheCheck{"Cache Hit?"}
CacheCheck --> |Yes| ReturnCached["Return Cached Results"]
CacheCheck --> |No| BuildProfile["Build Match Card Profiles"]
BuildProfile --> StoreCache["Store in Redis"]
StoreCache --> ReturnResults["Return Results"]
ReturnCached --> End(["End"])
ReturnResults --> End
```

**Diagram sources**
- [backend/app/api/match.py](file://backend/app/api/match.py)
- [backend/app/services/match_engine.py](file://backend/app/services/match_engine.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)

**Section sources**
- [backend/app/api/match.py](file://backend/app/api/match.py)
- [backend/app/services/match_engine.py](file://backend/app/services/match_engine.py)
- [backend/tests/test_match_preferences_api.py](file://backend/tests/test_match_preferences_api.py)
- [backend/tests/test_match_card_profile.py](file://backend/tests/test_match_card_profile.py)
- [backend/tests/test_match_engine_authz.py](file://backend/tests/test_match_engine_authz.py)

### Voice Processing Pipeline Integration Testing
Key objectives:
- Validate voice upload and ingestion
- Ensure ASR integration and transcript availability
- Confirm voice ledger updates and billing metrics
- Verify real-time audio capture and streaming behavior

Patterns:
- Upload voice samples via voice API
- Poll for ASR completion and assert transcripts
- Inspect voice ledger records for usage
- Validate streaming capture and wire protocol behavior

```mermaid
sequenceDiagram
participant T as "Test"
participant V as "Voice API"
participant ASR as "ASR Service"
participant L as "Voice Ledger Service"
participant DB as "Database"
T->>V : "POST /voice/upload"
V->>ASR : "transcribe(audio)"
ASR-->>V : "transcript + metadata"
V->>L : "record_usage(userId, duration, tokens)"
L->>DB : "insert ledger record"
DB-->>L : "ack"
L-->>V : "ledgerId"
V-->>T : "201 Created {ledgerId}"
```

**Diagram sources**
- [backend/app/api/voice.py](file://backend/app/api/voice.py)
- [backend/app/services/asr_service.py](file://backend/app/services/asr_service.py)
- [backend/app/services/voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)

**Section sources**
- [backend/app/api/voice.py](file://backend/app/api/voice.py)
- [backend/app/services/asr_service.py](file://backend/app/services/asr_service.py)
- [backend/tests/test_voice_api.py](file://backend/tests/test_voice_api.py)
- [backend/tests/test_asr_service.py](file://backend/tests/test_asr_service.py)
- [backend/tests/test_voice_ledger_service.py](file://backend/tests/test_voice_ledger_service.py)

### Heartbeat and Health Integration Testing
Key objectives:
- Validate health endpoints and readiness probes
- Ensure periodic heartbeat tasks execute and update state
- Confirm service liveness and dependency checks

Patterns:
- Call health endpoints and assert response codes
- Trigger heartbeat service and verify side effects
- Monitor logs and metrics for scheduled tasks

**Section sources**
- [backend/app/api/heartbeat.py](file://backend/app/api/heartbeat.py)
- [backend/app/services/heartbeat_service.py](file://backend/app/services/heartbeat_service.py)
- [backend/tests/test_health.py](file://backend/tests/test_health.py)
- [backend/tests/test_heartbeat_api.py](file://backend/tests/test_heartbeat_api.py)
- [backend/tests/test_heartbeat_service.py](file://backend/tests/test_heartbeat_service.py)

### External Dependencies: AI Services and Third-Party APIs
Key objectives:
- Validate LLM provider integration and fallback behavior
- Ensure robustness against provider outages
- Verify Doubao stack configuration and diagnostics

Patterns:
- Configure provider URLs and credentials via environment
- Run provider-specific tests to validate base URL and auth
- Execute diagnostics tests to confirm connectivity and latency
- Simulate failures and assert graceful degradation

**Section sources**
- [backend/app/services/llm_service.py](file://backend/app/services/llm_service.py)
- [backend/tests/test_doubao_base_url.py](file://backend/tests/test_doubao_base_url.py)
- [backend/tests/test_verify_doubao_stack.py](file://backend/tests/test_verify_doubao_stack.py)
- [backend/tests/test_ngrok_diagnostics.py](file://backend/tests/test_ngrok_diagnostics.py)

## Dependency Analysis
Integration tests depend on:
- Application configuration and dependency injection
- Database and Redis connectivity
- External provider endpoints
- Cross-service communication via shared models and schemas

```mermaid
graph LR
CFG["Config"]
DEPS["Dependencies"]
DB["Database"]
RDS["Redis"]
AUTH["Auth Service"]
CHAT["Chat Service"]
CONV["Conversation Service"]
MATCH["Match Engine"]
LLM["LLM Service"]
ASR["ASR Service"]
BROKER["Provider Session Broker"]
CFG --> DEPS
DEPS --> AUTH
DEPS --> CHAT
DEPS --> CONV
DEPS --> MATCH
CHAT --> DB
CONV --> DB
MATCH --> DB
AUTH --> DB
CHAT --> RDS
CONV --> RDS
MATCH --> RDS
LLM --> |"external"| LLM_EXT["LLM Provider"]
ASR --> |"external"| ASR_EXT["ASR Provider"]
AUTH --> BROKER
MATCH --> BROKER
```

**Diagram sources**
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/api/deps.py](file://backend/app/api/deps.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/services/auth_service.py](file://backend/app/services/auth_service.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [backend/app/services/conversation_service.py](file://backend/app/services/conversation_service.py)
- [backend/app/services/match_engine.py](file://backend/app/services/match_engine.py)
- [backend/app/services/llm_service.py](file://backend/app/services/llm_service.py)
- [backend/app/services/asr_service.py](file://backend/app/services/asr_service.py)
- [backend/app/services/provider_session_broker.py](file://backend/app/services/provider_session_broker.py)

**Section sources**
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/api/deps.py](file://backend/app/api/deps.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)

## Performance Considerations
- Use transactional fixtures to minimize DB churn and speed up tests
- Cache warm-up: pre-seed Redis with common keys to avoid cold starts
- Batch external provider calls when feasible; use deterministic stubs for non-critical paths
- Parallelize independent test suites while bounding concurrency to avoid resource contention
- Prefer lightweight assertions for high-frequency flows; reserve heavy validations for targeted suites

## Troubleshooting Guide
Common issues and resolutions:
- Database initialization failures: ensure migrations are applied and test database is clean
- Redis connectivity errors: verify container/network configuration and connection pooling
- External provider timeouts: increase retry/backoff and use circuit breaker patterns
- Authentication token mismatches: confirm clock sync and token expiration windows
- ASR transcription delays: implement polling with bounded retries and timeouts

Relevant test coverage:
- Database init and schema: [test_database_init.py](file://backend/tests/test_database_init.py)
- Health and readiness: [test_health.py](file://backend/tests/test_health.py)
- Heartbeat and periodic tasks: [test_heartbeat_service.py](file://backend/tests/test_heartbeat_service.py)
- Logging and diagnostics: [test_logging.py](file://backend/tests/test_logging.py)
- Configuration settings: [test_config_settings.py](file://backend/tests/test_config_settings.py)

**Section sources**
- [backend/tests/test_database_init.py](file://backend/tests/test_database_init.py)
- [backend/tests/test_health.py](file://backend/tests/test_health.py)
- [backend/tests/test_heartbeat_service.py](file://backend/tests/test_heartbeat_service.py)
- [backend/tests/test_logging.py](file://backend/tests/test_logging.py)
- [backend/tests/test_config_settings.py](file://backend/tests/test_config_settings.py)

## Conclusion
Harmonix integration tests should comprehensively validate API flows, database persistence, Redis caching, and external AI/voice integrations. By structuring tests around authentication, chat/conversation, match engine, and voice pipelines—and by leveraging the existing test suite and scripts—you can ensure reliable cross-service behavior and robust external dependency handling.

## Appendices

### Integration Test Environment Setup
- Use Docker Compose to provision PostgreSQL and Redis containers locally
- Configure environment variables for provider URLs and credentials
- Seed initial data using demo scripts for repeatable scenarios
- Run smoke tests to validate end-to-end flows before detailed suites

**Section sources**
- [docker-compose.yml](file://docker-compose.yml)
- [backend/scripts/smoke_e2e.py](file://backend/scripts/smoke_e2e.py)
- [backend/scripts/seed_demo.py](file://backend/scripts/seed_demo.py)

### Test Database Management
- Initialize schema and apply migrations before running tests
- Use transaction rollbacks or truncate tables between tests
- Maintain separate test databases per CI job to avoid interference

**Section sources**
- [backend/tests/test_database_init.py](file://backend/tests/test_database_init.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)

### Cross-Service Communication Testing
- Validate dependency injection and service wiring via API endpoints
- Assert cache coherency across services (e.g., conversation updates invalidate related caches)
- Test authorization boundaries between services (e.g., match visibility rules)

**Section sources**
- [backend/app/api/deps.py](file://backend/app/api/deps.py)
- [backend/tests/test_match_engine_authz.py](file://backend/tests/test_match_engine_authz.py)
- [backend/tests/test_decision_engine_authz.py](file://backend/tests/test_decision_engine_authz.py)