# Companion and Memory Services

<cite>
**Referenced Files in This Document**
- [companion.py](file://backend/app/api/companion.py)
- [companion_service.py](file://backend/app/services/companion_service.py)
- [memory.py](file://backend/app/api/memory.py)
- [memory_service.py](file://backend/app/services/memory_service.py)
- [voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [trait_refresh.py](file://backend/app/api/trait_refresh.py)
- [trait_refresh_service.py](file://backend/app/services/trait_refresh_service.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [conversation.py](file://backend/app/models/conversation.py)
- [chat.py](file://backend/app/models/chat.py)
- [conversation_extraction_service.py](file://backend/app/services/conversation_extraction_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [chat_service.py](file://backend/app/services/chat_service.py)
- [scoring.py](file://backend/app/utils/scoring.py)
- [embedding.py](file://backend/app/utils/embedding.py)
- [redis.py](file://backend/app/db/redis.py)
- [schema.sql](file://backend/app/db/schema.sql)
- [test_companion_service.py](file://backend/tests/test_companion_service.py)
- [test_trait_refresh_api.py](file://backend/tests/test_trait_refresh_api.py)
- [test_relationship_profile_api.py](file://backend/tests/test_relationship_profile_api.py)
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
This document describes the companion and memory services that power personality trait management, relationship coaching, memory persistence, and companion AI interactions. It explains how traits are refreshed, how relationship profiles are maintained, and how memories are consolidated and stored. It also covers integration with chat services, memory storage backends, and personality scoring systems, along with practical examples of companion interactions, memory operations, and relationship coaching workflows.

## Project Structure
The backend is organized around API endpoints and service layers:
- API layer: request handlers for companion, memory, trait refresh, and relationship profile operations
- Service layer: domain logic for companion AI behavior, memory consolidation, trait refresh, and relationship modeling
- Models: data structures for conversations, chats, and events
- Utilities: scoring and embeddings for personality and memory processing
- Database: schema and Redis-backed caching/storage

```mermaid
graph TB
subgraph "API Layer"
A1["companion.py"]
A2["memory.py"]
A3["trait_refresh.py"]
end
subgraph "Services"
S1["companion_service.py"]
S2["memory_service.py"]
S3["voice_memory_service.py"]
S4["trait_refresh_service.py"]
S5["relationship_profile_service.py"]
S6["conversation_service.py"]
S7["chat_service.py"]
S8["conversation_extraction_service.py"]
end
subgraph "Models"
M1["conversation.py"]
M2["chat.py"]
end
subgraph "Utilities"
U1["scoring.py"]
U2["embedding.py"]
end
subgraph "Storage"
D1["schema.sql"]
D2["redis.py"]
end
A1 --> S1
A2 --> S2
A3 --> S4
S1 --> S6
S1 --> S7
S1 --> S8
S2 --> S8
S2 --> U2
S4 --> U1
S5 --> U1
S6 --> M1
S7 --> M2
S8 --> M1
S2 --> D1
S2 --> D2
S5 --> D1
S5 --> D2
```

**Diagram sources**
- [companion.py](file://backend/app/api/companion.py)
- [memory.py](file://backend/app/api/memory.py)
- [trait_refresh.py](file://backend/app/api/trait_refresh.py)
- [companion_service.py](file://backend/app/services/companion_service.py)
- [memory_service.py](file://backend/app/services/memory_service.py)
- [voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [trait_refresh_service.py](file://backend/app/services/trait_refresh_service.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [conversation.py](file://backend/app/models/conversation.py)
- [chat.py](file://backend/app/models/chat.py)
- [conversation_extraction_service.py](file://backend/app/services/conversation_extraction_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [chat_service.py](file://backend/app/services/chat_service.py)
- [scoring.py](file://backend/app/utils/scoring.py)
- [embedding.py](file://backend/app/utils/embedding.py)
- [schema.sql](file://backend/app/db/schema.sql)
- [redis.py](file://backend/app/db/redis.py)

**Section sources**
- [companion.py](file://backend/app/api/companion.py)
- [memory.py](file://backend/app/api/memory.py)
- [trait_refresh.py](file://backend/app/api/trait_refresh.py)
- [companion_service.py](file://backend/app/services/companion_service.py)
- [memory_service.py](file://backend/app/services/memory_service.py)
- [voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [trait_refresh_service.py](file://backend/app/services/trait_refresh_service.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [conversation.py](file://backend/app/models/conversation.py)
- [chat.py](file://backend/app/models/chat.py)
- [conversation_extraction_service.py](file://backend/app/services/conversation_extraction_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [chat_service.py](file://backend/app/services/chat_service.py)
- [scoring.py](file://backend/app/utils/scoring.py)
- [embedding.py](file://backend/app/utils/embedding.py)
- [schema.sql](file://backend/app/db/schema.sql)
- [redis.py](file://backend/app/db/redis.py)

## Core Components
- Companion Service: orchestrates companion AI behavior, integrates with conversation and chat services, and coordinates personality trait refresh and relationship coaching.
- Memory Service: consolidates conversation content into structured memories, applies embeddings, and persists them to storage with Redis caching.
- Trait Refresh Service: recalibrates personality traits based on recent interactions and conversation extraction.
- Relationship Profile Service: maintains and updates relationship metrics and progress indicators.
- Conversation and Chat Services: manage conversation history and real-time chat orchestration.
- Utilities: scoring utilities for personality trait aggregation and embedding utilities for semantic memory representation.

**Section sources**
- [companion_service.py](file://backend/app/services/companion_service.py)
- [memory_service.py](file://backend/app/services/memory_service.py)
- [trait_refresh_service.py](file://backend/app/services/trait_refresh_service.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [chat_service.py](file://backend/app/services/chat_service.py)
- [conversation_extraction_service.py](file://backend/app/services/conversation_extraction_service.py)
- [scoring.py](file://backend/app/utils/scoring.py)
- [embedding.py](file://backend/app/utils/embedding.py)

## Architecture Overview
The system follows a layered architecture:
- API endpoints accept requests and delegate to service layer
- Services coordinate domain logic, integrate with models, and interact with storage
- Storage includes SQL schema and Redis cache for fast retrieval
- Utilities support personality scoring and semantic embeddings

```mermaid
graph TB
Client["Client Apps<br/>Web/Mobile/iOS"] --> API["FastAPI Endpoints"]
API --> CompanionSvc["Companion Service"]
API --> MemorySvc["Memory Service"]
API --> TraitRefreshSvc["Trait Refresh Service"]
API --> RelProfileSvc["Relationship Profile Service"]
CompanionSvc --> ConvSvc["Conversation Service"]
CompanionSvc --> ChatSvc["Chat Service"]
CompanionSvc --> ConvExtSvc["Conversation Extraction Service"]
MemorySvc --> Embed["Embedding Utils"]
MemorySvc --> Schema["SQL Schema"]
MemorySvc --> Redis["Redis Cache"]
TraitRefreshSvc --> Score["Scoring Utils"]
RelProfileSvc --> Score
ConvSvc --> ConvModel["Conversation Model"]
ChatSvc --> ChatModel["Chat Model"]
```

**Diagram sources**
- [companion.py](file://backend/app/api/companion.py)
- [memory.py](file://backend/app/api/memory.py)
- [trait_refresh.py](file://backend/app/api/trait_refresh.py)
- [companion_service.py](file://backend/app/services/companion_service.py)
- [memory_service.py](file://backend/app/services/memory_service.py)
- [trait_refresh_service.py](file://backend/app/services/trait_refresh_service.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [chat_service.py](file://backend/app/services/chat_service.py)
- [conversation_extraction_service.py](file://backend/app/services/conversation_extraction_service.py)
- [conversation.py](file://backend/app/models/conversation.py)
- [chat.py](file://backend/app/models/chat.py)
- [embedding.py](file://backend/app/utils/embedding.py)
- [scoring.py](file://backend/app/utils/scoring.py)
- [schema.sql](file://backend/app/db/schema.sql)
- [redis.py](file://backend/app/db/redis.py)

## Detailed Component Analysis

### Companion Service
The companion service is the central coordinator for AI interactions, integrating conversation, chat, and extraction services. It manages personality-driven responses and relationship coaching behaviors.

```mermaid
classDiagram
class CompanionService {
+interact(userId, input) InteractionResult
+coachRelationship(userId, feedback) CoachingResult
+refreshTraits(userId) TraitRefreshResult
}
class ConversationService {
+createConversation(userId) ConversationId
+appendMessage(conversationId, role, content) void
+getHistory(conversationId) Messages
}
class ChatService {
+streamChat(userId, input) Stream
+sendImmediate(userId, input) Message
}
class ConversationExtractionService {
+extractInsights(conversationId) ExtractionResult
}
CompanionService --> ConversationService : "orchestrates"
CompanionService --> ChatService : "streams/coaches"
CompanionService --> ConversationExtractionService : "insights"
```

**Diagram sources**
- [companion_service.py](file://backend/app/services/companion_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [chat_service.py](file://backend/app/services/chat_service.py)
- [conversation_extraction_service.py](file://backend/app/services/conversation_extraction_service.py)

**Section sources**
- [companion_service.py](file://backend/app/services/companion_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [chat_service.py](file://backend/app/services/chat_service.py)
- [conversation_extraction_service.py](file://backend/app/services/conversation_extraction_service.py)

### Memory Service
The memory service consolidates conversation content into structured memories, computes embeddings, and persists them to storage while leveraging Redis for caching.

```mermaid
flowchart TD
Start(["Consolidate Memories"]) --> LoadConv["Load Conversation Content"]
LoadConv --> Extract["Extract Key Insights"]
Extract --> Embed["Compute Embeddings"]
Embed --> Persist["Persist to Storage"]
Persist --> Cache["Cache in Redis"]
Cache --> Done(["Memories Consolidated"])
```

**Diagram sources**
- [memory_service.py](file://backend/app/services/memory_service.py)
- [embedding.py](file://backend/app/utils/embedding.py)
- [schema.sql](file://backend/app/db/schema.sql)
- [redis.py](file://backend/app/db/redis.py)

**Section sources**
- [memory_service.py](file://backend/app/services/memory_service.py)
- [voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [embedding.py](file://backend/app/utils/embedding.py)
- [schema.sql](file://backend/app/db/schema.sql)
- [redis.py](file://backend/app/db/redis.py)

### Trait Refresh Service
The trait refresh service recalibrates personality traits based on recent interactions and extracted insights, using scoring utilities to aggregate scores.

```mermaid
sequenceDiagram
participant API as "TraitRefresh API"
participant Svc as "TraitRefreshService"
participant Ext as "ConversationExtractionService"
participant Score as "Scoring Utils"
API->>Svc : POST /trait_refresh
Svc->>Ext : extractInsights(conversationId)
Ext-->>Svc : ExtractionResult
Svc->>Score : aggregateTraitScores(extractions)
Score-->>Svc : UpdatedTraitScores
Svc-->>API : TraitRefreshResult
```

**Diagram sources**
- [trait_refresh.py](file://backend/app/api/trait_refresh.py)
- [trait_refresh_service.py](file://backend/app/services/trait_refresh_service.py)
- [conversation_extraction_service.py](file://backend/app/services/conversation_extraction_service.py)
- [scoring.py](file://backend/app/utils/scoring.py)

**Section sources**
- [trait_refresh.py](file://backend/app/api/trait_refresh.py)
- [trait_refresh_service.py](file://backend/app/services/trait_refresh_service.py)
- [scoring.py](file://backend/app/utils/scoring.py)

### Relationship Profile Service
The relationship profile service maintains relationship metrics and progress, integrating with personality scoring and memory consolidation to track growth and coaching outcomes.

```mermaid
classDiagram
class RelationshipProfileService {
+getProfile(userId) Profile
+updateProgress(userId, metric, value) void
+calculateGrowth(userId) GrowthMetrics
}
RelationshipProfileService --> ScoringUtils["Scoring Utils"]
RelationshipProfileService --> MemorySvc["Memory Service"]
```

**Diagram sources**
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [scoring.py](file://backend/app/utils/scoring.py)
- [memory_service.py](file://backend/app/services/memory_service.py)

**Section sources**
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [scoring.py](file://backend/app/utils/scoring.py)
- [memory_service.py](file://backend/app/services/memory_service.py)

### Conversation and Chat Services
These services manage conversation history and real-time chat orchestration, feeding into the companion service for contextual AI responses.

```mermaid
sequenceDiagram
participant Client as "Client"
participant ChatSvc as "ChatService"
participant ConvSvc as "ConversationService"
participant CompSvc as "CompanionService"
Client->>ChatSvc : Send message
ChatSvc->>ConvSvc : Append message to conversation
ChatSvc-->>Client : Stream response
Client->>CompSvc : Coach relationship
CompSvc->>ConvSvc : Retrieve history
CompSvc-->>Client : Coaching feedback
```

**Diagram sources**
- [chat_service.py](file://backend/app/services/chat_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [companion_service.py](file://backend/app/services/companion_service.py)
- [conversation.py](file://backend/app/models/conversation.py)
- [chat.py](file://backend/app/models/chat.py)

**Section sources**
- [chat_service.py](file://backend/app/services/chat_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [conversation.py](file://backend/app/models/conversation.py)
- [chat.py](file://backend/app/models/chat.py)

## Dependency Analysis
The services depend on models, utilities, and storage. Cohesion is strong within each service, with clear boundaries between concerns. Coupling is primarily through shared utilities and models.

```mermaid
graph LR
Companion["CompanionService"] --> ConvSvc["ConversationService"]
Companion --> ChatSvc["ChatService"]
Companion --> ConvExt["ConversationExtractionService"]
Memory["MemoryService"] --> Embed["Embedding Utils"]
Memory --> Schema["Schema"]
Memory --> Redis["Redis"]
Trait["TraitRefreshService"] --> Score["Scoring Utils"]
Rel["RelationshipProfileService"] --> Score
Rel --> Memory
```

**Diagram sources**
- [companion_service.py](file://backend/app/services/companion_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [chat_service.py](file://backend/app/services/chat_service.py)
- [conversation_extraction_service.py](file://backend/app/services/conversation_extraction_service.py)
- [memory_service.py](file://backend/app/services/memory_service.py)
- [trait_refresh_service.py](file://backend/app/services/trait_refresh_service.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [embedding.py](file://backend/app/utils/embedding.py)
- [scoring.py](file://backend/app/utils/scoring.py)
- [schema.sql](file://backend/app/db/schema.sql)
- [redis.py](file://backend/app/db/redis.py)

**Section sources**
- [companion_service.py](file://backend/app/services/companion_service.py)
- [memory_service.py](file://backend/app/services/memory_service.py)
- [trait_refresh_service.py](file://backend/app/services/trait_refresh_service.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [embedding.py](file://backend/app/utils/embedding.py)
- [scoring.py](file://backend/app/utils/scoring.py)
- [schema.sql](file://backend/app/db/schema.sql)
- [redis.py](file://backend/app/db/redis.py)

## Performance Considerations
- Caching: Use Redis for frequently accessed memories and relationship metrics to reduce latency.
- Embedding computation: Batch embedding operations and cache results to minimize repeated computations.
- Conversation pruning: Limit conversation history length to keep retrieval and processing efficient.
- Streaming: Prefer streaming chat responses to improve perceived responsiveness.
- Indexing: Ensure database indices on frequently queried fields (user ID, timestamps) for optimal query performance.

## Troubleshooting Guide
Common issues and resolutions:
- Memory consolidation failures: Verify embedding availability and storage connectivity; check Redis health and schema migrations.
- Trait refresh anomalies: Confirm extraction completeness and scoring thresholds; validate conversation IDs and freshness.
- Relationship profile inconsistencies: Ensure consistent updates and avoid concurrent writes; reconcile discrepancies via reconciliation jobs.
- Chat streaming interruptions: Validate session continuity and handle transient network errors gracefully.

**Section sources**
- [memory_service.py](file://backend/app/services/memory_service.py)
- [trait_refresh_service.py](file://backend/app/services/trait_refresh_service.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [redis.py](file://backend/app/db/redis.py)
- [schema.sql](file://backend/app/db/schema.sql)

## Conclusion
The companion and memory services form a cohesive system for personality-driven AI interactions, relationship coaching, and persistent memory management. By integrating conversation orchestration, extraction, embedding, and storage, the platform supports continuous personality development and relationship progress tracking. Adhering to the outlined architecture, dependencies, and performance practices ensures reliable operation across clients.

## Appendices

### API Workflows and Examples
- Companion Interactions
  - Initiate a chat session and receive streamed responses
  - Request relationship coaching with contextual feedback derived from conversation history
  - Example path: [companion.py](file://backend/app/api/companion.py)
- Memory Operations
  - Consolidate conversation content into memories with embeddings
  - Persist and cache memories for quick retrieval
  - Example path: [memory.py](file://backend/app/api/memory.py)
- Relationship Coaching Workflows
  - Update relationship metrics after interactions
  - Track growth and progress over time
  - Example path: [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- Personality Trait Management
  - Refresh traits based on recent interactions and extracted insights
  - Example path: [trait_refresh.py](file://backend/app/api/trait_refresh.py)

**Section sources**
- [companion.py](file://backend/app/api/companion.py)
- [memory.py](file://backend/app/api/memory.py)
- [trait_refresh.py](file://backend/app/api/trait_refresh.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)