# Security and Privacy

<cite>
**Referenced Files in This Document**
- [backend/app/api/deps.py](file://backend/app/api/deps.py)
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/services/auth_service.py](file://backend/app/services/auth_service.py)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/utils/errors.py](file://backend/app/utils/errors.py)
- [backend/app/services/memory_service.py](file://backend/app/services/memory_service.py)
- [miniprogram/api/auth.ts](file://miniprogram/api/auth.ts)
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [ios/harmonix/harmonix/IntroView.swift](file://ios/harmonix/harmonix/IntroView.swift)
- [docs/spec-voice-assistant-identity-tightening.md](file://docs/spec-voice-assistant-identity-tightening.md)
- [docs/doubao-voice-auth-research.md](file://docs/doubao-voice-auth-research.md)
- [backend/tests/test_voice_api.py](file://backend/tests/test_voice_api.py)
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
This document provides comprehensive security and privacy documentation for Harmonix. It covers authentication and authorization mechanisms, JWT token lifecycle and management, session security, data protection and redaction, privacy controls, compliance considerations, voice assistant identity tightening, research findings related to provider authentication, encryption and secure communication, and user consent management. The goal is to make security practices understandable for both technical and non-technical stakeholders while remaining grounded in the repository’s actual implementation.

## Project Structure
Harmonix comprises:
- A Python FastAPI backend with authentication, authorization, and data services
- A React frontend and a WeChat Mini Program client
- An iOS native app
- Research and specification documents for voice assistant identity tightening and provider authentication

```mermaid
graph TB
subgraph "Clients"
MP["Mini Program"]
FE["React Frontend"]
IOS["iOS App"]
end
subgraph "Backend"
API["FastAPI Endpoints"]
AUTH["Auth Service"]
DEPS["Auth Dependencies"]
CFG["Config"]
DB["PostgreSQL"]
RDS["Redis"]
end
MP --> API
FE --> API
IOS --> API
API --> AUTH
API --> DEPS
AUTH --> DB
AUTH --> CFG
API --> DB
API --> RDS
```

**Diagram sources**
- [backend/app/api/auth.py:1-48](file://backend/app/api/auth.py#L1-L48)
- [backend/app/api/deps.py:1-61](file://backend/app/api/deps.py#L1-L61)
- [backend/app/services/auth_service.py:1-144](file://backend/app/services/auth_service.py#L1-L144)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)

**Section sources**
- [backend/app/api/auth.py:1-48](file://backend/app/api/auth.py#L1-L48)
- [backend/app/api/deps.py:1-61](file://backend/app/api/deps.py#L1-L61)
- [backend/app/services/auth_service.py:1-144](file://backend/app/services/auth_service.py#L1-L144)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)

## Core Components
- Authentication and Authorization
  - WeChat Mini Program login flow exchanges a one-time code for a stable identifier, upserts a user, and issues a signed JWT for subsequent requests.
  - Protected routes depend on a Bearer JWT validated centrally; invalid/expired tokens yield 401 Unauthorized.
- Token Management
  - JWT issuance and decoding are handled by the auth service and dependency layer respectively.
  - Token lifetime and signing keys are configured centrally.
- Session Security
  - Clients store tokens securely (Mini Program and iOS); backend enforces bearer authentication on protected routes.
- Data Protection
  - Sensitive content redaction occurs before persistence in memory writes.
- Privacy Controls and Consent
  - iOS surfaces a privacy information action in the onboarding flow.
- Voice Assistant Identity Tightening
  - Research documents outline constraints and preferred short-lived provider credential exchange to reduce long-lived credential exposure on clients.

**Section sources**
- [backend/app/api/auth.py:1-48](file://backend/app/api/auth.py#L1-L48)
- [backend/app/api/deps.py:1-61](file://backend/app/api/deps.py#L1-L61)
- [backend/app/services/auth_service.py:1-144](file://backend/app/services/auth_service.py#L1-L144)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/services/memory_service.py:222-260](file://backend/app/services/memory_service.py#L222-L260)
- [ios/harmonix/harmonix/IntroView.swift:110-122](file://ios/harmonix/harmonix/IntroView.swift#L110-L122)
- [docs/spec-voice-assistant-identity-tightening.md](file://docs/spec-voice-assistant-identity-tightening.md)

## Architecture Overview
The authentication and authorization flow integrates the client, backend, and external identity provider (WeChat), with centralized token validation and secure storage on clients.

```mermaid
sequenceDiagram
participant MP as "Mini Program"
participant API as "Auth Endpoint"
participant WX as "WeChat jscode2session"
participant AS as "Auth Service"
participant DB as "PostgreSQL"
participant CFG as "Config"
MP->>API : "POST /auth/wx_login {code}"
API->>AS : "wx_login(code)"
AS->>CFG : "read app credentials"
AS->>WX : "exchange code for openid"
WX-->>AS : "openid"
AS->>DB : "upsert user by openid"
DB-->>AS : "user_id"
AS->>AS : "issue JWT for user_id"
AS-->>API : "access_token, user_id, is_new_user"
API-->>MP : "WxLoginResponse {access_token, user_id, is_new_user}"
Note over MP,API : "Subsequent requests include Authorization : Bearer <token>"
```

**Diagram sources**
- [backend/app/api/auth.py:16-48](file://backend/app/api/auth.py#L16-L48)
- [backend/app/services/auth_service.py:132-144](file://backend/app/services/auth_service.py#L132-L144)
- [backend/app/config.py](file://backend/app/config.py)

**Section sources**
- [backend/app/api/auth.py:1-48](file://backend/app/api/auth.py#L1-L48)
- [backend/app/services/auth_service.py:1-144](file://backend/app/services/auth_service.py#L1-L144)
- [backend/app/config.py](file://backend/app/config.py)

## Detailed Component Analysis

### Authentication and Authorization Mechanisms
- WeChat Login Flow
  - The Mini Program obtains a one-time code via WeChat APIs, sends it to the backend, which exchanges it for an openid, upserts a user, and issues a JWT.
  - In development, the backend accepts a pre-hashed openid directly to simplify local testing.
- Centralized Bearer Validation
  - A shared dependency extracts and validates the Bearer token; missing or invalid tokens return 401 Unauthorized.
- Token Issuance and Decoding
  - The auth service issues JWTs containing the user identifier; the dependency layer decodes and verifies them.

```mermaid
flowchart TD
Start(["Client Login"]) --> GetCode["Obtain WeChat code"]
GetCode --> PostCode["POST /auth/wx_login {code}"]
PostCode --> Exchange["Exchange code for openid"]
Exchange --> Upsert["Upsert user by openid"]
Upsert --> Issue["Issue JWT for user_id"]
Issue --> Store["Client stores access_token"]
Store --> SubReq["Protected requests include Bearer token"]
SubReq --> Validate["Validate token via dependency"]
Validate --> |Valid| Proceed["Proceed to route handler"]
Validate --> |Invalid| Deny["401 Unauthorized"]
```

**Diagram sources**
- [backend/app/api/auth.py:16-48](file://backend/app/api/auth.py#L16-L48)
- [backend/app/api/deps.py:31-61](file://backend/app/api/deps.py#L31-L61)
- [backend/app/services/auth_service.py:132-144](file://backend/app/services/auth_service.py#L132-L144)

**Section sources**
- [backend/app/api/auth.py:1-48](file://backend/app/api/auth.py#L1-L48)
- [backend/app/api/deps.py:1-61](file://backend/app/api/deps.py#L1-L61)
- [backend/app/services/auth_service.py:1-144](file://backend/app/services/auth_service.py#L1-L144)
- [miniprogram/api/auth.ts:1-22](file://miniprogram/api/auth.ts#L1-L22)

### JWT Token Management
- Issuance
  - The auth service generates a JWT for the authenticated user identifier.
- Validation
  - The dependency layer decodes the JWT and handles expiration and invalid signature errors.
- Storage
  - The Mini Program receives and stores the token for subsequent requests.
- Security Notes
  - Centralized validation ensures all protected routes rely on a single, robust check.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Deps as "get_current_user"
participant JWT as "decode_jwt"
Client->>Deps : "Authorization : Bearer <token>"
Deps->>JWT : "decode_jwt(credentials)"
alt "Expired or invalid"
JWT-->>Deps : "raise error"
Deps-->>Client : "401 Unauthorized"
else "Valid"
JWT-->>Deps : "user_id"
Deps-->>Client : "proceed to route"
end
```

**Diagram sources**
- [backend/app/api/deps.py:31-61](file://backend/app/api/deps.py#L31-L61)
- [backend/app/services/auth_service.py:132-144](file://backend/app/services/auth_service.py#L132-L144)

**Section sources**
- [backend/app/api/deps.py:1-61](file://backend/app/api/deps.py#L1-L61)
- [backend/app/services/auth_service.py:1-144](file://backend/app/services/auth_service.py#L1-L144)

### Session Security
- Client-Side Token Storage
  - The Mini Program stores the returned JWT for subsequent requests.
  - The iOS app uses a keychain-backed store for secure token persistence.
- Backend Enforcement
  - All protected routes require a valid Bearer token; missing or invalid tokens are rejected with 401 Unauthorized.

```mermaid
classDiagram
class KeychainStore {
+set(value, key) void
+get(key) String?
}
class AuthEndpoint {
+wx_login(payload) WxLoginResponse
}
class AuthDependency {
+get_current_user(credentials) int
}
AuthEndpoint --> AuthDependency : "protected routes depend on"
AuthDependency --> KeychainStore : "client stores token"
```

**Diagram sources**
- [ios/harmonix/harmonix/Services.swift:29-62](file://ios/harmonix/harmonix/Services.swift#L29-L62)
- [backend/app/api/auth.py:16-48](file://backend/app/api/auth.py#L16-L48)
- [backend/app/api/deps.py:31-61](file://backend/app/api/deps.py#L31-L61)

**Section sources**
- [miniprogram/api/auth.ts:1-22](file://miniprogram/api/auth.ts#L1-L22)
- [ios/harmonix/harmonix/Services.swift:29-62](file://ios/harmonix/harmonix/Services.swift#L29-L62)
- [backend/app/api/deps.py:1-61](file://backend/app/api/deps.py#L1-L61)

### Data Protection Measures and Privacy Controls
- Sensitive Content Redaction
  - Before persisting memory records, sensitive patterns are redacted from content and descriptions.
- Privacy Information Access
  - The iOS onboarding screen includes a dedicated action to view privacy and data notices.

```mermaid
flowchart TD
A["Memory Write Request"] --> B["Validate Confidence Threshold"]
B --> C{"Confidence >= threshold?"}
C --> |No| D["Skip Write"]
C --> |Yes| E["Redact Sensitive Patterns"]
E --> F["Persist Memory Record"]
```

**Diagram sources**
- [backend/app/services/memory_service.py:222-260](file://backend/app/services/memory_service.py#L222-L260)

**Section sources**
- [backend/app/services/memory_service.py:222-260](file://backend/app/services/memory_service.py#L222-L260)
- [ios/harmonix/harmonix/IntroView.swift:110-122](file://ios/harmonix/harmonix/IntroView.swift#L110-L122)

### Compliance Considerations
- Data Minimization and Retention
  - Low-confidence memories are not persisted, reducing stored data volume.
- Consent and Transparency
  - Users can access privacy information directly from the iOS onboarding UI.
- Provider Credential Exposure
  - Research documents emphasize avoiding long-lived provider credentials on clients and favoring short-lived credentials issued by the backend.

**Section sources**
- [backend/app/services/memory_service.py:222-260](file://backend/app/services/memory_service.py#L222-L260)
- [ios/harmonix/harmonix/IntroView.swift:110-122](file://ios/harmonix/harmonix/IntroView.swift#L110-L122)
- [docs/spec-voice-assistant-identity-tightening.md](file://docs/spec-voice-assistant-identity-tightening.md)
- [docs/doubao-voice-auth-research.md:30-141](file://docs/doubao-voice-auth-research.md#L30-L141)

### Voice Assistant Identity Tightening and Research Findings
- Identity Tightening Goals
  - Reduce long-lived credential exposure on clients by issuing short-lived provider credentials from the backend.
- Research Outcomes
  - Doubao’s public documentation indicates application-scoped credentials rather than per-session short-lived tokens.
  - The official iOS SDK expects provider credentials on-device, which increases exposure risk.
  - Token-based authentication is recommended over signature-based approaches to minimize secret exposure.

```mermaid
flowchart TD
Start(["Voice Session Init"]) --> Bootstrap["Backend Issues Short-lived Provider Credential"]
Bootstrap --> Connect["iOS Connects Directly to Provider"]
Connect --> Commit["Commit Final Turns to Backend"]
Commit --> Finalize["Finalize Session via Backend"]
Finalize --> End(["Secure Execution with Reduced Client Exposure"])
style Start fill:none,stroke:#333
style End fill:none,stroke:#333
```

**Diagram sources**
- [docs/spec-voice-assistant-identity-tightening.md](file://docs/spec-voice-assistant-identity-tightening.md)
- [docs/doubao-voice-auth-research.md:30-141](file://docs/doubao-voice-auth-research.md#L30-L141)

**Section sources**
- [docs/spec-voice-assistant-identity-tightening.md](file://docs/spec-voice-assistant-identity-tightening.md)
- [docs/doubao-voice-auth-research.md:30-141](file://docs/doubao-voice-auth-research.md#L30-L141)

### Secure Communication Protocols and Encryption
- Transport Security
  - The backend enforces bearer authentication; ensure HTTPS/TLS termination at ingress and internal transport.
- Data-at-Rest
  - PostgreSQL and Redis are used for persistence; configure encrypted backups and access controls.
- Client-Side Secrets
  - Avoid embedding long-lived provider secrets in clients; prefer backend-issued short-lived credentials.

**Section sources**
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [docs/doubao-voice-auth-research.md:127-141](file://docs/doubao-voice-auth-research.md#L127-L141)

### User Consent Management
- Consent Visibility
  - Provide a clear path to privacy information in the iOS onboarding UI.
- Minimal Data Collection
  - Persist only high-confidence memories to limit data retention.

**Section sources**
- [ios/harmonix/harmonix/IntroView.swift:110-122](file://ios/harmonix/harmonix/IntroView.swift#L110-L122)
- [backend/app/services/memory_service.py:222-260](file://backend/app/services/memory_service.py#L222-L260)

## Dependency Analysis
The authentication pipeline depends on configuration, external identity provider APIs, and database operations. Centralized dependency validation ensures consistent enforcement across protected routes.

```mermaid
graph LR
CFG["Config"] --> AS["Auth Service"]
WX["WeChat jscode2session"] --> AS
AS --> DB["PostgreSQL"]
API["Auth Endpoint"] --> AS
API --> DEPS["get_current_user"]
DEPS --> JWT["decode_jwt"]
JWT --> API
```

**Diagram sources**
- [backend/app/services/auth_service.py:1-144](file://backend/app/services/auth_service.py#L1-L144)
- [backend/app/api/auth.py:1-48](file://backend/app/api/auth.py#L1-L48)
- [backend/app/api/deps.py:1-61](file://backend/app/api/deps.py#L1-L61)
- [backend/app/config.py](file://backend/app/config.py)

**Section sources**
- [backend/app/services/auth_service.py:1-144](file://backend/app/services/auth_service.py#L1-L144)
- [backend/app/api/auth.py:1-48](file://backend/app/api/auth.py#L1-L48)
- [backend/app/api/deps.py:1-61](file://backend/app/api/deps.py#L1-L61)
- [backend/app/config.py](file://backend/app/config.py)

## Performance Considerations
- Token Validation Overhead
  - Centralized JWT decoding is lightweight; ensure efficient error handling and minimal retries.
- Database Operations
  - Upsert and memory writes should leverage appropriate indexing and batch operations where applicable.
- Voice Sessions
  - Direct provider connections reduce backend proxy overhead; ensure reliable connectivity and circuit-breaking for provider failures.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- 401 Unauthorized on Protected Routes
  - Causes: Missing Authorization header, malformed token, expired token, or decoding failure.
  - Resolution: Re-authenticate via the login endpoint; ensure token storage and transmission are intact.
- WeChat Login Failures
  - Causes: Invalid code, upstream WeChat API errors, or misconfigured app credentials.
  - Resolution: Verify app credentials and network reachability; inspect service logs for error codes.
- Token Storage Issues (iOS)
  - Causes: Keychain access failures or missing stored values.
  - Resolution: Confirm keychain availability and re-authentication flow.

**Section sources**
- [backend/app/api/deps.py:31-61](file://backend/app/api/deps.py#L31-L61)
- [backend/app/api/auth.py:16-48](file://backend/app/api/auth.py#L16-L48)
- [backend/app/utils/errors.py](file://backend/app/utils/errors.py)
- [ios/harmonix/harmonix/Services.swift:29-62](file://ios/harmonix/harmonix/Services.swift#L29-L62)

## Conclusion
Harmonix implements a clear, centralized authentication and authorization model using WeChat-based login and JWT bearer tokens. Client applications securely store tokens, and the backend enforces consistent validation across protected routes. Data protection includes sensitive content redaction and data minimization, while privacy controls expose a clear path to privacy information. Research into voice assistant identity tightening highlights the preference for short-lived provider credentials to reduce long-lived secret exposure on clients. Adhering to these practices strengthens security posture and supports privacy compliance.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices
- Example Test Coverage for Voice API Behavior
  - Tests demonstrate expected SSE metadata and onboarding state transitions during voice interactions, supporting confidence thresholds and memory versioning.

**Section sources**
- [backend/tests/test_voice_api.py:1243-1268](file://backend/tests/test_voice_api.py#L1243-L1268)