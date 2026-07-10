# Authentication API

<cite>
**Referenced Files in This Document**
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/schemas/auth.py](file://backend/app/schemas/auth.py)
- [backend/app/services/auth_service.py](file://backend/app/services/auth_service.py)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/utils/errors.py](file://backend/app/utils/errors.py)
- [backend/app/api/deps.py](file://backend/app/api/deps.py)
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [frontend/src/api/auth.ts](file://frontend/src/api/auth.ts)
- [frontend/src/api/client.ts](file://frontend/src/api/client.ts)
- [miniprogram/api/auth.ts](file://miniprogram/api/auth.ts)
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)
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
This document provides comprehensive API documentation for the authentication system. It covers the WeChat Mini Program login flow, JWT token issuance and validation, and how clients integrate across mobile apps, web clients, and mini programs. It also documents request/response schemas, error handling, security headers, and practical integration examples.

## Project Structure
Authentication is implemented as a FastAPI router under the backend with supporting schemas, service logic, configuration, and utilities. Frontend and mini program clients consume the authentication endpoint and propagate the issued JWT via the Authorization header. iOS integrates via a dedicated service layer that manages token storage and retrieval.

```mermaid
graph TB
subgraph "Backend"
A["FastAPI Router<br/>/auth"] --> B["Auth Handler<br/>POST /wx_login"]
B --> C["Auth Service<br/>wx_login()"]
C --> D["WeChat jscode2session API"]
C --> E["Upsert User"]
C --> F["Issue JWT"]
F --> G["JWT Settings<br/>config.py"]
end
subgraph "Clients"
H["Mini Program Client<br/>/miniprogram/api/auth.ts"]
I["Web Client<br/>/frontend/src/api/auth.ts"]
J["iOS Client<br/>/ios/.../Services.swift"]
end
H --> A
I --> A
J --> A
```

**Diagram sources**
- [backend/app/api/auth.py:16-48](file://backend/app/api/auth.py#L16-L48)
- [backend/app/services/auth_service.py:132-144](file://backend/app/services/auth_service.py#L132-L144)
- [backend/app/config.py:50-53](file://backend/app/config.py#L50-L53)
- [miniprogram/api/auth.ts:16-22](file://miniprogram/api/auth.ts#L16-L22)
- [frontend/src/api/auth.ts:15-20](file://frontend/src/api/auth.ts#L15-L20)
- [ios/harmonix/harmonix/Services.swift:478-485](file://ios/harmonix/harmonix/Services.swift#L478-L485)

**Section sources**
- [backend/app/api/auth.py:13-48](file://backend/app/api/auth.py#L13-L48)
- [backend/app/services/auth_service.py:1-17](file://backend/app/services/auth_service.py#L1-L17)
- [backend/app/config.py:50-53](file://backend/app/config.py#L50-L53)

## Core Components
- Authentication endpoint: POST /auth/wx_login
- Request schema: WxLoginRequest
- Response schema: WxLoginResponse
- Service logic: wx_login(), JWT issuance, user upsert
- JWT configuration: secret, algorithm, expiration
- Error handling: standardized ErrorResponse payload
- Client integration: Web, Mini Program, iOS

**Section sources**
- [backend/app/api/auth.py:16-48](file://backend/app/api/auth.py#L16-L48)
- [backend/app/schemas/auth.py:4-17](file://backend/app/schemas/auth.py#L4-L17)
- [backend/app/services/auth_service.py:132-144](file://backend/app/services/auth_service.py#L132-L144)
- [backend/app/config.py:50-53](file://backend/app/config.py#L50-L53)
- [backend/app/utils/errors.py:17-26](file://backend/app/utils/errors.py#L17-L26)

## Architecture Overview
The authentication flow begins when a client obtains a one-time WeChat code and posts it to /auth/wx_login. The backend exchanges the code for an openid via WeChat’s jscode2session API, upserts a user, issues a JWT, and returns it to the client. Subsequent requests include the JWT in the Authorization header.

```mermaid
sequenceDiagram
participant MP as "Mini Program Client"
participant WEB as "Web Client"
participant IOS as "iOS Client"
participant API as "Auth Router"
participant SVC as "Auth Service"
participant WX as "WeChat jscode2session"
participant DB as "Database"
participant JWT as "JWT Issuer"
MP->>API : POST /auth/wx_login {code}
WEB->>API : POST /auth/wx_login {code}
IOS->>API : POST /auth/wx_login {code}
API->>SVC : wx_login(code)
SVC->>WX : GET jscode2session
WX-->>SVC : openid
SVC->>DB : Upsert user by openid
DB-->>SVC : User
SVC->>JWT : Issue signed JWT
JWT-->>SVC : access_token
SVC-->>API : (access_token, user_id, is_new_user)
API-->>MP : 200 WxLoginResponse
API-->>WEB : 200 WxLoginResponse
API-->>IOS : 200 WxLoginResponse
```

**Diagram sources**
- [backend/app/api/auth.py:16-48](file://backend/app/api/auth.py#L16-L48)
- [backend/app/services/auth_service.py:35-76](file://backend/app/services/auth_service.py#L35-L76)
- [backend/app/services/auth_service.py:79-105](file://backend/app/services/auth_service.py#L79-L105)
- [backend/app/services/auth_service.py:108-117](file://backend/app/services/auth_service.py#L108-L117)
- [backend/app/schemas/auth.py:4-17](file://backend/app/schemas/auth.py#L4-L17)

## Detailed Component Analysis

### Endpoint: POST /auth/wx_login
- Purpose: Convert a WeChat one-time code into a JWT session token and return user identity.
- Request body: WxLoginRequest
- Response body: WxLoginResponse
- Behavior:
  - Validates input.
  - Calls auth_service.wx_login().
  - Returns access_token, token_type, user_id, is_new_user.
- Error codes:
  - 400 with code "WX_LOGIN_FAILED" when WeChat jscode2session fails.

```mermaid
flowchart TD
Start(["POST /auth/wx_login"]) --> Validate["Validate WxLoginRequest"]
Validate --> CallSvc["Call auth_service.wx_login(code)"]
CallSvc --> Ok{"Success?"}
Ok --> |Yes| Return200["Return WxLoginResponse"]
Ok --> |No| Raise400["Raise HTTP 400 with code 'WX_LOGIN_FAILED'"]
```

**Diagram sources**
- [backend/app/api/auth.py:16-48](file://backend/app/api/auth.py#L16-L48)
- [backend/app/utils/errors.py:17-26](file://backend/app/utils/errors.py#L17-L26)

**Section sources**
- [backend/app/api/auth.py:16-48](file://backend/app/api/auth.py#L16-L48)
- [backend/app/utils/errors.py:17-26](file://backend/app/utils/errors.py#L17-L26)

### Request Schema: WxLoginRequest
- Fields:
  - code: string (required, min length 1)
- Notes:
  - In production, code is exchanged with WeChat jscode2session.
  - In development without WeChat credentials, code is treated as a raw openid.

**Section sources**
- [backend/app/schemas/auth.py:4-7](file://backend/app/schemas/auth.py#L4-L7)
- [backend/app/services/auth_service.py:44-48](file://backend/app/services/auth_service.py#L44-L48)

### Response Schema: WxLoginResponse
- Fields:
  - access_token: string
  - token_type: string (default "bearer")
  - user_id: integer
  - is_new_user: boolean
- Notes:
  - Clients should store access_token and send it in Authorization header for protected routes.

**Section sources**
- [backend/app/schemas/auth.py:10-17](file://backend/app/schemas/auth.py#L10-L17)

### Service Logic: auth_service.wx_login
- Steps:
  1. Exchange code for openid via WeChat jscode2session (or use code as openid in dev).
  2. Upsert user by openid.
  3. Issue signed JWT with subject=user_id, issued-at, and expiration.
- JWT configuration:
  - Secret, algorithm, and expiration seconds are configurable.

```mermaid
flowchart TD
S1["Input code"] --> S2["Exchange for openid"]
S2 --> S3{"OpenID found?"}
S3 --> |No| S4["Create user with openid"]
S3 --> |Yes| S5["Load existing user"]
S4 --> S6["Issue JWT for user_id"]
S5 --> S6
S6 --> S7["Return (access_token, user_id, is_new_user)"]
```

**Diagram sources**
- [backend/app/services/auth_service.py:132-144](file://backend/app/services/auth_service.py#L132-L144)
- [backend/app/services/auth_service.py:35-76](file://backend/app/services/auth_service.py#L35-L76)
- [backend/app/services/auth_service.py:79-105](file://backend/app/services/auth_service.py#L79-L105)
- [backend/app/services/auth_service.py:108-117](file://backend/app/services/auth_service.py#L108-L117)

**Section sources**
- [backend/app/services/auth_service.py:132-144](file://backend/app/services/auth_service.py#L132-L144)
- [backend/app/config.py:50-53](file://backend/app/config.py#L50-L53)

### JWT Handling and Validation
- Issuance:
  - Payload includes subject (user_id), issued-at, and expiration.
  - Algorithm and secret configured via settings.
- Validation:
  - Decode JWT and return user_id.
  - Used in dependency injection and SSE chat endpoint.
- Expiration:
  - Configurable via jwt_expire_seconds.

```mermaid
sequenceDiagram
participant Client as "Any Client"
participant Deps as "get_current_user()"
participant JWT as "decode_jwt()"
Client->>Deps : Request with Authorization : Bearer <token>
Deps->>JWT : Validate and decode token
JWT-->>Deps : user_id
Deps-->>Client : Proceed or 401
```

**Diagram sources**
- [backend/app/api/deps.py:33-36](file://backend/app/api/deps.py#L33-L36)
- [backend/app/services/auth_service.py:120-129](file://backend/app/services/auth_service.py#L120-L129)
- [backend/app/api/chat.py:129-136](file://backend/app/api/chat.py#L129-L136)

**Section sources**
- [backend/app/services/auth_service.py:108-117](file://backend/app/services/auth_service.py#L108-L117)
- [backend/app/services/auth_service.py:120-129](file://backend/app/services/auth_service.py#L120-L129)
- [backend/app/api/deps.py:33-36](file://backend/app/api/deps.py#L33-L36)
- [backend/app/api/chat.py:129-136](file://backend/app/api/chat.py#L129-L136)

### Session Management
- Storage:
  - Clients store access_token and attach it to Authorization header for all authenticated requests.
- Token usage:
  - Web and Mini Program clients send Authorization: Bearer <token>.
  - iOS client retrieves token from secure storage and attaches to requests.
- SSE chat:
  - EventSource cannot set custom headers; token passed as query parameter.

**Section sources**
- [frontend/src/api/client.ts:30-43](file://frontend/src/api/client.ts#L30-L43)
- [frontend/src/api/auth.ts:15-20](file://frontend/src/api/auth.ts#L15-L20)
- [miniprogram/api/auth.ts:16-22](file://miniprogram/api/auth.ts#L16-L22)
- [ios/harmonix/harmonix/Services.swift:478-485](file://ios/harmonix/harmonix/Services.swift#L478-L485)
- [backend/app/api/chat.py:119-136](file://backend/app/api/chat.py#L119-L136)

### OAuth Integration Points
- WeChat jscode2session:
  - Production: exchanges code for openid via WeChat API.
  - Development: code is treated as openid when WeChat credentials are missing.
- No generic OAuth provider is exposed as a separate endpoint in the current codebase.

**Section sources**
- [backend/app/services/auth_service.py:35-76](file://backend/app/services/auth_service.py#L35-L76)
- [backend/app/services/auth_service.py:44-48](file://backend/app/services/auth_service.py#L44-L48)

### Error Codes and Responses
- Standardized error payload includes code, message, request_id, and optional details.
- Example error:
  - 400 with code "WX_LOGIN_FAILED" when WeChat jscode2session fails.

**Section sources**
- [backend/app/utils/errors.py:17-26](file://backend/app/utils/errors.py#L17-L26)
- [backend/app/api/auth.py:37-42](file://backend/app/api/auth.py#L37-L42)

### Security Headers and Best Practices
- Authorization header: "Bearer <access_token>".
- HTTPS in production environments.
- JWT secret and algorithm configured securely; defaults must be changed outside development.

**Section sources**
- [frontend/src/api/client.ts:30-43](file://frontend/src/api/client.ts#L30-L43)
- [backend/app/config.py:81-84](file://backend/app/config.py#L81-L84)

### Examples: Mobile App Integration
- iOS:
  - Use APIClient to POST /auth/wx_login with { code }.
  - Store accessToken and userID in secure keychain.
  - Attach token via tokenProvider for subsequent requests.

**Section sources**
- [ios/harmonix/harmonix/Services.swift:478-485](file://ios/harmonix/harmonix/Services.swift#L478-L485)
- [ios/harmonix/harmonix/Services.swift:487-499](file://ios/harmonix/harmonix/Services.swift#L487-L499)

### Examples: Web Client Authentication Flow
- Obtain a WeChat code from the frontend.
- Call wxLogin(code) to POST /auth/wx_login.
- Store the returned access_token and send it in Authorization header for protected endpoints.

**Section sources**
- [frontend/src/api/auth.ts:15-20](file://frontend/src/api/auth.ts#L15-L20)
- [frontend/src/api/client.ts:30-43](file://frontend/src/api/client.ts#L30-L43)

### Examples: Mini Program Integration
- Call wxLogin(code) to POST /auth/wx_login.
- Skip login queue for this initial call.
- Use returned access_token for subsequent authenticated requests.

**Section sources**
- [miniprogram/api/auth.ts:16-22](file://miniprogram/api/auth.ts#L16-L22)

## Dependency Analysis
```mermaid
graph LR
AuthRouter["/auth router"] --> AuthService["auth_service.wx_login"]
AuthRouter --> Errors["raise_http_error"]
AuthService --> Config["JWT settings"]
AuthService --> WeChatAPI["WeChat jscode2session"]
AuthService --> DB["User Upsert"]
Deps["get_current_user()"] --> Decode["decode_jwt()"]
Chat["/chat SSE"] --> Decode
```

**Diagram sources**
- [backend/app/api/auth.py:16-48](file://backend/app/api/auth.py#L16-L48)
- [backend/app/services/auth_service.py:132-144](file://backend/app/services/auth_service.py#L132-L144)
- [backend/app/utils/errors.py:17-26](file://backend/app/utils/errors.py#L17-L26)
- [backend/app/api/deps.py:33-36](file://backend/app/api/deps.py#L33-L36)
- [backend/app/api/chat.py:129-136](file://backend/app/api/chat.py#L129-L136)

**Section sources**
- [backend/app/api/auth.py:16-48](file://backend/app/api/auth.py#L16-L48)
- [backend/app/services/auth_service.py:132-144](file://backend/app/services/auth_service.py#L132-L144)
- [backend/app/api/deps.py:33-36](file://backend/app/api/deps.py#L33-L36)
- [backend/app/api/chat.py:129-136](file://backend/app/api/chat.py#L129-L136)

## Performance Considerations
- Minimize external calls: cache openid resolution where feasible and rely on async I/O.
- Keep JWT expiration reasonable to balance security and client refresh overhead.
- Use connection pooling for outbound HTTP calls to WeChat.

## Troubleshooting Guide
- Symptom: 400 with code "WX_LOGIN_FAILED".
  - Cause: WeChat jscode2session returned an error or invalid code.
  - Action: Verify WeChat credentials and code validity; check logs for detailed messages.
- Symptom: 401 Unauthorized on protected routes.
  - Cause: Missing, malformed, or expired JWT.
  - Action: Re-authenticate; ensure Authorization header is present and correct; verify JWT expiration.
- Symptom: SSE chat fails.
  - Cause: Token passed as query parameter is invalid or expired.
  - Action: Re-fetch token and reconnect with a fresh token.

**Section sources**
- [backend/app/api/auth.py:37-42](file://backend/app/api/auth.py#L37-L42)
- [backend/app/api/chat.py:129-136](file://backend/app/api/chat.py#L129-L136)

## Conclusion
The authentication system centers on a single, robust endpoint that supports WeChat Mini Program login, issues secure JWTs, and integrates seamlessly across web, mini program, and iOS clients. By following the documented schemas, headers, and integration examples, teams can implement reliable authentication flows with clear error handling and security practices.

## Appendices

### API Definitions

- Base URL
  - Web and Mini Program: VITE_API_BASE_URL or "/api/v1"
  - iOS: BuildConfig.apiBaseURL

- Authentication Header
  - Authorization: Bearer <access_token>

- Endpoint: POST /auth/wx_login
  - Request body: WxLoginRequest
  - Response body: WxLoginResponse
  - Error: 400 with code "WX_LOGIN_FAILED"

**Section sources**
- [frontend/src/api/client.ts:3](file://frontend/src/api/client.ts#L3)
- [frontend/src/api/client.ts:30-43](file://frontend/src/api/client.ts#L30-L43)
- [backend/app/api/auth.py:16-48](file://backend/app/api/auth.py#L16-L48)
- [backend/app/schemas/auth.py:4-17](file://backend/app/schemas/auth.py#L4-L17)