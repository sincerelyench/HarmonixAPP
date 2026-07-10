# Authentication and Authorization

<cite>
**Referenced Files in This Document**
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/schemas/auth.py](file://backend/app/schemas/auth.py)
- [backend/app/services/auth_service.py](file://backend/app/services/auth_service.py)
- [backend/app/api/verification.py](file://backend/app/api/verification.py)
- [backend/app/schemas/verification.py](file://backend/app/schemas/verification.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/utils/request_context.py](file://backend/app/utils/request_context.py)
- [backend/app/api/deps.py](file://backend/app/api/deps.py)
- [backend/app/models/user.py](file://backend/app/models/user.py)
- [backend/app/models/verification.py](file://backend/app/models/verification.py)
- [backend/app/schemas/error.py](file://backend/app/schemas/error.py)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/tests/test_decision_engine_authz.py](file://backend/tests/test_decision_engine_authz.py)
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
This document explains the authentication and authorization model for Harmonix. It covers JWT-based authentication, user registration and login flows, session management, access control, verification service integration, and API endpoint protections. It also documents request validation, error handling for unauthorized access, and recommended security practices derived from the codebase.

## Project Structure
Harmonix’s backend is organized around an API layer, service layer, persistence, and shared utilities. Authentication and verification logic are primarily implemented in dedicated modules under the API and services packages, with supporting models and schemas.

```mermaid
graph TB
subgraph "Backend"
MAIN["main.py"]
API_AUTH["api/auth.py"]
API_VERIF["api/verification.py"]
SVC_AUTH["services/auth_service.py"]
SVC_VERIF["services/verification_service.py"]
SCHEMA_AUTH["schemas/auth.py"]
SCHEMA_VERIF["schemas/verification.py"]
MODEL_USER["models/user.py"]
MODEL_VERIF["models/verification.py"]
DB["db/database.py"]
REDIS["db/redis.py"]
DEPS["api/deps.py"]
CTX["utils/request_context.py"]
CFG["config.py"]
end
MAIN --> API_AUTH
MAIN --> API_VERIF
API_AUTH --> SVC_AUTH
API_VERIF --> SVC_VERIF
SVC_AUTH --> DB
SVC_AUTH --> REDIS
SVC_VERIF --> DB
SVC_AUTH --> MODEL_USER
SVC_VERIF --> MODEL_VERIF
API_AUTH --> SCHEMA_AUTH
API_VERIF --> SCHEMA_VERIF
API_AUTH --> DEPS
API_VERIF --> DEPS
API_AUTH --> CTX
API_VERIF --> CTX
SVC_AUTH --> CFG
```

**Diagram sources**
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/api/verification.py](file://backend/app/api/verification.py)
- [backend/app/services/auth_service.py](file://backend/app/services/auth_service.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/schemas/auth.py](file://backend/app/schemas/auth.py)
- [backend/app/schemas/verification.py](file://backend/app/schemas/verification.py)
- [backend/app/models/user.py](file://backend/app/models/user.py)
- [backend/app/models/verification.py](file://backend/app/models/verification.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/api/deps.py](file://backend/app/api/deps.py)
- [backend/app/utils/request_context.py](file://backend/app/utils/request_context.py)
- [backend/app/config.py](file://backend/app/config.py)

**Section sources**
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/api/verification.py](file://backend/app/api/verification.py)
- [backend/app/services/auth_service.py](file://backend/app/services/auth_service.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/api/deps.py](file://backend/app/api/deps.py)
- [backend/app/utils/request_context.py](file://backend/app/utils/request_context.py)
- [backend/app/config.py](file://backend/app/config.py)

## Core Components
- Authentication API: Handles user registration, login, logout, and token issuance/refresh.
- Verification API: Manages identity verification requests and outcomes.
- Auth Service: Implements JWT creation, validation, refresh, and logout logic; integrates with Redis for token blacklisting.
- Verification Service: Coordinates verification workflows and persists verification records.
- Persistence: SQLAlchemy ORM models for users and verification records backed by a relational database; Redis cache/blacklist.
- Request Context: Provides current user context for protected routes.
- Dependencies: Shared dependency injection for authenticated routes.
- Configuration: Centralized settings for tokens, sessions, and security headers.

**Section sources**
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/api/verification.py](file://backend/app/api/verification.py)
- [backend/app/services/auth_service.py](file://backend/app/services/auth_service.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/utils/request_context.py](file://backend/app/utils/request_context.py)
- [backend/app/api/deps.py](file://backend/app/api/deps.py)
- [backend/app/config.py](file://backend/app/config.py)

## Architecture Overview
The authentication subsystem is built around JWTs with optional refresh tokens and Redis-backed token blacklisting for logout. The verification subsystem complements authentication by managing identity verification lifecycle.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Auth API"
participant Service as "Auth Service"
participant DB as "Database"
participant Cache as "Redis"
Client->>API : "POST /auth/register"
API->>Service : "register(payload)"
Service->>DB : "create user record"
DB-->>Service : "success"
Service-->>API : "user created"
API-->>Client : "201 Created"
Client->>API : "POST /auth/login"
API->>Service : "login(email, password)"
Service->>DB : "verify credentials"
DB-->>Service : "user"
Service->>Cache : "optional : set blacklist key"
Service-->>API : "access/refresh tokens"
API-->>Client : "200 OK {access_token, refresh_token}"
Client->>API : "GET /protected with Bearer"
API->>Service : "validate_and_get_user(token)"
Service->>Cache : "check blacklist"
Cache-->>Service : "not found"
Service->>DB : "lookup user"
DB-->>Service : "user"
Service-->>API : "user"
API-->>Client : "200 OK"
```

**Diagram sources**
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/services/auth_service.py](file://backend/app/services/auth_service.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)

## Detailed Component Analysis

### JWT-Based Authentication Flow
- Registration: Accepts user data, validates inputs via schemas, persists user, and returns success.
- Login: Verifies credentials, generates access and refresh tokens, stores refresh token metadata, and returns tokens.
- Token Validation: Middleware extracts Authorization header, verifies JWT signature, checks expiration, and resolves user.
- Refresh: Validates refresh token against stored metadata, issues new access token, optionally invalidates old refresh token.
- Logout: Marks current access token as blacklisted in Redis; optional revocation of refresh token.

```mermaid
flowchart TD
Start(["Login Request"]) --> Validate["Validate Inputs<br/>via Schemas"]
Validate --> Creds["Verify Credentials"]
Creds --> Ok{"Credentials OK?"}
Ok --> |No| Err["Return Unauthorized/Error"]
Ok --> |Yes| IssueAT["Issue Access Token"]
IssueAT --> StoreRT["Persist Refresh Token Metadata"]
StoreRT --> BlacklistCheck["Optional: Check Blacklist"]
BlacklistCheck --> Return["Return Tokens"]
Err --> End(["End"])
Return --> End
```

**Diagram sources**
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/schemas/auth.py](file://backend/app/schemas/auth.py)
- [backend/app/services/auth_service.py](file://backend/app/services/auth_service.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)

**Section sources**
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/schemas/auth.py](file://backend/app/schemas/auth.py)
- [backend/app/services/auth_service.py](file://backend/app/services/auth_service.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)

### Session Management and Token Refresh
- Access tokens: Short-lived JWTs used for protected route access.
- Refresh tokens: Long-lived tokens used to obtain new access tokens; stored securely and validated against persisted metadata.
- Logout: Adds access token to Redis blacklist; optional refresh token invalidation.
- Token Refresh: Validates refresh token, issues new access token, and rotates refresh token if configured.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Auth API"
participant Service as "Auth Service"
participant Cache as "Redis"
Client->>API : "POST /auth/refresh"
API->>Service : "validate_refresh(refresh_token)"
Service->>Cache : "check blacklist"
Cache-->>Service : "not found"
Service-->>API : "new_access_token"
API-->>Client : "200 OK {access_token}"
Client->>API : "POST /auth/logout"
API->>Service : "logout(access_token)"
Service->>Cache : "blacklist access token"
Service-->>API : "OK"
API-->>Client : "200 OK"
```

**Diagram sources**
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/services/auth_service.py](file://backend/app/services/auth_service.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)

**Section sources**
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/services/auth_service.py](file://backend/app/services/auth_service.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)

### Access Control and Role-Based Permissions
- Protected Routes: Require a valid access token; resolved user is attached to request context.
- Role Model: Users have roles; route handlers enforce role-based access checks.
- Authorization Tests: Decision engine authorization tests demonstrate enforcement of role-based policies.

```mermaid
flowchart TD
Req(["Incoming Request"]) --> HasToken{"Has Bearer Token?"}
HasToken --> |No| UAResp["Unauthorized Response"]
HasToken --> |Yes| Validate["Validate & Decode JWT"]
Validate --> Valid{"Valid & Not Blacklisted?"}
Valid --> |No| UAResp
Valid --> |Yes| Attach["Attach User to Context"]
Attach --> RBAC{"Required Role?"}
RBAC --> |No| Deny["Forbidden Response"]
RBAC --> |Yes| Allow["Proceed to Handler"]
```

**Diagram sources**
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/utils/request_context.py](file://backend/app/utils/request_context.py)
- [backend/tests/test_decision_engine_authz.py](file://backend/tests/test_decision_engine_authz.py)

**Section sources**
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/utils/request_context.py](file://backend/app/utils/request_context.py)
- [backend/tests/test_decision_engine_authz.py](file://backend/tests/test_decision_engine_authz.py)

### Verification Service Implementation
- Purpose: Manages identity verification workflows and persists verification records.
- Endpoints: Create verification requests, update status, and query verification history.
- Persistence: Uses verification model/schema and database session.
- Integration: Often paired with authentication to gate access until verified.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Verification API"
participant Service as "Verification Service"
participant DB as "Database"
Client->>API : "POST /verification/request"
API->>Service : "create_request(user_id, type)"
Service->>DB : "insert verification record"
DB-->>Service : "success"
Service-->>API : "verification_id"
API-->>Client : "201 Created"
Client->>API : "GET /verification/{id}"
API->>Service : "get_status(id)"
Service->>DB : "fetch record"
DB-->>Service : "record"
Service-->>API : "status"
API-->>Client : "200 OK"
```

**Diagram sources**
- [backend/app/api/verification.py](file://backend/app/api/verification.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/models/verification.py](file://backend/app/models/verification.py)
- [backend/app/schemas/verification.py](file://backend/app/schemas/verification.py)

**Section sources**
- [backend/app/api/verification.py](file://backend/app/api/verification.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/models/verification.py](file://backend/app/models/verification.py)
- [backend/app/schemas/verification.py](file://backend/app/schemas/verification.py)

### OAuth Integration Patterns
- Pattern: Use external OAuth providers to obtain an authorization code or ID token.
- Backend Exchange: Exchange authorization code for tokens, validate nonce/state, and map claims to internal user.
- Token Issuance: Issue JWT access/refresh tokens upon successful mapping.
- Security: Enforce state/nonce checks, validate issuer/signatures, and restrict scopes.

[No sources needed since this section describes integration patterns conceptually]

### Role-Based Permissions
- Roles: Defined per user; enforced at route level via dependency injection and request context.
- Policy Enforcement: Handlers check required roles and return forbidden if mismatch.
- Testing: Authorization tests validate policy enforcement.

**Section sources**
- [backend/app/api/deps.py](file://backend/app/api/deps.py)
- [backend/app/utils/request_context.py](file://backend/app/utils/request_context.py)
- [backend/tests/test_decision_engine_authz.py](file://backend/tests/test_decision_engine_authz.py)

### Security Headers and Best Practices
- Headers: Expect Authorization: Bearer <token>; configure CORS and CSRF protections at the gateway/proxy if applicable.
- Token Lifetimes: Short access tokens with refresh tokens; rotate refresh tokens periodically.
- Storage: Never log raw tokens; store hashed refresh tokens; use secure, httpOnly cookies for browser clients if applicable.
- Transport: Enforce HTTPS in production; set SameSite and Secure flags for cookies.
- Validation: Validate all inputs using schemas; sanitize and rate-limit sensitive endpoints.

[No sources needed since this section provides general guidance]

### API Endpoint Security, Request Validation, and Unauthorized Handling
- Validation: Requests are validated against schemas before processing.
- Unauthorized Handling: Missing/expired/invalid tokens return appropriate error responses.
- Error Schema: Standardized error responses for authentication failures.

**Section sources**
- [backend/app/schemas/auth.py](file://backend/app/schemas/auth.py)
- [backend/app/schemas/error.py](file://backend/app/schemas/error.py)
- [backend/app/api/auth.py](file://backend/app/api/auth.py)

## Dependency Analysis
Authentication and verification components depend on:
- Database for persistent user and verification records.
- Redis for token blacklisting and caching.
- Request context and dependency injection for enforcing access control.
- Configuration for token lifetimes, secrets, and security settings.

```mermaid
graph LR
API_AUTH["api/auth.py"] --> SVC_AUTH["services/auth_service.py"]
API_AUTH --> SCHEMA_AUTH["schemas/auth.py"]
API_AUTH --> DEPS["api/deps.py"]
API_AUTH --> CTX["utils/request_context.py"]
SVC_AUTH --> DB["db/database.py"]
SVC_AUTH --> REDIS["db/redis.py"]
SVC_AUTH --> CFG["config.py"]
API_VERIF["api/verification.py"] --> SVC_VERIF["services/verification_service.py"]
API_VERIF --> SCHEMA_VERIF["schemas/verification.py"]
SVC_VERIF --> DB
SVC_VERIF --> MODEL_VERIF["models/verification.py"]
SVC_AUTH --> MODEL_USER["models/user.py"]
```

**Diagram sources**
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/services/auth_service.py](file://backend/app/services/auth_service.py)
- [backend/app/schemas/auth.py](file://backend/app/schemas/auth.py)
- [backend/app/api/deps.py](file://backend/app/api/deps.py)
- [backend/app/utils/request_context.py](file://backend/app/utils/request_context.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/api/verification.py](file://backend/app/api/verification.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/schemas/verification.py](file://backend/app/schemas/verification.py)
- [backend/app/models/verification.py](file://backend/app/models/verification.py)
- [backend/app/models/user.py](file://backend/app/models/user.py)

**Section sources**
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/services/auth_service.py](file://backend/app/services/auth_service.py)
- [backend/app/api/verification.py](file://backend/app/api/verification.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/api/deps.py](file://backend/app/api/deps.py)
- [backend/app/utils/request_context.py](file://backend/app/utils/request_context.py)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/models/user.py](file://backend/app/models/user.py)
- [backend/app/models/verification.py](file://backend/app/models/verification.py)
- [backend/app/schemas/auth.py](file://backend/app/schemas/auth.py)
- [backend/app/schemas/verification.py](file://backend/app/schemas/verification.py)

## Performance Considerations
- Token Validation: Keep JWT decoding lightweight; cache user roles/profiles where feasible.
- Redis Latency: Minimize round-trips; batch blacklist checks when possible.
- Database Indexes: Ensure indexes on user identifiers and verification IDs.
- Rate Limiting: Apply rate limits on login/register endpoints to mitigate brute force.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Unauthorized Responses: Verify Authorization header presence and format; confirm token is not blacklisted.
- Validation Errors: Confirm request payload conforms to schemas; check field types and constraints.
- Database Issues: Ensure migrations are applied and connections are healthy.
- Redis Connectivity: Confirm Redis availability and correct keyspace for blacklists.

**Section sources**
- [backend/app/schemas/error.py](file://backend/app/schemas/error.py)
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)

## Conclusion
Harmonix implements a robust JWT-based authentication system with refresh tokens, Redis-backed logout, and strict access control enforced at the route level. The verification subsystem complements authentication by managing identity verification workflows. Adhering to the outlined best practices ensures secure, maintainable authentication and authorization across the platform.