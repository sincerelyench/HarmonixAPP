# Development Guidelines

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [PLAN.md](file://PLAN.md)
- [AGENTS.md](file://AGENTS.md)
- [Makefile](file://Makefile)
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [docker-compose.yml](file://docker-compose.yml)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/api/__init__.py](file://backend/app/api/__init__.py)
- [backend/app/api/user.py](file://backend/app/api/user.py)
- [backend/app/api/match.py](file://backend/app/api/match.py)
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/api/decision.py](file://backend/app/api/decision.py)
- [backend/app/api/verification.py](file://backend/app/api/verification.py)
- [backend/app/services/user_modeling.py](file://backend/app/services/user_modeling.py)
- [backend/app/services/match_engine.py](file://backend/app/services/match_engine.py)
- [backend/app/services/decision_engine.py](file://backend/app/services/decision_engine.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/utils/embedding.py](file://backend/app/utils/embedding.py)
- [backend/app/utils/scoring.py](file://backend/app/utils/scoring.py)
- [backend/app/utils/logging.py](file://backend/app/utils/logging.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/db/schema.sql](file://backend/app/db/schema.sql)
- [backend/pyproject.toml](file://backend/pyproject.toml)
- [backend/requirements.txt](file://backend/requirements.txt)
- [backend/Dockerfile](file://backend/Dockerfile)
- [backend/scripts/smoke_e2e.py](file://backend/scripts/smoke_e2e.py)
- [backend/scripts/seed_demo.py](file://backend/scripts/seed_demo.py)
- [backend/scripts/ngrok_diag.py](file://backend/scripts/ngrok_diag.py)
- [frontend/src/main.tsx](file://frontend/src/main.tsx)
- [frontend/src/App.tsx](file://frontend/src/App.tsx)
- [frontend/src/api/client.ts](file://frontend/src/api/client.ts)
- [frontend/src/api/user.ts](file://frontend/src/api/user.ts)
- [frontend/src/api/match.ts](file://frontend/src/api/match.ts)
- [frontend/src/api/chat.ts](file://frontend/src/api/chat.ts)
- [frontend/src/api/decision.ts](file://frontend/src/api/decision.ts)
- [frontend/eslint.config.js](file://frontend/eslint.config.js)
- [frontend/tsconfig.json](file://frontend/tsconfig.json)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [frontend/tailwind.config.ts](file://frontend/tailwind.config.ts)
- [frontend/package.json](file://frontend/package.json)
- [ios/README.md](file://ios/README.md)
- [ios/SETUP.md](file://ios/SETUP.md)
- [ios/harmonix/harmonix/HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [ios/harmonix/harmonix/Models.swift](file://ios/harmonix/harmonix/Models.swift)
- [ios/harmonix/harmonix/RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [ios/harmonix/harmonix/StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [ios/harmonix/harmonix/VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [miniprogram/app.ts](file://miniprogram/app.ts)
- [miniprogram/config.ts](file://miniprogram/config.ts)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)
- [miniprogram/api/auth.ts](file://miniprogram/api/auth.ts)
- [miniprogram/api/chat.ts](file://miniprogram/api/chat.ts)
- [miniprogram/api/match.ts](file://miniprogram/api/match.ts)
- [miniprogram/api/user.ts](file://miniprogram/api/user.ts)
- [miniprogram/api/decision.ts](file://miniprogram/api/decision.ts)
- [miniprogram/api/verification.ts](file://miniprogram/api/verification.ts)
- [miniprogram/utils/constants.ts](file://miniprogram/utils/constants.ts)
- [miniprogram/utils/logger.ts](file://miniprogram/utils/logger.ts)
- [miniprogram/utils/format.ts](file://miniprogram/utils/format.ts)
- [miniprogram/utils/toast.ts](file://miniprogram/utils/toast.ts)
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)
- [miniprogram/pages/chat/chat.ts](file://miniprogram/pages/chat/chat.ts)
- [miniprogram/pages/matches/matches.ts](file://miniprogram/pages/matches/matches.ts)
- [miniprogram/pages/discover/discover.ts](file://miniprogram/pages/discover/discover.ts)
- [miniprogram/pages/onboarding/onboarding.ts](file://miniprogram/pages/onboarding/onboarding.ts)
- [miniprogram/pages/onboarding-review/onboarding-review.ts](file://miniprogram/pages/onboarding-review/onboarding-review.ts)
- [miniprogram/pages/profile/profile.ts](file://miniprogram/pages/profile/profile.ts)
- [miniprogram/pages/verify/verify.ts](file://miniprogram/pages/verify/verify.ts)
- [miniprogram/pages/decision/decision.ts](file://miniprogram/pages/decision/decision.ts)
- [miniprogram/components/chat-bubble/chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [miniprogram/components/match-card/match-card.ts](file://miniprogram/components/match-card/match-card.ts)
- [miniprogram/components/trait-badge/trait-badge.ts](file://miniprogram/components/trait-badge/trait-badge.ts)
- [miniprogram/components/skeleton-block/skeleton-block.ts](file://miniprogram/components/skeleton-block/skeleton-block.ts)
- [miniprogram/components/streaming-text/streaming-text.ts](file://miniprogram/components/streaming-text/streaming-text.ts)
- [miniprogram/components/avatar-placeholder/avatar-placeholder.ts](file://miniprogram/components/avatar-placeholder/avatar-placeholder.ts)
- [miniprogram/custom-tab-bar/index.ts](file://miniprogram/custom-tab-bar/index.ts)
- [miniprogram/app.json](file://miniprogram/app.json)
- [miniprogram/project.config.json](file://miniprogram/project.config.json)
- [.github/workflows/ci.yml](file://.github/workflows/ci.yml)
</cite>

## Update Summary
**Changes Made**
- Added comprehensive multi-platform build system documentation with standardized directory layouts
- Updated development workflow guidelines with new Makefile targets and shell scripts
- Enhanced platform-specific development guidelines for Python backend, React frontend, Swift iOS, and WeChat Mini Program
- Documented standardized directory structures and build scripts across all platforms
- Added detailed tooling setup and quality gates with new standardized commands

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Dependency Analysis](#dependency-analysis)
7. [Performance Considerations](#performance-considerations)
8. [Troubleshooting Guide](#troubleshooting-guide)
9. [Contribution and Review Guidelines](#contribution-and-review-guidelines)
10. [Platform-Specific Development Guidelines](#platform-specific-development-guidelines)
11. [Tooling Setup and Quality Gates](#tooling-setup-and-quality-gates)
12. [Debugging Techniques](#debugging-techniques)
13. [Best Practices](#best-practices)
14. [Conclusion](#conclusion)

## Introduction
This document provides comprehensive development guidelines for contributors working on Harmonix. It consolidates code standards, naming conventions, architectural patterns, and development workflows across Python backend, React frontend, Swift iOS, and WeChat Mini Program. The project now features a standardized multi-platform architecture with unified build scripts, consistent directory layouts, and streamlined development workflows. Contributors will benefit from automated environment setup, standardized tooling, and platform-specific best practices that ensure consistent development experiences across all supported platforms.

## Project Structure
Harmonix follows a standardized multi-platform architecture with consistent directory layouts across all components:

- **Backend**: FastAPI application with async SQLAlchemy, Python 3.12, PostgreSQL + pgvector, Redis, and MinIO
- **Frontend**: React + TypeScript + Vite + Tailwind with standardized build pipeline
- **iOS**: Native Swift application with real-time audio and voice control plane integration
- **WeChat Mini Program**: TypeScript-based Mini Program with page components and stores

```mermaid
graph TB
subgraph "Standardized Directory Layout"
BE_MAIN["backend/app/main.py"]
BE_CONF["backend/app/config.py"]
BE_API["backend/app/api/*"]
BE_SRV["backend/app/services/*"]
BE_UTIL["backend/app/utils/*"]
BE_DB["backend/app/db/*"]
BE_SCRIPTS["backend/scripts/*"]
BE_TESTS["backend/tests/*"]
BE_DOCKER["backend/Dockerfile"]
BE_REQ["backend/requirements.txt"]
BE_PYPROJECT["backend/pyproject.toml"]
end
subgraph "Frontend Standardization"
FE_MAIN["frontend/src/main.tsx"]
FE_APP["frontend/src/App.tsx"]
FE_API["frontend/src/api/*"]
FE_PAGES["frontend/src/pages/*"]
FE_COMPONENTS["frontend/src/components/*"]
FE_STORE["frontend/src/store/*"]
FE_VITE["frontend/vite.config.ts"]
FE_ESLINT["frontend/eslint.config.js"]
FE_TAILWIND["frontend/tailwind.config.ts"]
FE_TS["frontend/tsconfig.json"]
FE_PKG["frontend/package.json"]
end
subgraph "iOS Structure"
IOS_APP["ios/harmonix/harmonix/HarmonixApp.swift"]
IOS_SVC["ios/harmonix/harmonix/Services.swift"]
IOS_MODELS["ios/harmonix/harmonix/Models.swift"]
IOS_RT["ios/harmonix/harmonix/RealtimeEngineController.swift"]
IOS_ASSETS["ios/harmonix/harmonix/*.swift"]
IOS_WORKSPACE["ios/harmonix/harmonix.xcworkspace"]
end
subgraph "Mini Program Organization"
MP_APP["miniprogram/app.ts"]
MP_CFG["miniprogram/config.ts"]
MP_API["miniprogram/api/*"]
MP_PAGES["miniprogram/pages/*"]
MP_COMP["miniprogram/components/*"]
MP_STORE["miniprogram/store/store.ts"]
MP_JSON["miniprogram/app.json"]
MP_PROJECT["miniprogram/project.config.json"]
MP_TYPINGS["miniprogram/typings/*"]
end
subgraph "Build System"
MAKEFILE["Makefile"]
START_SH["start.sh"]
STOP_SH["stop.sh"]
DOCKER_COMPOSE["docker-compose.yml"]
end
BE_MAIN --> BE_API
BE_MAIN --> BE_SRV
BE_SRV --> BE_DB
BE_SRV --> BE_UTIL
FE_APP --> FE_API
IOS_APP --> IOS_SVC
IOS_SVC --> IOS_MODELS
IOS_SVC --> IOS_RT
MP_APP --> MP_API
MP_APP --> MP_PAGES
MP_APP --> MP_COMP
MAKEFILE --> START_SH
MAKEFILE --> STOP_SH
DOCKER_COMPOSE --> BE_DOCKER
```

**Diagram sources**
- [Makefile](file://Makefile)
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [docker-compose.yml](file://docker-compose.yml)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/config.py](file://backend/app/config.py)
- [frontend/src/main.tsx](file://frontend/src/main.tsx)
- [frontend/src/App.tsx](file://frontend/src/App.tsx)
- [ios/harmonix/harmonix/HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [miniprogram/app.ts](file://miniprogram/app.ts)
- [miniprogram/config.ts](file://miniprogram/config.ts)

**Section sources**
- [README.md:44-59](file://README.md#L44-L59)
- [PLAN.md:63-139](file://PLAN.md#L63-L139)
- [Makefile:1-61](file://Makefile#L1-L61)
- [start.sh:1-246](file://start.sh#L1-L246)
- [stop.sh:1-35](file://stop.sh#L1-L35)

## Core Components
The development environment now features standardized components across all platforms:

- **Backend Application**: FastAPI app with lifespan, CORS, and routing; environment configuration via pydantic-settings
- **API Layer**: Route handlers for user, match, chat, decision, and verification with standardized prefixes
- **Services**: Business logic for user modeling, match engine, decision engine, chat, and verification
- **Utilities**: Embedding, scoring, logging, and request context helpers
- **Data Layer**: Async SQLAlchemy engine, Redis client, and schema DDL
- **Frontend**: Typed API client, pages, components, and global store with standardized build pipeline
- **iOS**: App lifecycle, services, models, and real-time audio/voice controllers with native framework integration
- **Mini Program**: Page-based navigation, typed API clients, components, and stores with standardized configuration

**Section sources**
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/api/user.py](file://backend/app/api/user.py)
- [backend/app/api/match.py](file://backend/app/api/match.py)
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/api/decision.py](file://backend/app/api/decision.py)
- [backend/app/api/verification.py](file://backend/app/api/verification.py)
- [backend/app/services/user_modeling.py](file://backend/app/services/user_modeling.py)
- [backend/app/services/match_engine.py](file://backend/app/services/match_engine.py)
- [backend/app/services/decision_engine.py](file://backend/app/services/decision_engine.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/utils/embedding.py](file://backend/app/utils/embedding.py)
- [backend/app/utils/scoring.py](file://backend/app/utils/scoring.py)
- [backend/app/utils/logging.py](file://backend/app/utils/logging.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/db/schema.sql](file://backend/app/db/schema.sql)
- [frontend/src/api/client.ts](file://frontend/src/api/client.ts)
- [ios/harmonix/harmonix/HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)

## Architecture Overview
Harmonix follows a layered architecture with standardized multi-platform support:

- **Presentation**: React web UI and WeChat Mini Program with consistent styling and navigation
- **API Gateway**: FastAPI routes with standardized prefixes and middleware
- **Core Services**: Deterministic matching, LLM-powered explanations and suggestions
- **Data Layer**: PostgreSQL with pgvector, Redis cache, MinIO storage
- **Build System**: Unified Makefile with standardized commands for all platforms

```mermaid
graph TB
UI_WEB["React Web UI<br/>frontend/"] --> API["FastAPI<br/>backend/"]
UI_MP["WeChat Mini Program<br/>miniprogram/"] --> API
UI_IOS["iOS Native App<br/>ios/"] --> API
API --> MATCH["Match Engine<br/>services/match_engine.py"]
API --> USER["User Modeling<br/>services/user_modeling.py"]
API --> DECISION["Decision Engine<br/>services/decision_engine.py"]
API --> CHAT["Chat Service<br/>services/chat_service.py"]
API --> VERIFY["Verification Service<br/>services/verification_service.py"]
MATCH --> DB["PostgreSQL + pgvector<br/>docker-compose.yml"]
USER --> DB
DECISION --> DB
CHAT --> DB
VERIFY --> DB
MATCH --> CACHE["Redis<br/>docker-compose.yml"]
USER --> CACHE
CHAT --> CACHE
VERIFY --> CACHE
VERIFY --> STORAGE["MinIO<br/>docker-compose.yml"]
BUILD["Build System<br/>Makefile, start.sh, stop.sh"] --> API
BUILD --> UI_WEB
BUILD --> UI_MP
BUILD --> UI_IOS
```

**Diagram sources**
- [PLAN.md:15-42](file://PLAN.md#L15-L42)
- [PLAN.md:350-388](file://PLAN.md#L350-L388)
- [Makefile:1-61](file://Makefile#L1-L61)
- [start.sh:1-246](file://start.sh#L1-L246)
- [docker-compose.yml](file://docker-compose.yml)
- [backend/app/services/match_engine.py](file://backend/app/services/match_engine.py)
- [backend/app/services/user_modeling.py](file://backend/app/services/user_modeling.py)
- [backend/app/services/decision_engine.py](file://backend/app/services/decision_engine.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)

## Detailed Component Analysis

### Backend API and Service Layer
The backend maintains a standardized API structure with consistent routing and service organization:

- **API handlers** define endpoints for user onboarding, matches, chat suggestions/streaming, decision analysis, and verification
- **Services** encapsulate deterministic algorithms (matching, scoring) and LLM integrations (structured outputs, streaming)
- **Utilities** provide embedding generation, scoring functions, and structured logging
- **Configuration** managed through pydantic-settings with environment-based settings

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "FastAPI Handler"
participant Service as "Service"
participant DB as "PostgreSQL"
participant Cache as "Redis"
Client->>API : "POST /api/v1/user/onboard"
API->>Service : "extract_and_store_traits(chat_history)"
Service->>DB : "insert/update user_traits"
Service->>Cache : "invalidate traits : {user_id}, embedding : {user_id}"
Service-->>API : "success"
API-->>Client : "200 OK"
```

**Diagram sources**
- [backend/app/api/user.py](file://backend/app/api/user.py)
- [backend/app/services/user_modeling.py](file://backend/app/services/user_modeling.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)

**Section sources**
- [backend/app/api/user.py](file://backend/app/api/user.py)
- [backend/app/api/match.py](file://backend/app/api/match.py)
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/api/decision.py](file://backend/app/api/decision.py)
- [backend/app/api/verification.py](file://backend/app/api/verification.py)
- [backend/app/services/user_modeling.py](file://backend/app/services/user_modeling.py)
- [backend/app/services/match_engine.py](file://backend/app/services/match_engine.py)
- [backend/app/services/decision_engine.py](file://backend/app/services/decision_engine.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/utils/embedding.py](file://backend/app/utils/embedding.py)
- [backend/app/utils/scoring.py](file://backend/app/utils/scoring.py)
- [backend/app/utils/logging.py](file://backend/app/utils/logging.py)

### Frontend React Application
The frontend maintains a standardized structure with consistent tooling and build processes:

- **Typed API client** built with fetch and React Query
- **Pages** for onboarding, matches, chat, decision, and verification
- **Components** for chat bubbles, match cards, trait badges, and streaming text rendering
- **Global store** for toast notifications and app state
- **Standardized build pipeline** with Vite, TypeScript, and Tailwind CSS

```mermaid
flowchart TD
Start(["Page Load"]) --> InitAPI["Initialize API Client"]
InitAPI --> FetchData["Fetch Data via React Query"]
FetchData --> RenderUI["Render Components"]
RenderUI --> Interact{"User Interaction?"}
Interact --> |Submit| CallAPI["Call API Endpoint"]
CallAPI --> UpdateState["Update Store/State"]
UpdateState --> RenderUI
Interact --> |Cancel/Back| Navigate["Navigate Back"]
Navigate --> RenderUI
```

**Diagram sources**
- [frontend/src/App.tsx](file://frontend/src/App.tsx)
- [frontend/src/api/client.ts](file://frontend/src/api/client.ts)
- [frontend/src/api/user.ts](file://frontend/src/api/user.ts)
- [frontend/src/api/match.ts](file://frontend/src/api/match.ts)
- [frontend/src/api/chat.ts](file://frontend/src/api/chat.ts)
- [frontend/src/api/decision.ts](file://frontend/src/api/decision.ts)

**Section sources**
- [frontend/src/main.tsx](file://frontend/src/main.tsx)
- [frontend/src/App.tsx](file://frontend/src/App.tsx)
- [frontend/src/api/client.ts](file://frontend/src/api/client.ts)
- [frontend/eslint.config.js](file://frontend/eslint.config.js)
- [frontend/tsconfig.json](file://frontend/tsconfig.json)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [frontend/tailwind.config.ts](file://frontend/tailwind.config.ts)
- [frontend/package.json](file://frontend/package.json)

### iOS Application
The iOS application follows a standardized structure with native framework integration:

- **App lifecycle** and services orchestration
- **Models** for data representation
- **Real-time engine controller** for audio streaming and voice control plane integration
- **Native framework integration** using URLSessionWebSocketTask and AVFoundation
- **Standardized configuration** through environment variables

```mermaid
classDiagram
class HarmonixApp {
+init()
+configureServices()
}
class Services {
+models
+controllers
}
class Models {
+User
+Match
+Conversation
}
class RealtimeEngineController {
+startStreaming()
+stopStreaming()
}
HarmonixApp --> Services : "composes"
Services --> Models : "uses"
Services --> RealtimeEngineController : "manages"
```

**Diagram sources**
- [ios/harmonix/harmonix/HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [ios/harmonix/harmonix/Models.swift](file://ios/harmonix/harmonix/Models.swift)
- [ios/harmonix/harmonix/RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)

**Section sources**
- [ios/README.md](file://ios/README.md)
- [ios/SETUP.md](file://ios/SETUP.md)
- [ios/harmonix/harmonix/HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [ios/harmonix/harmonix/Models.swift](file://ios/harmonix/harmonix/Models.swift)
- [ios/harmonix/harmonix/RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)

### WeChat Mini Program
The Mini Program maintains a standardized structure with consistent navigation and component organization:

- **Page-based navigation** with custom tab bar
- **Typed API clients** and page logic for chat, matches, onboarding, profile, verification, and decision
- **Components** for chat bubble, match card, trait badge, skeleton blocks, and streaming text
- **Stores** and utilities for constants, formatting, logging, and toast notifications
- **Standardized configuration** through app.json and project.config.json

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "Mini Program Page"
participant API as "API Client"
participant Backend as "Backend"
User->>Page : "Open Page"
Page->>API : "Call Endpoint"
API->>Backend : "HTTP Request"
Backend-->>API : "Response"
API-->>Page : "Data"
Page-->>User : "Render UI"
```

**Diagram sources**
- [miniprogram/pages/chat/chat.ts](file://miniprogram/pages/chat/chat.ts)
- [miniprogram/pages/matches/matches.ts](file://miniprogram/pages/matches/matches.ts)
- [miniprogram/pages/discover/discover.ts](file://miniprogram/pages/discover/discover.ts)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)
- [miniprogram/api/chat.ts](file://miniprogram/api/chat.ts)
- [miniprogram/api/match.ts](file://miniprogram/api/match.ts)

**Section sources**
- [miniprogram/app.ts](file://miniprogram/app.ts)
- [miniprogram/config.ts](file://miniprogram/config.ts)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)
- [miniprogram/pages/chat/chat.ts](file://miniprogram/pages/chat/chat.ts)
- [miniprogram/pages/matches/matches.ts](file://miniprogram/pages/matches/matches.ts)
- [miniprogram/pages/discover/discover.ts](file://miniprogram/pages/discover/discover.ts)
- [miniprogram/components/chat-bubble/chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [miniprogram/components/match-card/match-card.ts](file://miniprogram/components/match-card/match-card.ts)
- [miniprogram/components/trait-badge/trait-badge.ts](file://miniprogram/components/trait-badge/trait-badge.ts)
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)
- [miniprogram/utils/logger.ts](file://miniprogram/utils/logger.ts)

## Dependency Analysis
The project maintains standardized dependency management across all platforms:

- **Backend** depends on FastAPI, SQLAlchemy 2.0 async, Redis, PostgreSQL with pgvector, and MinIO
- **Frontend** depends on React, TypeScript, Vite, Tailwind, and a typed API client
- **iOS** integrates real-time audio streaming and voice control plane using native frameworks
- **Mini Program** depends on WeChat APIs and local stores
- **Build system** coordinates all platforms through Makefile and shell scripts

```mermaid
graph LR
BUILD["Build System<br/>Makefile, start.sh, stop.sh"] --> BE["Backend"]
BUILD --> FE["Frontend"]
BUILD --> IOS["iOS"]
BUILD --> MP["Mini Program"]
BE --> DB["PostgreSQL + pgvector<br/>docker-compose.yml"]
BE --> RC["Redis<br/>docker-compose.yml"]
BE --> ST["MinIO<br/>docker-compose.yml"]
FE --> API["FastAPI"]
IOS --> API
MP --> API
API --> BE
```

**Diagram sources**
- [Makefile:1-61](file://Makefile#L1-L61)
- [start.sh:1-246](file://start.sh#L1-L246)
- [docker-compose.yml](file://docker-compose.yml)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [frontend/src/api/client.ts](file://frontend/src/api/client.ts)
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)

**Section sources**
- [PLAN.md:46-60](file://PLAN.md#L46-L60)
- [docker-compose.yml](file://docker-compose.yml)
- [backend/requirements.txt](file://backend/requirements.txt)

## Performance Considerations
Performance optimization follows standardized patterns across all platforms:

- **Deterministic matching**: avoid LLM in hot path; use pgvector ANN recall and pure-Python scoring
- **Caching**: Redis caches traits, embeddings, matches, conversations, and explanations with TTLs
- **Streaming**: SSE for chat coaching; degrade to polling if needed
- **Concurrency**: production Dockerfile uses gunicorn with multiple workers
- **Build optimization**: standardized build scripts optimize startup and development workflows

**Section sources**
- [PLAN.md:296-307](file://PLAN.md#L296-L307)
- [PLAN.md:334-347](file://PLAN.md#L334-L347)
- [PLAN.md:42-42](file://PLAN.md#L42-L42)
- [TODO.md:78-81](file://TODO.md#L78-L81)
- [backend/app/utils/embedding.py](file://backend/app/utils/embedding.py)
- [backend/app/utils/scoring.py](file://backend/app/utils/scoring.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)

## Troubleshooting Guide
Standardized troubleshooting procedures across all platforms:

- **Local environment bootstrapping**: use start.sh for idempotent setup; stop.sh for graceful shutdown
- **Health checks**: verify backend health endpoint; inspect logs in /tmp
- **ngrok diagnostics**: scripts collect probe, agent-state, and timeline logs for intermittent hostname failures
- **Demo smoke tests**: run end-to-end smoke test with ADMIN_REVIEW_KEY
- **Build system issues**: use Makefile targets for isolated platform troubleshooting

```mermaid
flowchart TD
A["Run start.sh"] --> B{"Docker healthy?"}
B --> |No| E["Check docker-compose logs"]
B --> |Yes| C["Check backend healthz"]
C --> D{"Healthy?"}
D --> |No| F["Inspect /tmp/harmonix-backend.log"]
D --> |Yes| G["Check frontend on :5173"]
G --> H["Run smoke test if needed"]
I["Makefile Targets"] --> J["backend-lint"]
I --> K["backend-typecheck"]
I --> L["frontend-lint"]
I --> M["frontend-test"]
I --> N["backend-test"]
```

**Diagram sources**
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [Makefile:9-11](file://Makefile#L9-L11)
- [Makefile:27-31](file://Makefile#L27-L31)
- [Makefile:42-46](file://Makefile#L42-L46)
- [Makefile:48-58](file://Makefile#L48-L58)
- [backend/scripts/ngrok_diag.py](file://backend/scripts/ngrok_diag.py)

**Section sources**
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [README.md:281-291](file://README.md#L281-L291)
- [README.md:324-341](file://README.md#L324-L341)
- [backend/scripts/ngrok_diag.py](file://backend/scripts/ngrok_diag.py)

## Contribution and Review Guidelines
Standardized contribution processes across all platforms:

- **Mandatory reading order** for agents: agent error prevention, system context l1/l2, onboarding demo
- **Product and architecture guardrails**: preserve deterministic boundary and core flow semantics
- **Demo consistency**: canonical demo users must be updated together across UI, backend, and docs
- **Change hygiene**: small focused edits, explicit UI-friendly errors, update docs alongside behavior changes
- **Fast verification checklist**: onboarding, matches, confirm/heartbeat transitions, user switch and demo consistency
- **Build system compliance**: ensure Makefile targets pass before submitting changes

**Section sources**
- [AGENTS.md:13-23](file://AGENTS.md#L13-L23)
- [AGENTS.md:24-32](file://AGENTS.md#L24-L32)
- [AGENTS.md:33-41](file://AGENTS.md#L33-L41)
- [AGENTS.md:42-55](file://AGENTS.md#L42-L55)

## Platform-Specific Development Guidelines

### Python Backend
**Updated** Enhanced with standardized build scripts and configuration management

- **Environment**: Python 3.12, FastAPI, SQLAlchemy 2.0 async, Redis, PostgreSQL + pgvector, MinIO
- **Configuration**: pydantic-settings from .env; ensure LLM endpoints and credentials are configured
- **Services**: keep LLM out of matching hot path; use structured outputs and streaming for explanations and suggestions
- **Testing**: pytest in backend/tests; smoke tests via Makefile target
- **Build system**: standardized with Makefile targets for installation, linting, type checking, and testing
- **Containerization**: Dockerfile with optimized Python slim base image and proper exposure

**Section sources**
- [PLAN.md:46-60](file://PLAN.md#L46-L60)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/services/user_modeling.py](file://backend/app/services/user_modeling.py)
- [backend/app/services/chat_service.py](file://backend/app/services/chat_service.py)
- [Makefile:12-31](file://Makefile#L12-L31)
- [backend/Dockerfile](file://backend/Dockerfile)
- [backend/pyproject.toml](file://backend/pyproject.toml)

### React Frontend
**Updated** Enhanced with standardized build pipeline and tooling configuration

- **Toolchain**: TypeScript, Vite, Tailwind; ESLint configured with max-warnings enforcement
- **API client**: typed client with React Query; centralized in frontend/src/api
- **Pages and components**: modular structure under pages and components
- **Build and lint**: use Makefile targets for linting and building
- **Testing**: Vitest for unit tests with watch mode support
- **TypeScript configuration**: strict type checking with proper module resolution

**Section sources**
- [frontend/eslint.config.js](file://frontend/eslint.config.js)
- [frontend/tsconfig.json](file://frontend/tsconfig.json)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [frontend/tailwind.config.ts](file://frontend/tailwind.config.ts)
- [frontend/src/api/client.ts](file://frontend/src/api/client.ts)
- [Makefile:33-46](file://Makefile#L33-L46)
- [frontend/package.json](file://frontend/package.json)

### Swift iOS
**Updated** Enhanced with standardized build system and native framework integration

- **Focus**: iOS is the current active client; ignore Mini Program unless explicitly requested
- **Architecture**: App lifecycle, services, models, and real-time engine controller
- **Development**: follow iOS README and SETUP for environment and build
- **Native frameworks**: URLSessionWebSocketTask and AVFoundation for voice functionality
- **Configuration**: environment variables for API base URL and provider settings
- **Real-time capabilities**: native WebSocket integration for voice control plane

**Section sources**
- [AGENTS.md:5-11](file://AGENTS.md#L5-L11)
- [ios/README.md](file://ios/README.md)
- [ios/SETUP.md](file://ios/SETUP.md)
- [ios/harmonix/harmonix/HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)

### WeChat Mini Program
**Updated** Enhanced with standardized configuration and component organization

- **Environment**: configure appid in project.config.json for local preview
- **API base URL**: multi-environment configuration supported
- **Pages and components**: page stack navigation, custom tab bar, and reusable components
- **Security**: ownership checks on verification status endpoint; add rate limiting on LLM endpoints
- **Navigation**: standardized tab bar with custom design and page routing
- **Component system**: reusable components with standardized structure and styling

**Section sources**
- [README.md:297-317](file://README.md#L297-L317)
- [miniprogram/config.ts](file://miniprogram/config.ts)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)
- [TODO.md:39-43](file://TODO.md#L39-L43)
- [TODO.md:69-73](file://TODO.md#L69-L73)
- [miniprogram/app.json](file://miniprogram/app.json)
- [miniprogram/project.config.json](file://miniprogram/project.config.json)

## Tooling Setup and Quality Gates
**Updated** Comprehensive standardized tooling across all platforms

- **Local bootstrap**: start.sh handles Docker, Python venv, Node modules, demo seeding, backend/frontend startup
- **Makefile**: standardized commands for up/down/logs, backend/frontend installs, smoke tests, linting, type checking, and tests
- **CI**: GitHub Actions workflow defined for continuous integration
- **Linting and formatting**:
  - Backend: ruff for Python linting with py312 target
  - Frontend: ESLint configuration with max-warnings enforcement
- **Type checking**: mypy for Python type checks with strict configuration
- **Tests**: pytest for backend; React tests via npm script
- **Build system**: unified Makefile targets for consistent development experience

**Section sources**
- [start.sh](file://start.sh)
- [Makefile:1-61](file://Makefile#L1-L61)
- [.github/workflows/ci.yml](file://.github/workflows/ci.yml)
- [frontend/eslint.config.js](file://frontend/eslint.config.js)
- [backend/pyproject.toml](file://backend/pyproject.toml)

## Debugging Techniques
**Updated** Enhanced debugging procedures with standardized tooling

- **Health checks**: verify backend health endpoint and inspect logs
- **ngrok diagnostics**: probe URLs, agent state, timeline analysis, and collection scripts for intermittent failures
- **Smoke tests**: automated end-to-end flow to validate core features
- **Frontend debugging**: inspect network requests, React DevTools, and console logs
- **Build system debugging**: use Makefile targets for isolated platform troubleshooting
- **Environment validation**: standardized startup scripts with progress indicators and error reporting

**Section sources**
- [README.md:281-291](file://README.md#L281-L291)
- [README.md:324-341](file://README.md#L324-L341)
- [backend/scripts/ngrok_diag.py](file://backend/scripts/ngrok_diag.py)
- [Makefile:48-58](file://Makefile#L48-L58)

## Best Practices
**Updated** Enhanced best practices with standardized multi-platform approach

- **Keep deterministic boundary**: LLM for extraction, explanation, suggestions; deterministic algorithms for matching and decisions
- **Preserve core flow semantics**: pending → mutual → heartbeat → closed
- **Demo consistency**: maintain canonical demo users and related assets together
- **Small, focused changes**: improve readability and testability
- **Explicit error handling**: friendly UI errors and clear API semantics
- **Caching and TTLs**: tune Redis cache keys and invalidation policies
- **Streaming and fallbacks**: SSE with polling fallback for robustness
- **Build system consistency**: ensure Makefile targets work across all platforms
- **Standardized directory layouts**: maintain consistent folder structures across all components
- **Environment management**: use .env files with proper validation and security checks

**Section sources**
- [AGENTS.md:24-32](file://AGENTS.md#L24-L32)
- [AGENTS.md:33-41](file://AGENTS.md#L33-L41)
- [PLAN.md:481-495](file://PLAN.md#L481-L495)
- [PLAN.md:334-347](file://PLAN.md#L334-L347)

## Conclusion
These guidelines consolidate Harmonix's standardized multi-platform architecture, unified build system, and consistent development workflows. The project now features:

- **Standardized directory layouts** across Python backend, React frontend, Swift iOS, and WeChat Mini Program
- **Unified build scripts** with Makefile targets for consistent development experience
- **Enhanced tooling setup** with ruff, mypy, and standardized linting configurations
- **Improved platform-specific best practices** with native framework integration and environment management
- **Streamlined contribution processes** with quality gates and standardized debugging procedures

By adhering to deterministic boundaries, modular services, robust tooling, and platform-specific best practices, contributors can deliver reliable features and maintain a high-quality codebase across all supported platforms. The standardized build system ensures consistent development experiences while maintaining the flexibility to leverage platform-specific capabilities.