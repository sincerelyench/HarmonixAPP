# Chat API

<cite>
**Referenced Files in This Document**
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/api/conversation.py](file://backend/app/api/conversation.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [backend/app/services/conversation_service.py](file://backend/app/services/conversation_service.py)
- [backend/app/models/chat.py](file://backend/app/models/chat.py)
- [backend/app/models/conversation.py](file://backend/app/models/conversation.py)
- [backend/app/schemas/chat.py](file://backend/app/schemas/chat.py)
- [backend/app/schemas/conversation.py](file://backend/app/schemas/conversation.py)
- [frontend/src/api/chat.ts](file://frontend/src/api/chat.ts)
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
This document describes the Chat and Conversation APIs that power real-time messaging, conversation history retrieval, message streaming, and AI assistant interactions. It covers:
- Real-time chat via Server-Sent Events (SSE) for streaming tokens
- Conversation lifecycle management (sessions and turns)
- Message formatting and context building
- Typing indicators and conversation state management
- Examples for UI integration, message threading, and conversation persistence

## Project Structure
The chat and conversation capabilities are implemented in the backend Python service with FastAPI routes and SQLAlchemy models, and consumed by the frontend TypeScript client.

```mermaid
graph TB
subgraph "Backend"
A["FastAPI Router<br/>/chat"]
B["FastAPI Router<br/>/conversation"]
C["ChatService"]
D["ConversationService"]
E["SQLAlchemy Models<br/>conversations, ai_sessions, ai_turns"]
F["Pydantic Schemas"]
end
subgraph "Frontend"
X["TypeScript Client<br/>frontend/src/api/chat.ts"]
end
X --> A
X --> B
A --> C
B --> D
C --> E
D --> E
A --> F
B --> F
```

**Diagram sources**
- [backend/app/api/chat.py:20-170](file://backend/app/api/chat.py#L20-L170)
- [backend/app/api/conversation.py:29-264](file://backend/app/api/conversation.py#L29-L264)
- [backend/app/services/chat_service.py:16-208](file://backend/app/services/chat_service.py#L16-L208)
- [backend/app/services/conversation_service.py:23-249](file://backend/app/services/conversation_service.py#L23-L249)
- [backend/app/models/chat.py:10-25](file://backend/app/models/chat.py#L10-L25)
- [backend/app/models/conversation.py:22-80](file://backend/app/models/conversation.py#L22-L80)
- [backend/app/schemas/chat.py:1-33](file://backend/app/schemas/chat.py#L1-L33)
- [backend/app/schemas/conversation.py:1-87](file://backend/app/schemas/conversation.py#L1-L87)
- [frontend/src/api/chat.ts:1-13](file://frontend/src/api/chat.ts#L1-L13)

**Section sources**
- [backend/app/api/chat.py:20-170](file://backend/app/api/chat.py#L20-L170)
- [backend/app/api/conversation.py:29-264](file://backend/app/api/conversation.py#L29-L264)
- [frontend/src/api/chat.ts:1-13](file://frontend/src/api/chat.ts#L1-L13)

## Core Components
- Chat endpoints:
  - Suggest reply for a draft message
  - Send demo message
  - Stream coaching via SSE (POST and GET variants)
- Conversation endpoints:
  - Create/list sessions
  - Retrieve session details with turns
  - Append turns to a session
  - Finalize/close a session
  - Archive/delete a session with risk assessment
  - Clear all sessions with statistics and warnings
- Services:
  - ChatService orchestrates LLM generation, context loading, and Redis caching
  - ConversationService manages session and turn lifecycles
- Models:
  - Conversation (match-scoped chat messages)
  - AISession and AITurn (structured conversation sessions and turns)
- Schemas:
  - Request/response models for chat and conversation operations

**Section sources**
- [backend/app/api/chat.py:23-170](file://backend/app/api/chat.py#L23-L170)
- [backend/app/api/conversation.py:75-264](file://backend/app/api/conversation.py#L75-L264)
- [backend/app/services/chat_service.py:16-208](file://backend/app/services/chat_service.py#L16-L208)
- [backend/app/services/conversation_service.py:23-249](file://backend/app/services/conversation_service.py#L23-L249)
- [backend/app/models/chat.py:10-25](file://backend/app/models/chat.py#L10-L25)
- [backend/app/models/conversation.py:22-80](file://backend/app/models/conversation.py#L22-L80)
- [backend/app/schemas/chat.py:1-33](file://backend/app/schemas/chat.py#L1-L33)
- [backend/app/schemas/conversation.py:1-87](file://backend/app/schemas/conversation.py#L1-L87)

## Architecture Overview
The backend exposes REST endpoints backed by services. Chat streaming uses SSE with two transport modes:
- POST /chat/stream for server-to-server clients
- GET /chat/stream for browser EventSource (token via query param)

Conversations are persisted as structured sessions and turns with metadata and timestamps. Redis caches recent conversation context to reduce DB load.

```mermaid
sequenceDiagram
participant FE as "Frontend Client"
participant API as "FastAPI /chat/stream"
participant SVC as "ChatService"
participant LLM as "LLM Service"
participant DB as "PostgreSQL"
participant RC as "Redis"
FE->>API : "POST /chat/stream {match_id, prompt}"
API->>SVC : "stream_coaching(match_id, user_id, prompt)"
SVC->>RC : "cache_get_json(conv : {match_id})"
alt "Cache miss"
SVC->>DB : "select recent conversations"
DB-->>SVC : "messages"
SVC->>RC : "cache_set_json(conv : {match_id}, ttl=30m)"
end
SVC->>LLM : "stream(final_prompt)"
loop "Streaming tokens"
LLM-->>API : "token chunk"
API-->>FE : "data : token\\n\\n"
end
API-->>FE : "event : done\\ndata : [DONE]\\n\\n"
```

**Diagram sources**
- [backend/app/api/chat.py:74-114](file://backend/app/api/chat.py#L74-L114)
- [backend/app/services/chat_service.py:104-129](file://backend/app/services/chat_service.py#L104-L129)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)

## Detailed Component Analysis

### Chat Endpoints
- POST /chat/suggest
  - Purpose: Generate a reply suggestion based on user’s draft and recent context
  - Request: match_id, user_message
  - Response: suggestion, context_message_count
  - Behavior: Persists user message; suggestion is returned but not stored
- POST /chat/send-demo
  - Purpose: Demo message exchange with a matched user
  - Request: match_id, message
  - Response: text (assistant reply)
  - Behavior: Saves user message, builds candidate-centric prompt with traits and context, generates reply, saves assistant message
- POST /chat/stream
  - Purpose: Stream coaching tokens via SSE
  - Request: match_id, prompt
  - Response: text/event-stream
  - Headers: Cache-Control: no-cache, X-Accel-Buffering: no
  - Behavior: Streams tokens until completion or error; emits "done" and "error" events
- GET /chat/stream
  - Purpose: Browser-compatible SSE using query params
  - Query: match_id, token (JWT), prompt
  - Behavior: Validates JWT from query; otherwise mirrors POST behavior

Typical UI integration patterns:
- Suggest reply: call POST /chat/suggest after user drafts a message
- Stream coaching: open EventSource to /chat/stream; render tokens incrementally
- Demo message: send POST /chat/send-demo to simulate a quick reply

**Section sources**
- [backend/app/api/chat.py:23-170](file://backend/app/api/chat.py#L23-L170)
- [backend/app/schemas/chat.py:11-33](file://backend/app/schemas/chat.py#L11-L33)
- [frontend/src/api/chat.ts:3-12](file://frontend/src/api/chat.ts#L3-L12)

### Conversation Endpoints
- POST /conversation/sessions
  - Create a new conversation session
  - Request: mode, title, match_id, metadata
  - Response: session item
- GET /conversation/sessions
  - List sessions for the current user
  - Query: mode, limit
  - Response: array of session items
- GET /conversation/sessions/{session_id}
  - Retrieve session detail with turns
  - Response: session detail with turns
- POST /conversation/sessions/{session_id}/turns
  - Append a turn to a session
  - Request: role, content, input_channel, interrupted, started_at, ended_at, provider_meta
  - Response: turn item
- POST /conversation/sessions/{session_id}/finalize
  - Mark session as finalized
  - Response: session status and finalized_at
- DELETE /conversation/sessions/{session_id}
  - Archive/delete a session; returns risk assessment and warning
- GET /conversation/sessions/{session_id}/delete-risk
  - Preview risk before deletion
- POST /conversation/sessions/clear
  - Clear all sessions and related user data; returns statistics and warning message
- GET /conversation/sessions/clear-stats
  - Preview statistics for clearing all sessions

Conversation state management:
- Sessions track mode, status, title, match association, metadata, and last turn info
- Turns capture role, content, channel, timing, interruption, and provider metadata
- Archiving/finalizing preserves historical integrity while allowing cleanup

**Section sources**
- [backend/app/api/conversation.py:75-264](file://backend/app/api/conversation.py#L75-L264)
- [backend/app/schemas/conversation.py:7-87](file://backend/app/schemas/conversation.py#L7-L87)

### Services and Data Flow

#### ChatService
Responsibilities:
- Validate match membership and enforce exclusive heartbeat mode
- Load recent conversation context from Redis cache or DB
- Build prompts with user traits and context
- Generate or stream LLM responses
- Persist user messages and invalidate cache

Key methods:
- suggest_reply(db, match_id, user_id, user_message)
- send_demo_message(db, match_id, user_id, message)
- stream_coaching(db, match_id, user_id, prompt)
- _load_context(db, match_id)
- _append_message(db, match_id, user_id, role, content)

```mermaid
classDiagram
class ChatService {
+send_demo_message(db, match_id, user_id, message) str
+suggest_reply(db, match_id, user_id, user_message) (str,int)
+stream_coaching(db, match_id, user_id, prompt) AsyncGenerator~str~
-_assert_chat_allowed(db, user_id, match_id) void
-_load_context(db, match_id) ChatMessageItem[]
-_load_user_trait_summary(db, user_id) str
-_append_message(db, match_id, user_id, role, content) void
-_render_context(context) str
}
class Conversation {
+id
+match_id
+user_id
+role
+content
+created_at
}
ChatService --> Conversation : "reads/writes"
```

**Diagram sources**
- [backend/app/services/chat_service.py:16-208](file://backend/app/services/chat_service.py#L16-L208)
- [backend/app/models/chat.py:10-25](file://backend/app/models/chat.py#L10-L25)

**Section sources**
- [backend/app/services/chat_service.py:16-208](file://backend/app/services/chat_service.py#L16-L208)

#### ConversationService
Responsibilities:
- Manage AISession lifecycle (create, list, finalize, archive)
- Manage AITurn lifecycle (append, list)
- Assess risks for deletion and clear statistics
- Archive sessions and related user data during bulk clear

Key methods:
- create_session(...)
- list_sessions(...)
- append_turn(...)
- list_turns(...)
- finalize_session(...)
- archive_session(...)
- archive_all_sessions(...)
- assess_session_risk(...)
- get_clear_statistics(...)

```mermaid
classDiagram
class ConversationService {
+create_session(...) AISession
+list_sessions(...) AISession[]
+append_turn(...) AITurn
+list_turns(...) AITurn[]
+finalize_session(...) AISession
+archive_session(...) AISession
+archive_all_sessions(...) int
+assess_session_risk(...) dict
+get_clear_statistics(...) dict
}
class AISession {
+session_id
+user_id
+mode
+status
+title
+match_id
+metadata_json
+created_at
+updated_at
+finalized_at
+last_turn_seq
+last_turn_at
}
class AITurn {
+turn_id
+session_id
+user_id
+match_id
+sequence_no
+role
+content
+input_channel
+interrupted
+started_at
+ended_at
+provider_meta_json
+created_at
}
ConversationService --> AISession : "manages"
ConversationService --> AITurn : "manages"
```

**Diagram sources**
- [backend/app/services/conversation_service.py:23-249](file://backend/app/services/conversation_service.py#L23-L249)
- [backend/app/models/conversation.py:22-80](file://backend/app/models/conversation.py#L22-L80)

**Section sources**
- [backend/app/services/conversation_service.py:23-249](file://backend/app/services/conversation_service.py#L23-L249)

### Data Models
```mermaid
erDiagram
CONVERSATIONS {
bigint id PK
bigint match_id FK
bigint user_id FK
text role
text content
timestamptz created_at
}
AI_SESSIONS {
bigint id PK
varchar session_id UK
bigint user_id FK
varchar mode
varchar status
varchar title
bigint match_id FK
jsonb metadata_json
timestamptz created_at
timestamptz updated_at
timestamptz finalized_at
int last_turn_seq
timestamptz last_turn_at
}
AI_TURNS {
bigint id PK
varchar turn_id
varchar session_id FK
bigint user_id FK
bigint match_id FK
int sequence_no
varchar role
text content
varchar input_channel
bool interrupted
timestamptz started_at
timestamptz ended_at
jsonb provider_meta_json
timestamptz created_at
}
MATCHES ||--o{ CONVERSATIONS : "match_id"
USERS ||--o{ CONVERSATIONS : "user_id"
USERS ||--o{ AI_SESSIONS : "user_id"
MATCHES ||--o{ AI_SESSIONS : "match_id"
AI_SESSIONS ||--o{ AI_TURNS : "session_id"
USERS ||--o{ AI_TURNS : "user_id"
MATCHES ||--o{ AI_TURNS : "match_id"
```

**Diagram sources**
- [backend/app/models/chat.py:10-25](file://backend/app/models/chat.py#L10-L25)
- [backend/app/models/conversation.py:22-80](file://backend/app/models/conversation.py#L22-L80)

**Section sources**
- [backend/app/models/chat.py:10-25](file://backend/app/models/chat.py#L10-L25)
- [backend/app/models/conversation.py:22-80](file://backend/app/models/conversation.py#L22-L80)

### Frontend Integration Examples
- Suggest reply:
  - Call POST /chat/suggest with match_id and user_message
  - Use suggestion to prefill or guide user input
- Streaming coaching:
  - Build stream URL with buildStreamUrl("/chat/stream", { match_id, prompt })
  - Open EventSource to receive incremental tokens
  - Render tokens as they arrive; handle "done" to stop
- Demo message:
  - Call POST /chat/send-demo to quickly simulate a reply

Note: The frontend client helpers demonstrate how to construct URLs and send requests. Refer to the client module for URL building and request utilities.

**Section sources**
- [frontend/src/api/chat.ts:1-13](file://frontend/src/api/chat.ts#L1-L13)

## Dependency Analysis
- API routers depend on services for business logic
- Services depend on SQLAlchemy for DB operations and Redis for caching
- Models define the persistent schema for conversations and conversation sessions/turns
- Schemas validate request/response payloads

```mermaid
graph LR
API_Chat["/chat router"] --> SVC_Chat["ChatService"]
API_Conv["/conversation router"] --> SVC_Conv["ConversationService"]
SVC_Chat --> Model_Conv["Conversation model"]
SVC_Conv --> Model_Session["AISession model"]
SVC_Conv --> Model_Turn["AITurn model"]
SVC_Chat --> Redis["Redis cache"]
SVC_Conv --> Redis
```

**Diagram sources**
- [backend/app/api/chat.py:20-170](file://backend/app/api/chat.py#L20-L170)
- [backend/app/api/conversation.py:29-264](file://backend/app/api/conversation.py#L29-L264)
- [backend/app/services/chat_service.py:16-208](file://backend/app/services/chat_service.py#L16-L208)
- [backend/app/services/conversation_service.py:23-249](file://backend/app/services/conversation_service.py#L23-L249)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)

**Section sources**
- [backend/app/api/chat.py:20-170](file://backend/app/api/chat.py#L20-L170)
- [backend/app/api/conversation.py:29-264](file://backend/app/api/conversation.py#L29-L264)
- [backend/app/services/chat_service.py:16-208](file://backend/app/services/chat_service.py#L16-L208)
- [backend/app/services/conversation_service.py:23-249](file://backend/app/services/conversation_service.py#L23-L249)

## Performance Considerations
- SSE streaming:
  - Uses text/event-stream with no-cache headers to prevent buffering
  - Emits "done" marker upon completion; clients should stop listening on receipt
- Context caching:
  - Recent conversation context is cached in Redis for 30 minutes to reduce DB queries
  - Cache keys follow the pattern conv:{match_id}; invalidated on message append
- Token streaming:
  - Streaming tokens are yielded as they become available; ensure client-side buffering is minimal
- Rate limits and quotas:
  - Enforce per-user rate limits at the API layer to protect downstream LLM resources

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Token validation failures (GET /chat/stream):
  - Ensure the JWT token is present and unexpired; errors return TOKEN_EXPIRED or TOKEN_INVALID
- Chat not allowed:
  - Exclusive heartbeat mode restricts chat to the heartbeat match; verify user.heartbeat_match_id
- Session not found:
  - Confirm session ownership and non-archived status when retrieving or modifying sessions
- Stream errors:
  - Server emits an "error" event with a safe JSON payload; log and retry with backoff
- Redis connectivity:
  - If cache misses occur frequently, verify Redis availability and TTL settings

**Section sources**
- [backend/app/api/chat.py:122-169](file://backend/app/api/chat.py#L122-L169)
- [backend/app/services/chat_service.py:130-144](file://backend/app/services/chat_service.py#L130-L144)
- [backend/app/api/conversation.py:167-180](file://backend/app/api/conversation.py#L167-L180)

## Conclusion
The Chat and Conversation APIs provide a robust foundation for real-time messaging and persistent conversation management. SSE enables smooth streaming experiences, while structured sessions and turns support advanced UI patterns like threading and stateful interactions. The design balances performance (via Redis caching) with reliability (via explicit error handling and archiving).

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Endpoint Reference

- POST /chat/suggest
  - Request: match_id, user_message
  - Response: suggestion, context_message_count
- POST /chat/send-demo
  - Request: match_id, message
  - Response: text
- POST /chat/stream
  - Request: match_id, prompt
  - Response: text/event-stream
  - Headers: Cache-Control: no-cache, X-Accel-Buffering: no
- GET /chat/stream
  - Query: match_id, token, prompt
  - Response: text/event-stream

- POST /conversation/sessions
  - Request: mode, title, match_id, metadata
  - Response: session item
- GET /conversation/sessions
  - Query: mode, limit
  - Response: array of session items
- GET /conversation/sessions/{session_id}
  - Response: session detail with turns
- POST /conversation/sessions/{session_id}/turns
  - Request: role, content, input_channel, interrupted, started_at, ended_at, provider_meta
  - Response: turn item
- POST /conversation/sessions/{session_id}/finalize
  - Response: session status and finalized_at
- DELETE /conversation/sessions/{session_id}
  - Response: archive result and risk warning
- GET /conversation/sessions/{session_id}/delete-risk
  - Response: risk preview
- POST /conversation/sessions/clear
  - Response: statistics and warning message
- GET /conversation/sessions/clear-stats
  - Response: statistics and warning message

**Section sources**
- [backend/app/api/chat.py:23-170](file://backend/app/api/chat.py#L23-L170)
- [backend/app/api/conversation.py:75-264](file://backend/app/api/conversation.py#L75-L264)