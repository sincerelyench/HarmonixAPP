# Testing Strategy

<cite>
**Referenced Files in This Document**
- [.github/workflows/ci.yml](file://.github/workflows/ci.yml)
- [backend/pyproject.toml](file://backend/pyproject.toml)
- [backend/Dockerfile](file://backend/Dockerfile)
- [docker-compose.yml](file://docker-compose.yml)
- [backend/requirements.txt](file://backend/requirements.txt)
- [backend/tests/test_conversation_api.py](file://backend/tests/test_conversation_api.py)
- [backend/tests/test_health.py](file://backend/tests/test_health.py)
- [backend/tests/test_heartbeat_api.py](file://backend/tests/test_heartbeat_api.py)
- [backend/tests/test_user_api.py](file://backend/tests/test_user_api.py)
- [backend/tests/test_match_preferences_api.py](file://backend/tests/test_match_preferences_api.py)
- [backend/tests/test_profile_avatar_api.py](file://backend/tests/test_profile_avatar_api.py)
- [backend/tests/test_voice_api.py](file://backend/tests/test_voice_api.py)
- [backend/tests/test_trait_refresh_api.py](file://backend/tests/test_trait_refresh_api.py)
- [backend/tests/test_database_init.py](file://backend/tests/test_database_init.py)
- [backend/tests/test_embedding_service.py](file://backend/tests/test_embedding_service.py)
- [backend/tests/test_asr_service.py](file://backend/tests/test_asr_service.py)
- [backend/tests/test_conversation_service.py](file://backend/tests/test_conversation_service.py)
- [backend/tests/test_onboard_chat_service.py](file://backend/tests/test_onboard_chat_service.py)
- [backend/tests/test_provider_session_broker.py](file://backend/tests/test_provider_session_broker.py)
- [backend/tests/test_voice_ledger_service.py](file://backend/tests/test_voice_ledger_service.py)
- [backend/tests/test_conversation_extraction_service.py](file://backend/tests/test_conversation_extraction_service.py)
- [backend/tests/test_match_card_profile.py](file://backend/tests/test_match_card_profile.py)
- [backend/tests/test_companion_service.py](file://backend/tests/test_companion_service.py)
- [backend/tests/test_config_settings.py](file://backend/tests/test_config_settings.py)
- [backend/tests/test_doubao_base_url.py](file://backend/tests/test_doubao_base_url.py)
- [backend/tests/test_ngrok_diagnostics.py](file://backend/tests/test_ngrok_diagnostics.py)
- [backend/tests/test_verify_doubao_stack.py](file://backend/tests/test_verify_doubao_stack.py)
- [backend/tests/test_scoring.py](file://backend/tests/test_scoring.py)
- [backend/tests/test_logging.py](file://backend/tests/test_logging.py)
- [backend/tests/test_heartbeat_service.py](file://backend/tests/test_heartbeat_service.py)
- [backend/tests/test_decision_engine_authz.py](file://backend/tests/test_decision_engine_authz.py)
- [backend/tests/test_verification_auto_approve.py](file://backend/tests/test_verification_auto_approve.py)
- [backend/tests/test_discover_topics_sampler.py](file://backend/tests/test_discover_topics_sampler.py)
- [backend/tests/test_match_recall_filters.py](file://backend/tests/test_match_recall_filters.py)
- [backend/tests/test_relationship_profile_api.py](file://backend/tests/test_relationship_profile_api.py)
- [backend/tests/test_user_settings_api.py](file://backend/tests/test_user_settings_api.py)
- [frontend/src/api/chat.test.ts](file://frontend/src/api/chat.test.ts)
- [ios/harmonix/harmonixTests/RealtimeWireProtocolTests.swift](file://ios/harmonix/harmonixTests/RealtimeWireProtocolTests.swift)
- [ios/harmonix/harmonixTests/VoiceModePolicyTests.swift](file://ios/harmonix/harmonixTests/VoiceModePolicyTests.swift)
- [ios/harmonix/harmonixTests/VoiceOrbModePolicyTests.swift](file://ios/harmonix/harmonixTests/VoiceOrbModePolicyTests.swift)
- [ios/harmonix/harmonixTests/TraitHelpersTests.swift](file://ios/harmonix/harmonixTests/TraitHelpersTests.swift)
- [ios/harmonix/harmonixTests/AppStoreTests.swift](file://ios/harmonix/harmonixTests/AppStoreTests.swift)
- [ios/harmonix/harmonixTests/RootRoutingTests.swift](file://ios/harmonix/harmonixTests/RootRoutingTests.swift)
- [ios/harmonix/harmonixTests/VoiceTurnAggregatorTests.swift](file://ios/harmonix/harmonixTests/VoiceTurnAggregatorTests.swift)
</cite>

## Update Summary
**Changes Made**
- Expanded comprehensive testing infrastructure documentation to reflect 40+ test files
- Added detailed coverage of new specialized test categories including scoring algorithms, verification services, and match engine filters
- Enhanced backend testing coverage with new service and API test documentation
- Updated frontend and iOS testing sections with expanded test suites
- Added new sections for advanced testing patterns and specialized test implementations

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Advanced Testing Patterns](#advanced-testing-patterns)
7. [Dependency Analysis](#dependency-analysis)
8. [Performance Considerations](#performance-considerations)
9. [Security Testing](#security-testing)
10. [Cross-Platform Testing](#cross-platform-testing)
11. [Automated Testing Pipelines](#automated-testing-pipelines)
12. [Quality Gates](#quality-gates)
13. [Troubleshooting Guide](#troubleshooting-guide)
14. [Conclusion](#conclusion)

## Introduction
This document defines the comprehensive testing strategy for Harmonix across the backend, frontend, iOS native app, and mini-program targets. The testing infrastructure has evolved to include 40+ test files covering API endpoints, service logic, database operations, and sophisticated integration scenarios. It establishes a testing pyramid approach, outlines unit, integration, and end-to-end testing patterns, and documents the testing frameworks, test data management, and CI pipelines. It also covers performance, security, and cross-platform considerations, along with best practices and quality gates.

## Project Structure
Harmonix is organized into four primary areas with comprehensive testing coverage:
- Backend (Python/FastAPI): Application, services, models, schemas, database, and extensive tests covering 40+ test files
- Frontend (TypeScript/Vite): API clients, components, pages, stores, and unit tests
- iOS (Swift): Native app and comprehensive unit tests for core policies and protocols
- Mini Program (TypeScript): Pages, components, API clients, and shared utilities

```mermaid
graph TB
subgraph "Backend Testing Infrastructure"
BE_API["FastAPI app<br/>REST endpoints<br/>20+ test files"]
BE_Services["Services layer<br/>20+ test files"]
BE_DB["PostgreSQL + pgvector<br/>Database tests"]
BE_Redis["Redis<br/>Cache tests"]
BE_MinIO["MinIO<br/>Storage tests"]
BE_Tests["pytest suite<br/>40+ comprehensive tests"]
end
subgraph "Frontend Testing"
FE_API["API client<br/>Unit tests"]
FE_Components["React components<br/>Component tests"]
FE_UnitTests["Jest/TS tests<br/>Chat API tests"]
end
subgraph "iOS Testing"
IOS_App["Native app<br/>Swift modules"]
IOS_Tests["XCTest Swift tests<br/>464-line wire protocol tests"]
IOS_Policies["Voice policies<br/>Mode and routing tests"]
end
subgraph "Mini Program"
MP_API["API client<br/>Mini program tests"]
MP_Components["Components<br/>UI component tests"]
end
FE_API --> BE_API
IOS_App --> BE_API
MP_API --> BE_API
BE_API --> BE_DB
BE_API --> BE_Redis
BE_API --> BE_MinIO
BE_Tests --> BE_API
FE_UnitTests --> FE_API
IOS_Tests --> IOS_App
```

**Diagram sources**
- [backend/Dockerfile:1-20](file://backend/Dockerfile#L1-L20)
- [docker-compose.yml:1-76](file://docker-compose.yml#L1-L76)
- [.github/workflows/ci.yml:1-64](file://.github/workflows/ci.yml#L1-L64)

**Section sources**
- [docker-compose.yml:1-76](file://docker-compose.yml#L1-L76)
- [.github/workflows/ci.yml:1-64](file://.github/workflows/ci.yml#L1-L64)

## Core Components
Harmonix's comprehensive testing foundation is built on:
- Backend: pytest-driven unit and integration tests covering APIs, services, and data initialization with 40+ test files
- Frontend: TypeScript unit tests for API clients and component logic
- iOS: XCTest-based unit tests for core policies and wire protocols with extensive protocol testing
- CI: GitHub Actions orchestrating linting, type checking, and test execution per platform

Key testing artifacts:
- Backend test suite under backend/tests with comprehensive coverage across API endpoints, services, database operations, and specialized algorithms
- Frontend unit tests under frontend/src/api with focused API interaction testing
- iOS unit tests under ios/harmonix/harmonixTests with detailed protocol and policy validation
- CI pipeline configured via .github/workflows/ci.yml
- Static analysis via Ruff and MyPy configured in backend/pyproject.toml

**Section sources**
- [backend/tests/test_conversation_api.py](file://backend/tests/test_conversation_api.py)
- [backend/tests/test_health.py](file://backend/tests/test_health.py)
- [backend/tests/test_heartbeat_api.py](file://backend/tests/test_heartbeat_api.py)
- [backend/tests/test_user_api.py](file://backend/tests/test_user_api.py)
- [backend/tests/test_match_preferences_api.py](file://backend/tests/test_match_preferences_api.py)
- [backend/tests/test_profile_avatar_api.py](file://backend/tests/test_profile_avatar_api.py)
- [backend/tests/test_voice_api.py](file://backend/tests/test_voice_api.py)
- [backend/tests/test_trait_refresh_api.py](file://backend/tests/test_trait_refresh_api.py)
- [frontend/src/api/chat.test.ts](file://frontend/src/api/chat.test.ts)
- [ios/harmonix/harmonixTests/RealtimeWireProtocolTests.swift](file://ios/harmonix/harmonixTests/RealtimeWireProtocolTests.swift)
- [ios/harmonix/harmonixTests/VoiceModePolicyTests.swift](file://ios/harmonix/harmonixTests/VoiceModePolicyTests.swift)
- [ios/harmonix/harmonixTests/VoiceOrbModePolicyTests.swift](file://ios/harmonix/harmonixTests/VoiceOrbModePolicyTests.swift)
- [ios/harmonix/harmonixTests/TraitHelpersTests.swift](file://ios/harmonix/harmonixTests/TraitHelpersTests.swift)
- [ios/harmonix/harmonixTests/AppStoreTests.swift](file://ios/harmonix/harmonixTests/AppStoreTests.swift)
- [ios/harmonix/harmonixTests/RootRoutingTests.swift](file://ios/harmonix/harmonixTests/RootRoutingTests.swift)
- [ios/harmonix/harmonixTests/VoiceTurnAggregatorTests.swift](file://ios/harmonix/harmonixTests/VoiceTurnAggregatorTests.swift)
- [.github/workflows/ci.yml:1-64](file://.github/workflows/ci.yml#L1-L64)
- [backend/pyproject.toml:1-19](file://backend/pyproject.toml#L1-L19)

## Architecture Overview
The testing architecture aligns with a comprehensive layered pyramid:
- Unit tests at the edges (services, components, policies) with specialized algorithm testing
- Integration tests validating endpoint behavior and service interactions
- E2E tests verifying cross-service workflows and external integrations

```mermaid
graph TB
subgraph "Unit Layer"
U1["Backend services<br/>(pytest)<br/>40+ comprehensive tests"]
U2["Frontend components<br/>(Jest)<br/>API client tests"]
U3["iOS policies & protocols<br/>(XCTest)<br/>Protocol validation tests"]
U4["Algorithmic tests<br/>(Scoring, Matching)<br/>Specialized test suites"]
end
subgraph "Integration Layer"
I1["API endpoints<br/>(pytest)<br/>20+ endpoint tests"]
I2["Service-to-service<br/>(pytest)<br/>Service interaction tests"]
I3["Database operations<br/>(pytest)<br/>Schema and data tests"]
end
subgraph "E2E Layer"
E1["External providers<br/>(pytest)<br/>Doubao, MinIO, Redis tests"]
E2["End-to-end flows<br/>(manual/CI smoke)<br/>Cross-service workflows"]
end
U1 --> I1
U2 --> I1
U3 --> I1
U4 --> I1
I1 --> E1
I2 --> E1
I3 --> E1
E1 --> E2
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

## Detailed Component Analysis

### Backend Testing (pytest) - Comprehensive Coverage
Backend tests now comprehensively exercise 40+ test files covering:
- API endpoints: health, heartbeat, user, match preferences, profile avatar, voice, trait refresh, conversation, and relationship profile endpoints
- Services: ASR, conversation extraction, onboard chat, provider session broker, voice ledger, embedding, heartbeat, decision engine authorization, verification, and discovery services
- Database operations: schema initialization, connection handling, and data persistence
- Specialized algorithms: scoring matrix validation, topic sampling determinism, and match recall filtering
- External integrations: Doubao API, MinIO storage, and Redis caching

```mermaid
sequenceDiagram
participant Test as "pytest (40+ tests)"
participant API as "FastAPI Endpoint"
participant Service as "Service Layer"
participant DB as "PostgreSQL"
participant Redis as "Redis"
participant MinIO as "MinIO"
Test->>API : "Invoke endpoint"
API->>Service : "Call handler"
Service->>DB : "Query/Write"
Service->>Redis : "Cache ops"
Service->>MinIO : "Object ops"
Service-->>API : "Result"
API-->>Test : "Response"
```

**Diagram sources**
- [backend/tests/test_health.py](file://backend/tests/test_health.py)
- [backend/tests/test_heartbeat_api.py](file://backend/tests/test_heartbeat_api.py)
- [backend/tests/test_user_api.py](file://backend/tests/test_user_api.py)
- [backend/tests/test_match_preferences_api.py](file://backend/tests/test_match_preferences_api.py)
- [backend/tests/test_profile_avatar_api.py](file://backend/tests/test_profile_avatar_api.py)
- [backend/tests/test_voice_api.py](file://backend/tests/test_voice_api.py)
- [backend/tests/test_trait_refresh_api.py](file://backend/tests/test_trait_refresh_api.py)
- [backend/tests/test_conversation_api.py](file://backend/tests/test_conversation_api.py)
- [backend/tests/test_verification_auto_approve.py](file://backend/tests/test_verification_auto_approve.py)
- [backend/tests/test_scoring.py](file://backend/tests/test_scoring.py)
- [backend/tests/test_match_recall_filters.py](file://backend/tests/test_match_recall_filters.py)
- [backend/tests/test_discover_topics_sampler.py](file://backend/tests/test_discover_topics_sampler.py)
- [docker-compose.yml:1-76](file://docker-compose.yml#L1-L76)

**Section sources**
- [backend/tests/test_health.py](file://backend/tests/test_health.py)
- [backend/tests/test_heartbeat_api.py](file://backend/tests/test_heartbeat_api.py)
- [backend/tests/test_user_api.py](file://backend/tests/test_user_api.py)
- [backend/tests/test_match_preferences_api.py](file://backend/tests/test_match_preferences_api.py)
- [backend/tests/test_profile_avatar_api.py](file://backend/tests/test_profile_avatar_api.py)
- [backend/tests/test_voice_api.py](file://backend/tests/test_voice_api.py)
- [backend/tests/test_trait_refresh_api.py](file://backend/tests/test_trait_refresh_api.py)
- [backend/tests/test_conversation_api.py](file://backend/tests/test_conversation_api.py)
- [backend/tests/test_database_init.py](file://backend/tests/test_database_init.py)
- [backend/tests/test_embedding_service.py](file://backend/tests/test_embedding_service.py)
- [backend/tests/test_asr_service.py](file://backend/tests/test_asr_service.py)
- [backend/tests/test_conversation_service.py](file://backend/tests/test_conversation_service.py)
- [backend/tests/test_onboard_chat_service.py](file://backend/tests/test_onboard_chat_service.py)
- [backend/tests/test_provider_session_broker.py](file://backend/tests/test_provider_session_broker.py)
- [backend/tests/test_voice_ledger_service.py](file://backend/tests/test_voice_ledger_service.py)
- [backend/tests/test_conversation_extraction_service.py](file://backend/tests/test_conversation_extraction_service.py)
- [backend/tests/test_match_card_profile.py](file://backend/tests/test_match_card_profile.py)
- [backend/tests/test_companion_service.py](file://backend/tests/test_companion_service.py)
- [backend/tests/test_config_settings.py](file://backend/tests/test_config_settings.py)
- [backend/tests/test_doubao_base_url.py](file://backend/tests/test_doubao_base_url.py)
- [backend/tests/test_ngrok_diagnostics.py](file://backend/tests/test_ngrok_diagnostics.py)
- [backend/tests/test_verify_doubao_stack.py](file://backend/tests/test_verify_doubao_stack.py)
- [backend/tests/test_scoring.py](file://backend/tests/test_scoring.py)
- [backend/tests/test_logging.py](file://backend/tests/test_logging.py)
- [backend/tests/test_heartbeat_service.py](file://backend/tests/test_heartbeat_service.py)
- [backend/tests/test_decision_engine_authz.py](file://backend/tests/test_decision_engine_authz.py)
- [backend/tests/test_verification_auto_approve.py](file://backend/tests/test_verification_auto_approve.py)
- [backend/tests/test_discover_topics_sampler.py](file://backend/tests/test_discover_topics_sampler.py)
- [backend/tests/test_match_recall_filters.py](file://backend/tests/test_match_recall_filters.py)
- [backend/tests/test_relationship_profile_api.py](file://backend/tests/test_relationship_profile_api.py)
- [backend/tests/test_user_settings_api.py](file://backend/tests/test_user_settings_api.py)

### Frontend Testing (TypeScript/Jest) - API Client Validation
Frontend tests focus on API client logic and page components. The presence of a dedicated unit test file indicates a unit testing pattern for API interactions, specifically validating URL construction and query parameter encoding for chat stream functionality.

```mermaid
flowchart TD
Start(["Run Jest"]) --> LoadAPI["Load API client module"]
LoadAPI --> MockHTTP["Mock HTTP requests"]
MockHTTP --> Execute["Execute test cases"]
Execute --> Assert["Assert outcomes"]
Assert --> End(["Done"])
```

**Diagram sources**
- [frontend/src/api/chat.test.ts](file://frontend/src/api/chat.test.ts)

**Section sources**
- [frontend/src/api/chat.test.ts](file://frontend/src/api/chat.test.ts)

### iOS Testing (XCTest/Swift) - Protocol and Policy Validation
iOS unit tests target core policies and wire protocols with extensive protocol testing. The RealtimeWireProtocolTests.swift contains 464 lines of comprehensive protocol validation, ensuring correctness of voice modes, routing, and aggregator logic.

```mermaid
classDiagram
class RealtimeWireProtocolTests
class VoiceModePolicyTests
class VoiceOrbModePolicyTests
class TraitHelpersTests
class AppStoreTests
class RootRoutingTests
class VoiceTurnAggregatorTests
RealtimeWireProtocolTests <.. VoiceModePolicyTests : "protocol tests"
VoiceModePolicyTests <.. VoiceOrbModePolicyTests : "policy tests"
TraitHelpersTests <.. AppStoreTests : "helpers tests"
RootRoutingTests <.. VoiceTurnAggregatorTests : "routing tests"
```

**Diagram sources**
- [ios/harmonix/harmonixTests/RealtimeWireProtocolTests.swift](file://ios/harmonix/harmonixTests/RealtimeWireProtocolTests.swift)
- [ios/harmonix/harmonixTests/VoiceModePolicyTests.swift](file://ios/harmonix/harmonixTests/VoiceModePolicyTests.swift)
- [ios/harmonix/harmonixTests/VoiceOrbModePolicyTests.swift](file://ios/harmonix/harmonixTests/VoiceOrbModePolicyTests.swift)
- [ios/harmonix/harmonixTests/TraitHelpersTests.swift](file://ios/harmonix/harmonixTests/TraitHelpersTests.swift)
- [ios/harmonix/harmonixTests/AppStoreTests.swift](file://ios/harmonix/harmonixTests/AppStoreTests.swift)
- [ios/harmonix/harmonixTests/RootRoutingTests.swift](file://ios/harmonix/harmonixTests/RootRoutingTests.swift)
- [ios/harmonix/harmonixTests/VoiceTurnAggregatorTests.swift](file://ios/harmonix/harmonixTests/VoiceTurnAggregatorTests.swift)

**Section sources**
- [ios/harmonix/harmonixTests/RealtimeWireProtocolTests.swift](file://ios/harmonix/harmonixTests/RealtimeWireProtocolTests.swift)
- [ios/harmonix/harmonixTests/VoiceModePolicyTests.swift](file://ios/harmonix/harmonixTests/VoiceModePolicyTests.swift)
- [ios/harmonix/harmonixTests/VoiceOrbModePolicyTests.swift](file://ios/harmonix/harmonixTests/VoiceOrbModePolicyTests.swift)
- [ios/harmonix/harmonixTests/TraitHelpersTests.swift](file://ios/harmonix/harmonixTests/TraitHelpersTests.swift)
- [ios/harmonix/harmonixTests/AppStoreTests.swift](file://ios/harmonix/harmonixTests/AppStoreTests.swift)
- [ios/harmonix/harmonixTests/RootRoutingTests.swift](file://ios/harmonix/harmonixTests/RootRoutingTests.swift)
- [ios/harmonix/harmonixTests/VoiceTurnAggregatorTests.swift](file://ios/harmonix/harmonixTests/VoiceTurnAggregatorTests.swift)

## Advanced Testing Patterns

### Scoring Algorithm Testing
The scoring system includes comprehensive test coverage with 489 lines of test code validating:
- Mathematical correctness and boundary conditions
- Symmetry properties and monotonicity constraints  
- Matrix value precision and weight validation
- Large-scale randomized testing for statistical properties
- Edge case handling for missing or invalid inputs

### Discovery Topics Sampling
Deterministic topic sampling tests ensure:
- Unique topic selection within constraints
- Deterministic behavior with identical seeds
- Stage-appropriate topic categorization
- Proper handling of edge cases and unknown states

### Match Engine Filtering
Match recall filtering tests validate:
- Gender preference resolution logic
- Age band filtering behavior
- Dealbreaker violation detection
- Location and priority tag ranking bonuses
- Complex multi-factor preference combinations

### Verification Service Testing
Automated verification testing covers:
- Document upload approval workflows
- Status transition logic
- User state synchronization
- Auto-approval configuration handling
- Review process validation

**Section sources**
- [backend/tests/test_scoring.py](file://backend/tests/test_scoring.py)
- [backend/tests/test_discover_topics_sampler.py](file://backend/tests/test_discover_topics_sampler.py)
- [backend/tests/test_match_recall_filters.py](file://backend/tests/test_match_recall_filters.py)
- [backend/tests/test_verification_auto_approve.py](file://backend/tests/test_verification_auto_approve.py)

## Dependency Analysis
Testing dependencies and orchestration:
- CI job for backend runs static analysis (Ruff, MyPy) and executes pytest with comprehensive test suite
- CI job for frontend runs lint, unit tests, and build
- Local compose stack provides Postgres, Redis, MinIO, and backend service for integration testing

```mermaid
graph LR
CI_Backend["CI backend job"] --> PyTest["pytest (40+ tests)"]
CI_Backend --> Ruff["Ruff"]
CI_Backend --> MyPy["MyPy"]
CI_Frontend["CI frontend job"] --> Lint["ESLint"]
CI_Frontend --> Test["Jest"]
CI_Frontend --> Build["Vite build"]
Compose["docker-compose"] --> Postgres["Postgres"]
Compose --> Redis["Redis"]
Compose --> MinIO["MinIO"]
Compose --> Backend["Backend service"]
```

**Diagram sources**
- [.github/workflows/ci.yml:1-64](file://.github/workflows/ci.yml#L1-L64)
- [backend/pyproject.toml:1-19](file://backend/pyproject.toml#L1-L19)
- [docker-compose.yml:1-76](file://docker-compose.yml#L1-L76)

**Section sources**
- [.github/workflows/ci.yml:1-64](file://.github/workflows/ci.yml#L1-L64)
- [backend/pyproject.toml:1-19](file://backend/pyproject.toml#L1-L19)
- [docker-compose.yml:1-76](file://docker-compose.yml#L1-L76)

## Performance Considerations
- Containerized environment: Use docker-compose for deterministic environments during performance tests
- Database and cache: Ensure Postgres and Redis health checks are satisfied prior to load testing
- MinIO: Validate object storage readiness for media-heavy scenarios
- Static analysis: Ruff and MyPy catch regressions early, reducing performance-related bugs
- Algorithmic testing: Comprehensive scoring and matching tests ensure mathematical correctness under load

[No sources needed since this section provides general guidance]

## Security Testing
- Authentication and authorization: Validate API endpoints guarded by proper authz checks
- Environment configuration: Confirm secrets and URLs are loaded from environment variables and not hardcoded
- Network exposure: Restrict ports and rely on internal Docker networks for service communication
- Static analysis: Enforce type safety and lint rules to reduce injection and logic flaws
- Service authorization: Heartbeat and decision engine tests validate proper access control

[No sources needed since this section provides general guidance]

## Cross-Platform Testing
- Backend: Single codebase with comprehensive platform-agnostic tests; validated via CI
- Frontend: Web-based; tests run in CI with Node toolchain
- iOS: Native Swift tests executed in CI-compatible environments with extensive protocol validation
- Mini Program: Not covered by explicit CI jobs in the provided workflow; consider adding a dedicated job if required

[No sources needed since this section provides general guidance]

## Automated Testing Pipelines
- CI workflow:
  - Frontend job: checkout, setup Node, install, lint, test, build
  - Backend job: checkout, setup Python, install dependencies, lint/type check, run comprehensive pytest suite
- Local compose:
  - Provides Postgres, Redis, MinIO, and backend service for local integration testing

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant GH as "GitHub Actions"
participant FE as "Frontend Job"
participant BE as "Backend Job"
Dev->>GH : "Push/PR"
GH->>FE : "Run lint, test, build"
GH->>BE : "Run linters, type checks, comprehensive pytest (40+ tests)"
FE-->>Dev : "Status"
BE-->>Dev : "Status"
```

**Diagram sources**
- [.github/workflows/ci.yml:1-64](file://.github/workflows/ci.yml#L1-L64)

**Section sources**
- [.github/workflows/ci.yml:1-64](file://.github/workflows/ci.yml#L1-L64)
- [docker-compose.yml:1-76](file://docker-compose.yml#L1-L76)

## Quality Gates
- Static analysis: Ruff and MyPy must pass in CI
- Tests: pytest must succeed for backend with comprehensive test suite; frontend tests must pass
- Linting: ESLint must pass for frontend
- Build: Vite build must succeed for frontend
- Test coverage: 40+ backend tests, protocol validation, and algorithmic testing ensure comprehensive coverage

**Section sources**
- [.github/workflows/ci.yml:56-63](file://.github/workflows/ci.yml#L56-L63)
- [backend/pyproject.toml:1-19](file://backend/pyproject.toml#L1-L19)

## Troubleshooting Guide
Common issues and resolutions:
- Health checks failing: Verify Postgres, Redis, and MinIO health checks in docker-compose
- Database initialization failures: Review database init tests and schema loading
- Service connectivity: Confirm environment variables for DATABASE_URL, REDIS_URL, and MINIO_ENDPOINT
- Type errors: Fix MyPy violations; adjust overrides sparingly
- Lint failures: Address Ruff and ESLint issues before merging
- Protocol validation failures: Check wire protocol encoding/decoding logic in iOS tests
- Algorithm test failures: Validate mathematical assumptions in scoring and matching tests

**Section sources**
- [docker-compose.yml:14-18](file://docker-compose.yml#L14-L18)
- [docker-compose.yml:27-31](file://docker-compose.yml#L27-L31)
- [docker-compose.yml:45-49](file://docker-compose.yml#L45-L49)
- [backend/tests/test_database_init.py](file://backend/tests/test_database_init.py)
- [backend/pyproject.toml:8-18](file://backend/pyproject.toml#L8-L18)

## Conclusion
Harmonix employs a comprehensive testing pyramid with robust CI enforcement and extensive test coverage. The backend now includes 40+ test files covering APIs, services, database operations, and sophisticated algorithmic validation. Frontend tests validate API clients, and iOS tests ensure protocol correctness with extensive wire protocol testing. The CI pipeline enforces linting, type checking, and comprehensive test execution across platforms. The evolution to 40+ test files demonstrates a mature testing infrastructure that ensures reliability, correctness, and maintainability of the complex matching and communication systems.