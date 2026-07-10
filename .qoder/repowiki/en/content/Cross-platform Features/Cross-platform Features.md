# Cross-platform Features

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [PLAN.md](file://PLAN.md)
- [system-context-l2.md](file://docs/system-context-l2.md)
- [onboarding-demo.md](file://docs/onboarding-demo.md)
- [voice-onboarding-traits-refresh-spec.md](file://docs/voice-onboarding-traits-refresh-spec.md)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [trait_refresh_service.py](file://backend/app/services/trait_refresh_service.py)
- [onboard_chat_service.py](file://backend/app/services/onboard_chat_service.py)
- [scoring.py](file://backend/app/utils/scoring.py)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [conversation_extraction_service.py](file://backend/app/services/conversation_extraction_service.py)
- [user_modeling.py](file://backend/app/services/user_modeling.py)
- [chat_service.py](file://backend/app/services/chat_service.py)
- [companion_service.py](file://backend/app/services/companion_service.py)
- [decision_engine.py](file://backend/app/services/decision_engine.py)
- [heartbeat_service.py](file://backend/app/services/heartbeat_service.py)
- [verification_service.py](file://backend/app/services/verification_service.py)
- [ai.py](file://backend/app/api/ai.py)
- [chat.py](file://backend/app/api/chat.py)
- [companion.py](file://backend/app/api/companion.py)
- [decision.py](file://backend/app/api/decision.py)
- [match.py](file://backend/app/api/match.py)
- [memory.py](file://backend/app/api/memory.py)
- [user.py](file://backend/app/api/user.py)
- [verification.py](file://backend/app/api/verification.py)
- [voice.py](file://backend/app/api/voice.py)
- [trait_refresh.py](file://backend/app/api/trait_refresh.py)
- [heartbeat.py](file://backend/app/api/heartbeat.py)
- [conversation.py](file://backend/app/api/conversation.py)
- [Models.swift](file://ios/harmonix/harmonix/Models.swift)
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)
- [OnboardingView.swift](file://ios/harmonix/harmonix/OnboardingView.swift)
- [ai.ts](file://frontend/src/api/ai.ts)
- [chat.ts](file://frontend/src/api/chat.ts)
- [decision.ts](file://frontend/src/api/decision.ts)
- [match.ts](file://frontend/src/api/match.ts)
- [user.ts](file://frontend/src/api/user.ts)
- [client.ts](file://frontend/src/api/client.ts)
- [ai.ts](file://miniprogram/api/ai.ts)
- [chat.ts](file://miniprogram/api/chat.ts)
- [decision.ts](file://miniprogram/api/decision.ts)
- [match.ts](file://miniprogram/api/match.ts)
- [user.ts](file://miniprogram/api/user.ts)
- [client.ts](file://miniprogram/api/client.ts)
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
This document explains how Harmonix maintains cross-platform synchronization and shared business logic across web, iOS, and WeChat Mini Program. It focuses on the session broker service, relationship profile management, trait refresh mechanisms, and onboarding chat coordination. It also covers state synchronization strategies, conflict resolution, consistency guarantees, scoring algorithms, recommendation systems, and personalized user experiences that remain coherent across platforms.

## Project Structure
Harmonix organizes platform-specific frontends around a shared backend:
- Backend: FastAPI application under backend/app with API routes delegating to services.
- Frontend (Web): React + TypeScript under frontend/src with typed API clients.
- iOS: Swift/SwiftUI under ios/harmonix/harmonix.
- Mini Program: WeChat Mini Program under miniprogram with typed API clients mirroring backend endpoints.

```mermaid
graph TB
subgraph "Web Frontend"
FE_AI["frontend/src/api/ai.ts"]
FE_CHAT["frontend/src/api/chat.ts"]
FE_DECISION["frontend/src/api/decision.ts"]
FE_MATCH["frontend/src/api/match.ts"]
FE_USER["frontend/src/api/user.ts"]
FE_CLIENT["frontend/src/api/client.ts"]
end
subgraph "iOS"
IOS_MODELS["ios/harmonix/harmonix/Models.swift"]
IOS_VOICE["ios/harmonix/harmonix/VoiceChatView.swift"]
IOS_ONBOARD["ios/harmonix/harmonix/OnboardingView.swift"]
end
subgraph "Mini Program"
MP_AI["miniprogram/api/ai.ts"]
MP_CHAT["miniprogram/api/chat.ts"]
MP_DECISION["miniprogram/api/decision.ts"]
MP_MATCH["miniprogram/api/match.ts"]
MP_USER["miniprogram/api/user.ts"]
MP_CLIENT["miniprogram/api/client.ts"]
end
subgraph "Backend"
API_AI["backend/app/api/ai.py"]
API_CHAT["backend/app/api/chat.py"]
API_COMPANION["backend/app/api/companion.py"]
API_DECISION["backend/app/api/decision.py"]
API_MATCH["backend/app/api/match.py"]
API_MEM["backend/app/api/memory.py"]
API_USER["backend/app/api/user.py"]
API_VERIFICATION["backend/app/api/verification.py"]
API_VOICE["backend/app/api/voice.py"]
API_CONVERSATION["backend/app/api/conversation.py"]
SVC_SESSION_BROKER["backend/app/services/provider_session_broker.py"]
SVC_REL_PROFILE["backend/app/services/relationship_profile_service.py"]
SVC_TRAIT_REFRESH["backend/app/services/trait_refresh_service.py"]
SVC_ONBOARD["backend/app/services/onboard_chat_service.py"]
SVC_MATCH["backend/app/services/match_engine.py"]
SVC_SCORING["backend/app/utils/scoring.py"]
SVC_CONV["backend/app/services/conversation_service.py"]
SVC_CONV_EXTRACT["backend/app/services/conversation_extraction_service.py"]
SVC_USER_MODELING["backend/app/services/user_modeling.py"]
SVC_CHAT["backend/app/services/chat_service.py"]
SVC_COMPANION["backend/app/services/companion_service.py"]
SVC_DECISION["backend/app/services/decision_engine.py"]
SVC_HEARTBEAT["backend/app/services/heartbeat_service.py"]
SVC_VERIFICATION["backend/app/services/verification_service.py"]
end
FE_AI --> API_AI
FE_CHAT --> API_CHAT
FE_DECISION --> API_DECISION
FE_MATCH --> API_MATCH
FE_USER --> API_USER
FE_CLIENT --> API_AI
FE_CLIENT --> API_CHAT
FE_CLIENT --> API_COMPANION
FE_CLIENT --> API_DECISION
FE_CLIENT --> API_MATCH
FE_CLIENT --> API_MEM
FE_CLIENT --> API_USER
FE_CLIENT --> API_VERIFICATION
FE_CLIENT --> API_VOICE
FE_CLIENT --> API_CONVERSATION
IOS_MODELS --> API_VOICE
IOS_VOICE --> API_VOICE
IOS_ONBOARD --> API_USER
IOS_MODELS --> API_CONVERSATION
MP_AI --> API_AI
MP_CHAT --> API_CHAT
MP_DECISION --> API_DECISION
MP_MATCH --> API_MATCH
MP_USER --> API_USER
MP_CLIENT --> API_AI
MP_CLIENT --> API_CHAT
MP_CLIENT --> API_COMPANION
MP_CLIENT --> API_DECISION
MP_CLIENT --> API_MATCH
MP_CLIENT --> API_MEM
MP_CLIENT --> API_USER
MP_CLIENT --> API_VERIFICATION
MP_CLIENT --> API_VOICE
MP_CLIENT --> API_CONVERSATION
```

**Diagram sources**
- [client.ts:1-200](file://frontend/src/api/client.ts#L1-L200)
- [ai.ts:1-200](file://frontend/src/api/ai.ts#L1-L200)
- [chat.ts:1-200](file://frontend/src/api/chat.ts#L1-L200)
- [decision.ts:1-200](file://frontend/src/api/decision.ts#L1-L200)
- [match.ts:1-200](file://frontend/src/api/match.ts#L1-L200)
- [user.ts:1-200](file://frontend/src/api/user.ts#L1-L200)
- [Models.swift:200-370](file://ios/harmonix/harmonix/Models.swift#L200-L370)
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)
- [OnboardingView.swift](file://ios/harmonix/harmonix/OnboardingView.swift)
- [client.ts:1-200](file://miniprogram/api/client.ts#L1-L200)
- [ai.ts:1-200](file://miniprogram/api/ai.ts#L1-L200)
- [chat.ts:1-200](file://miniprogram/api/chat.ts#L1-L200)
- [decision.ts:1-200](file://miniprogram/api/decision.ts#L1-L200)
- [match.ts:1-200](file://miniprogram/api/match.ts#L1-L200)
- [user.ts:1-200](file://miniprogram/api/user.ts#L1-L200)
- [ai.py](file://backend/app/api/ai.py)
- [chat.py](file://backend/app/api/chat.py)
- [companion.py](file://backend/app/api/companion.py)
- [decision.py](file://backend/app/api/decision.py)
- [match.py](file://backend/app/api/match.py)
- [memory.py](file://backend/app/api/memory.py)
- [user.py](file://backend/app/api/user.py)
- [verification.py](file://backend/app/api/verification.py)
- [voice.py](file://backend/app/api/voice.py)
- [conversation.py](file://backend/app/api/conversation.py)
- [provider_session_broker.py:1-120](file://backend/app/services/provider_session_broker.py#L1-L120)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [trait_refresh_service.py](file://backend/app/services/trait_refresh_service.py)
- [onboard_chat_service.py](file://backend/app/services/onboard_chat_service.py)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [scoring.py](file://backend/app/utils/scoring.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [conversation_extraction_service.py](file://backend/app/services/conversation_extraction_service.py)
- [user_modeling.py](file://backend/app/services/user_modeling.py)
- [chat_service.py](file://backend/app/services/chat_service.py)
- [companion_service.py](file://backend/app/services/companion_service.py)
- [decision_engine.py](file://backend/app/services/decision_engine.py)
- [heartbeat_service.py](file://backend/app/services/heartbeat_service.py)
- [verification_service.py](file://backend/app/services/verification_service.py)

**Section sources**
- [README.md:1-120](file://README.md#L1-L120)
- [PLAN.md:1-120](file://PLAN.md#L1-L120)

## Core Components
- Shared backend services encapsulate business logic and maintain cross-platform consistency.
- Typed API clients on web and mini program mirror backend endpoints for unified data contracts.
- iOS integrates via native models and views that align with backend schemas and streaming protocols.
- Deterministic scoring and matching ensure identical outcomes across platforms.
- Conversation and session services manage stateful chat sessions with sequence counters and metadata.

**Section sources**
- [system-context-l2.md:38-61](file://docs/system-context-l2.md#L38-L61)
- [README.md:79-120](file://README.md#L79-L120)

## Architecture Overview
Harmonix enforces a strict separation of concerns:
- Thin API handlers delegate to services.
- Services encapsulate domain logic and interact with data stores and external providers.
- Frontends consume typed APIs and render platform-appropriate UIs while preserving shared semantics.

```mermaid
graph TB
subgraph "API Layer"
A1["ai.py"]
A2["chat.py"]
A3["companion.py"]
A4["decision.py"]
A5["match.py"]
A6["memory.py"]
A7["user.py"]
A8["verification.py"]
A9["voice.py"]
A10["conversation.py"]
end
subgraph "Services"
S1["provider_session_broker.py"]
S2["relationship_profile_service.py"]
S3["trait_refresh_service.py"]
S4["onboard_chat_service.py"]
S5["match_engine.py"]
S6["scoring.py"]
S7["conversation_service.py"]
S8["conversation_extraction_service.py"]
S9["user_modeling.py"]
S10["chat_service.py"]
S11["companion_service.py"]
S12["decision_engine.py"]
S13["heartbeat_service.py"]
S14["verification_service.py"]
end
subgraph "Data"
D1["PostgreSQL"]
D2["Redis"]
D3["MinIO"]
end
A1 --> S10
A2 --> S10
A3 --> S11
A4 --> S12
A5 --> S5
A6 --> S7
A7 --> S9
A8 --> S14
A9 --> S1
A10 --> S7
S1 --> D2
S5 --> D1
S5 --> D2
S7 --> D1
S9 --> D2
S10 --> D1
S11 --> D1
S12 --> D1
S13 --> D1
S14 --> D3
```

**Diagram sources**
- [ai.py](file://backend/app/api/ai.py)
- [chat.py](file://backend/app/api/chat.py)
- [companion.py](file://backend/app/api/companion.py)
- [decision.py](file://backend/app/api/decision.py)
- [match.py](file://backend/app/api/match.py)
- [memory.py](file://backend/app/api/memory.py)
- [user.py](file://backend/app/api/user.py)
- [verification.py](file://backend/app/api/verification.py)
- [voice.py](file://backend/app/api/voice.py)
- [conversation.py](file://backend/app/api/conversation.py)
- [provider_session_broker.py:1-120](file://backend/app/services/provider_session_broker.py#L1-L120)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [trait_refresh_service.py](file://backend/app/services/trait_refresh_service.py)
- [onboard_chat_service.py](file://backend/app/services/onboard_chat_service.py)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [scoring.py](file://backend/app/utils/scoring.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [conversation_extraction_service.py](file://backend/app/services/conversation_extraction_service.py)
- [user_modeling.py](file://backend/app/services/user_modeling.py)
- [chat_service.py](file://backend/app/services/chat_service.py)
- [companion_service.py](file://backend/app/services/companion_service.py)
- [decision_engine.py](file://backend/app/services/decision_engine.py)
- [heartbeat_service.py](file://backend/app/services/heartbeat_service.py)
- [verification_service.py](file://backend/app/services/verification_service.py)

## Detailed Component Analysis

### Session Broker Service
The session broker provisions provider-specific connection metadata for real-time audio sessions without owning conversation state. It centralizes provider bootstrapping and token management, enabling clients to connect directly to providers while maintaining backend control over session lifecycle and security.

```mermaid
classDiagram
class ProviderSessionBroker {
+issue_session(user_id : int, mode : str, provider : str, match_id : int?) ProviderSession
}
class ProviderSession {
+provider : str
+connection_mode : str
+ws_url : str?
+ws_uri : str?
+api_key : str?
+app_id : str?
+app_key : str?
+access_token : str?
+resource_id : str?
+session_token : str?
+expires_at : datetime?
+provider_session_id : str?
+start_engine_payload : dict?
}
ProviderSessionBroker --> ProviderSession : "returns"
```

**Diagram sources**
- [provider_session_broker.py:1-120](file://backend/app/services/provider_session_broker.py#L1-L120)

**Section sources**
- [provider_session_broker.py:1-120](file://backend/app/services/provider_session_broker.py#L1-L120)
- [voice.py](file://backend/app/api/voice.py)

### Relationship Profile Management
Relationship profiles capture structured onboarding and profile data for iOS presentation and review. The service ensures consistent archival and retrieval of user relationship-related information across platforms.

```mermaid
flowchart TD
Start(["Profile Request"]) --> Load["Load user relationship profile"]
Load --> Exists{"Exists?"}
Exists --> |Yes| Serialize["Serialize profile data"]
Exists --> |No| Create["Create new profile record"]
Create --> Serialize
Serialize --> Return["Return profile response"]
Return --> End(["Done"])
```

**Diagram sources**
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)

**Section sources**
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [system-context-l2.md:38-61](file://docs/system-context-l2.md#L38-L61)

### Trait Refresh Mechanisms
Trait refresh proposes updates to existing traits during non-onboarding conversations without automatically overwriting formal traits. It preserves product boundaries by keeping onboarding guidance deterministic and backend-orchestrated.

```mermaid
flowchart TD
Enter(["Incoming Turn"]) --> Extract["Extract candidate traits from conversation"]
Extract --> Evaluate["Evaluate candidate against thresholds"]
Evaluate --> HasCandidates{"Candidates found?"}
HasCandidates --> |No| Continue["Continue normal flow"]
HasCandidates --> |Yes| Propose["Propose refresh candidates to user"]
Propose --> Confirm{"User confirms?"}
Confirm --> |No| Continue
Confirm --> |Yes| Persist["Persist updated traits atomically"]
Persist --> Continue
Continue --> Exit(["End"])
```

**Diagram sources**
- [trait_refresh_service.py](file://backend/app/services/trait_refresh_service.py)
- [voice-onboarding-traits-refresh-spec.md:1-45](file://docs/voice-onboarding-traits-refresh-spec.md#L1-L45)

**Section sources**
- [trait_refresh_service.py](file://backend/app/services/trait_refresh_service.py)
- [voice-onboarding-traits-refresh-spec.md:1-45](file://docs/voice-onboarding-traits-refresh-spec.md#L1-L45)

### Onboarding Chat Coordination
Onboarding chat orchestrates structured conversation phases, steers topics, and triggers extraction upon completion. It streams deltas, emits metadata, and coordinates with Redis-backed session storage.

```mermaid
sequenceDiagram
participant FE as "Frontend"
participant API as "Backend API"
participant SVC as "Onboard Chat Service"
participant EX as "Conversation Extraction Service"
FE->>API : "GET /user/onboard-session"
API->>SVC : "Load session context"
SVC-->>API : "{ session_id, opening_message, covered_topics, ... }"
API-->>FE : "Session metadata"
loop Streaming Turns
FE->>API : "POST /user/onboard-chat { message, session_id }"
API->>SVC : "Append turn and evaluate phase"
SVC-->>API : "SSE delta + meta"
API-->>FE : "Streamed updates"
end
FE->>API : "POST /user/onboard { chat_history }"
API->>EX : "Trigger extraction"
EX-->>API : "Updated traits"
API-->>FE : "Extraction result"
```

**Diagram sources**
- [onboard_chat_service.py](file://backend/app/services/onboard_chat_service.py)
- [conversation_extraction_service.py](file://backend/app/services/conversation_extraction_service.py)
- [onboarding-demo.md:29-53](file://docs/onboarding-demo.md#L29-L53)

**Section sources**
- [onboard_chat_service.py](file://backend/app/services/onboard_chat_service.py)
- [conversation_extraction_service.py](file://backend/app/services/conversation_extraction_service.py)
- [onboarding-demo.md:29-53](file://docs/onboarding-demo.md#L29-L53)

### State Synchronization Strategies
Harmonix synchronizes state across platforms through:
- Deterministic backend services that compute outcomes consistently.
- Sequence-based conversation state with counters and timestamps.
- Metadata-driven session lifecycle (mode, status, finalizedAt).
- Caching layers (Redis) for traits, embeddings, and matches to reduce divergence.

```mermaid
flowchart TD
A["Client Action"] --> B["API Handler"]
B --> C["Service Logic"]
C --> D["DB/Cache Write"]
D --> E["Consistency Checks"]
E --> F{"Race/Conflict?"}
F --> |Yes| G["Resolve via sequence/status/idempotency"]
F --> |No| H["Return Result"]
G --> H
```

**Diagram sources**
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [conversation.py](file://backend/app/api/conversation.py)
- [system-context-l2.md:38-61](file://docs/system-context-l2.md#L38-L61)

**Section sources**
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [conversation.py](file://backend/app/api/conversation.py)
- [system-context-l2.md:38-61](file://docs/system-context-l2.md#L38-L61)

### Conflict Resolution and Consistency Guarantees
- Idempotent operations on sessions and turns prevent duplicate writes.
- Status transitions enforce ordered progression (e.g., heartbeat eligibility rules).
- Sequence counters ensure turn ordering and detect gaps.
- Metadata fields (mode, matchId, finalizedAt) provide context for reconciliation.

```mermaid
stateDiagram-v2
[*] --> Active
Active --> Finalized : "finalize"
Active --> Deleted : "delete"
Finalized --> Archived : "archive"
Deleted --> RiskAssessment : "check risks"
RiskAssessment --> Deleted : "no risk"
RiskAssessment --> Warning : "risk detected"
```

**Diagram sources**
- [conversation.py](file://backend/app/api/conversation.py)
- [Models.swift:349-363](file://ios/harmonix/harmonix/Models.swift#L349-L363)

**Section sources**
- [conversation.py](file://backend/app/api/conversation.py)
- [Models.swift:349-363](file://ios/harmonix/harmonix/Models.swift#L349-L363)

### Scoring Algorithms and Recommendations
Scoring is deterministic and configured via weights. The match engine performs vector recall and applies fixed scoring logic, returning a breakdown for auditability. Recommendations are derived from top-ranked matches and contextual signals.

```mermaid
flowchart TD
U["User Embedding"] --> R["Vector Recall (top-K)"]
R --> S["Deterministic Scoring"]
S --> B["Score Breakdown"]
B --> O["Ordered Results"]
O --> M["Match Recommendations"]
```

**Diagram sources**
- [match_engine.py](file://backend/app/services/match_engine.py)
- [scoring.py](file://backend/app/utils/scoring.py)
- [README.md:79-120](file://README.md#L79-L120)

**Section sources**
- [match_engine.py](file://backend/app/services/match_engine.py)
- [scoring.py](file://backend/app/utils/scoring.py)
- [README.md:79-120](file://README.md#L79-L120)

### Personalized User Experiences Across Platforms
- Web, iOS, and Mini Program share the same typed API contracts and models.
- iOS uses native models aligned with backend schemas for voice and conversation sessions.
- Mini Program mirrors web API clients with platform-specific UI components.
- Backend services ensure identical logic and outcomes regardless of client.

```mermaid
graph LR
WEB["Web Frontend"] -- "Typed API Calls" --> BE["Backend Services"]
IOS["iOS App"] -- "Native Models" --> BE
MINIP["Mini Program"] -- "Typed API Calls" --> BE
BE -- "Deterministic Logic" --> OUT["Consistent UX"]
```

**Diagram sources**
- [client.ts:1-200](file://frontend/src/api/client.ts#L1-L200)
- [Models.swift:200-370](file://ios/harmonix/harmonix/Models.swift#L200-L370)
- [client.ts:1-200](file://miniprogram/api/client.ts#L1-L200)

**Section sources**
- [client.ts:1-200](file://frontend/src/api/client.ts#L1-L200)
- [Models.swift:200-370](file://ios/harmonix/harmonix/Models.swift#L200-L370)
- [client.ts:1-200](file://miniprogram/api/client.ts#L1-L200)

## Dependency Analysis
The backend exhibits strong cohesion within services and thin API handlers. Coupling is minimized by:
- Clear separation between API handlers and services.
- Centralized provider session provisioning.
- Shared data models and schemas across platforms.

```mermaid
graph TB
API["API Handlers"] --> SVC["Services"]
SVC --> DB["PostgreSQL"]
SVC --> REDIS["Redis"]
SVC --> EXT["External Providers"]
```

**Diagram sources**
- [ai.py](file://backend/app/api/ai.py)
- [match.py](file://backend/app/api/match.py)
- [user.py](file://backend/app/api/user.py)
- [provider_session_broker.py:1-120](file://backend/app/services/provider_session_broker.py#L1-L120)

**Section sources**
- [ai.py](file://backend/app/api/ai.py)
- [match.py](file://backend/app/api/match.py)
- [user.py](file://backend/app/api/user.py)
- [provider_session_broker.py:1-120](file://backend/app/services/provider_session_broker.py#L1-L120)

## Performance Considerations
- Deterministic matching avoids LLM latency in the hot path; LLM is reserved for explanations and suggestions.
- Caching (traits, embeddings, matches) reduces repeated computation.
- Vector search uses efficient indices to keep recall fast.
- Streaming APIs minimize round-trips for real-time experiences.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common areas to inspect:
- Session creation and turn appending for sequence and status correctness.
- Onboarding chat phases and metadata emission.
- Trait refresh candidate evaluation and persistence.
- Heartbeat eligibility and idempotent transitions.
- Verification uploads and storage integration.

**Section sources**
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [onboard_chat_service.py](file://backend/app/services/onboard_chat_service.py)
- [trait_refresh_service.py](file://backend/app/services/trait_refresh_service.py)
- [decision_engine.py](file://backend/app/services/decision_engine.py)
- [verification_service.py](file://backend/app/services/verification_service.py)

## Conclusion
Harmonix achieves robust cross-platform synchronization by centralizing business logic in backend services, enforcing deterministic scoring and matching, and maintaining shared data contracts across web, iOS, and Mini Program. Session brokers, relationship profiles, trait refresh, and onboarding chat are orchestrated through consistent APIs and models, ensuring predictable user experiences and strong consistency guarantees.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices
- End-to-end system flow and product principles are documented in the repository’s primary documents.

**Section sources**
- [README.md:1-120](file://README.md#L1-L120)
- [PLAN.md:1-120](file://PLAN.md#L1-L120)