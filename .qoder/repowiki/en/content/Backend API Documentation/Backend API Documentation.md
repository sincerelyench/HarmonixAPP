# Backend API Documentation

<cite>
**Referenced Files in This Document**
- [main.py](file://backend/app/main.py)
- [__init__.py](file://backend/app/api/__init__.py)
- [auth.py](file://backend/app/api/auth.py)
- [chat.py](file://backend/app/api/chat.py)
- [voice.py](file://backend/app/api/voice.py)
- [system.py](file://backend/app/api/system.py)
- [config.py](file://backend/app/config.py)
- [deps.py](file://backend/app/api/deps.py)
- [auth.py](file://backend/app/schemas/auth.py)
- [chat.py](file://backend/app/schemas/chat.py)
- [voice.py](file://backend/app/schemas/voice.py)
- [error.py](file://backend/app/schemas/error.py)
- [user.py](file://backend/app/api/user.py)
- [match.py](file://backend/app/api/match.py)
- [decision.py](file://backend/app/api/decision.py)
- [heartbeat.py](file://backend/app/api/heartbeat.py)
- [conversation.py](file://backend/app/api/conversation.py)
- [verification.py](file://backend/app/api/verification.py)
- [ai.py](file://backend/app/api/ai.py)
- [companion.py](file://backend/app/api/companion.py)
- [memory.py](file://backend/app/api/memory.py)
- [trait_refresh.py](file://backend/app/api/trait_refresh.py)
- [auth_service.py](file://backend/app/services/auth_service.py)
- [chat_service.py](file://backend/app/services/chat_service.py)
- [companion_service.py](file://backend/app/services/companion_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [onboard_chat_service.py](file://backend/app/services/onboard_chat_service.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)
- [voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [errors.py](file://backend/app/utils/errors.py)
- [logging.py](file://backend/app/utils/logging.py)
- [request_context.py](file://backend/app/utils/request_context.py)
- [database.py](file://backend/app/db/database.py)
- [redis.py](file://backend/app/db/redis.py)
- [verification_service.py](file://backend/app/services/verification_service.py)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [decision_engine.py](file://backend/app/services/decision_engine.py)
- [heartbeat_service.py](file://backend/app/services/heartbeat_service.py)
- [conversation_extraction_service.py](file://backend/app/services/conversation_extraction_service.py)
- [user_modeling.py](file://backend/app/services/user_modeling.py)
- [match_preferences_service.py](file://backend/app/services/match_preferences_service.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [trait_refresh_service.py](file://backend/app/services/trait_refresh_service.py)
- [asr_service.py](file://backend/app/services/asr_service.py)
- [llm_service.py](file://backend/app/services/llm_service.py)
- [user.py](file://backend/app/models/user.py)
- [match.py](file://backend/app/models/match.py)
- [conversation.py](file://backend/app/models/conversation.py)
- [event.py](file://backend/app/models/event.py)
- [verification.py](file://backend/app/models/verification.py)
- [voice.py](file://backend/app/models/voice.py)
- [chat.py](file://backend/app/models/chat.py)
- [test_conversation_api.py](file://backend/tests/test_conversation_api.py)
- [test_heartbeat_api.py](file://backend/tests/test_heartbeat_api.py)
- [test_user_api.py](file://backend/tests/test_user_api.py)
- [test_voice_api.py](file://backend/tests/test_voice_api.py)
- [test_match_preferences_api.py](file://backend/tests/test_match_preferences_api.py)
- [test_profile_avatar_api.py](file://backend/tests/test_profile_avatar_api.py)
- [test_relationship_profile_api.py](file://backend/tests/test_relationship_profile_api.py)
- [test_trait_refresh_api.py](file://backend/tests/test_trait_refresh_api.py)
- [test_verify_doubao_stack.py](file://backend/tests/test_verify_doubao_stack.py)
- [test_onboard_chat_service.py](file://backend/tests/test_onboard_chat_service.py)
- [test_voice_ledger_service.py](file://backend/tests/test_voice_ledger_service.py)
- [test_scoring.py](file://backend/tests/test_scoring.py)
- [test_embedding_service.py](file://backend/tests/test_embedding_service.py)
- [test_doubao_base_url.py](file://backend/tests/test_doubao_base_url.py)
- [test_config_settings.py](file://backend/tests/test_config_settings.py)
- [test_database_init.py](file://backend/tests/test_database_init.py)
- [test_health.py](file://backend/tests/test_health.py)
- [test_logging.py](file://backend/tests/test_logging.py)
- [test_ngrok_diagnostics.py](file://backend/tests/test_ngrok_diagnostics.py)
- [test_provider_session_broker.py](file://backend/tests/test_provider_session_broker.py)
- [test_companion_service.py](file://backend/tests/test_companion_service.py)
- [test_conversation_extraction_service.py](file://backend/tests/test_conversation_extraction_service.py)
- [test_conversation_service.py](file://backend/tests/test_conversation_service.py)
- [test_asr_service.py](file://backend/tests/test_asr_service.py)
- [test_decision_engine_authz.py](file://backend/tests/test_decision_engine_authz.py)
</cite>

## Update Summary
**Changes Made**
- Updated authentication API section to reflect WeChat login implementation
- Enhanced chat API documentation with comprehensive streaming endpoints
- Expanded voice control plane documentation with detailed session management
- Added user management API coverage including onboarding and profile management
- Documented match discovery and preference management endpoints
- Added decision engine and heartbeat communication APIs
- Included AI auxiliary services for speech-to-text and daily questions
- Enhanced system administration endpoints for health monitoring
- Updated architecture diagrams to reflect all 14 registered routers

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
This document provides comprehensive API documentation for the FastAPI backend services. It covers all REST endpoints for authentication, chat operations, user management, voice processing, match discovery, decision engine, heartbeat communication, conversation management, verification workflows, AI auxiliary services, and system administration. For each endpoint, you will find HTTP methods, URL patterns, request/response schemas, authentication requirements, error handling, parameter descriptions, validation rules, and example requests/responses. It also documents the API versioning strategy, rate limiting considerations, and security measures. Finally, it includes client integration examples and common usage patterns.

## Project Structure
The backend is organized around a FastAPI application that mounts 14 routers under a configurable API prefix. The main application initializes database and Redis connections, registers middleware, and sets up global exception handlers. Routers are grouped by domain (auth, chat, voice, system, user, match, decision, heartbeat, conversation, verification, ai, companion, memory, trait_refresh) and exposed under the configured prefix.

```mermaid
graph TB
A["FastAPI App<br/>main.py"] --> B["Routers Registry<br/>api/__init__.py"]
B --> C["Auth Router<br/>api/auth.py"]
B --> D["Chat Router<br/>api/chat.py"]
B --> E["Voice Router<br/>api/voice.py"]
B --> F["System Router<br/>api/system.py"]
B --> G["User Router<br/>api/user.py"]
B --> H["Match Router<br/>api/match.py"]
B --> I["Decision Router<br/>api/decision.py"]
B --> J["Heartbeat Router<br/>api/heartbeat.py"]
B --> K["Conversation Router<br/>api/conversation.py"]
B --> L["Verification Router<br/>api/verification.py"]
B --> M["AI Router<br/>api/ai.py"]
B --> N["Companion Router<br/>api/companion.py"]
B --> O["Memory Router<br/>api/memory.py"]
B --> P["Trait Refresh Router<br/>api/trait_refresh.py"]
A --> Q["Global Middleware & Exceptions<br/>main.py"]
A --> R["Config & Settings<br/>config.py"]
```

**Diagram sources**
- [main.py:48-71](file://backend/app/main.py#L48-L71)
- [__init__.py:1-32](file://backend/app/api/__init__.py#L1-L32)

**Section sources**
- [main.py:48-71](file://backend/app/main.py#L48-L71)
- [__init__.py:1-32](file://backend/app/api/__init__.py#L1-L32)
- [config.py](file://backend/app/config.py#L19)

## Core Components
- API Versioning: The API base path is configurable via settings and defaults to /api/v1. This ensures versioning through the URL prefix.
- Authentication: JWT-based session tokens are issued during WeChat login and validated for protected routes.
- CORS: Cross-origin requests are permitted according to configured origins.
- Global Exception Handling: Validation errors and unhandled exceptions are normalized into structured ErrorResponse payloads.
- Request ID Tracking: A middleware attaches and propagates X-Request-Id across requests for observability.

Security and operational highlights:
- JWT configuration includes algorithm, expiration, and secret management.
- Environment-specific validations enforce non-default secrets outside development.
- Realtime voice session policies and limits are configurable.

**Section sources**
- [main.py:48-56](file://backend/app/main.py#L48-L56)
- [main.py:74-83](file://backend/app/main.py#L74-L83)
- [main.py:86-115](file://backend/app/main.py#L86-L115)
- [config.py:50-68](file://backend/app/config.py#L50-L68)
- [config.py:75-85](file://backend/app/config.py#L75-L85)

## Architecture Overview
The API follows a layered architecture:
- Routers define endpoints and orchestrate request handling.
- Schemas validate and serialize request/response payloads.
- Services encapsulate business logic and coordinate external integrations.
- Models represent persistent entities.
- Utilities provide shared concerns like logging and request context.

```mermaid
graph TB
subgraph "Routers"
R1["Auth Router"]
R2["Chat Router"]
R3["Voice Router"]
R4["System Router"]
R5["User Router"]
R6["Match Router"]
R7["Decision Router"]
R8["Heartbeat Router"]
R9["Conversation Router"]
R10["Verification Router"]
R11["AI Router"]
R12["Companion Router"]
R13["Memory Router"]
R14["Trait Refresh Router"]
end
subgraph "Schemas"
S1["Auth Schemas"]
S2["Chat Schemas"]
S3["Voice Schemas"]
S4["Error Schema"]
S5["User Schemas"]
S6["Match Schemas"]
S7["Decision Schemas"]
S8["Heartbeat Schemas"]
S9["Conversation Schemas"]
S10["Verification Schemas"]
S11["AI Schemas"]
S12["Companion Schemas"]
end
subgraph "Services"
SRV1["Auth Service"]
SRV2["Chat Service"]
SRV3["Voice Ledger Service"]
SRV4["Voice Memory Service"]
SRV5["Provider Session Broker"]
SRV6["Companion Service"]
SRV7["Conversation Service"]
SRV8["Onboard Chat Service"]
SRV9["Verification Service"]
SRV10["Match Engine"]
SRV11["Decision Engine"]
SRV12["Heartbeat Service"]
SRV13["User Modeling"]
SRV14["Match Preferences Service"]
SRV15["Relationship Profile Service"]
SRV16["Trait Refresh Service"]
SRV17["ASR Service"]
SRV18["LLM Service"]
end
subgraph "Models"
M1["User Model"]
M2["Voice Model"]
M3["Conversation Model"]
M4["Match Model"]
M5["Verification Model"]
end
R1 --> S1
R2 --> S2
R3 --> S3
R4 --> S4
R5 --> S5
R6 --> S6
R7 --> S7
R8 --> S8
R9 --> S9
R10 --> S10
R11 --> S11
R12 --> S12
R1 --> SRV1
R2 --> SRV2
R3 --> SRV3
R3 --> SRV4
R3 --> SRV5
R3 --> SRV6
R3 --> SRV7
R3 --> SRV8
R5 --> SRV9
R5 --> SRV10
R5 --> SRV11
R5 --> SRV12
R5 --> SRV13
R5 --> SRV14
R5 --> SRV15
R5 --> SRV16
R5 --> SRV17
R5 --> SRV18
SRV1 --> M1
SRV3 --> M2
SRV7 --> M3
SRV10 --> M4
SRV13 --> M1
SRV14 --> M4
SRV15 --> M1
SRV16 --> M1
SRV17 --> M2
SRV18 --> M3
```

**Diagram sources**
- [auth.py:13-49](file://backend/app/api/auth.py#L13-L49)
- [chat.py:20-170](file://backend/app/api/chat.py#L20-L170)
- [voice.py:42-1013](file://backend/app/api/voice.py#L42-L1013)
- [system.py:5-11](file://backend/app/api/system.py#L5-L11)
- [user.py:34-409](file://backend/app/api/user.py#L34-L409)
- [match.py:24-181](file://backend/app/api/match.py#L24-181)
- [decision.py:15-90](file://backend/app/api/decision.py#L15-90)
- [heartbeat.py:19-90](file://backend/app/api/heartbeat.py#L19-90)
- [conversation.py:29-264](file://backend/app/api/conversation.py#L29-264)
- [verification.py:20-143](file://backend/app/api/verification.py#L20-143)
- [ai.py:32-372](file://backend/app/api/ai.py#L32-372)
- [companion.py:18-75](file://backend/app/api/companion.py#L18-75)
- [auth.py](file://backend/app/schemas/auth.py)
- [chat.py](file://backend/app/schemas/chat.py)
- [voice.py](file://backend/app/schemas/voice.py)
- [error.py](file://backend/app/schemas/error.py)
- [user.py](file://backend/app/schemas/user.py)
- [match.py](file://backend/app/schemas/match.py)
- [decision.py](file://backend/app/schemas/decision.py)
- [heartbeat.py](file://backend/app/schemas/heartbeat.py)
- [conversation.py](file://backend/app/schemas/conversation.py)
- [verification.py](file://backend/app/schemas/verification.py)
- [ai.py](file://backend/app/schemas/ai.py)
- [companion.py](file://backend/app/schemas/companion.py)
- [auth_service.py](file://backend/app/services/auth_service.py)
- [chat_service.py](file://backend/app/services/chat_service.py)
- [voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)
- [voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [companion_service.py](file://backend/app/services/companion_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [onboard_chat_service.py](file://backend/app/services/onboard_chat_service.py)
- [verification_service.py](file://backend/app/services/verification_service.py)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [decision_engine.py](file://backend/app/services/decision_engine.py)
- [heartbeat_service.py](file://backend/app/services/heartbeat_service.py)
- [user_modeling.py](file://backend/app/services/user_modeling.py)
- [match_preferences_service.py](file://backend/app/services/match_preferences_service.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [trait_refresh_service.py](file://backend/app/services/trait_refresh_service.py)
- [asr_service.py](file://backend/app/services/asr_service.py)
- [llm_service.py](file://backend/app/services/llm_service.py)
- [user.py](file://backend/app/models/user.py)
- [voice.py](file://backend/app/models/voice.py)
- [conversation.py](file://backend/app/models/conversation.py)
- [match.py](file://backend/app/models/match.py)
- [verification.py](file://backend/app/models/verification.py)

## Detailed Component Analysis

### Authentication API
- Route: POST /api/v1/auth/wx_login
- Description: Exchanges a WeChat login code for a signed JWT session token. In development, the code acts as an openid for testing.
- Authentication: Not required for this endpoint.
- Request body: WxLoginRequest
- Response: WxLoginResponse
- Errors:
  - 400: WX_LOGIN_FAILED when the exchange fails.
- Example request:
  - POST /api/v1/auth/wx_login
  - Body: {"code": "<wechat_code>"}
- Example response:
  - 200 OK: {"access_token": "<jwt>", "user_id": 123, "is_new_user": true}

Notes:
- Subsequent requests require Authorization: Bearer <token>.
- Token expiration is governed by JWT settings.

**Section sources**
- [auth.py:16-49](file://backend/app/api/auth.py#L16-L49)
- [auth.py](file://backend/app/schemas/auth.py)
- [auth_service.py](file://backend/app/services/auth_service.py)
- [config.py:50-54](file://backend/app/config.py#L50-L54)

### Chat API
- Route: POST /api/v1/chat/suggest
  - Purpose: Suggest a reply given match context and user message.
  - Auth: Required (Bearer JWT).
  - Request: ChatSuggestRequest
  - Response: ChatSuggestResponse
  - Errors: 400 CHAT_SUGGEST_FAILED
- Route: POST /api/v1/chat/send-demo
  - Purpose: Send a demo message and receive a reply.
  - Auth: Required.
  - Request: ChatDemoRequest
  - Response: ChatDemoResponse
  - Errors: 400 CHAT_DEMO_FAILED
- Route: POST /api/v1/chat/stream
  - Purpose: Stream coaching replies via Server-Sent Events.
  - Auth: Required (Bearer JWT).
  - Request: ChatStreamRequest
  - Response: text/event-stream
  - Headers: Cache-Control: no-cache, X-Accel-Buffering: no
  - Errors: 400 CHAT_STREAM_FAILED; SSE emits "event: error" with JSON payload on failures.
- Route: GET /api/v1/chat/stream
  - Purpose: Browser-compatible GET variant using query params for EventSource.
  - Auth: Token via query param "token".
  - Query params: match_id (int), token (string), prompt (string, 1–2000 chars).
  - Response: text/event-stream
  - Errors: 401 TOKEN_EXPIRED/TOKEN_INVALID; 400 CHAT_STREAM_FAILED.

Validation rules:
- POST /stream requires JWT in Authorization header.
- GET /stream requires JWT in query param and enforces prompt length bounds.

**Section sources**
- [chat.py:23-47](file://backend/app/api/chat.py#L23-L47)
- [chat.py:49-69](file://backend/app/api/chat.py#L49-L69)
- [chat.py:74-114](file://backend/app/api/chat.py#L74-L114)
- [chat.py:122-170](file://backend/app/api/chat.py#L122-L170)
- [chat.py](file://backend/app/schemas/chat.py)
- [chat_service.py](file://backend/app/services/chat_service.py)

### Voice Control Plane API
- Route: POST /api/v1/voice/session/bootstrap
  - Purpose: Bootstrap a voice session with provider session issuance and initial memory context.
  - Auth: Required.
  - Request: VoiceBootstrapRequest
  - Response: VoiceBootstrapResponse
  - Errors: 404 VOICE_SESSION_NOT_FOUND; ProviderSessionIssue mapped to HTTP status and detail.
- Route: POST /api/v1/voice/session/open
  - Purpose: Open a voice session without provider session binding.
  - Auth: Required.
  - Request: VoiceSessionOpenRequest
  - Response: VoiceSessionOpenResponse
- Route: POST /api/v1/voice/turns
  - Purpose: Commit a turn with timestamps and transcripts; mirrors to conversation sessions.
  - Auth: Required.
  - Request: VoiceTurnCommitRequest
  - Response: VoiceTurnCommitResponse
  - Errors: 404 VOICE_SESSION_NOT_FOUND, 409 VOICE_SESSION_CLOSED/TURN_CONFLICT, 422 TURN_TIME_INVALID.
- Route: POST /api/v1/voice/text-turn
  - Purpose: Submit a text message in a voice session and stream AI replies (mode-dependent).
  - Auth: Required.
  - Request: VoiceTextTurnRequest
  - Response: text/event-stream
  - Behavior: Reactivates session if closed; validates non-empty text; streams deltas; mirrors to conversation.

Operational notes:
- Sessions carry mode (e.g., onboarding, listening_record) affecting behavior.
- Turn commits trigger background memory extraction and conversation mirroring.
- Latency metrics may be extracted from provider metadata.

**Section sources**
- [voice.py:289-450](file://backend/app/api/voice.py#L289-L450)
- [voice.py:452-499](file://backend/app/api/voice.py#L452-L499)
- [voice.py:501-667](file://backend/app/api/voice.py#L501-L667)
- [voice.py:669-800](file://backend/app/api/voice.py#L669-L800)
- [voice.py](file://backend/app/schemas/voice.py)
- [voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)
- [voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [companion_service.py](file://backend/app/services/companion_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [onboard_chat_service.py](file://backend/app/services/onboard_chat_service.py)

### User Management API
- Route: GET /api/v1/user/me
  - Purpose: Retrieve current user's profile with traits.
  - Auth: Required.
  - Response: UserProfileResponse
  - Errors: 404 USER_NOT_FOUND
- Route: PATCH /api/v1/user/me
  - Purpose: Update current user's profile.
  - Auth: Required.
  - Request: UserProfilePatch
  - Response: UserProfileResponse
  - Errors: 404 USER_PATCH_FAILED
- Route: GET /api/v1/user/{user_id}
  - Purpose: Retrieve specific user's profile.
  - Auth: Required.
  - Response: UserProfileResponse
  - Errors: 404 USER_NOT_FOUND
- Route: PATCH /api/v1/user/{user_id}
  - Purpose: Update specific user's profile (only allowed for self).
  - Auth: Required.
  - Request: UserProfilePatch
  - Response: UserProfileResponse
  - Errors: 403 USER_PATCH_FORBIDDEN, 404 USER_PATCH_FAILED
- Route: DELETE /api/v1/user/me
  - Purpose: Permanently delete current user account.
  - Auth: Required.
  - Status: 204 No Content
  - Errors: 404 USER_NOT_FOUND
- Route: POST /api/v1/user/avatar
  - Purpose: Upload user avatar with size/type validation.
  - Auth: Required.
  - Request: UploadFile (multipart/form-data)
  - Response: AvatarUploadResponse
  - Errors: 400 AVATAR_UPLOAD_FAILED, 413 AVATAR_FILE_TOO_LARGE, 415 AVATAR_UNSUPPORTED_TYPE
- Route: GET /api/v1/user/onboard-session
  - Purpose: Get or create onboarding chat session.
  - Auth: Required.
  - Response: OnboardSessionResponse
  - Errors: 503 ONBOARD_SESSION_UNAVAILABLE
- Route: POST /api/v1/user/onboard-chat
  - Purpose: Send message in onboarding chat with SSE streaming.
  - Auth: Required.
  - Request: OnboardChatRequest
  - Response: text/event-stream
- Route: POST /api/v1/user/onboard
  - Purpose: Complete onboarding process and extract personality traits.
  - Auth: Required.
  - Request: UserOnboardRequest
  - Response: UserOnboardResponse
  - Errors: 422 USER_ONBOARD_VALIDATION_FAILED, 503 USER_ONBOARD_AI_UNAVAILABLE
- Route: GET /api/v1/user/relationship-profile
  - Purpose: Retrieve relationship preferences profile.
  - Auth: Required.
  - Response: RelationshipProfileResponse
  - Errors: 404 RELATIONSHIP_PROFILE_NOT_FOUND
- Route: PATCH /api/v1/user/relationship-profile
  - Purpose: Update relationship preferences profile.
  - Auth: Required.
  - Request: RelationshipProfilePatch
  - Response: RelationshipProfileResponse
  - Errors: 404 RELATIONSHIP_PROFILE_PATCH_FAILED
- Route: GET /api/v1/user/settings
  - Purpose: Retrieve user settings.
  - Auth: Required.
  - Response: UserSettingsResponse
  - Errors: 404 USER_NOT_FOUND
- Route: PATCH /api/v1/user/settings
  - Purpose: Update user settings.
  - Auth: Required.
  - Request: UserSettingsPatch
  - Response: UserSettingsResponse
  - Errors: 404 USER_NOT_FOUND

Validation rules:
- Avatar uploads limited to 5MB with supported formats (JPEG, PNG, HEIC, WebP).
- Onboarding requires minimum chat history length for trait extraction.
- Profile updates reject None values and enforce type validation.

**Section sources**
- [user.py:191-409](file://backend/app/api/user.py#L191-L409)
- [user.py](file://backend/app/schemas/user.py)
- [user_modeling.py](file://backend/app/services/user_modeling.py)
- [verification_service.py](file://backend/app/services/verification_service.py)
- [onboard_chat_service.py](file://backend/app/services/onboard_chat_service.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [user_settings_service.py](file://backend/app/services/user_settings_service.py)

### Match Discovery API
- Route: GET /api/v1/match/
  - Purpose: Retrieve recommended matches for current user.
  - Auth: Required.
  - Response: MatchListResponse
  - Errors: 404 MATCHES_NOT_FOUND
- Route: GET /api/v1/match/preferences
  - Purpose: Retrieve match preferences.
  - Auth: Required.
  - Response: MatchPreferencesResponse
  - Errors: 404 MATCH_PREFERENCES_NOT_FOUND
- Route: PATCH /api/v1/match/preferences
  - Purpose: Update match preferences.
  - Auth: Required.
  - Request: MatchPreferencesPatch
  - Response: MatchPreferencesResponse
  - Errors: 404 MATCH_PREFERENCES_PATCH_FAILED
- Route: POST /api/v1/match/{match_id}/confirm
  - Purpose: Confirm interest in a match.
  - Auth: Required.
  - Response: MatchConfirmResponse
  - Errors: 400 MATCH_CONFIRM_FAILED
- Route: PATCH /api/v1/match/{match_id}/priority
  - Purpose: Update match priority/interest level.
  - Auth: Required.
  - Request: MatchPriorityRequest
  - Response: MatchPriorityResponse
  - Errors: 400 MATCH_PRIORITY_FAILED
- Route: POST /api/v1/match/{match_id}/feedback
  - Purpose: Submit feedback about a match.
  - Auth: Required.
  - Request: MatchFeedbackRequest
  - Response: MatchFeedbackResponse
  - Errors: 400 MATCH_FEEDBACK_FAILED
- Route: GET /api/v1/match/received-interests
  - Purpose: Retrieve matches where other party showed interest.
  - Auth: Required.
  - Response: ReceivedInterestsResponse
  - Errors: 404 USER_NOT_FOUND
- Route: GET /api/v1/match/feedback-tags
  - Purpose: Retrieve canonical feedback reason options.
  - Auth: Required.
  - Response: FeedbackTagsResponse

Validation rules:
- Priority updates require integer values within defined range.
- Feedback submission supports both free text and preset tags.
- Interest confirmation triggers relationship state transitions.

**Section sources**
- [match.py:67-181](file://backend/app/api/match.py#L67-L181)
- [match.py](file://backend/app/schemas/match.py)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [match_preferences_service.py](file://backend/app/services/match_preferences_service.py)

### Decision Engine API
- Route: GET /api/v1/decision/{match_id}
  - Purpose: Analyze match compatibility and provide decision insights.
  - Auth: Required.
  - Response: DecisionAnalysisResponse
  - Errors: 403 DECISION_FORBIDDEN, 404 DECISION_MATCH_NOT_FOUND
- Route: POST /api/v1/decision/{match_id}/heartbeat
  - Purpose: Confirm heartbeat transition for eligible matches.
  - Auth: Required.
  - Response: HeartbeatConfirmResponse
  - Errors: 403 DECISION_FORBIDDEN, 404 DECISION_MATCH_NOT_FOUND, 400 HEARTBEAT_NOT_ELIGIBLE, 400 HEARTBEAT_CONFIRM_FAILED

Eligibility criteria:
- Match must meet predefined compatibility thresholds.
- Previous interaction patterns must satisfy engagement requirements.
- Time-based constraints may apply for heartbeat progression.

**Section sources**
- [decision.py:18-90](file://backend/app/api/decision.py#L18-L90)
- [decision.py](file://backend/app/schemas/decision.py)
- [decision_engine.py](file://backend/app/services/decision_engine.py)

### Heartbeat Communication API
- Route: GET /api/v1/heartbeat/matches
  - Purpose: List matches eligible for heartbeat communication.
  - Auth: Required.
  - Response: HeartbeatMatchListResponse
- Route: GET /api/v1/heartbeat/{match_id}/messages
  - Purpose: Retrieve heartbeat messages for a match.
  - Auth: Required.
  - Response: HeartbeatMessageListResponse
  - Errors: 403 HEARTBEAT_FORBIDDEN, 400 HEARTBEAT_MESSAGES_UNAVAILABLE
- Route: POST /api/v1/heartbeat/{match_id}/messages
  - Purpose: Send heartbeat message to match.
  - Auth: Required.
  - Request: HeartbeatMessageRequest
  - Response: HeartbeatMessageResponse
  - Errors: 403 HEARTBEAT_FORBIDDEN, 400 HEARTBEAT_SEND_FAILED
- Route: POST /api/v1/heartbeat/{match_id}/ai-suggestions
  - Purpose: Get AI-generated reply suggestions for heartbeat messages.
  - Auth: Required.
  - Request: HeartbeatAISuggestionRequest
  - Response: HeartbeatAISuggestionResponse
  - Errors: 403 HEARTBEAT_FORBIDDEN, 503 HEARTBEAT_AI_SUGGESTION_FAILED

Communication features:
- Message threading with timestamp ordering.
- AI-powered suggestion generation for natural responses.
- Permission enforcement for match-specific communications.

**Section sources**
- [heartbeat.py:22-90](file://backend/app/api/heartbeat.py#L22-L90)
- [heartbeat.py](file://backend/app/schemas/heartbeat.py)
- [heartbeat_service.py](file://backend/app/services/heartbeat_service.py)

### Conversation Management API
- Route: POST /api/v1/conversation/sessions
  - Purpose: Create a new conversation session.
  - Auth: Required.
  - Request: ConversationSessionCreateRequest
  - Response: ConversationSessionItem
- Route: GET /api/v1/conversation/sessions
  - Purpose: List user's conversation sessions.
  - Auth: Required.
  - Query params: mode (string), limit (int, default 20)
  - Response: list[ConversationSessionItem]
- Route: GET /api/v1/conversation/sessions/{session_id}
  - Purpose: Get detailed session information with turns.
  - Auth: Required.
  - Response: ConversationSessionDetailResponse
  - Errors: 404 CONVERSATION_SESSION_NOT_FOUND
- Route: POST /api/v1/conversation/sessions/{session_id}/turns
  - Purpose: Append a turn to conversation session.
  - Auth: Required.
  - Request: ConversationTurnCreateRequest
  - Response: ConversationTurnCreateResponse
  - Errors: 404 CONVERSATION_SESSION_NOT_FOUND
- Route: POST /api/v1/conversation/sessions/{session_id}/finalize
  - Purpose: Finalize conversation session.
  - Auth: Required.
  - Request: ConversationSessionFinalizeRequest
  - Response: ConversationSessionFinalizeResponse
  - Errors: 404 CONVERSATION_SESSION_NOT_FOUND
- Route: DELETE /api/v1/conversation/sessions/{session_id}
  - Purpose: Archive conversation session with risk assessment.
  - Auth: Required.
  - Response: ConversationSessionDeleteResponse
  - Errors: 404 CONVERSATION_SESSION_NOT_FOUND
- Route: GET /api/v1/conversation/sessions/{session_id}/delete-risk
  - Purpose: Assess risk of deleting conversation session.
  - Auth: Required.
  - Response: ConversationSessionDeleteResponse
  - Errors: 404 CONVERSATION_SESSION_NOT_FOUND
- Route: POST /api/v1/conversation/sessions/clear
  - Purpose: Clear all user conversation sessions with warnings.
  - Auth: Required.
  - Response: ConversationClearSessionsResponse
- Route: GET /api/v1/conversation/sessions/clear-stats
  - Purpose: Get statistics for clearing conversation sessions.
  - Auth: Required.
  - Response: ConversationClearSessionsResponse

Risk assessment:
- Evaluates potential impact on onboarding and memory preservation.
- Provides warnings about data loss implications.
- Supports safe archival of sensitive conversation history.

**Section sources**
- [conversation.py:75-264](file://backend/app/api/conversation.py#L75-L264)
- [conversation.py](file://backend/app/schemas/conversation.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)

### Verification Workflow API
- Route: POST /api/v1/verify/upload
  - Purpose: Upload identification documents for verification.
  - Auth: Required.
  - Request: UploadFile (multipart/form-data) with doc_type parameter
  - Response: VerificationUploadResponse
  - Errors: 400 VERIFY_UPLOAD_FAILED, 403 VERIFY_ADMIN_KEY_INVALID, 413 VERIFY_FILE_TOO_LARGE, 400 VERIFY_FILE_EMPTY
- Route: GET /api/v1/verify/status
  - Purpose: Check verification status for current user.
  - Auth: Required.
  - Response: VerificationStatusResponse
  - Errors: 404 VERIFY_STATUS_NOT_FOUND
- Route: GET /api/v1/verify/status/{user_id}
  - Purpose: Check verification status for specific user (admin view).
  - Auth: Required.
  - Response: VerificationStatusResponse
  - Errors: 404 VERIFY_STATUS_NOT_FOUND
- Route: PATCH /api/v1/verify/{doc_id}/review
  - Purpose: Review and approve/reject verification documents (admin).
  - Auth: Required (X-Admin-Key header).
  - Request: VerificationReviewRequest
  - Response: VerificationReviewResponse
  - Errors: 403 VERIFY_ADMIN_KEY_INVALID, 404 VERIFY_REVIEW_FAILED

Security measures:
- Admin key validation uses constant-time comparison to prevent timing attacks.
- File size limits prevent abuse and ensure system stability.
- Document URLs are stored securely and accessible only to authorized parties.

**Section sources**
- [verification.py:26-143](file://backend/app/api/verification.py#L26-L143)
- [verification.py](file://backend/app/schemas/verification.py)
- [verification_service.py](file://backend/app/services/verification_service.py)
- [config.py:38-41](file://backend/app/config.py#L38-41)

### AI Auxiliary Services API
- Route: POST /api/v1/ai/speech-to-text
  - Purpose: Transcribe uploaded audio files using configured ASR provider.
  - Auth: Required.
  - Request: UploadFile (audio/mp3, audio/wav, audio/m4a)
  - Response: SpeechToTextResponse
  - Errors: 400 ASR_FAILED, 503 ASR_SERVICE_UNAVAILABLE
- Route: GET /api/v1/ai/daily-question
  - Purpose: Get today's personalized daily question (UTC-based).
  - Auth: Required.
  - Response: DailyQuestionResponse
- Route: POST /api/v1/ai/daily-question/answer
  - Purpose: Submit answer to daily question and receive LLM reflection.
  - Auth: Required.
  - Request: DailyQuestionAnswerRequest
  - Response: DailyQuestionAnswerResponse
  - Errors: 422 EMPTY_ANSWER
- Route: GET /api/v1/ai/discover-topics
  - Purpose: Get 3 curated conversation topics for Discover tab.
  - Auth: Required.
  - Response: DiscoverTopicsResponse

Topic curation:
- Deterministic selection based on user onboarding stage and time slot.
- Categories include progress, daily reflection, emotion support, and coaching.
- Future enhancement will incorporate user traits and interaction history.

**Section sources**
- [ai.py:97-372](file://backend/app/api/ai.py#L97-L372)
- [ai.py](file://backend/app/schemas/ai.py)
- [asr_service.py](file://backend/app/services/asr_service.py)
- [llm_service.py](file://backend/app/services/llm_service.py)

### Companion Chat API
- Route: POST /api/v1/companion/chat
  - Purpose: Stream companion chat responses with SSE.
  - Auth: Required.
  - Request: CompanionChatRequest
  - Response: text/event-stream
  - Errors: 422 EMPTY_MESSAGE
  - SSE Events: delta (incremental text), meta (session info), done, error

Session management:
- Automatic session creation when session_id is omitted or expired.
- Relationship-aware conversations with match_id context.
- Real-time streaming with proper error handling and recovery.

**Section sources**
- [companion.py:33-75](file://backend/app/api/companion.py#L33-L75)
- [companion.py](file://backend/app/schemas/companion.py)
- [companion_service.py](file://backend/app/services/companion_service.py)

### System Administration API
- Route: GET /api/v1/system/health/llm
  - Purpose: Health probe for the LLM service.
  - Response: Dictionary indicating health status.
- Route: GET /healthz
  - Purpose: General backend health check.
  - Response: {"status": "ok"}

Security and configuration:
- LLM health relies on configured provider endpoints and keys.
- Health endpoints are public and do not require authentication.

**Section sources**
- [system.py:8-11](file://backend/app/api/system.py#L8-L11)
- [main.py:118-121](file://backend/app/main.py#L118-L121)
- [llm_service.py](file://backend/app/services/llm_service.py)

## Dependency Analysis
The API depends on configuration-driven settings, database and Redis connections, and a suite of services. The main application wires routers, middleware, and exception handlers. Routers depend on schemas for validation and services for business logic.

```mermaid
graph TB
CFG["Settings<br/>config.py"] --> APP["FastAPI App<br/>main.py"]
APP --> RT["Routers<br/>api/*"]
RT --> SCH["Schemas<br/>schemas/*"]
RT --> SVC["Services<br/>services/*"]
SVC --> DB["Database<br/>db/database.py"]
SVC --> RD["Redis<br/>db/redis.py"]
SVC --> LOG["Logging Utils<br/>utils/logging.py"]
SVC --> CTX["Request Context<br/>utils/request_context.py"]
```

**Diagram sources**
- [config.py](file://backend/app/config.py#L19)
- [main.py:48-71](file://backend/app/main.py#L48-L71)
- [database.py](file://backend/app/db/database.py)
- [redis.py](file://backend/app/db/redis.py)
- [logging.py](file://backend/app/utils/logging.py)
- [request_context.py](file://backend/app/utils/request_context.py)

**Section sources**
- [main.py:48-71](file://backend/app/main.py#L48-L71)
- [config.py](file://backend/app/config.py#L19)

## Performance Considerations
- Streaming Responses: Chat streaming and voice text-turn endpoints use Server-Sent Events with explicit caching headers to prevent buffering and enable real-time delivery.
- Background Tasks: Voice turn commits schedule background memory extraction to avoid blocking the request path.
- Session Reactivation: Voice text-turn reactivates sessions when closed to maintain continuity without requiring prior open calls.
- Provider Metadata: Latency metrics can be captured from provider metadata to inform performance monitoring.
- Caching: AI daily questions and discover topics use Redis caching with appropriate TTL strategies.
- Database Optimization: Session listing endpoints use pagination and filtering to manage large conversation histories.

## Troubleshooting Guide
Common issues and resolutions:
- Validation Failures: Requests failing schema validation return 422 with a structured error payload containing field-level details.
- Unhandled Exceptions: Unexpected errors are logged and returned as 500 with a standardized ErrorResponse.
- Authentication Errors: Token expiration or invalid tokens on GET /chat/stream return 401 with specific codes.
- Voice Session Errors: Not found, closed, or conflict scenarios return 404/409/422 with descriptive codes.
- File Upload Issues: Large files exceed size limits, unsupported formats trigger appropriate HTTP errors.
- Service Availability: ASR and LLM services may return 503 when external providers are unavailable.

Operational checks:
- Confirm API prefix (/api/v1) and CORS origins are correctly configured.
- Verify JWT secret and provider keys are set appropriately per environment.
- Use /healthz and /system/health/llm to validate service availability.
- Monitor Redis connectivity for caching features.

**Section sources**
- [main.py:86-115](file://backend/app/main.py#L86-L115)
- [chat.py:122-170](file://backend/app/api/chat.py#L122-L170)
- [voice.py:501-667](file://backend/app/api/voice.py#L501-L667)
- [error.py](file://backend/app/schemas/error.py)

## Conclusion
The backend exposes a comprehensive set of FastAPI endpoints covering authentication, chat, voice control plane, user management, match discovery, decision engine, heartbeat communication, conversation management, verification workflows, AI auxiliary services, and system administration. It emphasizes robust validation, standardized error handling, and clear separation of concerns through schemas and services. Configuration-driven versioning and security settings support secure deployments across environments. The modular architecture with 14 registered routers provides scalable functionality for the complete relationship matching and communication platform.

## Appendices

### API Versioning Strategy
- The API base path is configurable and defaults to /api/v1.
- All endpoints are mounted under this prefix, enabling controlled version upgrades.

**Section sources**
- [config.py](file://backend/app/config.py#L19)
- [main.py:58-71](file://backend/app/main.py#L58-L71)

### Rate Limiting
- No built-in rate limiting is present in the provided code. Consider integrating middleware or platform-level controls as needed.

### Security Considerations
- JWT configuration includes algorithm, expiration, and secret management.
- Environment-specific validations enforce non-default secrets outside development.
- Realtime voice session policies and limits are configurable.
- Admin endpoints use HMAC-based key validation to prevent timing attacks.
- File upload validation prevents malicious content and excessive sizes.

**Section sources**
- [config.py:50-68](file://backend/app/config.py#L50-L68)
- [config.py:75-85](file://backend/app/config.py#L75-L85)
- [verification.py:116-122](file://backend/app/api/verification.py#L116-122)

### Client Integration Examples
- Authentication:
  - Step 1: Obtain a WeChat code from the client.
  - Step 2: POST /api/v1/auth/wx_login with {"code": "<wechat_code>"}.
  - Step 3: Store the returned Bearer token and attach it to Authorization headers for protected routes.
- Chat Streaming:
  - Method: POST /api/v1/chat/stream with {"match_id": 123, "prompt": "Hello"}.
  - Alternative for browsers: GET /api/v1/chat/stream?match_id=123&token=<jwt>&prompt=Hello.
- Voice Control Plane:
  - Bootstrap: POST /api/v1/voice/session/bootstrap with session and provider preferences.
  - Text Turn: POST /api/v1/voice/text-turn to submit text and stream replies.
  - Commit Turn: POST /api/v1/voice/turns to finalize a turn with timestamps and transcripts.
- User Management:
  - Profile Update: PATCH /api/v1/user/me with profile fields.
  - Avatar Upload: POST /api/v1/user/avatar with multipart form data.
- Match Discovery:
  - Get Recommendations: GET /api/v1/match/ with authentication.
  - Set Preferences: PATCH /api/v1/match/preferences with preference data.
- AI Services:
  - Speech Recognition: POST /api/v1/ai/speech-to-text with audio file.
  - Daily Question: GET /api/v1/ai/daily-question for personalized question.
  - Topic Suggestions: GET /api/v1/ai/discover-topics for conversation starters.

### Endpoint Reference Summary
- Authentication
  - POST /api/v1/auth/wx_login
- Chat
  - POST /api/v1/chat/suggest
  - POST /api/v1/chat/send-demo
  - POST /api/v1/chat/stream
  - GET /api/v1/chat/stream
- Voice Control Plane
  - POST /api/v1/voice/session/bootstrap
  - POST /api/v1/voice/session/open
  - POST /api/v1/voice/turns
  - POST /api/v1/voice/text-turn
- User Management
  - GET /api/v1/user/me
  - PATCH /api/v1/user/me
  - GET /api/v1/user/{user_id}
  - PATCH /api/v1/user/{user_id}
  - DELETE /api/v1/user/me
  - POST /api/v1/user/avatar
  - GET /api/v1/user/onboard-session
  - POST /api/v1/user/onboard-chat
  - POST /api/v1/user/onboard
  - GET /api/v1/user/relationship-profile
  - PATCH /api/v1/user/relationship-profile
  - GET /api/v1/user/settings
  - PATCH /api/v1/user/settings
- Match Discovery
  - GET /api/v1/match/
  - GET /api/v1/match/preferences
  - PATCH /api/v1/match/preferences
  - POST /api/v1/match/{match_id}/confirm
  - PATCH /api/v1/match/{match_id}/priority
  - POST /api/v1/match/{match_id}/feedback
  - GET /api/v1/match/received-interests
  - GET /api/v1/match/feedback-tags
- Decision Engine
  - GET /api/v1/decision/{match_id}
  - POST /api/v1/decision/{match_id}/heartbeat
- Heartbeat Communication
  - GET /api/v1/heartbeat/matches
  - GET /api/v1/heartbeat/{match_id}/messages
  - POST /api/v1/heartbeat/{match_id}/messages
  - POST /api/v1/heartbeat/{match_id}/ai-suggestions
- Conversation Management
  - POST /api/v1/conversation/sessions
  - GET /api/v1/conversation/sessions
  - GET /api/v1/conversation/sessions/{session_id}
  - POST /api/v1/conversation/sessions/{session_id}/turns
  - POST /api/v1/conversation/sessions/{session_id}/finalize
  - DELETE /api/v1/conversation/sessions/{session_id}
  - GET /api/v1/conversation/sessions/{session_id}/delete-risk
  - POST /api/v1/conversation/sessions/clear
  - GET /api/v1/conversation/sessions/clear-stats
- Verification
  - POST /api/v1/verify/upload
  - GET /api/v1/verify/status
  - GET /api/v1/verify/status/{user_id}
  - PATCH /api/v1/verify/{doc_id}/review
- AI Auxiliary Services
  - POST /api/v1/ai/speech-to-text
  - GET /api/v1/ai/daily-question
  - POST /api/v1/ai/daily-question/answer
  - GET /api/v1/ai/discover-topics
- Companion Chat
  - POST /api/v1/companion/chat
- System
  - GET /api/v1/system/health/llm
  - GET /healthz