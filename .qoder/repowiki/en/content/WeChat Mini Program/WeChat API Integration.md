# WeChat API Integration

<cite>
**Referenced Files in This Document**
- [miniprogram/api/auth.ts](file://miniprogram/api/auth.ts)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)
- [miniprogram/app.ts](file://miniprogram/app.ts)
- [miniprogram/config.ts](file://miniprogram/config.ts)
- [miniprogram/utils/constants.ts](file://miniprogram/utils/constants.ts)
- [docs/system-context-l2.md](file://docs/system-context-l2.md)
- [docs/agent-error-prevention.md](file://docs/agent-error-prevention.md)
- [PLAN.md](file://PLAN.md)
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
This document explains the WeChat Mini Program integration and platform-specific features implemented in the project. It focuses on the WeChat login flow, HTTP client implementation, request/response handling, error management, and platform-specific UI components. It also outlines known limitations in the Mini Program environment and recommended workarounds derived from the repository’s documentation and code.

## Project Structure
The WeChat Mini Program runtime is implemented under the miniprogram/ directory. Key areas include:
- API layer: typed HTTP requests and streaming helpers for WeChat’s wx.request
- Application bootstrap: auto-login on launch and token management
- Configuration: environment-aware base URLs for development, trial, and production
- Utilities: shared constants and logging
- Documentation: system context and agent error prevention notes

```mermaid
graph TB
subgraph "Mini Program Runtime"
APP["app.ts<br/>Auto-login on launch"]
AUTH["api/auth.ts<br/>wxLogin()"]
CLIENT["api/client.ts<br/>apiRequest(), streamRequest()"]
CONFIG["config.ts<br/>API base URL per env"]
CONST["utils/constants.ts<br/>Intro gating key"]
end
APP --> AUTH
APP --> CLIENT
AUTH --> CLIENT
CLIENT --> CONFIG
APP --> CONST
```

**Diagram sources**
- [miniprogram/app.ts:1-35](file://miniprogram/app.ts#L1-L35)
- [miniprogram/api/auth.ts:1-22](file://miniprogram/api/auth.ts#L1-L22)
- [miniprogram/api/client.ts:67-168](file://miniprogram/api/client.ts#L67-L168)
- [miniprogram/config.ts:1-39](file://miniprogram/config.ts#L1-L39)
- [miniprogram/utils/constants.ts:1-7](file://miniprogram/utils/constants.ts#L1-L7)

**Section sources**
- [miniprogram/app.ts:1-35](file://miniprogram/app.ts#L1-L35)
- [miniprogram/api/auth.ts:1-22](file://miniprogram/api/auth.ts#L1-L22)
- [miniprogram/api/client.ts:67-168](file://miniprogram/api/client.ts#L67-L168)
- [miniprogram/config.ts:1-39](file://miniprogram/config.ts#L1-L39)
- [miniprogram/utils/constants.ts:1-7](file://miniprogram/utils/constants.ts#L1-L7)
- [docs/system-context-l2.md:141-161](file://docs/system-context-l2.md#L141-L161)

## Core Components
- WeChat login integration: Exchanges a WeChat code (or raw openid in dev mode) for a JWT via a dedicated endpoint.
- HTTP client: Wraps wx.request with standardized headers, token injection, and response handling; supports chunked streaming for SSE-like behavior.
- Application bootstrap: Performs automatic login on app launch, stores tokens, and unblocks queued requests upon completion.
- Environment configuration: Resolves API base URL based on WeChat’s runtime environment (develop/trial/release) and device platform.

**Section sources**
- [miniprogram/api/auth.ts:12-22](file://miniprogram/api/auth.ts#L12-L22)
- [miniprogram/api/client.ts:67-138](file://miniprogram/api/client.ts#L67-L138)
- [miniprogram/app.ts:12-35](file://miniprogram/app.ts#L12-L35)
- [miniprogram/config.ts:11-39](file://miniprogram/config.ts#L11-L39)

## Architecture Overview
The Mini Program integrates with the backend through a simple, environment-aware HTTP client. The flow begins with app launch, proceeds through WeChat login, and continues with authenticated API calls and optional streaming.

```mermaid
sequenceDiagram
participant WX as "WeChat Mini Program"
participant APP as "app.ts"
participant AUTH as "api/auth.ts"
participant CLIENT as "api/client.ts"
participant API as "Backend API"
WX->>APP : onLaunch()
APP->>AUTH : wxLogin(codeOrOpenId)
AUTH->>CLIENT : apiRequest("/auth/wx_login", { code })
CLIENT->>API : POST /auth/wx_login
API-->>CLIENT : {access_token, user_id, is_new_user}
CLIENT-->>AUTH : WxLoginResponse
AUTH-->>APP : resolve(token, userId)
APP->>CLIENT : flushLoginQueue()
APP-->>WX : ready for authenticated requests
```

**Diagram sources**
- [miniprogram/app.ts:12-35](file://miniprogram/app.ts#L12-L35)
- [miniprogram/api/auth.ts:16-22](file://miniprogram/api/auth.ts#L16-L22)
- [miniprogram/api/client.ts:67-105](file://miniprogram/api/client.ts#L67-L105)

## Detailed Component Analysis

### WeChat Login Integration
- Purpose: Convert a WeChat login code (or raw openid in dev mode) into a JWT session token.
- Endpoint: POST /auth/wx_login with a code payload.
- Behavior: Skips the login queue because it is the login call itself.
- Token handling: On success, stores access_token and user_id; on failure, logs warning and leaves token unset.

```mermaid
flowchart TD
Start(["wxLogin(code)"]) --> CallAPI["Call apiRequest('/auth/wx_login', { code })"]
CallAPI --> StatusOK{"HTTP 2xx?"}
StatusOK --> |Yes| Parse["Parse response {access_token, user_id, is_new_user}"]
Parse --> Store["Persist token and user_id"]
Store --> Unblock["flushLoginQueue()"]
Unblock --> Done(["Authenticated"])
StatusOK --> |No| LogWarn["Log warning and leave token unset"]
LogWarn --> Done
```

**Diagram sources**
- [miniprogram/api/auth.ts:16-22](file://miniprogram/api/auth.ts#L16-L22)
- [miniprogram/api/client.ts:67-105](file://miniprogram/api/client.ts#L67-L105)
- [miniprogram/app.ts:19-35](file://miniprogram/app.ts#L19-L35)

**Section sources**
- [miniprogram/api/auth.ts:12-22](file://miniprogram/api/auth.ts#L12-L22)
- [miniprogram/app.ts:19-35](file://miniprogram/app.ts#L19-L35)

### HTTP Client Implementation
- Base URL resolution: Uses environment-aware API base URL determined by WeChat runtime and device platform.
- Authentication: Injects Authorization: Bearer token when present.
- Request modes:
  - Standard: Returns parsed JSON for 2xx responses; resolves empty object for 204; rejects otherwise.
  - Streaming: Uses wx.request with enableChunked to simulate SSE; emits chunks to a callback and resolves on stream end.
- Queueing: Supports login queue flushing to unblock pending requests after authentication completes.

```mermaid
flowchart TD
ReqStart(["apiRequest(path, options)"]) --> BuildHeaders["Build headers (Content-Type, optional Authorization)"]
BuildHeaders --> DecideExec{"skipLoginQueue?"}
DecideExec --> |Yes| Exec["Execute request immediately"]
DecideExec --> |No| Wait["whenLoggedIn(execute)"]
Exec --> HandleResp["Handle statusCode"]
HandleResp --> Is2xx{"2xx?"}
Is2xx --> |Yes| ResolveData["Resolve with parsed data"]
Is2xx --> |No| Reject["Reject with error"]
ResolveData --> End(["Done"])
Reject --> End
```

**Diagram sources**
- [miniprogram/api/client.ts:67-138](file://miniprogram/api/client.ts#L67-L138)
- [miniprogram/config.ts:11-39](file://miniprogram/config.ts#L11-L39)

**Section sources**
- [miniprogram/api/client.ts:67-138](file://miniprogram/api/client.ts#L67-L138)
- [miniprogram/config.ts:11-39](file://miniprogram/config.ts#L11-L39)

### Application Bootstrap and Auto-Login
- Launch lifecycle: Resets store, triggers auto-login.
- Login flow: Calls wxLogin with either a WeChat code or a demo openid in dev mode.
- Post-login actions: Persists user identity and token, flushes queued requests, and notifies listeners.

```mermaid
sequenceDiagram
participant WX as "WeChat Mini Program"
participant APP as "app.ts"
participant AUTH as "api/auth.ts"
participant STORE as "store"
WX->>APP : onLaunch()
APP->>STORE : reset()
APP->>AUTH : wxLogin(codeOrOpenId)
AUTH-->>APP : WxLoginResponse
APP->>STORE : set('token'), set('currentUserId')
APP->>APP : flushLoginQueue()
APP-->>WX : ready
```

**Diagram sources**
- [miniprogram/app.ts:12-35](file://miniprogram/app.ts#L12-L35)
- [miniprogram/api/auth.ts:16-22](file://miniprogram/api/auth.ts#L16-L22)

**Section sources**
- [miniprogram/app.ts:12-35](file://miniprogram/app.ts#L12-L35)

### Platform-Specific UI Components
- Components: Avatar placeholder, chat bubble, match card, skeleton block, streaming text, trait badge, and trait progress bar.
- Styling: Implemented with WXML and WXSS; constants and utilities support cross-page behavior and formatting.

**Section sources**
- [miniprogram/components/avatar-placeholder/avatar-placeholder.json](file://miniprogram/components/avatar-placeholder/avatar-placeholder.json)
- [miniprogram/components/chat-bubble/chat-bubble.json](file://miniprogram/components/chat-bubble/chat-bubble.json)
- [miniprogram/components/match-card/match-card.json](file://miniprogram/components/match-card/match-card.json)
- [miniprogram/components/skeleton-block/skeleton-block.json](file://miniprogram/components/skeleton-block/skeleton-block.json)
- [miniprogram/components/streaming-text/streaming-text.json](file://miniprogram/components/streaming-text/streaming-text.json)
- [miniprogram/components/trait-badge/trait-badge.json](file://miniprogram/components/trait-badge/trait-badge.json)
- [miniprogram/components/trait-progress-bar/trait-progress-bar.json](file://miniprogram/components/trait-progress-bar/trait-progress-bar.json)

### Known Limitations and Workarounds
- Streaming: WeChat does not support EventSource; the project uses chunked requests via wx.request with enableChunked and a custom streamRequest helper.
- Filters in templates: WXML does not support Vue-style pipe filters; format values in TypeScript and bind preformatted text.
- Tab navigation: Pages used by wx.switchTab must be declared in app.json tabBar.list.
- Migration notes: Replacing fetch/React Query with wx.request and adapting routing to Mini Program page stacks.

**Section sources**
- [docs/system-context-l2.md:141-161](file://docs/system-context-l2.md#L141-L161)
- [docs/agent-error-prevention.md:102-124](file://docs/agent-error-prevention.md#L102-L124)
- [PLAN.md:544-554](file://PLAN.md#L544-L554)

## Dependency Analysis
The Mini Program runtime exhibits clear layering:
- app.ts depends on api/auth.ts for login and api/client.ts for authenticated requests.
- api/auth.ts depends on api/client.ts for HTTP transport.
- api/client.ts depends on config.ts for base URL and on store for token persistence.
- app.ts coordinates with store and constants for gating and state.

```mermaid
graph LR
APP["app.ts"] --> AUTH["api/auth.ts"]
APP --> CLIENT["api/client.ts"]
AUTH --> CLIENT
CLIENT --> CONFIG["config.ts"]
APP --> CONST["utils/constants.ts"]
```

**Diagram sources**
- [miniprogram/app.ts:1-35](file://miniprogram/app.ts#L1-L35)
- [miniprogram/api/auth.ts:1-22](file://miniprogram/api/auth.ts#L1-L22)
- [miniprogram/api/client.ts:67-168](file://miniprogram/api/client.ts#L67-L168)
- [miniprogram/config.ts:1-39](file://miniprogram/config.ts#L1-L39)
- [miniprogram/utils/constants.ts:1-7](file://miniprogram/utils/constants.ts#L1-L7)

**Section sources**
- [miniprogram/app.ts:1-35](file://miniprogram/app.ts#L1-L35)
- [miniprogram/api/auth.ts:1-22](file://miniprogram/api/auth.ts#L1-L22)
- [miniprogram/api/client.ts:67-168](file://miniprogram/api/client.ts#L67-L168)
- [miniprogram/config.ts:1-39](file://miniprogram/config.ts#L1-L39)
- [miniprogram/utils/constants.ts:1-7](file://miniprogram/utils/constants.ts#L1-L7)

## Performance Considerations
- Streaming efficiency: Using chunked requests avoids buffering large payloads and enables incremental rendering of tokens.
- Token reuse: Injecting Authorization headers only when a token exists reduces unnecessary overhead.
- Environment-aware base URLs: Ensures correct endpoints for device vs. simulator environments, minimizing retries and timeouts.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Login failures: Check backend endpoint availability and WeChat code validity; confirm token is unset on failure and retry logic is handled gracefully.
- Streaming stalls: Verify enableChunked is set and streamRequest is used for SSE-like endpoints; ensure callbacks process chunks promptly.
- Template filter errors: Pre-format values in TypeScript and bind pre-rendered strings to WXML.
- Tab navigation failures: Ensure all pages used by wx.switchTab are declared in app.json tabBar.list.
- Migration pitfalls: Replace fetch/React Query with wx.request and adapt routing to Mini Program page stacks.

**Section sources**
- [docs/agent-error-prevention.md:102-124](file://docs/agent-error-prevention.md#L102-L124)
- [docs/system-context-l2.md:141-161](file://docs/system-context-l2.md#L141-L161)
- [PLAN.md:544-554](file://PLAN.md#L544-L554)

## Conclusion
The Mini Program integration centers on a streamlined login flow and a robust HTTP client tailored to WeChat’s constraints. By leveraging chunked streaming, environment-aware configuration, and strict component boundaries, the project maintains parity with the web frontend while accommodating platform-specific limitations. Following the documented workarounds ensures reliable operation across development, trial, and production environments.