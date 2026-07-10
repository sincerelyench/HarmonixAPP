# Verification System

<cite>
**Referenced Files in This Document**
- [backend/app/api/verification.py](file://backend/app/api/verification.py)
- [backend/app/models/verification.py](file://backend/app/models/verification.py)
- [backend/app/schemas/verification.py](file://backend/app/schemas/verification.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/schemas/auth.py](file://backend/app/schemas/auth.py)
- [backend/app/utils/request_context.py](file://backend/app/utils/request_context.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/main.py](file://backend/app/main.py)
- [frontend/src/api/verification.ts](file://frontend/src/api/verification.ts)
- [frontend/src/pages/Verify.tsx](file://frontend/src/pages/Verify.tsx)
- [frontend/src/components/VerificationBadge.tsx](file://frontend/src/components/VerificationBadge.tsx)
- [docs/ai-conversation-verification-matrix.md](file://docs/ai-conversation-verification-matrix.md)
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
This document describes the verification system used to secure real-time communication sessions in the Harmonix platform. It covers token generation, validation, and security protocols for authenticated connections, along with integration points for real-time features, access control, and verification workflows. The system ensures that only verified users can participate in voice and chat interactions, with robust token lifecycle management and troubleshooting procedures.

## Project Structure
The verification system spans backend API endpoints, models, schemas, services, and frontend components. The backend exposes verification endpoints, manages tokens via Redis, and integrates with authentication flows. The frontend provides user-facing verification pages and badges to reflect verification status.

```mermaid
graph TB
subgraph "Backend"
API["API: verification.py"]
SVC["Service: verification_service.py"]
MOD["Model: verification.py"]
SCH["Schema: verification.py"]
AUTH_API["API: auth.py"]
REDIS["Redis: redis.py"]
MAIN["Main: main.py"]
end
subgraph "Frontend"
FE_API["API: verification.ts"]
VERIFY_PAGE["Page: Verify.tsx"]
BADGE["Component: VerificationBadge.tsx"]
end
FE_API --> VERIFY_PAGE
VERIFY_PAGE --> FE_API
FE_API --> API
API --> SVC
SVC --> MOD
SVC --> SCH
SVC --> AUTH_API
SVC --> REDIS
API --> MAIN
```

**Diagram sources**
- [backend/app/api/verification.py](file://backend/app/api/verification.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/models/verification.py](file://backend/app/models/verification.py)
- [backend/app/schemas/verification.py](file://backend/app/schemas/verification.py)
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/main.py](file://backend/app/main.py)
- [frontend/src/api/verification.ts](file://frontend/src/api/verification.ts)
- [frontend/src/pages/Verify.tsx](file://frontend/src/pages/Verify.tsx)
- [frontend/src/components/VerificationBadge.tsx](file://frontend/src/components/VerificationBadge.tsx)

**Section sources**
- [backend/app/api/verification.py](file://backend/app/api/verification.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/models/verification.py](file://backend/app/models/verification.py)
- [backend/app/schemas/verification.py](file://backend/app/schemas/verification.py)
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/main.py](file://backend/app/main.py)
- [frontend/src/api/verification.ts](file://frontend/src/api/verification.ts)
- [frontend/src/pages/Verify.tsx](file://frontend/src/pages/Verify.tsx)
- [frontend/src/components/VerificationBadge.tsx](file://frontend/src/components/VerificationBadge.tsx)

## Core Components
- Backend API endpoints for verification requests and status checks.
- Verification service orchestrating token creation, validation, and revocation.
- Models and schemas defining verification records and request/response structures.
- Redis-backed storage for token state and session metadata.
- Frontend API module and UI components for initiating and displaying verification state.

Key responsibilities:
- Token lifecycle: issuance, validation, refresh, and cleanup.
- Access control: gating real-time features behind verified status.
- Security: cryptographic token integrity, short-lived tokens, and secure transport.
- Real-time integration: ensuring verified sessions can establish audio/video channels.

**Section sources**
- [backend/app/api/verification.py](file://backend/app/api/verification.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/models/verification.py](file://backend/app/models/verification.py)
- [backend/app/schemas/verification.py](file://backend/app/schemas/verification.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [frontend/src/api/verification.ts](file://frontend/src/api/verification.ts)
- [frontend/src/pages/Verify.tsx](file://frontend/src/pages/Verify.tsx)
- [frontend/src/components/VerificationBadge.tsx](file://frontend/src/components/VerificationBadge.tsx)

## Architecture Overview
The verification system integrates with the authentication subsystem and real-time transport. Verified users receive tokens that unlock access to voice chat and live conversation features. Redis stores ephemeral verification state and session identifiers.

```mermaid
sequenceDiagram
participant Client as "Frontend Client"
participant FE_API as "frontend/src/api/verification.ts"
participant BE_API as "backend/app/api/verification.py"
participant SVC as "backend/app/services/verification_service.py"
participant AUTH as "backend/app/api/auth.py"
participant DB as "backend/app/db/redis.py"
Client->>FE_API : "Initiate verification"
FE_API->>BE_API : "POST /verification/request"
BE_API->>SVC : "Create verification request"
SVC->>AUTH : "Authenticate caller (context)"
AUTH-->>SVC : "User identity"
SVC->>SVC : "Generate token"
SVC->>DB : "Persist token state"
SVC-->>BE_API : "Verification ID + token"
BE_API-->>FE_API : "Response"
FE_API-->>Client : "Show verification status"
Client->>FE_API : "Poll /verification/status/{id}"
FE_API->>BE_API : "GET /verification/status/{id}"
BE_API->>SVC : "Validate token"
SVC->>DB : "Lookup token"
SVC-->>BE_API : "Status result"
BE_API-->>FE_API : "Status"
FE_API-->>Client : "Update badge/state"
```

**Diagram sources**
- [frontend/src/api/verification.ts](file://frontend/src/api/verification.ts)
- [backend/app/api/verification.py](file://backend/app/api/verification.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)

## Detailed Component Analysis

### Backend API: Verification Endpoints
The verification API exposes:
- Request endpoint to initiate verification and return a verification identifier and token.
- Status endpoint to check verification outcome and validity.

Processing logic:
- Validate incoming request against schema.
- Authenticate requester via request context.
- Delegate to verification service for token generation and persistence.
- Return structured response with identifiers and token.

Security considerations:
- Enforce authentication and authorization before issuing tokens.
- Limit request rate and scope to prevent abuse.
- Use HTTPS to protect token transmission.

**Section sources**
- [backend/app/api/verification.py](file://backend/app/api/verification.py)
- [backend/app/schemas/verification.py](file://backend/app/schemas/verification.py)
- [backend/app/utils/request_context.py](file://backend/app/utils/request_context.py)

### Verification Service
Responsibilities:
- Generate cryptographically strong verification tokens.
- Persist token state in Redis with appropriate TTL.
- Validate tokens during status checks and real-time access control.
- Clean up expired or revoked tokens.

Token lifecycle:
- Creation: associate token with user identity and session context.
- Validation: verify token signature and lookup in Redis.
- Expiration: enforce TTL and automatic cleanup.
- Revocation: invalidate tokens on demand (e.g., logout or policy change).

Integration with real-time:
- Gate access to voice/audio channels based on verified status.
- Propagate verification state to transport/session brokers.

**Section sources**
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)

### Models and Schemas
Models define the internal representation of verification records, including identifiers, user associations, timestamps, and status flags. Schemas govern request and response validation, ensuring consistent data exchange between frontend and backend.

Key attributes:
- Verification record: unique ID, associated user, token hash, status, timestamps.
- Requests: client metadata, device info, consent flags.
- Responses: verification ID, token, status, expiry.

Validation rules:
- Required fields enforcement.
- Token format and length constraints.
- Status transitions and immutability rules where applicable.

**Section sources**
- [backend/app/models/verification.py](file://backend/app/models/verification.py)
- [backend/app/schemas/verification.py](file://backend/app/schemas/verification.py)

### Frontend Integration
Frontend components:
- Verification page to guide users through the process.
- API module to communicate with backend endpoints.
- Verification badge to visually indicate current verification status.

Workflow:
- Navigate to verification page.
- Submit verification request via API.
- Poll status until resolved.
- Update UI badge and enable real-time features upon success.

**Section sources**
- [frontend/src/pages/Verify.tsx](file://frontend/src/pages/Verify.tsx)
- [frontend/src/api/verification.ts](file://frontend/src/api/verification.ts)
- [frontend/src/components/VerificationBadge.tsx](file://frontend/src/components/VerificationBadge.tsx)

### Authentication Integration
Verification relies on the existing authentication subsystem to confirm user identity. The request context provides the authenticated user, ensuring that tokens are issued only to legitimate users.

Access control:
- Real-time features require verified status.
- Session-bound tokens tie access to active sessions.

**Section sources**
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/utils/request_context.py](file://backend/app/utils/request_context.py)

### Real-Time Feature Integration
Verified users gain access to voice chat and live conversations. The system coordinates with transport/session brokers to ensure only verified participants join real-time streams.

```mermaid
flowchart TD
Start(["User initiates verification"]) --> Request["Request verification"]
Request --> Validate["Validate token and status"]
Validate --> Allowed{"Allowed?"}
Allowed --> |Yes| EnableRT["Enable real-time features"]
Allowed --> |No| DenyRT["Deny access"]
EnableRT --> Stream["Join voice/chat stream"]
DenyRT --> End(["End"])
Stream --> End
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

## Dependency Analysis
The verification system exhibits layered dependencies: frontend API depends on backend endpoints; backend API depends on the verification service; the service depends on authentication and Redis. Models and schemas provide shared data contracts.

```mermaid
graph LR
FE_API["frontend/src/api/verification.ts"] --> BE_API["backend/app/api/verification.py"]
BE_API --> SVC["backend/app/services/verification_service.py"]
SVC --> AUTH["backend/app/api/auth.py"]
SVC --> REDIS["backend/app/db/redis.py"]
SVC --> SCH["backend/app/schemas/verification.py"]
SVC --> MOD["backend/app/models/verification.py"]
```

**Diagram sources**
- [frontend/src/api/verification.ts](file://frontend/src/api/verification.ts)
- [backend/app/api/verification.py](file://backend/app/api/verification.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/schemas/verification.py](file://backend/app/schemas/verification.py)
- [backend/app/models/verification.py](file://backend/app/models/verification.py)

**Section sources**
- [backend/app/api/verification.py](file://backend/app/api/verification.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/schemas/verification.py](file://backend/app/schemas/verification.py)
- [backend/app/models/verification.py](file://backend/app/models/verification.py)
- [frontend/src/api/verification.ts](file://frontend/src/api/verification.ts)

## Performance Considerations
- Token storage: use Redis for O(1) lookup and TTL-based expiration.
- Request throughput: implement rate limiting and circuit breakers at API boundary.
- Token size: keep tokens compact while maintaining entropy.
- Caching: cache frequent status queries with short TTLs.
- Cleanup: schedule periodic cleanup of expired tokens.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Verification request fails: check authentication context and request schema validation.
- Status polling returns invalid: ensure token exists and is unexpired; verify Redis connectivity.
- Real-time access denied: confirm verification status and session binding.
- Frontend UI not updating: verify API response handling and badge component updates.

Operational diagnostics:
- Review backend logs for validation errors and Redis failures.
- Confirm request context extraction and user identity propagation.
- Validate frontend API responses and error handling.

**Section sources**
- [backend/app/api/verification.py](file://backend/app/api/verification.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [frontend/src/api/verification.ts](file://frontend/src/api/verification.ts)
- [frontend/src/pages/Verify.tsx](file://frontend/src/pages/Verify.tsx)
- [frontend/src/components/VerificationBadge.tsx](file://frontend/src/components/VerificationBadge.tsx)

## Conclusion
The verification system secures real-time communication by enforcing authenticated, time-bound tokens and integrating with access control for voice and chat features. Its modular design—comprising API, service, models, schemas, and frontend components—enables maintainable and extensible verification workflows. Robust token lifecycle management, Redis-backed persistence, and clear troubleshooting procedures support reliable operation in production environments.