# Performance Testing

<cite>
**Referenced Files in This Document**
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/api/voice.py](file://backend/app/api/voice.py)
- [backend/app/api/match.py](file://backend/app/api/match.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [backend/app/services/match_engine.py](file://backend/app/services/match_engine.py)
- [backend/app/db/schema.sql](file://backend/app/db/schema.sql)
- [backend/app/models/voice.py](file://backend/app/models/voice.py)
- [backend/app/utils/logging.py](file://backend/app/utils/logging.py)
- [backend/scripts/verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)
- [backend/tests/test_conversation_api.py](file://backend/tests/test_conversation_api.py)
- [backend/tests/test_voice_api.py](file://backend/tests/test_voice_api.py)
- [backend/tests/test_match_preferences_api.py](file://backend/tests/test_match_preferences_api.py)
- [docs/system-context-l2.md](file://docs/system-context-l2.md)
- [docs/ngrok-diagnostics.md](file://docs/ngrok-diagnostics.md)
- [docs/spec-ngrok-diagnostics-toolkit.md](file://docs/spec-ngrok-diagnostics-toolkit.md)
- [frontend/src/pages/Decision.tsx](file://frontend/src/pages/Decision.tsx)
- [frontend/src/api/chat.ts](file://frontend/src/api/chat.ts)
- [frontend/src/components/StreamingText.tsx](file://frontend/src/components/StreamingText.tsx)
- [.github/workflows/ci.yml](file://.github/workflows/ci.yml)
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
This document defines a comprehensive performance testing strategy for the Harmonix application, focusing on scalability and responsiveness across chat services, voice processing, and user matching systems. It outlines methodologies for load and stress testing, metrics collection, bottleneck identification, and optimization validation. It also covers tools, benchmarking procedures, capacity planning, monitoring, profiling, and scalability testing patterns grounded in the repository’s backend APIs, services, models, and frontend streaming behavior.

## Project Structure
Harmonix comprises:
- Backend (FastAPI) with API routes, services, models, and database schema
- Frontend (React) with streaming text rendering and SSE-based streaming
- Scripts and tests supporting health checks, diagnostics, and API coverage
- CI workflow for continuous integration

```mermaid
graph TB
subgraph "Backend"
MAIN["app/main.py"]
CFG["app/config.py"]
API_CHAT["app/api/chat.py"]
API_VOICE["app/api/voice.py"]
API_MATCH["app/api/match.py"]
SVC_CHAT["app/services/chat_service.py"]
SVC_MATCH["app/services/match_engine.py"]
DB_SCHEMA["app/db/schema.sql"]
MODEL_VOICE["app/models/voice.py"]
UTIL_LOG["app/utils/logging.py"]
end
subgraph "Frontend"
FE_CHAT["frontend/src/api/chat.ts"]
FE_STREAM["frontend/src/components/StreamingText.tsx"]
FE_DECISION["frontend/src/pages/Decision.tsx"]
end
subgraph "Diagnostics & Tests"
SCRIPT_VERIFY["scripts/verify_doubao_stack.py"]
TEST_CONV["tests/test_conversation_api.py"]
TEST_VOICE["tests/test_voice_api.py"]
TEST_MATCH_PREF["tests/test_match_preferences_api.py"]
DOCS_SYS["docs/system-context-l2.md"]
DOCS_NGROK["docs/ngrok-diagnostics.md"]
SPEC_NGROK["docs/spec-ngrok-diagnostics-toolkit.md"]
end
FE_CHAT --> API_CHAT
FE_STREAM --> API_CHAT
FE_DECISION --> API_MATCH
API_CHAT --> SVC_CHAT
API_VOICE --> SVC_MATCH
API_MATCH --> SVC_MATCH
SVC_CHAT --> DB_SCHEMA
SVC_MATCH --> DB_SCHEMA
MODEL_VOICE --> DB_SCHEMA
UTIL_LOG --> API_CHAT
UTIL_LOG --> API_VOICE
UTIL_LOG --> API_MATCH
SCRIPT_VERIFY --> API_VOICE
TEST_CONV --> API_CHAT
TEST_VOICE --> API_VOICE
TEST_MATCH_PREF --> API_MATCH
```

**Diagram sources**
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/api/voice.py](file://backend/app/api/voice.py)
- [backend/app/api/match.py](file://backend/app/api/match.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [backend/app/services/match_engine.py](file://backend/app/services/match_engine.py)
- [backend/app/db/schema.sql](file://backend/app/db/schema.sql)
- [backend/app/models/voice.py](file://backend/app/models/voice.py)
- [backend/app/utils/logging.py](file://backend/app/utils/logging.py)
- [backend/scripts/verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)
- [backend/tests/test_conversation_api.py](file://backend/tests/test_conversation_api.py)
- [backend/tests/test_voice_api.py](file://backend/tests/test_voice_api.py)
- [backend/tests/test_match_preferences_api.py](file://backend/tests/test_match_preferences_api.py)
- [docs/system-context-l2.md](file://docs/system-context-l2.md)
- [docs/ngrok-diagnostics.md](file://docs/ngrok-diagnostics.md)
- [docs/spec-ngrok-diagnostics-toolkit.md](file://docs/spec-ngrok-diagnostics-toolkit.md)
- [frontend/src/api/chat.ts](file://frontend/src/api/chat.ts)
- [frontend/src/components/StreamingText.tsx](file://frontend/src/components/StreamingText.tsx)
- [frontend/src/pages/Decision.tsx](file://frontend/src/pages/Decision.tsx)

**Section sources**
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/api/voice.py](file://backend/app/api/voice.py)
- [backend/app/api/match.py](file://backend/app/api/match.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [backend/app/services/match_engine.py](file://backend/app/services/match_engine.py)
- [backend/app/db/schema.sql](file://backend/app/db/schema.sql)
- [backend/app/models/voice.py](file://backend/app/models/voice.py)
- [backend/app/utils/logging.py](file://backend/app/utils/logging.py)
- [backend/scripts/verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)
- [backend/tests/test_conversation_api.py](file://backend/tests/test_conversation_api.py)
- [backend/tests/test_voice_api.py](file://backend/tests/test_voice_api.py)
- [backend/tests/test_match_preferences_api.py](file://backend/tests/test_match_preferences_api.py)
- [docs/system-context-l2.md](file://docs/system-context-l2.md)
- [docs/ngrok-diagnostics.md](file://docs/ngrok-diagnostics.md)
- [docs/spec-ngrok-diagnostics-toolkit.md](file://docs/spec-ngrok-diagnostics-toolkit.md)
- [frontend/src/api/chat.ts](file://frontend/src/api/chat.ts)
- [frontend/src/components/StreamingText.tsx](file://frontend/src/components/StreamingText.tsx)
- [frontend/src/pages/Decision.tsx](file://frontend/src/pages/Decision.tsx)

## Core Components
- Chat service and API: handle real-time and persistent messaging, with SSE streaming support for token-by-token rendering.
- Voice service and API: manage voice sessions, ingestion, and bootstrap context retrieval, integrating with external providers.
- Matching engine and API: compute match scores and maintain match lifecycle, backed by user embeddings and traits.
- Database schema: includes indexes and tables for users, matches, conversations, embeddings, and voice sessions.
- Logging utilities: centralized logging for performance-sensitive operations and error tracking.
- Health and diagnostics scripts: verify ASR/LMM provider health and assist in diagnosing transport issues.

**Section sources**
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/api/voice.py](file://backend/app/api/voice.py)
- [backend/app/api/match.py](file://backend/app/api/match.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [backend/app/services/match_engine.py](file://backend/app/services/match_engine.py)
- [backend/app/db/schema.sql](file://backend/app/db/schema.sql)
- [backend/app/models/voice.py](file://backend/app/models/voice.py)
- [backend/app/utils/logging.py](file://backend/app/utils/logging.py)
- [backend/scripts/verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)

## Architecture Overview
The backend exposes REST and SSE endpoints consumed by the frontend. Services encapsulate business logic and interact with the database and external providers. Logging is used to instrument performance-sensitive paths.

```mermaid
graph TB
FE["Frontend (React)"]
API_CHAT["Chat API"]
API_VOICE["Voice API"]
API_MATCH["Match API"]
SVC_CHAT["Chat Service"]
SVC_VOICE["Voice Memory Service"]
SVC_MATCH["Match Engine"]
DB["PostgreSQL + Vector Index"]
EXT["External Providers (ASR/LLM)"]
FE --> API_CHAT
FE --> API_VOICE
FE --> API_MATCH
API_CHAT --> SVC_CHAT
API_VOICE --> SVC_VOICE
API_MATCH --> SVC_MATCH
SVC_CHAT --> DB
SVC_VOICE --> DB
SVC_MATCH --> DB
SVC_VOICE --> EXT
SVC_CHAT --> EXT
```

**Diagram sources**
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/api/voice.py](file://backend/app/api/voice.py)
- [backend/app/api/match.py](file://backend/app/api/match.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [backend/app/services/match_engine.py](file://backend/app/services/match_engine.py)
- [backend/app/db/schema.sql](file://backend/app/db/schema.sql)

## Detailed Component Analysis

### Chat Performance Testing
- Streaming behavior: The frontend consumes SSE streams for incremental text rendering, enabling low-latency perceived responsiveness during long-running LLM generations.
- API coverage: Tests validate conversation endpoints, ensuring stability under varied loads.
- Metrics focus: Throughput (requests/sec), latency (P50/P95/P99), error rates, and SSE delivery timing.

```mermaid
sequenceDiagram
participant FE as "Frontend"
participant API as "Chat API"
participant SVC as "Chat Service"
participant DB as "Database"
FE->>API : "POST /chat/start or /conversation"
API->>SVC : "process()"
SVC->>DB : "persist/read messages"
DB-->>SVC : "rows"
SVC-->>API : "result"
API-->>FE : "SSE stream tokens"
FE->>FE : "render incremental tokens"
```

**Diagram sources**
- [frontend/src/components/StreamingText.tsx](file://frontend/src/components/StreamingText.tsx)
- [frontend/src/api/chat.ts](file://frontend/src/api/chat.ts)
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [backend/app/db/schema.sql](file://backend/app/db/schema.sql)

**Section sources**
- [frontend/src/components/StreamingText.tsx](file://frontend/src/components/StreamingText.tsx)
- [frontend/src/api/chat.ts](file://frontend/src/api/chat.ts)
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [backend/tests/test_conversation_api.py](file://backend/tests/test_conversation_api.py)

### Voice Processing Performance Testing
- Session lifecycle: Bootstrap, ingest turns, and finalize sessions; integrates with external ASR/LLM providers.
- Provider health checks: Automated verification ensures embedding and speech-to-text endpoints are responsive and return expected shapes.
- Metrics focus: Session throughput, ingestion rate, provider latency, memory updates, and error propagation.

```mermaid
sequenceDiagram
participant FE as "Frontend"
participant API as "Voice API"
participant VMEM as "Voice Memory Service"
participant DB as "Database"
participant EXT as "ASR/LLM Provider"
FE->>API : "POST /voice/bootstrap"
API->>VMEM : "get_bootstrap_context()"
VMEM->>DB : "read memory/context"
DB-->>VMEM : "data"
VMEM-->>API : "context"
API-->>FE : "session established"
loop "During session"
FE->>API : "POST /voice/turn"
API->>EXT : "ASR/LLM inference"
EXT-->>API : "response"
API->>VMEM : "update memory/version"
VMEM->>DB : "write/update"
end
FE->>API : "POST /voice/finalize"
API->>DB : "mark finalized"
```

**Diagram sources**
- [backend/app/api/voice.py](file://backend/app/api/voice.py)
- [backend/app/services/voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [backend/app/models/voice.py](file://backend/app/models/voice.py)
- [backend/app/db/schema.sql](file://backend/app/db/schema.sql)
- [backend/scripts/verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)

**Section sources**
- [backend/app/api/voice.py](file://backend/app/api/voice.py)
- [backend/app/models/voice.py](file://backend/app/models/voice.py)
- [backend/app/db/schema.sql](file://backend/app/db/schema.sql)
- [backend/scripts/verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)

### Matching Engine Performance Testing
- Deterministic scoring: Scoring algorithm tests validate correctness and performance characteristics across large-scale random inputs.
- API coverage: Tests ensure match preferences and related endpoints remain stable under load.
- Metrics focus: Scoring throughput, match computation latency, and index-backed queries.

```mermaid
flowchart TD
Start(["Start Match Computation"]) --> LoadTraits["Load user traits and embeddings"]
LoadTraits --> ComputeScore["Compute score (deterministic)"]
ComputeScore --> ApplyWeights["Apply weights and normalization"]
ApplyWeights --> RankCandidates["Rank candidates (index-backed)"]
RankCandidates --> Persist["Persist match record"]
Persist --> End(["Complete"])
```

**Diagram sources**
- [backend/app/services/match_engine.py](file://backend/app/services/match_engine.py)
- [backend/app/db/schema.sql](file://backend/app/db/schema.sql)
- [backend/tests/test_match_preferences_api.py](file://backend/tests/test_match_preferences_api.py)

**Section sources**
- [backend/app/services/match_engine.py](file://backend/app/services/match_engine.py)
- [backend/app/db/schema.sql](file://backend/app/db/schema.sql)
- [backend/tests/test_match_preferences_api.py](file://backend/tests/test_match_preferences_api.py)
- [docs/system-context-l2.md](file://docs/system-context-l2.md)

## Dependency Analysis
- API routes depend on services for business logic.
- Services depend on the database schema and external providers.
- Logging utilities are used across APIs/services for observability.
- Frontend depends on SSE streaming and typed API clients.

```mermaid
graph LR
API_CHAT["api/chat.py"] --> SVC_CHAT["services/chat_service.py"]
API_VOICE["api/voice.py"] --> SVC_VOICE["services/voice_memory_service.py"]
API_MATCH["api/match.py"] --> SVC_MATCH["services/match_engine.py"]
SVC_CHAT --> DB["db/schema.sql"]
SVC_VOICE --> DB
SVC_MATCH --> DB
UTIL_LOG["utils/logging.py"] --> API_CHAT
UTIL_LOG --> API_VOICE
UTIL_LOG --> API_MATCH
FE_STREAM["frontend/.../StreamingText.tsx"] --> API_CHAT
```

**Diagram sources**
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/api/voice.py](file://backend/app/api/voice.py)
- [backend/app/api/match.py](file://backend/app/api/match.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [backend/app/services/match_engine.py](file://backend/app/services/match_engine.py)
- [backend/app/db/schema.sql](file://backend/app/db/schema.sql)
- [backend/app/utils/logging.py](file://backend/app/utils/logging.py)
- [frontend/src/components/StreamingText.tsx](file://frontend/src/components/StreamingText.tsx)

**Section sources**
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/api/voice.py](file://backend/app/api/voice.py)
- [backend/app/api/match.py](file://backend/app/api/match.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [backend/app/services/match_engine.py](file://backend/app/services/match_engine.py)
- [backend/app/db/schema.sql](file://backend/app/db/schema.sql)
- [backend/app/utils/logging.py](file://backend/app/utils/logging.py)
- [frontend/src/components/StreamingText.tsx](file://frontend/src/components/StreamingText.tsx)

## Performance Considerations
- Concurrency and throughput
  - Chat: measure requests/sec and P95/P99 latency for SSE endpoints; validate streaming token delivery under load.
  - Voice: track ingestion rate, provider latency, and session completion time; monitor memory updates.
  - Matching: benchmark scoring and ranking under varying candidate sets; validate index-backed queries.
- Latency targets
  - Chat: sub-second response for initial message; streaming token latency acceptable up to tens of milliseconds.
  - Voice: end-to-end session latency bounded by provider SLAs; ingestion backlog detection.
  - Matching: interactive ranking within hundreds of milliseconds for small lists; batch recomputation for large sets.
- Resource utilization
  - CPU-bound: scoring and embedding operations; GPU acceleration recommended for embeddings.
  - IO-bound: database reads/writes; ensure connection pooling and appropriate indexes.
  - Network-bound: external provider calls; implement retries and circuit breakers.
- Scalability patterns
  - Stateless API scaling behind a load balancer; sticky sessions only if required by voice sessions.
  - Database scaling: read replicas for analytics-heavy queries; vector index tuning for similarity search.
  - Caching: hot-path lookups (e.g., recent conversations) in memory or Redis.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Transport instability and intermittent failures
  - Use the ngrok diagnostics toolkit to probe endpoint availability, collect local agent state, and generate time-aligned timelines for failure correlation.
  - Focus on “disconnect/reconnect/connect_error” signals and hostname rebinding indicators.
- Provider health verification
  - Validate embedding provider dimensions and norms, and ASR backend responses to ensure external dependencies are healthy.
- Logging and instrumentation
  - Centralized logging enables tracing slow paths; annotate critical sections with structured log keys for performance analysis.

```mermaid
flowchart TD
Probe["Probe endpoint health"] --> AgentState["Collect local tunnel state"]
AgentState --> Timeline["Generate time-aligned timeline"]
Timeline --> Classify["Classify failure types"]
Classify --> Actions["Recommend remediation actions"]
```

**Diagram sources**
- [docs/spec-ngrok-diagnostics-toolkit.md](file://docs/spec-ngrok-diagnostics-toolkit.md)
- [docs/ngrok-diagnostics.md](file://docs/ngrok-diagnostics.md)

**Section sources**
- [docs/spec-ngrok-diagnostics-toolkit.md](file://docs/spec-ngrok-diagnostics-toolkit.md)
- [docs/ngrok-diagnostics.md](file://docs/ngrok-diagnostics.md)
- [backend/scripts/verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)
- [backend/app/utils/logging.py](file://backend/app/utils/logging.py)

## Conclusion
A robust performance program for Harmonix should combine load/stress testing with targeted metrics collection, bottleneck identification, and optimization validation across chat, voice, and matching domains. By leveraging existing SSE streaming, deterministic scoring, and provider health checks, teams can establish reproducible benchmarks, monitor regressions, and iteratively improve scalability and responsiveness.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Performance Testing Methodologies
- Load testing
  - Chat: simulate concurrent users sending messages and observing SSE streams; measure throughput and latency percentiles.
  - Voice: inject realistic audio samples and measure end-to-end session latency and ingestion throughput.
  - Matching: vary candidate pool sizes and measure ranking latency and accuracy.
- Stress testing
  - Gradually increase concurrency until saturation; record error rates, latency spikes, and resource exhaustion points.
- Capacity planning
  - Estimate peak RPS per route; size database connections, external provider quotas, and worker nodes accordingly.

[No sources needed since this section provides general guidance]

### Tools and Benchmarks
- Backend
  - Use FastAPI test clients and pytest for API-level load tests; integrate with database fixtures for repeatable scenarios.
  - Benchmark scoring and embedding operations separately to isolate CPU vs IO costs.
- Frontend
  - Simulate multiple concurrent SSE consumers to validate rendering throughput and memory growth.
- Observability
  - Instrument APIs/services with structured logs and metrics; correlate failures with ngrok diagnostics.

[No sources needed since this section provides general guidance]