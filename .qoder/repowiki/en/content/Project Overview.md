# Project Overview

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [PLAN.md](file://PLAN.md)
- [AGENTS.md](file://AGENTS.md)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/services/user_modeling.py](file://backend/app/services/user_modeling.py)
- [backend/app/services/decision_engine.py](file://backend/app/services/decision_engine.py)
- [frontend/src/App.tsx](file://frontend/src/App.tsx)
- [ios/README.md](file://ios/README.md)
- [miniprogram/app.ts](file://miniprogram/app.ts)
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
Harmonix is an AI-native conversational application focused on intelligent matchmaking and relationship coaching. Its mission is to build a clear, explainable, and demonstrable pipeline around “serious relationships,” grounded in structured user modeling, deterministic matching, and guided decision-making. The system separates LLM capabilities (trait extraction, explanations, and reply suggestions) from the hot path of matching and state transitions, ensuring performance, determinism, and auditability.

Target audience:
- End users seeking meaningful connections with transparent compatibility insights
- Relationship coaches and counselors who benefit from structured compatibility signals and growth prompts
- Product teams building trust, safety, and engagement in dating experiences
- Developers and contributors working on a multi-platform system spanning web, iOS, and WeChat Mini Program

Unique value proposition:
- Deterministic, explainable matching powered by structured traits and weighted scoring
- LLM augmentation only where appropriate (explanations, suggestions), not in core ranking or state changes
- Heartbeat exclusive mode to reduce choice overload and encourage intentional commitment
- Cross-platform parity with a unified backend and platform-specific frontends

Platform coverage:
- Web (React + TypeScript + Vite + Tailwind)
- iOS (native Swift with SwiftUI)
- WeChat Mini Program (WXML + wx.request)

## Project Structure
The repository is organized into three primary areas:
- backend: FastAPI application with modular services, database, and utilities
- frontend: React-based web app with routing, typed API clients, and state management
- ios: native iOS app with SwiftUI views and real-time voice features
- miniprogram: WeChat Mini Program with page stack, components, and API integration
- docs: system context, architecture specs, and operational runbooks

```mermaid
graph TB
subgraph "Backend"
MAIN["FastAPI app<br/>main.py"]
SERVICES["Services<br/>user_modeling.py<br/>decision_engine.py"]
DB["PostgreSQL + pgvector"]
CACHE["Redis"]
STORAGE["MinIO (S3-compatible)"]
end
subgraph "Frontend"
WEB["React SPA<br/>App.tsx"]
end
subgraph "iOS"
IOS["SwiftUI App"]
end
subgraph "Mini Program"
MP["WeChat Mini Program"]
end
WEB --> MAIN
IOS --> MAIN
MP --> MAIN
MAIN --> DB
MAIN --> CACHE
MAIN --> STORAGE
```

**Diagram sources**
- [backend/app/main.py:1-121](file://backend/app/main.py#L1-L121)
- [backend/app/services/user_modeling.py:1-290](file://backend/app/services/user_modeling.py#L1-L290)
- [backend/app/services/decision_engine.py:1-318](file://backend/app/services/decision_engine.py#L1-L318)
- [frontend/src/App.tsx:1-208](file://frontend/src/App.tsx#L1-L208)
- [ios/README.md:1-130](file://ios/README.md#L1-L130)
- [miniprogram/app.ts:1-75](file://miniprogram/app.ts#L1-L75)

**Section sources**
- [README.md:44-59](file://README.md#L44-L59)
- [PLAN.md:63-139](file://PLAN.md#L63-L139)

## Core Components
- User Modeling Service: extracts structured traits from onboarding chat history, normalizes and validates them, persists traits and embeddings, and advances onboarding stages.
- Match Engine: vector-based recall using pgvector and deterministic scoring; returns ranked matches with per-factor breakdowns.
- Decision Engine: rule-driven heartbeat eligibility and confirmation, with LLM-powered explanations cached for auditability.
- Chat Assistant: provides reply suggestions and streaming coaching without auto-sending.
- Verification Service: handles document uploads and manual review with admin controls.
- Frontend (Web): mobile-first React app with bottom tab bar, routing, and SSE streaming.
- iOS App: native SwiftUI implementation with real-time voice features and provider direct-connect.
- Mini Program: WeChat Mini Program with page stack, components, and login flow.

Key features:
- Onboarding with AI-guided self-reflection and structured trait extraction
- Deterministic matching with explainability (score breakdown)
- Heartbeat exclusive mode to focus efforts on high-confidence pairs
- Relationship coaching via suggestions and streaming advice
- Verification workflow for identity and document checks
- Cross-platform parity with a shared backend

**Section sources**
- [PLAN.md:15-60](file://PLAN.md#L15-L60)
- [PLAN.md:259-331](file://PLAN.md#L259-L331)
- [README.md:12-18](file://README.md#L12-L18)

## Architecture Overview
Harmonix follows a layered architecture:
- Presentation: Web (React), iOS (SwiftUI), Mini Program (WeChat)
- API Gateway: FastAPI application wiring routers and middleware
- Core Services: User Modeling, Match Engine, Decision Engine, Chat Assistant, Verification
- Data Layer: PostgreSQL with pgvector, Redis cache, MinIO storage

```mermaid
graph TB
UI_WEB["Web UI<br/>React App"]
UI_IOS["iOS App<br/>SwiftUI Views"]
UI_MP["Mini Program<br/>Page Stack"]
API["FastAPI API"]
AUTH["Auth Router"]
MATCH["Match Router"]
DECISION["Decision Router"]
CHAT["Chat Router"]
VERIFY["Verification Router"]
USER["User Router"]
AI["AI Router"]
COMPANION["Companion Router"]
MEMORY["Memory Router"]
VOICE["Voice Router"]
DB["PostgreSQL + pgvector"]
REDIS["Redis"]
MINIO["MinIO (S3-compatible)"]
UI_WEB --> API
UI_IOS --> API
UI_MP --> API
API --> AUTH
API --> MATCH
API --> DECISION
API --> CHAT
API --> VERIFY
API --> USER
API --> AI
API --> COMPANION
API --> MEMORY
API --> VOICE
AUTH --> DB
MATCH --> DB
DECISION --> DB
CHAT --> DB
VERIFY --> DB
USER --> DB
AI --> DB
COMPANION --> DB
MEMORY --> DB
VOICE --> DB
MATCH --> REDIS
USER --> REDIS
CHAT --> REDIS
DECISION --> REDIS
VERIFY --> MINIO
```

**Diagram sources**
- [backend/app/main.py:10-71](file://backend/app/main.py#L10-L71)
- [PLAN.md:15-35](file://PLAN.md#L15-L35)

## Detailed Component Analysis

### Conversational AI and Deterministic Matching
Harmonix separates LLM usage from hot-path decision logic:
- LLM is used for structured trait extraction, human-readable explanations, and reply suggestions
- Matching and scoring are deterministic, auditable, and fast
- Heartbeat eligibility and confirmation are rule-driven, not LLM-dependent

```mermaid
flowchart TD
Start(["Onboarding Chat"]) --> Extract["LLM extracts traits<br/>structured_output()"]
Extract --> Validate["Pydantic validation"]
Validate --> UpsertTraits["Upsert user_traits"]
UpsertTraits --> Embed["Generate embedding"]
Embed --> UpsertEmbed["Upsert user_embeddings"]
UpsertEmbed --> Invalidate["Invalidate caches:<br/>traits:{user_id}<br/>embedding:{user_id}<br/>matches:{user_id}"]
Invalidate --> Recall["Vector recall (ANN)<br/>pgvector cosine"]
Recall --> Score["Deterministic scoring<br/>weighted factors"]
Score --> Rank["Rank and return top-10"]
Rank --> Store["Persist matches with score_breakdown"]
Store --> Cache["Cache matches in Redis"]
Cache --> End(["Matches returned"])
```

**Diagram sources**
- [backend/app/services/user_modeling.py:71-127](file://backend/app/services/user_modeling.py#L71-L127)
- [PLAN.md:283-294](file://PLAN.md#L283-L294)

**Section sources**
- [PLAN.md:79-160](file://PLAN.md#L79-L160)
- [README.md:26-33](file://README.md#L26-L33)

### Heartbeat Decision Flow
Heartbeat is a core product differentiator that moves matched pairs into an exclusive focus mode upon mutual confirmation.

```mermaid
sequenceDiagram
participant Client as "Client App"
participant API as "Decision Router"
participant DB as "PostgreSQL"
participant LLM as "LLM Service"
participant Cache as "Redis"
Client->>API : GET /decision/{match_id}
API->>DB : Load match + users
API->>LLM : Optional explanation (cached)
LLM-->>API : Explanation JSON
API-->>Client : Eligibility + score_breakdown
Client->>API : POST /decision/{match_id}/heartbeat
API->>DB : SELECT ... FOR UPDATE (row lock)
API->>DB : Re-check eligibility (users active, status mutual, score > 0.8)
alt Both confirmed
API->>DB : Set status heartbeat<br/>Advance user onboarding_stage<br/>Close other matches
API->>Cache : Invalidate match caches
API-->>Client : Status heartbeat
else Single confirmation
API->>DB : Keep status mutual
API->>Cache : Invalidate match caches
API-->>Client : Status mutual
end
```

**Diagram sources**
- [backend/app/services/decision_engine.py:88-181](file://backend/app/services/decision_engine.py#L88-L181)
- [PLAN.md:308-317](file://PLAN.md#L308-L317)

**Section sources**
- [PLAN.md:137-154](file://PLAN.md#L137-L154)
- [backend/app/services/decision_engine.py:34-86](file://backend/app/services/decision_engine.py#L34-L86)

### Cross-Platform Frontend Orientation
- Web (React): Mobile-first UI with bottom tab bar, routing, and SSE streaming for coaching
- iOS: Native SwiftUI with real-time voice features and provider direct-connect
- Mini Program: WeChat Mini Program with page stack and login flow

```mermaid
graph LR
subgraph "Web"
WEB_APP["React App<br/>App.tsx"]
end
subgraph "iOS"
IOS_APP["SwiftUI App"]
end
subgraph "Mini Program"
MP_APP["Mini Program App"]
end
BACKEND["Backend API"]
WEB_APP --> BACKEND
IOS_APP --> BACKEND
MP_APP --> BACKEND
```

**Diagram sources**
- [frontend/src/App.tsx:100-110](file://frontend/src/App.tsx#L100-L110)
- [ios/README.md:1-130](file://ios/README.md#L1-L130)
- [miniprogram/app.ts:1-75](file://miniprogram/app.ts#L1-L75)

**Section sources**
- [PLAN.md:498-554](file://PLAN.md#L498-L554)
- [ios/README.md:16-26](file://ios/README.md#L16-L26)
- [miniprogram/app.ts:19-54](file://miniprogram/app.ts#L19-L54)

## Dependency Analysis
- Backend depends on FastAPI for routing, SQLAlchemy for ORM, PostgreSQL with pgvector for storage, Redis for caching, and MinIO for file storage
- Frontend depends on React Query for data fetching, SSE for streaming, and a typed API client
- iOS integrates native audio frameworks and WebSocket tasks for real-time voice
- Mini Program uses WeChat APIs for login and page navigation

```mermaid
graph TB
BACKEND["FastAPI Backend"]
DB["PostgreSQL + pgvector"]
CACHE["Redis"]
STORE["MinIO"]
FRONT["React Frontend"]
IOS["iOS App"]
MP["Mini Program"]
FRONT --> BACKEND
IOS --> BACKEND
MP --> BACKEND
BACKEND --> DB
BACKEND --> CACHE
BACKEND --> STORE
```

**Diagram sources**
- [backend/app/main.py:10-71](file://backend/app/main.py#L10-L71)
- [PLAN.md:46-60](file://PLAN.md#L46-L60)

**Section sources**
- [PLAN.md:46-60](file://PLAN.md#L46-L60)
- [README.md:35-43](file://README.md#L35-L43)

## Performance Considerations
- Deterministic matching avoids LLM latency during scoring; vector recall uses HNSW for sub-millisecond ANN
- Redis caches frequently accessed data (traits, embeddings, matches) with sensible TTLs
- SSE streaming reduces polling overhead for coaching outputs
- Mobile-first UI minimizes layout thrash and leverages platform-native rendering

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Health check: use the health endpoint to verify backend availability
- Demo smoke test: run the end-to-end smoke test to validate the full flow
- Local development: use the provided scripts to start Docker services, install dependencies, seed demo data, and launch backend/frontend
- Public access: use the ngrok option for iOS/Mini Program testing behind HTTPS tunnels
- Agent focus: current active client development is in the native iOS app; minimize changes to Mini Program unless explicitly requested

**Section sources**
- [README.md:281-291](file://README.md#L281-L291)
- [README.md:320-341](file://README.md#L320-L341)
- [README.md:249-256](file://README.md#L249-L256)
- [AGENTS.md:5-11](file://AGENTS.md#L5-L11)

## Conclusion
Harmonix delivers a focused, explainable, and deterministic approach to dating and relationship coaching. By reserving LLM for augmentation and keeping matching and decision logic deterministic, it achieves performance, auditability, and user trust. The cross-platform architecture ensures consistent UX across web, iOS, and Mini Program while enabling rapid iteration and safe experimentation.

[No sources needed since this section summarizes without analyzing specific files]