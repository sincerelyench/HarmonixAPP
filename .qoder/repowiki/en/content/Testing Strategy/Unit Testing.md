# Unit Testing

<cite>
**Referenced Files in This Document**
- [backend/tests/test_config_settings.py](file://backend/tests/test_config_settings.py)
- [backend/tests/test_conversation_api.py](file://backend/tests/test_conversation_api.py)
- [backend/tests/test_logging.py](file://backend/tests/test_logging.py)
- [backend/app/utils/request_context.py](file://backend/app/utils/request_context.py)
- [backend/app/api/deps.py](file://backend/app/api/deps.py)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/pyproject.toml](file://backend/pyproject.toml)
- [frontend/src/api/chat.test.ts](file://frontend/src/api/chat.test.ts)
- [frontend/package.json](file://frontend/package.json)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [ios/harmonix/harmonixTests/AppStoreTests.swift](file://ios/harmonix/harmonixTests/AppStoreTests.swift)
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [ios/harmonix/harmonix/Config.swift](file://ios/harmonix/harmonix/Config.swift)
- [ios/harmonix/harmonixTests/RealtimeWireProtocolTests.swift](file://ios/harmonix/harmonixTests/RealtimeWireProtocolTests.swift)
- [ios/harmonix/harmonix/RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [Makefile](file://Makefile)
- [start-backend.sh](file://start-backend.sh)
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
This document describes the unit testing implementation across the Harmonix backend (Python/FastAPI), frontend (TypeScript/Vite/Vitest), and iOS Swift modules. It explains the testing frameworks, test organization patterns, mocking and dependency injection strategies, and practical guidelines for writing reliable unit tests for services, API endpoints, React components, and iOS modules. It also covers assertion strategies, test data preparation, and utilities that support test isolation and repeatability.

## Project Structure
Harmonix organizes tests per platform:
- Backend: Python pytest suite under backend/tests
- Frontend: Vitest-based unit tests under frontend/src (including API tests)
- iOS: Xcode XCTest suite under ios/harmonix/harmonixTests

```mermaid
graph TB
subgraph "Backend (Python/FastAPI)"
B_Tests["backend/tests/*.py"]
B_App["backend/app/*"]
end
subgraph "Frontend (Vite/Vitest)"
F_Tests["frontend/src/**/*.test.ts"]
F_API["frontend/src/api/*.ts"]
end
subgraph "iOS (XCTest)"
I_Tests["ios/harmonix/harmonixTests/*.swift"]
I_Modules["ios/harmonix/harmonix/*.swift"]
end
B_Tests --> B_App
F_Tests --> F_API
I_Tests --> I_Modules
```

**Diagram sources**
- [backend/tests/test_config_settings.py:1-9](file://backend/tests/test_config_settings.py#L1-L9)
- [frontend/src/api/chat.test.ts](file://frontend/src/api/chat.test.ts)
- [ios/harmonix/harmonixTests/AppStoreTests.swift:1-35](file://ios/harmonix/harmonixTests/AppStoreTests.swift#L1-L35)

**Section sources**
- [backend/tests/test_config_settings.py:1-9](file://backend/tests/test_config_settings.py#L1-L9)
- [frontend/src/api/chat.test.ts](file://frontend/src/api/chat.test.ts)
- [ios/harmonix/harmonixTests/AppStoreTests.swift:1-35](file://ios/harmonix/harmonixTests/AppStoreTests.swift#L1-L35)

## Core Components
- Backend testing stack:
  - Framework: pytest
  - HTTP testing: FastAPI TestClient
  - Logging assertions: caplog
  - Environment configuration assertions: pathlib.Path comparisons
- Frontend testing stack:
  - Framework: Vitest
  - Assertions: built-in or Chai via Vitest
  - Mocking: @vitest/mocker and MSW optional peer dependency
- iOS testing stack:
  - Framework: XCTest
  - Isolation: UserDefaults suites per test
  - DI: initializer-based composition for service dependencies

Key backend utilities used in tests:
- Request-scoped context helpers for structured logging correlation
- Dependency overrides for FastAPI endpoints during tests

Key frontend utilities used in tests:
- Vite configuration and package.json define test runner and mocks

Key iOS utilities used in tests:
- AppStore composition with explicit service dependencies
- Isolated UserDefaults suite per test

**Section sources**
- [backend/tests/test_logging.py:1-37](file://backend/tests/test_logging.py#L1-L37)
- [backend/app/utils/request_context.py:1-15](file://backend/app/utils/request_context.py#L1-L15)
- [backend/tests/test_conversation_api.py:1-62](file://backend/tests/test_conversation_api.py#L1-L62)
- [backend/app/api/deps.py](file://backend/app/api/deps.py)
- [backend/app/main.py](file://backend/app/main.py)
- [frontend/package.json](file://frontend/package.json)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [ios/harmonix/harmonixTests/AppStoreTests.swift:1-35](file://ios/harmonix/harmonixTests/AppStoreTests.swift#L1-L35)
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)

## Architecture Overview
The testing architecture follows platform-specific conventions while emphasizing:
- Test isolation via scoped contexts and isolated storage
- Dependency injection via overrides or constructors
- Minimal external dependencies for deterministic behavior

```mermaid
graph TB
subgraph "Backend Tests"
BT_API["FastAPI TestClient"]
BT_Deps["Dependency Overrides"]
BT_ReqCtx["Request Context Utils"]
BT_Log["caplog + Structured Logging"]
end
subgraph "Frontend Tests"
FT_Vitest["Vitest Runner"]
FT_Mocks["@vitest/mocker"]
FT_API["API Modules"]
end
subgraph "iOS Tests"
IT_XCTest["XCTest"]
IT_Isolate["Isolated UserDefaults Suite"]
IT_DI["Constructor-Based DI"]
end
BT_API --> BT_Deps
BT_Deps --> BT_ReqCtx
BT_API --> BT_Log
FT_Vitest --> FT_Mocks
FT_Vitest --> FT_API
IT_XCTest --> IT_Isolate
IT_XCTest --> IT_DI
```

**Diagram sources**
- [backend/tests/test_conversation_api.py:50-62](file://backend/tests/test_conversation_api.py#L50-L62)
- [backend/app/utils/request_context.py:1-15](file://backend/app/utils/request_context.py#L1-L15)
- [backend/tests/test_logging.py:10-37](file://backend/tests/test_logging.py#L10-L37)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [ios/harmonix/harmonixTests/AppStoreTests.swift:27-35](file://ios/harmonix/harmonixTests/AppStoreTests.swift#L27-L35)
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)

## Detailed Component Analysis

### Backend: Unit Testing Patterns
- Configuration and environment tests:
  - Validates that environment file configuration resolves to the repository root .env.
  - Demonstrates deterministic path comparisons for reproducible CI runs.
- Logging and request correlation:
  - Uses a request-scoped context variable to correlate logs with a request ID.
  - Asserts structured log payloads and fields captured via caplog.
- API endpoint tests:
  - Uses FastAPI TestClient with dependency overrides to inject test doubles for current user and database session.
  - Defines lightweight fake dataclasses to represent domain entities for assertions.

```mermaid
sequenceDiagram
participant T as "pytest test"
participant C as "FastAPI TestClient"
participant A as "app.main : FastAPI"
participant O as "dependency_overrides"
participant U as "request_context"
T->>A : "import app and register overrides"
T->>O : "override get_current_user and get_db_session"
T->>C : "GET /some_endpoint"
C->>A : "dispatch with overridden deps"
A->>U : "read request_id from context"
A-->>C : "response"
C-->>T : "assert response and structured logs"
T->>O : "clear overrides"
```

**Diagram sources**
- [backend/tests/test_conversation_api.py:50-62](file://backend/tests/test_conversation_api.py#L50-L62)
- [backend/app/utils/request_context.py:1-15](file://backend/app/utils/request_context.py#L1-L15)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/api/deps.py](file://backend/app/api/deps.py)

**Section sources**
- [backend/tests/test_config_settings.py:1-9](file://backend/tests/test_config_settings.py#L1-L9)
- [backend/tests/test_logging.py:1-37](file://backend/tests/test_logging.py#L1-L37)
- [backend/app/utils/request_context.py:1-15](file://backend/app/utils/request_context.py#L1-L15)
- [backend/tests/test_conversation_api.py:1-62](file://backend/tests/test_conversation_api.py#L1-L62)
- [backend/app/api/deps.py](file://backend/app/api/deps.py)
- [backend/app/main.py](file://backend/app/main.py)

### Frontend: Unit Testing Patterns
- Test organization:
  - API tests live alongside API modules (e.g., chat.test.ts near chat.ts).
  - Vitest is configured via Vite and package.json; mocking is supported via @vitest/mocker.
- Assertion and mocking strategies:
  - Use Vitest’s built-in matchers and spies.
  - Mock network requests using MSW if configured as a peer dependency; otherwise rely on Vitest’s mocking capabilities.
- Test data preparation:
  - Keep fixtures small and deterministic; avoid relying on global mutable state.
- Component-level guidance:
  - Prefer shallow rendering and isolate side effects (e.g., API calls) behind mocks.

```mermaid
flowchart TD
Start(["Run Vitest"]) --> LoadConfig["Load vite.config.ts and package.json"]
LoadConfig --> ResolveModules["Resolve test files (*.test.ts)"]
ResolveModules --> RunTests["Execute tests with @vitest/mocker"]
RunTests --> MockHTTP["Mock HTTP clients (MSW or Vitest)"]
MockHTTP --> Assertions["Assert return values and side effects"]
Assertions --> End(["Report results"])
```

**Diagram sources**
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [frontend/package.json](file://frontend/package.json)
- [frontend/src/api/chat.test.ts](file://frontend/src/api/chat.test.ts)

**Section sources**
- [frontend/src/api/chat.test.ts](file://frontend/src/api/chat.test.ts)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [frontend/package.json](file://frontend/package.json)

### iOS: Unit Testing Patterns
- Test organization:
  - XCTest test targets under harmonixTests; each module typically has a corresponding test file.
- Dependency injection and isolation:
  - Compose an AppStore with explicit dependencies (e.g., APIClient, AuthService, UserService).
  - Use isolated UserDefaults suites per test to prevent cross-test contamination.
- Assertion strategies:
  - Use XCTest expectations and assertions; mock collaborators via protocol-based design or initializer injection.
- Common scenarios:
  - Validate service composition correctness.
  - Verify UI-related logic by testing underlying models and services.

```mermaid
classDiagram
class AppStore {
+defaults : UserDefaults
+authService : AuthService
+userService : UserService
+onboardService : OnboardService
+companionService : CompanionService
+conversationService : ConversationService
+speechService : SpeechService
+voiceControlPlaneClient : VoiceControlPlaneClient
+matchService : MatchService
+heartbeatService : HeartbeatService
+decisionService : DecisionService
+verifyService : VerifyService
}
class APIClient
class AuthService
class UserService
class OnboardService
class CompanionService
class ConversationService
class SpeechService
class VoiceControlPlaneClient
class MatchService
class HeartbeatService
class DecisionService
class VerifyService
AppStore --> APIClient : "uses"
AppStore --> AuthService : "uses"
AppStore --> UserService : "uses"
AppStore --> OnboardService : "uses"
AppStore --> CompanionService : "uses"
AppStore --> ConversationService : "uses"
AppStore --> SpeechService : "uses"
AppStore --> VoiceControlPlaneClient : "uses"
AppStore --> MatchService : "uses"
AppStore --> HeartbeatService : "uses"
AppStore --> DecisionService : "uses"
AppStore --> VerifyService : "uses"
```

**Diagram sources**
- [ios/harmonix/harmonixTests/AppStoreTests.swift:7-25](file://ios/harmonix/harmonixTests/AppStoreTests.swift#L7-L25)
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)

**Section sources**
- [ios/harmonix/harmonixTests/AppStoreTests.swift:1-35](file://ios/harmonix/harmonixTests/AppStoreTests.swift#L1-L35)
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [ios/harmonix/harmonix/Config.swift](file://ios/harmonix/harmonix/Config.swift)

### Additional iOS Module Examples
- Realtime wire protocol tests demonstrate focused unit tests for protocol logic and event handling.
- These tests follow the same pattern: isolate dependencies, inject mocks, and assert outcomes deterministically.

```mermaid
sequenceDiagram
participant T as "XCTest Case"
participant P as "RealtimeWireProtocol"
participant M as "Mock Transport"
participant A as "Assertions"
T->>P : "Initialize with mock transport"
T->>P : "Trigger protocol events"
P->>M : "Send/receive frames"
M-->>P : "Return mocked responses"
P-->>T : "Produce expected state transitions"
T->>A : "Assert state and sequences"
```

**Diagram sources**
- [ios/harmonix/harmonixTests/RealtimeWireProtocolTests.swift](file://ios/harmonix/harmonixTests/RealtimeWireProtocolTests.swift)
- [ios/harmonix/harmonix/RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)

**Section sources**
- [ios/harmonix/harmonixTests/RealtimeWireProtocolTests.swift](file://ios/harmonix/harmonixTests/RealtimeWireProtocolTests.swift)
- [ios/harmonix/harmonix/RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)

## Dependency Analysis
- Backend:
  - Tests depend on FastAPI TestClient and dependency overrides to swap production dependencies with test doubles.
  - Logging tests depend on request context utilities to correlate logs with a request ID.
- Frontend:
  - Tests depend on Vitest and optional MSW for HTTP mocking; package.json defines test runner and related tooling.
- iOS:
  - Tests depend on constructor-based DI and isolated UserDefaults to avoid cross-test interference.

```mermaid
graph LR
BT["backend/tests/*"] --> FA["FastAPI TestClient"]
BT --> DO["Dependency Overrides"]
BT --> RC["request_context.py"]
FT["frontend/src/**/*.test.ts"] --> VT["Vitest"]
FT --> PM["@vitest/mocker"]
IT["ios/harmonix/harmonixTests/*"] --> XS["XCTest"]
IT --> UD["Isolated UserDefaults"]
IT --> DI["Constructor DI"]
```

**Diagram sources**
- [backend/tests/test_conversation_api.py:50-62](file://backend/tests/test_conversation_api.py#L50-L62)
- [backend/app/utils/request_context.py:1-15](file://backend/app/utils/request_context.py#L1-L15)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [frontend/package.json](file://frontend/package.json)
- [ios/harmonix/harmonixTests/AppStoreTests.swift:27-35](file://ios/harmonix/harmonixTests/AppStoreTests.swift#L27-L35)
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)

**Section sources**
- [backend/tests/test_conversation_api.py:50-62](file://backend/tests/test_conversation_api.py#L50-L62)
- [backend/app/utils/request_context.py:1-15](file://backend/app/utils/request_context.py#L1-L15)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [frontend/package.json](file://frontend/package.json)
- [ios/harmonix/harmonixTests/AppStoreTests.swift:27-35](file://ios/harmonix/harmonixTests/AppStoreTests.swift#L27-L35)
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)

## Performance Considerations
- Favor lightweight test doubles and in-memory stores to reduce test runtime.
- Avoid heavy I/O in unit tests; mock external services and databases.
- Use deterministic seeds or fixed timestamps for time-sensitive logic when necessary.
- Keep test suites parallelizable; ensure no shared mutable state between tests.

## Troubleshooting Guide
- Backend logging assertions:
  - Ensure request ID is set before emitting logs; clear it afterward to avoid leaking state.
  - Confirm structured logging formatter outputs expected JSON fields.
- Backend dependency overrides:
  - Always clear dependency overrides after tests to prevent side effects.
  - Verify override functions return the intended types for injected dependencies.
- Frontend HTTP mocking:
  - Confirm Vitest configuration includes @vitest/mocker and that MSW is installed if used.
  - Validate that API endpoints are imported correctly and that mocks intercept the right URLs.
- iOS test isolation:
  - Create a new UserDefaults suite per test and clean it up after the test completes.
  - Ensure AppStore composition is explicit and does not rely on global singletons.

**Section sources**
- [backend/tests/test_logging.py:10-37](file://backend/tests/test_logging.py#L10-L37)
- [backend/app/utils/request_context.py:6-15](file://backend/app/utils/request_context.py#L6-L15)
- [backend/tests/test_conversation_api.py:50-62](file://backend/tests/test_conversation_api.py#L50-L62)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [frontend/package.json](file://frontend/package.json)
- [ios/harmonix/harmonixTests/AppStoreTests.swift:27-35](file://ios/harmonix/harmonixTests/AppStoreTests.swift#L27-L35)

## Conclusion
Harmonix employs platform-appropriate testing stacks with strong emphasis on test isolation, dependency injection, and deterministic assertions. Backend tests leverage FastAPI TestClient and dependency overrides, frontend tests use Vitest with optional MSW, and iOS tests rely on XCTest with isolated storage and constructor-based DI. Following the patterns documented here ensures reliable, maintainable unit tests across all platforms.

## Appendices
- Running backend tests locally:
  - Use the project’s Makefile targets to start the backend server and run tests.
  - The start script demonstrates how the backend is launched for development and health checks.
- Backend test configuration:
  - pytest configuration is defined in backend/pyproject.toml; ensure dependencies are installed before running tests.

**Section sources**
- [Makefile](file://Makefile)
- [start-backend.sh:211-250](file://start-backend.sh#L211-L250)
- [backend/pyproject.toml](file://backend/pyproject.toml)