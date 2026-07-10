# Core Services

<cite>
**Referenced Files in This Document**
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/api/deps.py](file://backend/app/api/deps.py)
- [backend/app/services/auth_service.py](file://backend/app/services/auth_service.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [backend/app/services/llm_service.py](file://backend/app/services/llm_service.py)
- [backend/app/services/asr_service.py](file://backend/app/services/asr_service.py)
- [backend/app/services/match_engine.py](file://backend/app/services/match_engine.py)
- [backend/app/services/decision_engine.py](file://backend/app/services/decision_engine.py)
- [backend/app/services/companion_service.py](file://backend/app/services/companion_service.py)
- [backend/app/services/memory_service.py](file://backend/app/services/memory_service.py)
- [backend/app/services/user_modeling.py](file://backend/app/services/user_modeling.py)
- [backend/app/api/match.py](file://backend/app/api/match.py)
- [backend/app/api/decision.py](file://backend/app/api/decision.py)
- [backend/app/api/companion.py](file://backend/app/api/companion.py)
- [backend/app/api/memory.py](file://backend/app/api/memory.py)
- [backend/app/api/user.py](file://backend/app/api/user.py)
- [backend/requirements.txt](file://backend/requirements.txt)
- [backend/pyproject.toml](file://backend/pyproject.toml)
</cite>

## Update Summary
**Changes Made**
- Added comprehensive documentation for the new match engine service (775 lines)
- Added detailed documentation for the decision engine service (317 lines)
- Added extensive documentation for the companion service (690 lines)
- Added thorough documentation for the memory service (911 lines)
- Added complete documentation for the user modeling service (308 lines)
- Updated architecture diagrams to reflect the expanded service layer
- Enhanced service composition and integration patterns
- Added new API endpoints and their service implementations

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [New Comprehensive Service Layer](#new-comprehensive-service-layer)
7. [Dependency Analysis](#dependency-analysis)
8. [Performance Considerations](#performance-considerations)
9. [Troubleshooting Guide](#troubleshooting-guide)
10. [Conclusion](#conclusion)

## Introduction
This document describes the core backend services powering Harmonix. It focuses on the expanded service layer architecture, dependency injection patterns, inter-service communication, and operational concerns such as configuration, authentication, chat processing, matching engine, decision engine, companion services, memory management, user modeling, LLM integration, voice processing, and relationship management. The backend is a FastAPI application that orchestrates services backed by PostgreSQL, Redis, and external providers (Doubao, MinIO, OpenAI-compatible SDK).

## Project Structure
The backend is organized around a FastAPI application that mounts routers for each functional domain. Configuration is centralized via Pydantic settings loaded from environment files. Services encapsulate business logic and coordinate with persistence and external systems.

```mermaid
graph TB
subgraph "FastAPI App"
M["main.py<br/>Application factory, routers, middleware, exceptions"]
CFG["config.py<br/>Settings loader"]
DEPS["api/deps.py<br/>Shared dependencies (auth)"]
end
subgraph "Core Services"
AUTH["services/auth_service.py<br/>WeChat login, JWT encode/decode"]
CHAT["services/chat_service.py<br/>Chat orchestration, context caching"]
LLM["services/llm_service.py<br/>LLM client, fallbacks, streaming"]
ASR["services/asr_service.py<br/>Speech-to-text via Doubao"]
END
subgraph "New Comprehensive Service Layer"
MATCH["services/match_engine.py<br/>775 lines - Advanced matching, scoring, AI reasoning"]
DECISION["services/decision_engine.py<br/>317 lines - Heartbeat activation, decision analysis"]
COMPANION["services/companion_service.py<br/>690 lines - Free-form AI companion chat"]
MEMORY["services/memory_service.py<br/>911 lines - Episodic memory, extraction, injection"]
USER_MODEL["services/user_modeling.py<br/>308 lines - Trait extraction, embedding, user modeling"]
END
subgraph "Persistence & Caching"
DB["PostgreSQL (SQLAlchemy Async)"]
REDIS["Redis"]
end
subgraph "External Providers"
DOUBAO["Doubao (Chat + Embeddings)"]
MINIO["MinIO"]
END
M --> AUTH
M --> CHAT
M --> LLM
M --> ASR
M --> MATCH
M --> DECISION
M --> COMPANION
M --> MEMORY
M --> USER_MODEL
AUTH --> DB
CHAT --> DB
CHAT --> REDIS
MATCH --> DB
MATCH --> REDIS
DECISION --> DB
DECISION --> REDIS
COMPANION --> DB
COMPANION --> REDIS
MEMORY --> DB
MEMORY --> REDIS
USER_MODEL --> DB
USER_MODEL --> REDIS
LLM --> DOUBAO
ASR --> DOUBAO
```

**Diagram sources**
- [backend/app/main.py:1-121](file://backend/app/main.py#L1-L121)
- [backend/app/config.py:1-91](file://backend/app/config.py#L1-L91)
- [backend/app/api/deps.py:1-62](file://backend/app/api/deps.py#L1-L62)
- [backend/app/services/auth_service.py:1-145](file://backend/app/services/auth_service.py#L1-L145)
- [backend/app/services/chat_service.py:1-208](file://backend/app/services/chat_service.py#L1-L208)
- [backend/app/services/llm_service.py:1-308](file://backend/app/services/llm_service.py#L1-L308)
- [backend/app/services/asr_service.py:1-142](file://backend/app/services/asr_service.py#L1-L142)
- [backend/app/services/match_engine.py:1-776](file://backend/app/services/match_engine.py#L1-L776)
- [backend/app/services/decision_engine.py:1-318](file://backend/app/services/decision_engine.py#L1-L318)
- [backend/app/services/companion_service.py:1-691](file://backend/app/services/companion_service.py#L1-L691)
- [backend/app/services/memory_service.py:1-912](file://backend/app/services/memory_service.py#L1-L912)
- [backend/app/services/user_modeling.py:1-309](file://backend/app/services/user_modeling.py#L1-L309)

**Section sources**
- [backend/app/main.py:1-121](file://backend/app/main.py#L1-L121)
- [backend/app/config.py:1-91](file://backend/app/config.py#L1-L91)

## Core Components
- Authentication service: Implements WeChat Mini Program login, user upsertion, and JWT issuance/verification.
- Chat service: Manages conversation history, context caching, reply suggestions, and streaming coaching.
- LLM service: Wraps an OpenAI-compatible client to Doubao, with fallbacks, structured output parsing, and streaming.
- ASR service: Performs speech-to-text transcription via Doubao with robust error handling and format detection.
- **New Match Engine Service**: Advanced matching algorithm with preference-based recall, deterministic scoring, AI-powered reasoning, and comprehensive match lifecycle management.
- **New Decision Engine Service**: Heartbeat activation logic, decision analysis with structured LLM outputs, and state transition management.
- **New Companion Service**: Free-form AI companion chat with session management, memory injection, background extraction, and context compression.
- **New Memory Service**: Comprehensive episodic memory system with extraction, injection, freshness management, and relationship-scoped memories.
- **New User Modeling Service**: Trait extraction from onboarding conversations, embedding generation, user profile management, and data lifecycle operations.
- Configuration: Centralized settings with environment-backed validation and runtime checks.
- Shared dependencies: HTTP bearer auth extractor used across protected routes.

**Section sources**
- [backend/app/services/auth_service.py:1-145](file://backend/app/services/auth_service.py#L1-L145)
- [backend/app/services/chat_service.py:1-208](file://backend/app/services/chat_service.py#L1-L208)
- [backend/app/services/llm_service.py:1-308](file://backend/app/services/llm_service.py#L1-L308)
- [backend/app/services/asr_service.py:1-142](file://backend/app/services/asr_service.py#L1-L142)
- [backend/app/services/match_engine.py:1-776](file://backend/app/services/match_engine.py#L1-L776)
- [backend/app/services/decision_engine.py:1-318](file://backend/app/services/decision_engine.py#L1-L318)
- [backend/app/services/companion_service.py:1-691](file://backend/app/services/companion_service.py#L1-L691)
- [backend/app/services/memory_service.py:1-912](file://backend/app/services/memory_service.py#L1-L912)
- [backend/app/services/user_modeling.py:1-309](file://backend/app/services/user_modeling.py#L1-L309)
- [backend/app/config.py:1-91](file://backend/app/config.py#L1-L91)
- [backend/app/api/deps.py:1-62](file://backend/app/api/deps.py#L1-L62)

## Architecture Overview
Harmonix follows a layered architecture with an expanded service layer:
- API layer: FastAPI routers and shared dependencies.
- Service layer: Orchestration and business logic including new comprehensive services.
- Persistence layer: SQLAlchemy async ORM against PostgreSQL.
- Caching layer: Redis for hot conversation context and session state.
- External integrations: Doubao for LLM and ASR, MinIO for documents.

```mermaid
graph TB
Client["Client Apps (Web/iOS/Mini Program)"]
API["FastAPI Routers"]
AUTH_SVC["Auth Service"]
CHAT_SVC["Chat Service"]
LLM_SVC["LLM Service"]
ASR_SVC["ASR Service"]
MATCH_SVC["Match Engine Service"]
DECISION_SVC["Decision Engine Service"]
COMPANION_SVC["Companion Service"]
MEMORY_SVC["Memory Service"]
USER_MODEL_SVC["User Modeling Service"]
DB["PostgreSQL"]
CACHE["Redis"]
DOUBAO["Doubao Provider"]
MINIO["MinIO"]
Client --> API
API --> AUTH_SVC
API --> CHAT_SVC
API --> ASR_SVC
API --> MATCH_SVC
API --> DECISION_SVC
API --> COMPANION_SVC
API --> MEMORY_SVC
API --> USER_MODEL_SVC
CHAT_SVC --> LLM_SVC
CHAT_SVC --> DB
CHAT_SVC --> CACHE
MATCH_SVC --> DB
MATCH_SVC --> REDIS
MATCH_SVC --> LLM_SVC
DECISION_SVC --> DB
DECISION_SVC --> REDIS
DECISION_SVC --> LLM_SVC
COMPANION_SVC --> DB
COMPANION_SVC --> REDIS
COMPANION_SVC --> LLM_SVC
MEMORY_SVC --> DB
MEMORY_SVC --> REDIS
USER_MODEL_SVC --> DB
USER_MODEL_SVC --> REDIS
USER_MODEL_SVC --> LLM_SVC
AUTH_SVC --> DB
ASR_SVC --> DOUBAO
LLM_SVC --> DOUBAO
```

**Diagram sources**
- [backend/app/main.py:1-121](file://backend/app/main.py#L1-L121)
- [backend/app/services/auth_service.py:1-145](file://backend/app/services/auth_service.py#L1-L145)
- [backend/app/services/chat_service.py:1-208](file://backend/app/services/chat_service.py#L1-L208)
- [backend/app/services/llm_service.py:1-308](file://backend/app/services/llm_service.py#L1-L308)
- [backend/app/services/asr_service.py:1-142](file://backend/app/services/asr_service.py#L1-L142)
- [backend/app/services/match_engine.py:1-776](file://backend/app/services/match_engine.py#L1-L776)
- [backend/app/services/decision_engine.py:1-318](file://backend/app/services/decision_engine.py#L1-L318)
- [backend/app/services/companion_service.py:1-691](file://backend/app/services/companion_service.py#L1-L691)
- [backend/app/services/memory_service.py:1-912](file://backend/app/services/memory_service.py#L1-L912)
- [backend/app/services/user_modeling.py:1-309](file://backend/app/services/user_modeling.py#L1-L309)

## Detailed Component Analysis

### Authentication Service
Responsibilities:
- Exchange WeChat code for openid via jscode2session.
- Upsert user by openid and initialize onboarding stage.
- Issue JWT with configurable expiry and algorithm.
- Decode JWT to extract user identity.

Interfaces and dependencies:
- Uses HTTP client to call WeChat API.
- Persists user records via SQLAlchemy async session.
- Reads JWT secret and algorithm from settings.
- Gracefully falls back to accept a raw openid in development when WeChat credentials are missing.

```mermaid
sequenceDiagram
participant MP as "Mini Program"
participant API as "Auth Router"
participant SVC as "Auth Service"
participant WX as "WeChat API"
participant DB as "PostgreSQL"
MP->>API : "POST /auth/wx_login {code}"
API->>SVC : "wx_login(code, db)"
SVC->>SVC : "_exchange_code_for_openid(code)"
alt "WeChat credentials configured"
SVC->>WX : "GET jscode2session"
WX-->>SVC : "{openid}"
else "Dev fallback"
SVC-->>SVC : "use code as openid"
end
SVC->>DB : "Upsert User by openid"
DB-->>SVC : "User record"
SVC->>SVC : "_issue_jwt(user_id)"
SVC-->>API : "{access_token, user_id, is_new_user}"
API-->>MP : "200 OK"
```

**Diagram sources**
- [backend/app/services/auth_service.py:1-145](file://backend/app/services/auth_service.py#L1-L145)

**Section sources**
- [backend/app/services/auth_service.py:1-145](file://backend/app/services/auth_service.py#L1-L145)
- [backend/app/api/deps.py:1-62](file://backend/app/api/deps.py#L1-L62)

### Chat Service
Responsibilities:
- Send demo messages and maintain conversation history.
- Suggest replies based on user traits and recent context.
- Stream coaching responses via LLM.
- Enforce exclusive heartbeat mode chat rules.
- Load and cache conversation context from Redis; fall back to DB.

```mermaid
flowchart TD
Start(["send_demo_message"]) --> Validate["Validate match and user membership"]
Validate --> SaveUserMsg["Append user message to DB"]
SaveUserMsg --> InvalidateCache["Delete conversation cache"]
InvalidateCache --> LoadContext["Load recent context (Redis or DB)"]
LoadContext --> LoadTraits["Load user traits summary"]
LoadTraits --> BuildPrompt["Build LLM prompt with traits and context"]
BuildPrompt --> Generate["LLM generate reply"]
Generate --> SaveAssistantMsg["Append assistant reply to DB"]
SaveAssistantMsg --> InvalidateCache2["Delete conversation cache"]
InvalidateCache2 --> Return(["Return reply"])
```

**Diagram sources**
- [backend/app/services/chat_service.py:1-208](file://backend/app/services/chat_service.py#L1-L208)

**Section sources**
- [backend/app/services/chat_service.py:1-208](file://backend/app/services/chat_service.py#L1-L208)

### LLM Service
Responsibilities:
- Initialize OpenAI-compatible client pointing to Doubao.
- Provide synchronous generation, structured JSON output, and streaming.
- Fallback strategies when primary API fails.
- Health probe to validate provider connectivity.

```mermaid
classDiagram
class LLMService {
+generate(prompt, max_tokens) str
+structured_output(prompt, schema, max_tokens, system_override) dict
+stream(prompt, max_tokens) AsyncGenerator[str]
+health_probe() dict
-_client AsyncOpenAI
-_chat_model str
}
class Settings {
+doubao_base_url str
+doubao_api_key str
+doubao_llm_model str
}
LLMService --> Settings : "reads"
```

**Diagram sources**
- [backend/app/services/llm_service.py:1-308](file://backend/app/services/llm_service.py#L1-L308)
- [backend/app/config.py:1-91](file://backend/app/config.py#L1-L91)

**Section sources**
- [backend/app/services/llm_service.py:1-308](file://backend/app/services/llm_service.py#L1-L308)
- [backend/app/config.py:1-91](file://backend/app/config.py#L1-L91)

### ASR Service
Responsibilities:
- Transcribe one-shot audio uploads to text using Doubao Speech recognition.
- Detect audio format from content-type and filename.
- Robust error handling with typed exceptions and user-friendly messages.
- Configure timeouts and request headers from settings.

```mermaid
flowchart TD
Entry(["transcribe_oneshot"]) --> CheckCfg["Ensure Doubao credentials configured"]
CheckCfg --> DetectFmt["Detect audio format"]
DetectFmt --> Encode["Base64 encode audio bytes"]
Encode --> BuildHeaders["Build Doubao headers"]
BuildHeaders --> Post["POST to Doubao recognize URL"]
Post --> StatusCheck{"HTTP status < 400?"}
StatusCheck -- "No" --> RaiseErr["Raise ASRServiceError"]
StatusCheck -- "Yes" --> Parse["Parse JSON payload"]
Parse --> Extract["Extract recognized text"]
Extract --> Return(["Return text"])
```

**Diagram sources**
- [backend/app/services/asr_service.py:1-142](file://backend/app/services/asr_service.py#L1-L142)
- [backend/app/config.py:1-91](file://backend/app/config.py#L1-L91)

**Section sources**
- [backend/app/services/asr_service.py:1-142](file://backend/app/services/asr_service.py#L1-L142)
- [backend/app/config.py:1-91](file://backend/app/config.py#L1-L91)

## New Comprehensive Service Layer

### Match Engine Service
The match engine service provides advanced matching functionality with sophisticated algorithms and comprehensive match lifecycle management.

**Key Responsibilities:**
- **Advanced Matching Algorithm**: Preference-based recall with deterministic scoring, gender filtering, and location prioritization.
- **AI-Powered Reasoning**: Generates Chinese explanations for match compatibility using LLM with deterministic fallback.
- **Match Lifecycle Management**: Complete management of match states from creation to heartbeat activation.
- **Preference Integration**: Incorporates user preferences for gender, location, and priority tags.
- **Performance Optimization**: Uses ANN recall with pgvector, batch loading, and Redis caching.

**Core Features:**
- **Deterministic Scoring**: Pure mathematical computation without LLM for fast hot-path performance.
- **Preference-Based Ranking**: Soft bonuses for preferred locations and priority tags.
- **Age and Dealbreaker Filters**: Hard filters based on user preferences.
- **Gender Target Resolution**: Flexible gender targeting with heterosexual defaults.
- **Cached AI Reason Generation**: Redis caching for LLM-generated explanations.

```mermaid
flowchart TD
Start(["get_matches(user_id)"]) --> LoadUser["Load user and preferences"]
LoadUser --> Recall["Recall candidates with gender filtering"]
Recall --> BatchLoad["Batch load traits and user data"]
BatchLoad --> Filter["Apply age and dealbreaker filters"]
Filter --> Score["Compute compatibility scores"]
Score --> Rank["Rank with preference bonuses"]
Rank --> Upsert["Upsert matches with AI reasoning"]
Upsert --> Cache["Cache results in Redis"]
Cache --> Return(["Return MatchListResponse"])
```

**Diagram sources**
- [backend/app/services/match_engine.py:258-390](file://backend/app/services/match_engine.py#L258-L390)

**Section sources**
- [backend/app/services/match_engine.py:1-776](file://backend/app/services/match_engine.py#L1-L776)

### Decision Engine Service
The decision engine service handles heartbeat activation decisions and provides comprehensive match analysis.

**Key Responsibilities:**
- **Heartbeat Activation**: Manages the transition from mutual interest to heartbeat status.
- **Decision Analysis**: Provides eligibility analysis with structured LLM outputs.
- **State Transition Management**: Handles concurrent access with SELECT FOR UPDATE locks.
- **Rule-Based Eligibility**: Validates match criteria including score thresholds and user stages.

**Core Features:**
- **Eligibility Validation**: Checks score > 0.8, active user status, and mutual status.
- **Concurrent Safety**: Uses database locks to prevent race conditions.
- **Structured LLM Analysis**: JSON schema validation for decision explanations.
- **Cache Management**: Redis caching for LLM-generated explanations.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Decision API"
participant SVC as "Decision Service"
participant DB as "PostgreSQL"
Client->>API : "GET /decision/{match_id}"
API->>SVC : "analyze_match(db, match_id)"
SVC->>DB : "SELECT match, users"
DB-->>SVC : "Match + Users"
SVC->>SVC : "Validate eligibility"
SVC->>SVC : "Build explanation"
SVC-->>API : "DecisionAnalysisResponse"
API-->>Client : "200 OK"
```

**Diagram sources**
- [backend/app/services/decision_engine.py:35-86](file://backend/app/services/decision_engine.py#L35-L86)

**Section sources**
- [backend/app/services/decision_engine.py:1-318](file://backend/app/services/decision_engine.py#L1-L318)

### Companion Service
The companion service provides free-form AI companion chat with sophisticated session management and memory integration.

**Key Responsibilities:**
- **Session Management**: Redis-based session storage with TTL management.
- **Memory Integration**: Injects relevant memories and traits into LLM context.
- **Background Processing**: Asynchronous memory extraction and context compression.
- **Streaming Responses**: Server-Sent Events for real-time chat experience.
- **Conversation Mirroring**: Synchronizes companion sessions with canonical conversation storage.

**Core Features:**
- **Session Persistence**: 30-day session TTL with 90-day index TTL.
- **Memory Injection**: Fetches relevant memories with 2-second timeout.
- **Background Extraction**: Fire-and-forget memory extraction after chat turns.
- **Context Compression**: Automatic compression of long conversation histories.
- **SSE Protocol**: Standardized event streaming with delta/meta/done/error events.

```mermaid
flowchart TD
Start(["stream_chat_turn"]) --> LoadSession["Load or create session"]
LoadSession --> BuildMessages["Build LLM messages with memory injection"]
BuildMessages --> StreamAI["Stream AI response"]
StreamAI --> AppendHistory["Append to session history"]
AppendHistory --> MirrorConversation["Mirror to canonical conversation"]
MirrorConversation --> BackgroundTasks["Schedule background extraction"]
BackgroundTasks --> CompressHistory["Trigger context compression if needed"]
CompressHistory --> Done(["Send completion events"])
```

**Diagram sources**
- [backend/app/services/companion_service.py:516-654](file://backend/app/services/companion_service.py#L516-L654)

**Section sources**
- [backend/app/services/companion_service.py:1-691](file://backend/app/services/companion_service.py#L1-L691)

### Memory Service
The memory service provides a comprehensive episodic memory system with sophisticated extraction and injection mechanisms.

**Key Responsibilities:**
- **Memory Storage**: PostgreSQL-based persistent memory storage with layering.
- **Extraction Pipeline**: Structured extraction from conversations with confidence scoring.
- **Memory Indexing**: Redis-based index for efficient memory retrieval.
- **Freshness Management**: Automatic freshness warnings and expiration.
- **Relationship Memories**: Separate memory scopes for individual users and match pairs.

**Core Features:**
- **Multi-Layer Architecture**: User, relationship, and private memory layers.
- **Extraction Throttling**: Prevents excessive extraction with message and time-based limits.
- **Sensitive Data Redaction**: Automatic redaction of personal information.
- **Index Management**: Maintains Redis index with size and byte limits.
- **Background Processing**: Asynchronous extraction with fire-and-forget execution.

```mermaid
flowchart TD
Start(["extract_memories_from_chat"]) --> Throttle["Check extraction throttle"]
Throttle --> LLMExtract["LLM structured extraction"]
LLMExtract --> ValidateWrite["Validate and write memories"]
ValidateWrite --> EvictStale["Evict stale memories if over cap"]
EvictStale --> RebuildIndex["Rebuild memory index"]
RebuildIndex --> MarkState["Mark extraction state"]
MarkState --> Done(["Return written memories"])
```

**Diagram sources**
- [backend/app/services/memory_service.py:699-795](file://backend/app/services/memory_service.py#L699-L795)

**Section sources**
- [backend/app/services/memory_service.py:1-912](file://backend/app/services/memory_service.py#L1-L912)

### User Modeling Service
The user modeling service handles comprehensive user profiling and trait extraction from onboarding conversations.

**Key Responsibilities:**
- **Trait Extraction**: Structured extraction of personality traits from conversation data.
- **Embedding Generation**: Vector embeddings for user profiles and matching.
- **Profile Management**: CRUD operations for user profiles and traits.
- **Data Lifecycle**: Account deletion and data cleanup procedures.
- **Onboarding Integration**: Seamless integration with onboarding chat flow.

**Core Features:**
- **Structured Schema**: Comprehensive trait schema covering personality dimensions.
- **Embedding Management**: Vector embeddings with conflict resolution.
- **Cache Invalidation**: Automatic cache clearing for updated user data.
- **Validation**: Strict schema validation with confidence scoring.
- **Cascade Deletion**: Complete data cleanup on account deletion.

```mermaid
flowchart TD
Start(["run_onboarding"]) --> BuildPrompt["Build onboarding prompt"]
BuildPrompt --> LLMExtract["LLM structured extraction"]
LLMExtract --> ValidateSchema["Validate trait schema"]
ValidateSchema --> ReplaceTraits["Replace existing traits"]
ReplaceTraits --> UpsertEmbedding["Upsert user embedding"]
UpsertEmbedding --> UpdateStage["Update onboarding stage"]
UpdateStage --> LogEvent["Log traits extracted event"]
LogEvent --> Done(["Return trait items"])
```

**Diagram sources**
- [backend/app/services/user_modeling.py:73-128](file://backend/app/services/user_modeling.py#L73-L128)

**Section sources**
- [backend/app/services/user_modeling.py:1-309](file://backend/app/services/user_modeling.py#L1-L309)

## Dependency Analysis
- Application lifecycle: FastAPI startup initializes DB and Redis; shutdown closes connections.
- Middleware: CORS configuration and request ID propagation.
- Exception handling: Validation errors and unhandled exceptions mapped to standardized error responses.
- Shared dependency: HTTP bearer auth extractor decodes JWT and injects user_id into route handlers.
- Service composition: Expanded service layer with new comprehensive services depending on LLM, Redis, and PostgreSQL.

```mermaid
graph LR
MAIN["main.py"] --> R_AUTH["auth router"]
MAIN --> R_CHAT["chat router"]
MAIN --> R_VOICE["voice router"]
MAIN --> R_AI["ai router"]
MAIN --> R_MATCH["match router"]
MAIN --> R_USER["user router"]
MAIN --> R_DECISION["decision router"]
MAIN --> R_SYSTEM["system router"]
MAIN --> R_COMPANION["companion router"]
MAIN --> R_MEMORY["memory router"]
R_AUTH --> AUTH_SVC["auth_service.py"]
R_CHAT --> CHAT_SVC["chat_service.py"]
R_VOICE --> ASR_SVC["asr_service.py"]
R_AI --> LLM_SVC["llm_service.py"]
R_MATCH --> MATCH_SVC["match_engine.py"]
R_DECISION --> DECISION_SVC["decision_engine.py"]
R_COMPANION --> COMPANION_SVC["companion_service.py"]
R_MEMORY --> MEMORY_SVC["memory_service.py"]
MATCH_SVC --> LLM_SVC
MATCH_SVC --> REDIS["Redis"]
DECISION_SVC --> LLM_SVC
DECISION_SVC --> REDIS
COMPANION_SVC --> LLM_SVC
COMPANION_SVC --> REDIS
MEMORY_SVC --> LLM_SVC
MEMORY_SVC --> REDIS
USER_MODEL_SVC --> LLM_SVC
USER_MODEL_SVC --> REDIS
CHAT_SVC --> LLM_SVC
CHAT_SVC --> REDIS
AUTH_SVC --> DB["PostgreSQL"]
CHAT_SVC --> DB
MATCH_SVC --> DB
DECISION_SVC --> DB
COMPANION_SVC --> DB
MEMORY_SVC --> DB
USER_MODEL_SVC --> DB
ASR_SVC --> DOUBAO["Doubao"]
LLM_SVC --> DOUBAO
```

**Diagram sources**
- [backend/app/main.py:1-121](file://backend/app/main.py#L1-L121)
- [backend/app/services/auth_service.py:1-145](file://backend/app/services/auth_service.py#L1-L145)
- [backend/app/services/chat_service.py:1-208](file://backend/app/services/chat_service.py#L1-L208)
- [backend/app/services/llm_service.py:1-308](file://backend/app/services/llm_service.py#L1-L308)
- [backend/app/services/asr_service.py:1-142](file://backend/app/services/asr_service.py#L1-L142)
- [backend/app/services/match_engine.py:1-776](file://backend/app/services/match_engine.py#L1-L776)
- [backend/app/services/decision_engine.py:1-318](file://backend/app/services/decision_engine.py#L1-L318)
- [backend/app/services/companion_service.py:1-691](file://backend/app/services/companion_service.py#L1-L691)
- [backend/app/services/memory_service.py:1-912](file://backend/app/services/memory_service.py#L1-L912)
- [backend/app/services/user_modeling.py:1-309](file://backend/app/services/user_modeling.py#L1-L309)

**Section sources**
- [backend/app/main.py:1-121](file://backend/app/main.py#L1-L121)
- [backend/app/api/deps.py:1-62](file://backend/app/api/deps.py#L1-L62)

## Performance Considerations
- Token budgets: LLM service enforces strict max_tokens limits for generate and stream to prevent runaway costs and latency.
- Streaming fallback: When streaming fails, the service falls back to chunked generation to preserve UX continuity.
- Caching: Chat context is cached in Redis with TTL to reduce DB load and improve latency.
- Timeouts: ASR requests use configurable timeouts to avoid hanging operations.
- Model normalization: LLM client normalizes base URLs to ensure compatibility and avoid redundant path segments.
- **New Performance Optimizations**: 
  - Match engine uses ANN recall with pgvector for scalable candidate retrieval.
  - Batch loading reduces N+1 query problems in match processing.
  - Redis caching for match lists, AI explanations, and memory indices.
  - Background processing for memory extraction and context compression.
  - Session-based caching for companion chat with automatic cleanup.

**Section sources**
- [backend/app/services/llm_service.py:107-140](file://backend/app/services/llm_service.py#L107-L140)
- [backend/app/services/llm_service.py:229-262](file://backend/app/services/llm_service.py#L229-L262)
- [backend/app/services/chat_service.py:145-168](file://backend/app/services/chat_service.py#L145-L168)
- [backend/app/services/asr_service.py:75-102](file://backend/app/services/asr_service.py#L75-L102)
- [backend/app/services/llm_service.py:15-19](file://backend/app/services/llm_service.py#L15-L19)
- [backend/app/services/match_engine.py:433-491](file://backend/app/services/match_engine.py#L433-L491)
- [backend/app/services/companion_service.py:603-645](file://backend/app/services/companion_service.py#L603-L645)

## Troubleshooting Guide
Common issues and diagnostics:
- Authentication failures:
  - Missing or invalid Authorization header.
  - Expired or malformed JWT token.
  - WeChat jscode2session errors during login.
- Chat restrictions:
  - Exclusive heartbeat mode prevents chatting outside the heartbeat match.
- LLM unavailability:
  - Missing Doubao API key or model configuration.
  - Provider API failures; health probe indicates which endpoints are failing.
- ASR unavailability:
  - Missing Doubao speech credentials.
  - Unsupported audio format or network errors.
- **New Service Issues**:
  - **Match Engine Failures**: Check candidate recall SQL, embedding dimensions, and preference filters.
  - **Decision Engine Errors**: Verify match eligibility criteria and concurrent access handling.
  - **Companion Service Issues**: Monitor Redis connectivity, memory injection timeouts, and background task failures.
  - **Memory Service Problems**: Check extraction throttling, index rebuild failures, and sensitive data redaction.
  - **User Modeling Errors**: Validate trait schema compliance and embedding generation failures.
- General:
  - Validation errors return structured error responses with request IDs.
  - Unhandled exceptions are logged with request IDs and return generic internal server error.

Operational checks:
- Use the health endpoint to verify service availability.
- Review logs for warning/error entries indicating misconfiguration or transient failures.
- **New Monitoring Points**: Check Redis keys for session state, memory indices, and match caches.

**Section sources**
- [backend/app/api/deps.py:31-61](file://backend/app/api/deps.py#L31-L61)
- [backend/app/services/auth_service.py:35-76](file://backend/app/services/auth_service.py#L35-L76)
- [backend/app/services/chat_service.py:131-143](file://backend/app/services/chat_service.py#L131-L143)
- [backend/app/services/llm_service.py:269-304](file://backend/app/services/llm_service.py#L269-L304)
- [backend/app/services/asr_service.py:20-28](file://backend/app/services/asr_service.py#L20-L28)
- [backend/app/main.py:86-115](file://backend/app/main.py#L86-L115)
- [backend/app/services/match_engine.py:451-460](file://backend/app/services/match_engine.py#L451-L460)
- [backend/app/services/companion_service.py:392-401](file://backend/app/services/companion_service.py#L392-L401)

## Conclusion
Harmonix's backend is a comprehensive, service-oriented system built on FastAPI with an expanded service layer. It integrates tightly with PostgreSQL and Redis for persistence and caching, and external providers for LLM and ASR capabilities. The new comprehensive service layer includes advanced matching algorithms, decision engines, companion chat services, memory management, and user modeling - enabling sophisticated relationship discovery and maintenance features. Clear separation of concerns, shared dependencies, and robust error handling enable reliable operation across authentication, chat, voice, matching, decision-making, companion services, memory management, and user modeling. Configuration is environment-driven with safety validations, and performance is guarded by token budgets, caching, streaming fallbacks, and sophisticated optimization techniques including ANN recall, batch loading, and background processing.