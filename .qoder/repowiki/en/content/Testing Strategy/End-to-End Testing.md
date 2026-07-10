# End-to-End Testing

<cite>
**Referenced Files in This Document**
- [.github/workflows/ci.yml](file://.github/workflows/ci.yml)
- [Makefile](file://Makefile)
- [start.sh](file://start.sh)
- [docker-compose.yml](file://docker-compose.yml)
- [backend/scripts/smoke_e2e.py](file://backend/scripts/smoke_e2e.py)
- [backend/scripts/seed_demo.py](file://backend/scripts/seed_demo.py)
- [backend/tests/test_conversation_api.py](file://backend/tests/test_conversation_api.py)
- [backend/tests/test_match_preferences_api.py](file://backend/tests/test_match_preferences_api.py)
- [backend/tests/test_user_api.py](file://backend/tests/test_user_api.py)
- [backend/tests/test_voice_api.py](file://backend/tests/test_voice_api.py)
- [backend/tests/test_health.py](file://backend/tests/test_health.py)
- [backend/tests/test_heartbeat_api.py](file://backend/tests/test_heartbeat_api.py)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [frontend/src/api/chat.test.ts](file://frontend/src/api/chat.test.ts)
- [ios/harmonix/harmonixTests/AppStoreTests.swift](file://ios/harmonix/harmonixTests/AppStoreTests.swift)
- [miniprogram/app.ts](file://miniprogram/app.ts)
- [miniprogram/config.ts](file://miniprogram/config.ts)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)
- [miniprogram/pages/chat/chat.ts](file://miniprogram/pages/chat/chat.ts)
- [miniprogram/pages/discover/discover.ts](file://miniprogram/pages/discover/discover.ts)
- [miniprogram/pages/profile/profile.ts](file://miniprogram/pages/profile/profile.ts)
- [docs/system-context-l2.md](file://docs/system-context-l2.md)
- [docs/agent-error-prevention.md](file://docs/agent-error-prevention.md)
- [docs/miniprogram-productization/产品化计划.md](file://docs/miniprogram-productization/产品化计划.md)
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
10. [Appendices](#appendices)

## Introduction
This document describes end-to-end testing for Harmonix across web, iOS, and WeChat Mini Program platforms. It covers framework setup, environment orchestration, test scenario design for complete user journeys (registration, onboarding, chat, match discovery, voice conversations), cross-platform validation, error handling, and performance under load. It synthesizes existing scripts and tests in the repository to propose repeatable, automated e2e workflows.

## Project Structure
Harmonix comprises:
- Backend service with FastAPI and Pydantic models, exposed via REST APIs
- Frontend built with React/Vite and TypeScript
- iOS native app written in Swift
- WeChat Mini Program implemented in TypeScript with WXML/WXSS
- CI pipeline orchestrated via GitHub Actions
- Local orchestration via Docker Compose and shell scripts

```mermaid
graph TB
subgraph "CI"
GH[".github/workflows/ci.yml"]
end
subgraph "Local Dev"
MK["Makefile"]
SH["start.sh"]
DC["docker-compose.yml"]
end
subgraph "Backend"
BE_SMOKE["backend/scripts/smoke_e2e.py"]
BE_TESTS["backend/tests/*.py"]
end
subgraph "Frontend"
FE_VITE["frontend/vite.config.ts"]
FE_CHAT_TEST["frontend/src/api/chat.test.ts"]
end
subgraph "iOS"
IOS_TESTS["ios/harmonix/harmonixTests/*.swift"]
end
subgraph "Mini Program"
MP_APP["miniprogram/app.ts"]
MP_CFG["miniprogram/config.ts"]
MP_CLI["miniprogram/api/client.ts"]
end
GH --> MK
MK --> DC
SH --> DC
DC --> BE_SMOKE
DC --> BE_TESTS
FE_VITE --> FE_CHAT_TEST
MP_APP --> MP_CFG
MP_APP --> MP_CLI
IOS_TESTS --> DC
```

**Diagram sources**
- [.github/workflows/ci.yml:1-63](file://.github/workflows/ci.yml#L1-L63)
- [Makefile:1-49](file://Makefile#L1-L49)
- [start.sh:135-160](file://start.sh#L135-L160)
- [docker-compose.yml](file://docker-compose.yml)
- [backend/scripts/smoke_e2e.py:126-165](file://backend/scripts/smoke_e2e.py#L126-L165)
- [frontend/vite.config.ts:1-21](file://frontend/vite.config.ts#L1-L21)
- [frontend/src/api/chat.test.ts](file://frontend/src/api/chat.test.ts)
- [ios/harmonix/harmonixTests/AppStoreTests.swift:162-192](file://ios/harmonix/harmonixTests/AppStoreTests.swift#L162-L192)
- [miniprogram/app.ts:1-35](file://miniprogram/app.ts#L1-L35)
- [miniprogram/config.ts:1-39](file://miniprogram/config.ts#L1-L39)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)

**Section sources**
- [.github/workflows/ci.yml:1-63](file://.github/workflows/ci.yml#L1-L63)
- [Makefile:1-49](file://Makefile#L1-L49)
- [start.sh:135-160](file://start.sh#L135-L160)
- [docker-compose.yml](file://docker-compose.yml)

## Core Components
- Backend e2e smoke script: orchestrates user creation, auth, profile retrieval, match discovery, mutual confirmation, and decision analysis. See [backend/scripts/smoke_e2e.py:126-165](file://backend/scripts/smoke_e2e.py#L126-L165).
- Backend API tests: validate health, heartbeat, user, match preferences, voice, and conversation endpoints. See [backend/tests/test_health.py](file://backend/tests/test_health.py), [backend/tests/test_heartbeat_api.py](file://backend/tests/test_heartbeat_api.py), [backend/tests/test_user_api.py](file://backend/tests/test_user_api.py), [backend/tests/test_match_preferences_api.py](file://backend/tests/test_match_preferences_api.py), [backend/tests/test_voice_api.py](file://backend/tests/test_voice_api.py), [backend/tests/test_conversation_api.py](file://backend/tests/test_conversation_api.py).
- Frontend Vite test configuration: jsdom environment and test globbing. See [frontend/vite.config.ts:16-20](file://frontend/vite.config.ts#L16-L20).
- iOS unit tests: routing and store state transitions during onboarding. See [ios/harmonix/harmonixTests/AppStoreTests.swift:162-192](file://ios/harmonix/harmonixTests/AppStoreTests.swift#L162-L192).
- Mini Program app lifecycle and login flow: auto-login via WeChat code, token propagation, and queueing of pending requests until auth completes. See [miniprogram/app.ts:12-35](file://miniprogram/app.ts#L12-L35).
- Mini Program environment-aware API base URL and client-side request gating. See [miniprogram/config.ts:1-39](file://miniprogram/config.ts#L1-39), [miniprogram/api/client.ts](file://miniprogram/api/client.ts).

**Section sources**
- [backend/scripts/smoke_e2e.py:126-165](file://backend/scripts/smoke_e2e.py#L126-L165)
- [backend/tests/test_health.py](file://backend/tests/test_health.py)
- [backend/tests/test_heartbeat_api.py](file://backend/tests/test_heartbeat_api.py)
- [backend/tests/test_user_api.py](file://backend/tests/test_user_api.py)
- [backend/tests/test_match_preferences_api.py](file://backend/tests/test_match_preferences_api.py)
- [backend/tests/test_voice_api.py](file://backend/tests/test_voice_api.py)
- [backend/tests/test_conversation_api.py](file://backend/tests/test_conversation_api.py)
- [frontend/vite.config.ts:16-20](file://frontend/vite.config.ts#L16-L20)
- [ios/harmonix/harmonixTests/AppStoreTests.swift:162-192](file://ios/harmonix/harmonixTests/AppStoreTests.swift#L162-L192)
- [miniprogram/app.ts:12-35](file://miniprogram/app.ts#L12-L35)
- [miniprogram/config.ts:1-39](file://miniprogram/config.ts#L1-39)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)

## Architecture Overview
The e2e architecture integrates CI, local orchestration, and platform-specific clients. CI runs backend and frontend checks; local scripts bootstrap the backend and seed demo data; platform clients consume the backend APIs.

```mermaid
graph TB
CI["CI: .github/workflows/ci.yml"] --> FE_JOB["Frontend job<br/>Vitest"]
CI --> BE_JOB["Backend job<br/>pytest"]
DEV["Local Dev: Makefile/start.sh"] --> DC["docker-compose.yml"]
DC --> BE["FastAPI backend"]
DC --> DB["Postgres + Redis"]
FE["Frontend (React/Vite)"] --> |HTTP| BE
IOS["iOS App (Swift)"] --> |HTTP| BE
MP["Mini Program (WeChat)"] --> |HTTP| BE
BE --> DB
```

**Diagram sources**
- [.github/workflows/ci.yml:1-63](file://.github/workflows/ci.yml#L1-L63)
- [Makefile:1-49](file://Makefile#L1-L49)
- [start.sh:135-160](file://start.sh#L135-L160)
- [docker-compose.yml](file://docker-compose.yml)
- [frontend/vite.config.ts:16-20](file://frontend/vite.config.ts#L16-L20)

## Detailed Component Analysis

### Backend E2E Smoke Script
The smoke script validates a realistic user journey: auth, profile read, match discovery, mutual confirmation, and decision retrieval. It asserts presence of expected keys and basic business outcomes.

```mermaid
sequenceDiagram
participant S as "Smoke Script"
participant A as "Auth API"
participant U as "User API"
participant M as "Match API"
participant D as "Decision API"
S->>A : "POST /auth/login (mocked)"
A-->>S : "{access_token}"
S->>U : "GET /user/{id} (Bearer)"
U-->>S : "{id}"
S->>M : "GET /match/ (Bearer)"
M-->>S : "{matches : [...]} "
S->>M : "POST /match/{id}/confirm (Bearer A)"
S->>M : "POST /match/{id}/confirm (Bearer B)"
S->>D : "GET /decision/{id} (Bearer)"
D-->>S : "{eligible_for_heartbeat}"
```

**Diagram sources**
- [backend/scripts/smoke_e2e.py:126-165](file://backend/scripts/smoke_e2e.py#L126-L165)

**Section sources**
- [backend/scripts/smoke_e2e.py:126-165](file://backend/scripts/smoke_e2e.py#L126-L165)

### Frontend Test Environment
Vite config sets up jsdom and test inclusion patterns for React/TypeScript. This enables unit and integration tests for frontend components and API clients.

```mermaid
flowchart TD
A["Vite Test Config"] --> B["Environment: jsdom"]
A --> C["Glob: src/**/*.test.{ts,tsx}"]
B --> D["Frontend API tests"]
C --> D
```

**Diagram sources**
- [frontend/vite.config.ts:16-20](file://frontend/vite.config.ts#L16-L20)

**Section sources**
- [frontend/vite.config.ts:16-20](file://frontend/vite.config.ts#L16-L20)

### iOS Routing and Onboarding Tests
Unit tests verify route transitions through intro, onboarding, onboarding review, and main tabs. These tests ensure correct navigation under different bootstrap states.

```mermaid
flowchart TD
Start(["AppStoreTests"]) --> Intro["hasCompletedIntro=false"]
Intro --> Onboarding["hasCompletedIntro=true,<br/>hasCompletedOnboarding=false"]
Onboarding --> Review["hasCompletedOnboarding=true,<br/>needsOnboardingReview=true"]
Review --> Main["needsOnboardingReview=false → .main"]
```

**Diagram sources**
- [ios/harmonix/harmonixTests/AppStoreTests.swift:162-192](file://ios/harmonix/harmonixTests/AppStoreTests.swift#L162-L192)

**Section sources**
- [ios/harmonix/harmonixTests/AppStoreTests.swift:162-192](file://ios/harmonix/harmonixTests/AppStoreTests.swift#L162-L192)

### Mini Program Login and Request Queue
The Mini Program app performs auto-login using WeChat code, stores token and user ID, and flushes a login queue to unblock pending requests. The client enforces token readiness before issuing requests.

```mermaid
sequenceDiagram
participant App as "Mini Program App"
participant WX as "WeChat SDK"
participant API as "Auth API"
participant Client as "API Client"
App->>WX : "wx.login()"
WX-->>App : "{code}"
App->>API : "wxLogin(code)"
API-->>App : "{user_id, access_token}"
App->>App : "store.set(token,user_id)"
App->>Client : "flushLoginQueue()"
Client-->>Client : "drain queued requests"
```

**Diagram sources**
- [miniprogram/app.ts:12-35](file://miniprogram/app.ts#L12-L35)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)

**Section sources**
- [miniprogram/app.ts:12-35](file://miniprogram/app.ts#L12-L35)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)

### Cross-Platform API Base URL Resolution
The Mini Program resolves API base URLs per environment and device platform, defaulting to a public HTTPS domain for iOS/Android real devices to avoid localhost connectivity issues.

```mermaid
flowchart TD
Env["Detect envVersion"] --> Dev["develop"]
Env --> Trial["trial"]
Env --> Rel["release"]
Dev --> Detect["Detect platform via wx.getSystemInfoSync()"]
Detect --> iOS{"iOS?"}
Detect --> Android{"Android?"}
iOS --> Public["HTTPS API base"]
Android --> Public
Dev --> Local["localhost fallback"]
Trial --> Public
Rel --> Public
```

**Diagram sources**
- [miniprogram/config.ts:11-39](file://miniprogram/config.ts#L11-L39)

**Section sources**
- [miniprogram/config.ts:11-39](file://miniprogram/config.ts#L11-L39)

## Dependency Analysis
- CI depends on Makefile targets and Docker Compose to provision backend services and run smoke tests.
- Frontend tests rely on Vite’s jsdom environment and proxy to backend.
- iOS tests depend on backend availability and deterministic bootstrap states.
- Mini Program depends on environment configuration and client request gating.

```mermaid
graph LR
GH[".github/workflows/ci.yml"] --> MK["Makefile"]
MK --> DC["docker-compose.yml"]
DC --> BE["backend"]
FE["frontend tests"] --> BE
IOS["iOS tests"] --> BE
MP["Mini Program"] --> BE
```

**Diagram sources**
- [.github/workflows/ci.yml:1-63](file://.github/workflows/ci.yml#L1-L63)
- [Makefile:1-49](file://Makefile#L1-L49)
- [docker-compose.yml](file://docker-compose.yml)

**Section sources**
- [.github/workflows/ci.yml:1-63](file://.github/workflows/ci.yml#L1-L63)
- [Makefile:1-49](file://Makefile#L1-L49)
- [docker-compose.yml](file://docker-compose.yml)

## Performance Considerations
- Use the backend smoke script as a baseline for latency-sensitive flows (auth, match discovery, decision retrieval).
- For load testing, instrument backend endpoints and measure response times; coordinate with CI to run heavier suites on schedule.
- For mobile clients, simulate real-device network conditions and account for environment-specific API base resolution.

## Troubleshooting Guide
- iOS localhost connectivity: avoid pointing to 127.0.0.1 on device; default to a reachable HTTPS domain for real devices. See [docs/agent-error-prevention.md:147-154](file://docs/agent-error-prevention.md#L147-L154).
- Mini Program TabBar overlap: ensure bottom-safe-area padding clears the custom TabBar; test Chat, Discover, and Profile pages. See [docs/agent-error-prevention.md:138-146](file://docs/agent-error-prevention.md#L138-L146).
- Mini Program API base configuration: ensure HTTPS domains are set before trial/release; verify environment resolution logic. See [docs/miniprogram-productization/产品化计划.md:142-162](file://docs/miniprogram-productization/产品化计划.md#L142-L162).
- Mini Program login queue: ensure token readiness before issuing requests; verify flushLoginQueue behavior. See [docs/miniprogram-productization/产品化计划.md:190-212](file://docs/miniprogram-productization/产品化计划.md#L190-L212).

**Section sources**
- [docs/agent-error-prevention.md:138-154](file://docs/agent-error-prevention.md#L138-L154)
- [docs/miniprogram-productization/产品化计划.md:142-162](file://docs/miniprogram-productization/产品化计划.md#L142-L162)
- [docs/miniprogram-productization/产品化计划.md:190-212](file://docs/miniprogram-productization/产品化计划.md#L190-L212)

## Conclusion
Harmonix provides a solid foundation for e2e testing across platforms. The backend smoke script and API tests cover core flows; frontend and iOS tests validate client behavior; Mini Program configuration ensures environment-aware connectivity. To mature the e2e suite:
- Extend the smoke script with additional flows (e.g., voice conversations, onboarding chat).
- Add platform-specific e2e harnesses (e.g., Detox for iOS, Playwright for Web, WeChat DevTools automation for Mini Program).
- Integrate performance and error-handling scenarios into CI and local workflows.

## Appendices

### Test Scenario Design and Automation

- Registration and Onboarding
  - Web: Validate onboarding session retrieval and streaming onboard chat; see [docs/system-context-l2.md:154-158](file://docs/system-context-l2.md#L154-L158).
  - iOS: Validate routing through intro → onboarding → onboarding review → main tabs; see [ios/harmonix/harmonixTests/AppStoreTests.swift:162-192](file://ios/harmonix/harmonixTests/AppStoreTests.swift#L162-L192).
  - Mini Program: Validate environment-aware API base and streaming chat; see [miniprogram/config.ts:11-39](file://miniprogram/config.ts#L11-L39), [docs/system-context-l2.md:154-158](file://docs/system-context-l2.md#L154-L158).

- Chat Interactions
  - Web: Use Vite test environment to validate chat API flows; see [frontend/vite.config.ts:16-20](file://frontend/vite.config.ts#L16-L20).
  - Mini Program: Validate streaming via chunked requests and page-level flows; see [docs/system-context-l2.md:156-158](file://docs/system-context-l2.md#L156-L158).

- Match Discovery and Confirmation
  - Backend smoke script demonstrates match retrieval and mutual confirmation; see [backend/scripts/smoke_e2e.py:126-165](file://backend/scripts/smoke_e2e.py#L126-L165).
  - Backend tests validate match preferences and conversation endpoints; see [backend/tests/test_match_preferences_api.py](file://backend/tests/test_match_preferences_api.py), [backend/tests/test_conversation_api.py](file://backend/tests/test_conversation_api.py).

- Voice Conversations
  - Backend tests cover voice endpoints; see [backend/tests/test_voice_api.py](file://backend/tests/test_voice_api.py).
  - Consider adding Mini Program and iOS voice capture/playback flows aligned with backend voice ledger and ASR services.

- Cross-Platform Validation
  - Environment configuration and device-specific behavior are handled in Mini Program; see [miniprogram/config.ts:11-39](file://miniprogram/config.ts#L11-L39).
  - iOS device connectivity guidance; see [docs/agent-error-prevention.md:147-154](file://docs/agent-error-prevention.md#L147-L154).

- Test Environment Configuration
  - CI jobs for frontend and backend; see [.github/workflows/ci.yml:1-63](file://.github/workflows/ci.yml#L1-L63).
  - Local orchestration via Makefile and start.sh; see [Makefile:1-49](file://Makefile#L1-L49), [start.sh:135-160](file://start.sh#L135-L160).
  - Seed demo users for deterministic testing; see [start.sh:148-160](file://start.sh#L148-L160).

- User Data Management
  - Demo seeding script; see [backend/scripts/seed_demo.py](file://backend/scripts/seed_demo.py).
  - Token and user ID persistence in Mini Program; see [miniprogram/app.ts:12-35](file://miniprogram/app.ts#L12-L35).

- Real-World Usage Patterns and Error Handling
  - Environment isolation and domain configuration for Mini Program; see [docs/miniprogram-productization/产品化计划.md:142-162](file://docs/miniprogram-productization/产品化计划.md#L142-L162).
  - Safe-area and TabBar considerations; see [docs/agent-error-prevention.md:138-146](file://docs/agent-error-prevention.md#L138-L146).

**Section sources**
- [docs/system-context-l2.md:141-161](file://docs/system-context-l2.md#L141-L161)
- [ios/harmonix/harmonixTests/AppStoreTests.swift:162-192](file://ios/harmonix/harmonixTests/AppStoreTests.swift#L162-L192)
- [miniprogram/config.ts:11-39](file://miniprogram/config.ts#L11-L39)
- [frontend/vite.config.ts:16-20](file://frontend/vite.config.ts#L16-L20)
- [backend/scripts/smoke_e2e.py:126-165](file://backend/scripts/smoke_e2e.py#L126-L165)
- [backend/tests/test_match_preferences_api.py](file://backend/tests/test_match_preferences_api.py)
- [backend/tests/test_conversation_api.py](file://backend/tests/test_conversation_api.py)
- [backend/tests/test_voice_api.py](file://backend/tests/test_voice_api.py)
- [.github/workflows/ci.yml:1-63](file://.github/workflows/ci.yml#L1-L63)
- [Makefile:1-49](file://Makefile#L1-L49)
- [start.sh:135-160](file://start.sh#L135-L160)
- [backend/scripts/seed_demo.py](file://backend/scripts/seed_demo.py)
- [miniprogram/app.ts:12-35](file://miniprogram/app.ts#L12-L35)
- [docs/miniprogram-productization/产品化计划.md:142-162](file://docs/miniprogram-productization/产品化计划.md#L142-L162)
- [docs/agent-error-prevention.md:138-154](file://docs/agent-error-prevention.md#L138-L154)