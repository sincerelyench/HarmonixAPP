# Session Broker Service

<cite>
**Referenced Files in This Document**
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [auth_service.py](file://backend/app/services/auth_service.py)
- [auth.py](file://backend/app/api/auth.py)
- [user.py](file://backend/app/api/user.py)
- [user.py](file://backend/app/models/user.py)
- [chat.py](file://backend/app/models/chat.py)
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
This document describes the session broker service that coordinates user sessions across multiple platforms (web, iOS, and mini-program). It focuses on the provider session broker implementation, session lifecycle management, and cross-platform session synchronization. It also explains how the service maintains consistent user state and integrates with the relationship profile service to manage shared user data across platforms.

The session broker acts as a lightweight adapter that issues provider connection metadata for direct client-side connections to voice services. It does not own conversation state or memory logic; instead, it centralizes provider configuration and emits platform-specific connection parameters.

## Project Structure
The session broker and related services reside in the backend Python application under the services and API layers. The key areas involved are:
- Provider session broker service: responsible for issuing provider sessions and building engine payloads
- Authentication service: handles WeChat mini-program login and JWT issuance
- Relationship profile service: manages shared relationship-related user data
- API endpoints: expose authentication and user profile operations used by clients

```mermaid
graph TB
subgraph "Backend"
PSB["ProviderSessionBroker<br/>provider_session_broker.py"]
RPS["RelationshipProfileService<br/>relationship_profile_service.py"]
AS["AuthService<br/>auth_service.py"]
API_AUTH["Auth API<br/>auth.py"]
API_USER["User API<br/>user.py"]
MODELS_USER["Models: User, Traits, Profiles<br/>models/user.py"]
MODELS_CHAT["Models: Conversations<br/>models/chat.py"]
end
API_AUTH --> AS
AS --> MODELS_USER
API_USER --> RPS
RPS --> MODELS_USER
API_USER --> MODELS_CHAT
API_USER --> MODELS_USER
```

**Diagram sources**
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [auth_service.py](file://backend/app/services/auth_service.py)
- [auth.py](file://backend/app/api/auth.py)
- [user.py](file://backend/app/api/user.py)
- [user.py](file://backend/app/models/user.py)
- [chat.py](file://backend/app/models/chat.py)

**Section sources**
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [auth_service.py](file://backend/app/services/auth_service.py)
- [auth.py](file://backend/app/api/auth.py)
- [user.py](file://backend/app/api/user.py)
- [user.py](file://backend/app/models/user.py)
- [chat.py](file://backend/app/models/chat.py)

## Core Components
- ProviderSessionBroker: Issues provider sessions with connection metadata and optional start engine payload. Supports two modes:
  - Realtime voice mode: returns WebSocket URLs, tokens, and a structured start engine payload
  - Listening record mode (SAUC ASR): returns direct WebSocket parameters for streaming ASR
- RelationshipProfileService: Retrieves and updates a user’s relationship profile, deriving it from traits when a persisted profile is missing
- AuthService: Implements WeChat mini-program login flow and JWT issuance for authenticated sessions
- API endpoints: Expose authentication and user profile operations used by clients

Key responsibilities:
- Session creation: ProviderSessionBroker builds ProviderSession objects with provider-specific parameters
- Authentication flow: AuthService authenticates mini-program users and issues JWTs
- Cross-platform session synchronization: ProviderSessionBroker centralizes provider configuration so clients on web/iOS/mini-program can connect consistently
- Persistence and cleanup: RelationshipProfileService persists relationship profiles; user modeling services maintain traits and embeddings; conversation records are stored for history

**Section sources**
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [auth_service.py](file://backend/app/services/auth_service.py)
- [auth.py](file://backend/app/api/auth.py)
- [user.py](file://backend/app/api/user.py)

## Architecture Overview
The session broker service sits between client applications and provider services. Clients request a session with a specific mode and provider, and the broker returns connection parameters. For realtime voice sessions, it also constructs a start engine payload tailored to the provider.

```mermaid
sequenceDiagram
participant MP as "Mini Program Client"
participant API as "Auth API"
participant AUTH as "AuthService"
participant PSB as "ProviderSessionBroker"
participant Settings as "Settings"
MP->>API : "POST /auth/wx_login"
API->>AUTH : "wx_login(code)"
AUTH->>AUTH : "_exchange_code_for_openid()"
AUTH->>AUTH : "_upsert_user_by_openid()"
AUTH->>AUTH : "_issue_jwt(user_id)"
AUTH-->>API : "(access_token, user_id, is_new_user)"
API-->>MP : "WxLoginResponse"
Note over MP,PSB : "After authentication, request a session"
MP->>PSB : "issue_session(user_id, mode, provider)"
PSB->>Settings : "read provider configs"
Settings-->>PSB : "ws_url, ws_uri, tokens, ids"
PSB->>PSB : "_build_start_engine_payload()"
PSB-->>MP : "ProviderSession"
```

**Diagram sources**
- [auth.py](file://backend/app/api/auth.py)
- [auth_service.py](file://backend/app/services/auth_service.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)

## Detailed Component Analysis

### Provider Session Broker
The ProviderSessionBroker encapsulates provider configuration and emits ProviderSession objects. It supports:
- Realtime voice sessions: returns WebSocket URLs, tokens, and a structured start engine payload
- Listening record sessions (SAUC ASR): returns direct WebSocket parameters for streaming ASR

```mermaid
classDiagram
class ProviderSessionBroker {
+issue_session(user_id, mode, provider, match_id) ProviderSession
-_issue_sauc_session(user_id, provider) ProviderSession
-_build_start_engine_payload(user_id, mode) dict
}
class ProviderSession {
+string provider
+string connection_mode
+string ws_url
+string ws_uri
+string api_key
+string app_id
+string app_key
+string access_token
+string resource_id
+string session_token
+datetime expires_at
+string provider_session_id
+dict start_engine_payload
}
ProviderSessionBroker --> ProviderSession : "creates"
```

**Diagram sources**
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)

Key behaviors:
- Validates provider configuration and raises a specific exception if missing
- Builds a start engine payload with dialog, ASR, TTS, and client identifiers
- Emits connection metadata appropriate for client-managed SDK or direct WebSocket ASR

Lifecycle and error handling:
- If provider parameters are missing, logs a failure event and raises a ProviderSessionIssue
- Successful issuance logs a success event with outcome details

**Section sources**
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)

### Relationship Profile Service
The RelationshipProfileService manages relationship-related user data that is shared across platforms. It can derive a profile from user traits when a persisted profile is absent.

```mermaid
classDiagram
class RelationshipProfileService {
+get_profile(db, user_id) RelationshipProfileResponse
+patch_profile(db, user_id, payload) RelationshipProfileResponse
-_to_response(row) RelationshipProfileResponse
-_derive_from_traits(user_id, traits) RelationshipProfileResponse
}
class UserRelationshipProfile {
+int user_id
+list self_profile
+list ideal_partner_profile
+list relationship_priorities
+list growth_plan
+string source
+datetime created_at
+datetime updated_at
}
class UserTrait {
+int user_id
+string trait_key
+float trait_value
+string trait_text
+float confidence
+datetime updated_at
+datetime last_validated_at
}
RelationshipProfileService --> UserRelationshipProfile : "reads/writes"
RelationshipProfileService --> UserTrait : "derives from"
```

**Diagram sources**
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [user.py](file://backend/app/models/user.py)

Behavior highlights:
- get_profile returns a persisted profile if present; otherwise derives from traits
- patch_profile updates fields and timestamps, creating a new profile if none exists
- Derivation logic maps specific traits to profile categories (self, ideal partner, priorities, growth)

**Section sources**
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [user.py](file://backend/app/models/user.py)

### Authentication Service (WeChat Mini Program)
The AuthService implements the WeChat mini-program login flow and issues JWTs for authenticated sessions.

```mermaid
sequenceDiagram
participant MP as "Mini Program"
participant API as "Auth API"
participant AUTH as "AuthService"
participant WX as "WeChat jscode2session"
participant DB as "Database"
MP->>API : "POST /auth/wx_login"
API->>AUTH : "wx_login(code)"
AUTH->>AUTH : "_exchange_code_for_openid(code)"
alt "Credentials configured"
AUTH->>WX : "GET jscode2session"
WX-->>AUTH : "openid"
else "Dev fallback"
AUTH->>AUTH : "use code as openid"
end
AUTH->>DB : "_upsert_user_by_openid(openid)"
DB-->>AUTH : "User"
AUTH->>AUTH : "_issue_jwt(user_id)"
AUTH-->>API : "(access_token, user_id, is_new_user)"
API-->>MP : "WxLoginResponse"
```

**Diagram sources**
- [auth.py](file://backend/app/api/auth.py)
- [auth_service.py](file://backend/app/services/auth_service.py)

Operational notes:
- Uses WeChat’s jscode2session endpoint when credentials are configured
- Provides a development fallback to accept a pre-hashed openid directly
- Upserts user records keyed by openid and issues a signed JWT with expiration

**Section sources**
- [auth_service.py](file://backend/app/services/auth_service.py)
- [auth.py](file://backend/app/api/auth.py)

### Cross-Platform Session Synchronization
The session broker ensures consistent user state across platforms by:
- Centralizing provider configuration and emitting standardized ProviderSession objects
- Returning connection metadata that clients on web, iOS, and mini-program can consume uniformly
- Supporting both realtime voice and listening record modes to accommodate diverse client needs

```mermaid
flowchart TD
Start(["Client Request"]) --> Mode{"Mode?"}
Mode --> |Realtime Voice| BuildPayload["Build Start Engine Payload"]
Mode --> |Listening Record| DirectWS["Direct WebSocket ASR"]
BuildPayload --> ValidateCfg["Validate Provider Config"]
DirectWS --> ValidateCfg
ValidateCfg --> CfgOK{"Config OK?"}
CfgOK --> |No| RaiseErr["Raise ProviderSessionIssue"]
CfgOK --> |Yes| Emit["Emit ProviderSession"]
RaiseErr --> End(["End"])
Emit --> End
```

**Diagram sources**
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)

**Section sources**
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)

## Dependency Analysis
The session broker service depends on configuration settings for provider parameters and logs structured events for observability. The relationship profile service depends on user and trait models to derive and persist relationship profiles. The authentication service depends on WeChat APIs and the database to manage user identities.

```mermaid
graph TB
PSB["ProviderSessionBroker"]
CFG["Settings"]
LOG["Logger"]
RPS["RelationshipProfileService"]
UModel["User Model"]
TModel["Trait Model"]
AS["AuthService"]
WX["WeChat API"]
PSB --> CFG
PSB --> LOG
RPS --> UModel
RPS --> TModel
AS --> WX
AS --> UModel
```

**Diagram sources**
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [auth_service.py](file://backend/app/services/auth_service.py)
- [user.py](file://backend/app/models/user.py)

**Section sources**
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [auth_service.py](file://backend/app/services/auth_service.py)
- [user.py](file://backend/app/models/user.py)

## Performance Considerations
- Provider configuration checks: The session broker validates required parameters early and logs failures to avoid wasted client retries
- Minimal state: The broker does not store session state; it only emits connection metadata, reducing server memory footprint
- Payload construction: Start engine payload is built once per request and returned as part of ProviderSession, avoiding repeated network calls
- JWT issuance: Authentication service keeps token expiration aligned with settings to balance security and usability

## Troubleshooting Guide
Common issues and resolutions:
- Provider not configured: If required provider parameters are missing, the session broker logs a failure event and raises a ProviderSessionIssue. Ensure provider configuration is present in settings.
- WeChat login failures: If WeChat jscode2session returns an error, the authentication service logs the error and raises a ValueError. Verify app credentials and network connectivity.
- Relationship profile not found: If a user lacks a persisted relationship profile, the service derives it from traits. Confirm that traits exist for the user.

**Section sources**
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [auth_service.py](file://backend/app/services/auth_service.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)

## Conclusion
The session broker service provides a centralized mechanism for issuing provider sessions and maintaining consistent user state across web, iOS, and mini-program platforms. By returning standardized connection metadata and constructing provider-specific payloads, it simplifies client integrations while preserving flexibility. Combined with the relationship profile service and authentication flow, it forms a cohesive foundation for cross-platform session synchronization and shared user data management.