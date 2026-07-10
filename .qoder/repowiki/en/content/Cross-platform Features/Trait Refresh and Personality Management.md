# Trait Refresh and Personality Management

<cite>
**Referenced Files in This Document**
- [trait_refresh_service.py](file://backend/app/services/trait_refresh_service.py)
- [trait_refresh.py](file://backend/app/api/trait_refresh.py)
- [user.py](file://backend/app/models/user.py)
- [user.py](file://backend/app/schemas/user.py)
- [scoring.py](file://backend/app/utils/scoring.py)
- [user_modeling.py](file://backend/app/services/user_modeling.py)
- [conversation_extraction_service.py](file://backend/app/services/conversation_extraction_service.py)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [voice-onboarding-traits-refresh-spec.md](file://docs/voice-onboarding-traits-refresh-spec.md)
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
This document explains the trait refresh service and personality management system that continuously refines user personality traits during non-onboarding conversations. It covers how traits are extracted from chat, scored and summarized, applied to user profiles, and synchronized across platforms via embeddings and caching. It also documents how personality changes influence matching and recommendations, and how the system integrates with conversation analysis, AI feedback loops, and user interaction patterns.

## Project Structure
The personality management system spans backend services, APIs, models, schemas, and utilities:
- API layer exposes endpoints to list, confirm, reject, and apply trait refresh candidates.
- Services orchestrate extraction, candidate management, and application to user traits.
- Models define persistent entities for traits, embeddings, and refresh candidates.
- Schemas define structured trait types and scoring matrices.
- Utilities implement scoring algorithms and compatibility metrics.
- Integration services coordinate extraction alongside memory and conversation processing.

```mermaid
graph TB
subgraph "API Layer"
A1["trait_refresh.py<br/>Endpoints for candidates"]
end
subgraph "Services"
S1["trait_refresh_service.py<br/>Trait refresh orchestration"]
S2["conversation_extraction_service.py<br/>Run extraction with session history"]
S3["user_modeling.py<br/>Onboarding modeling and embedding"]
S4["match_engine.py<br/>Matching and scoring"]
end
subgraph "Models"
M1["models/user.py<br/>UserTrait, UserEmbedding,<br/>UserTraitRefreshCandidate"]
end
subgraph "Utilities"
U1["utils/scoring.py<br/>Compatibility scoring"]
end
A1 --> S1
S2 --> S1
S1 --> M1
S3 --> M1
S4 --> U1
S4 --> M1
```

**Diagram sources**
- [trait_refresh.py:1-180](file://backend/app/api/trait_refresh.py#L1-L180)
- [trait_refresh_service.py:1-422](file://backend/app/services/trait_refresh_service.py#L1-L422)
- [conversation_extraction_service.py:1-82](file://backend/app/services/conversation_extraction_service.py#L1-L82)
- [user_modeling.py:1-290](file://backend/app/services/user_modeling.py#L1-L290)
- [match_engine.py:1-633](file://backend/app/services/match_engine.py#L1-L633)
- [user.py:1-194](file://backend/app/models/user.py#L1-L194)
- [scoring.py:1-188](file://backend/app/utils/scoring.py#L1-L188)

**Section sources**
- [trait_refresh.py:1-180](file://backend/app/api/trait_refresh.py#L1-L180)
- [trait_refresh_service.py:1-422](file://backend/app/services/trait_refresh_service.py#L1-L422)
- [user.py:1-194](file://backend/app/models/user.py#L1-L194)
- [user.py:1-120](file://backend/app/schemas/user.py#L1-L120)
- [scoring.py:1-188](file://backend/app/utils/scoring.py#L1-L188)
- [user_modeling.py:1-290](file://backend/app/services/user_modeling.py#L1-L290)
- [conversation_extraction_service.py:1-82](file://backend/app/services/conversation_extraction_service.py#L1-L82)
- [match_engine.py:1-633](file://backend/app/services/match_engine.py#L1-L633)

## Core Components
- Trait refresh API: Provides endpoints to list candidates, summarize trait groups, and manage candidate lifecycle (confirm, reject, apply).
- Trait refresh service: Implements extraction from chat, candidate upsert, summarization, and application to user traits with embedding updates.
- User modeling service: Handles onboarding extraction, replacement of traits, and embedding upsert for canonical profiles.
- Scoring utilities: Compute pairwise compatibility scores across personality dimensions and weights.
- Matching engine: Uses embeddings and traits to recall candidates, compute scores, and maintain match records.
- Conversation extraction service: Coordinates memory and trait-candidate extraction from session histories.

**Section sources**
- [trait_refresh.py:1-180](file://backend/app/api/trait_refresh.py#L1-L180)
- [trait_refresh_service.py:1-422](file://backend/app/services/trait_refresh_service.py#L1-L422)
- [user_modeling.py:1-290](file://backend/app/services/user_modeling.py#L1-L290)
- [scoring.py:1-188](file://backend/app/utils/scoring.py#L1-L188)
- [match_engine.py:1-633](file://backend/app/services/match_engine.py#L1-L633)
- [conversation_extraction_service.py:1-82](file://backend/app/services/conversation_extraction_service.py#L1-L82)

## Architecture Overview
The system follows a deterministic, cache-backed pipeline:
- Non-onboarding conversations trigger structured LLM extraction of trait candidates.
- Candidates are stored with confidence and evidence snippets; human-in-the-loop confirms or rejects.
- Approved candidates are applied to user traits, updating embeddings and clearing caches to propagate changes.
- Matching engine uses embeddings for recall and trait-based scoring for ranking.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "trait_refresh.py"
participant Service as "trait_refresh_service.py"
participant DB as "PostgreSQL"
participant Embed as "embedding_service"
participant Cache as "Redis"
Client->>API : GET/POST /user/trait-refresh-candidates
API->>Service : extract_from_chat(...)
Service->>Service : _should_run(...) and build LLM prompt
Service->>Service : structured_output(LLM)
Service->>DB : Upsert UserTraitRefreshCandidate
Service-->>API : List/Summarize/Action result
API-->>Client : Response
Client->>API : POST /{candidate_id}/apply
API->>Service : apply_candidate(user_id, candidate_id)
Service->>DB : Update UserTrait (merge or insert)
Service->>Embed : get_embedding(summary)
Embed-->>Service : vector
Service->>DB : Upsert UserEmbedding (ON CONFLICT)
Service->>Cache : cache_delete("traits : *","embedding : *","matches : *")
Service-->>API : Applied candidate
API-->>Client : Applied status
```

**Diagram sources**
- [trait_refresh.py:52-179](file://backend/app/api/trait_refresh.py#L52-L179)
- [trait_refresh_service.py:156-418](file://backend/app/services/trait_refresh_service.py#L156-L418)
- [user.py:53-194](file://backend/app/models/user.py#L53-L194)

## Detailed Component Analysis

### Trait Refresh Service
Responsibilities:
- Extract trait candidates from recent chat turns using a structured LLM prompt.
- Enforce throttling and minimum thresholds to avoid frequent runs.
- Upsert candidates with deduplication and confidence updates.
- Summarize candidates by trait group and status.
- Confirm, reject, and apply candidates to user traits.
- Rebuild user embeddings and invalidate caches upon application.

Key behaviors:
- Extraction throttling: Requires a minimum number of new messages and a minimum interval since last run.
- Structured extraction: Uses a strict schema and system prompt to constrain outputs.
- Candidate lifecycle: Pending → Confirmed → Applied; rejected candidates remain stored for audit.
- Application: Updates or inserts UserTrait, refreshes confidence and timestamps, rebuilds embedding, and clears caches.

```mermaid
flowchart TD
Start(["extract_from_chat"]) --> CheckMode["Skip if onboarding"]
CheckMode --> Throttle["_should_run(user_id, msg_count)"]
Throttle --> |No| ReturnEmpty["Return []"]
Throttle --> |Yes| BuildPrompt["Build recent conversation prompt"]
BuildPrompt --> CallLLM["structured_output(LLM)"]
CallLLM --> Parse["Validate schema and confidence"]
Parse --> Upsert["_upsert_candidate(...)"]
Upsert --> Mark["_mark_ran(...)"]
Mark --> Commit["Commit and log"]
Commit --> Done(["Return candidates"])
```

**Diagram sources**
- [trait_refresh_service.py:156-235](file://backend/app/services/trait_refresh_service.py#L156-L235)

**Section sources**
- [trait_refresh_service.py:1-422](file://backend/app/services/trait_refresh_service.py#L1-L422)

### Trait Refresh API
Endpoints:
- List candidates with filters and limits.
- Summarize candidates by trait group.
- Confirm, reject, and apply individual candidates with validation and error handling.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "trait_refresh.py"
participant Service as "trait_refresh_service.py"
Client->>API : GET /user/trait-refresh-candidates?status=&trait_key=&limit=
API->>Service : list_candidates(...)
Service-->>API : List
API-->>Client : TraitRefreshCandidateListResponse
Client->>API : GET /user/trait-refresh-candidates/summary
API->>Service : summarize_candidates(...)
Service-->>API : Groups
API-->>Client : TraitRefreshSummaryResponse
Client->>API : POST /user/trait-refresh-candidates/{id}/confirm
API->>Service : confirm_candidate(...)
Service-->>API : Updated candidate
API-->>Client : TraitRefreshActionResponse
Client->>API : POST /user/trait-refresh-candidates/{id}/reject
API->>Service : reject_candidate(...)
Service-->>API : Updated candidate
API-->>Client : TraitRefreshActionResponse
Client->>API : POST /user/trait-refresh-candidates/{id}/apply
API->>Service : apply_candidate(...)
Service-->>API : Applied candidate
API-->>Client : TraitRefreshActionResponse
```

**Diagram sources**
- [trait_refresh.py:52-179](file://backend/app/api/trait_refresh.py#L52-L179)
- [trait_refresh_service.py:258-418](file://backend/app/services/trait_refresh_service.py#L258-L418)

**Section sources**
- [trait_refresh.py:1-180](file://backend/app/api/trait_refresh.py#L1-L180)

### User Modeling and Onboarding
- Onboarding extraction: Structured LLM inference to produce canonical traits and embedding.
- Replacement: Deletes prior traits and inserts new ones with confidence markers.
- Embedding upsert: Ensures deterministic embeddings for onboarding profiles.

```mermaid
flowchart TD
OStart(["run_onboarding"]) --> Prompt["Build onboarding prompt"]
Prompt --> LLM["structured_output(LLM)"]
LLM --> Traits["TraitExtractionResult"]
Traits --> Replace["_replace_traits(user_id, traits)"]
Replace --> Embed["_upsert_embedding(user_id, traits)"]
Embed --> Stage["Update onboarding_stage='active'"]
Stage --> ODone(["Return traits"])
```

**Diagram sources**
- [user_modeling.py:72-127](file://backend/app/services/user_modeling.py#L72-L127)

**Section sources**
- [user_modeling.py:1-290](file://backend/app/services/user_modeling.py#L1-L290)
- [user.py:57-68](file://backend/app/schemas/user.py#L57-L68)

### Scoring and Compatibility
- Attachment styles: Matrix-derived compatibility for secure/anxious/avoidant/disorganized.
- Communication/conflict/love language/financial attitudes: Style compatibility with normalization and alphabetic pairing.
- Numeric traits: Extroversion and marriage priority use absolute difference normalization.
- Weighted total: Dot product of dimension scores and weights.

```mermaid
flowchart TD
SStart(["compute_score(a_traits, b_traits)"]) --> Map["Map traits by key"]
Map --> Attach["attachment = ATTACHMENT_MATRIX[a_attach][b_attach]"]
Map --> Ext["extroversion = 1 - abs(a_ext - b_ext)"]
Map --> Comm["communication = STYLE_SCORE(...)"]
Map --> Love["love_language = STYLE_SCORE(...)"]
Map --> Conflict["conflict = STYLE_SCORE(...)"]
Map --> Fin["financial = STYLE_SCORE(...)"]
Map --> Marriage["marriage_priority = 1 - abs(a_marriage - b_marriage)"]
Attach --> Breakdown["Breakdown scores"]
Ext --> Breakdown
Comm --> Breakdown
Love --> Breakdown
Conflict --> Breakdown
Fin --> Breakdown
Marriage --> Breakdown
Breakdown --> Total["Total = Σ(weight_i × score_i)"]
Total --> SEnd(["Return (total, breakdown)"])
```

**Diagram sources**
- [scoring.py:127-187](file://backend/app/utils/scoring.py#L127-L187)

**Section sources**
- [scoring.py:1-188](file://backend/app/utils/scoring.py#L1-L188)

### Matching Engine Integration
- Recall: Uses user embeddings (pgvector cosine distance) when available; falls back to plain query.
- Score: Computes pairwise compatibility using trait-based scoring.
- Profiles: Builds deterministic match-card profiles from preferences and traits.
- Caching: Stores match lists and deterministic reasons; invalidates on updates.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Engine as "match_engine.py"
participant DB as "PostgreSQL"
participant Cache as "Redis"
participant Scoring as "utils/scoring.py"
Client->>Engine : get_matches(user_id)
Engine->>Cache : Get cached matches
Cache-->>Engine : Matches or miss
alt Cache hit
Engine-->>Client : Matches
else Cache miss
Engine->>DB : Load user traits
Engine->>DB : Recall candidates (ANN or plain)
Engine->>Scoring : compute_score(my_traits, candidate_traits)
Scoring-->>Engine : (score, breakdown)
Engine->>DB : Upsert match with score and reason
Engine->>Cache : Set matches cache
Engine-->>Client : Top matches
end
```

**Diagram sources**
- [match_engine.py:163-269](file://backend/app/services/match_engine.py#L163-L269)
- [scoring.py:127-187](file://backend/app/utils/scoring.py#L127-L187)

**Section sources**
- [match_engine.py:1-633](file://backend/app/services/match_engine.py#L1-L633)

### Conversation Extraction Integration
- Session-driven extraction: Builds canonical chat history from conversation turns or fallbacks.
- Dual extraction: Runs memory extraction and trait-candidate extraction concurrently.
- Deterministic boundaries: Onboarding mode uses dedicated path; non-onboarding proposes candidates without direct overwrite.

```mermaid
sequenceDiagram
participant Conv as "conversation_extraction_service.py"
participant Hist as "conversation_service.py"
participant Mem as "memory_service.py"
participant Trait as "trait_refresh_service.py"
participant DB as "PostgreSQL"
Conv->>Hist : get_session(session_id)
Hist-->>Conv : Canonical turns
Conv->>Mem : extract_memories_from_chat(...)
Mem-->>Conv : Memories
Conv->>Trait : extract_from_chat(...)
Trait->>DB : Upsert candidates
Trait-->>Conv : Candidates
Conv-->>Conv : Return counts
```

**Diagram sources**
- [conversation_extraction_service.py:13-78](file://backend/app/services/conversation_extraction_service.py#L13-L78)

**Section sources**
- [conversation_extraction_service.py:1-82](file://backend/app/services/conversation_extraction_service.py#L1-L82)
- [voice-onboarding-traits-refresh-spec.md:1-72](file://docs/voice-onboarding-traits-refresh-spec.md#L1-L72)

## Dependency Analysis
- API depends on service layer for all operations.
- Service layer depends on:
  - LLM service for structured extraction and generation.
  - Embedding service for vector computation.
  - Database models for persistence.
  - Redis cache for throttling and caching.
- Scoring utilities are standalone and used by matching engine.
- Matching engine depends on embeddings and traits for recall and ranking.

```mermaid
graph LR
API["trait_refresh.py"] --> SVC["trait_refresh_service.py"]
API --> MODEL["models/user.py"]
SVC --> MODEL
SVC --> LLM["llm_service"]
SVC --> EMB["embedding_service"]
SVC --> REDIS["redis cache"]
MATCH["match_engine.py"] --> SCORING["utils/scoring.py"]
MATCH --> MODEL
MATCH --> REDIS
CONV["conversation_extraction_service.py"] --> SVC
CONV --> MEM["memory_service"]
CONV --> LLM
UM["user_modeling.py"] --> MODEL
UM --> EMB
UM --> LLM
```

**Diagram sources**
- [trait_refresh.py:1-180](file://backend/app/api/trait_refresh.py#L1-L180)
- [trait_refresh_service.py:1-422](file://backend/app/services/trait_refresh_service.py#L1-L422)
- [user.py:1-194](file://backend/app/models/user.py#L1-L194)
- [scoring.py:1-188](file://backend/app/utils/scoring.py#L1-L188)
- [match_engine.py:1-633](file://backend/app/services/match_engine.py#L1-L633)
- [conversation_extraction_service.py:1-82](file://backend/app/services/conversation_extraction_service.py#L1-L82)
- [user_modeling.py:1-290](file://backend/app/services/user_modeling.py#L1-L290)

**Section sources**
- [trait_refresh.py:1-180](file://backend/app/api/trait_refresh.py#L1-L180)
- [trait_refresh_service.py:1-422](file://backend/app/services/trait_refresh_service.py#L1-L422)
- [user.py:1-194](file://backend/app/models/user.py#L1-L194)
- [scoring.py:1-188](file://backend/app/utils/scoring.py#L1-L188)
- [match_engine.py:1-633](file://backend/app/services/match_engine.py#L1-L633)
- [conversation_extraction_service.py:1-82](file://backend/app/services/conversation_extraction_service.py#L1-L82)
- [user_modeling.py:1-290](file://backend/app/services/user_modeling.py#L1-L290)

## Performance Considerations
- Extraction throttling prevents excessive LLM calls and database writes.
- Batched loading in matching reduces N+1 queries and improves latency.
- ANN recall with embeddings accelerates candidate selection; fallback ensures robustness.
- Caching of matches and reasons reduces repeated recomputation.
- Embedding upsert uses ON CONFLICT to avoid race conditions under concurrency.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Extraction not triggered: Verify message thresholds and interval checks; check throttling state keys in cache.
- LLM extraction failures: Inspect structured output schema and system prompt; confirm LLM service availability.
- Candidate not found: Ensure correct user_id ownership and candidate_id existence.
- Apply conflicts: Confirm candidate status is “confirmed” before applying; otherwise return 409.
- Embedding rebuild failures: Review embedding service and vector dimension; ensure cache deletion occurs after commit.
- Matching anomalies: Confirm embeddings exist and match configured dimension; check cache invalidation after trait application.

**Section sources**
- [trait_refresh_service.py:183-185](file://backend/app/services/trait_refresh_service.py#L183-L185)
- [trait_refresh_service.py:362-363](file://backend/app/services/trait_refresh_service.py#L362-L363)
- [trait_refresh_service.py:412-413](file://backend/app/services/trait_refresh_service.py#L412-L413)
- [match_engine.py:324-331](file://backend/app/services/match_engine.py#L324-L331)
- [match_engine.py:264-268](file://backend/app/services/match_engine.py#L264-L268)

## Conclusion
The trait refresh and personality management system provides a robust, deterministic pipeline for continuously evolving user personalities. By combining structured LLM extraction, human-in-the-loop candidate management, and embedding-driven synchronization, it ensures personality changes propagate consistently across platforms and improve matching quality over time.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Trait Keys and Types
- Keys include communication_style, lifestyle, values, conflict_style, attachment_style, marriage_priority, extroversion.
- Values are either numeric (0–1) or textual categories defined by schemas.

**Section sources**
- [trait_refresh_service.py:33-64](file://backend/app/services/trait_refresh_service.py#L33-L64)
- [user.py:57-68](file://backend/app/schemas/user.py#L57-L68)

### Confidence Thresholds and Evidence
- Minimum confidence threshold filters weak candidates.
- Evidence snippets capture verifiable excerpts from conversation turns.

**Section sources**
- [trait_refresh_service.py:31-190](file://backend/app/services/trait_refresh_service.py#L31-L190)

### Cross-Platform Experience Notes
- Voice onboarding and non-onboarding modes preserve canonical boundaries; non-onboarding proposals require confirmation before application.
- Embeddings and caches are invalidated upon application to synchronize experiences across devices.

**Section sources**
- [voice-onboarding-traits-refresh-spec.md:1-72](file://docs/voice-onboarding-traits-refresh-spec.md#L1-L72)
- [trait_refresh_service.py:416-417](file://backend/app/services/trait_refresh_service.py#L416-L417)