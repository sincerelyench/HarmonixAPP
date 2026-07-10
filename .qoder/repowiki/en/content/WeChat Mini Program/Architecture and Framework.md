# Architecture and Framework

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [PLAN.md](file://PLAN.md)
- [miniprogram/app.ts](file://miniprogram/app.ts)
- [miniprogram/app.json](file://miniprogram/app.json)
- [miniprogram/project.config.json](file://miniprogram/project.config.json)
- [miniprogram/tsconfig.json](file://miniprogram/tsconfig.json)
- [miniprogram/config.ts](file://miniprogram/config.ts)
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)
- [miniprogram/utils/constants.ts](file://miniprogram/utils/constants.ts)
- [miniprogram/utils/logger.ts](file://miniprogram/utils/logger.ts)
- [miniprogram/utils/format.ts](file://miniprogram/utils/format.ts)
- [miniprogram/utils/toast.ts](file://miniprogram/utils/toast.ts)
- [miniprogram/pages/chat/chat.ts](file://miniprogram/pages/chat/chat.ts)
- [miniprogram/pages/matches/matches.ts](file://miniprogram/pages/matches/matches.ts)
- [miniprogram/pages/discover/discover.ts](file://miniprogram/pages/discover/discover.ts)
- [miniprogram/pages/profile/profile.ts](file://miniprogram/pages/profile/profile.ts)
- [miniprogram/custom-tab-bar/index.ts](file://miniprogram/custom-tab-bar/index.ts)
- [miniprogram/components/chat-bubble/chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [miniprogram/components/trait-badge/trait-badge.ts](file://miniprogram/components/trait-badge/trait-badge.ts)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)
- [miniprogram/api/chat.ts](file://miniprogram/api/chat.ts)
- [miniprogram/api/auth.ts](file://miniprogram/api/auth.ts)
- [miniprogram/api/user.ts](file://miniprogram/api/user.ts)
- [miniprogram/api/match.ts](file://miniprogram/api/match.ts)
- [miniprogram/api/system.ts](file://miniprogram/api/system.ts)
- [miniprogram/api/companion.ts](file://miniprogram/api/companion.ts)
- [miniprogram/api/decision.ts](file://miniprogram/api/decision.ts)
- [miniprogram/api/ai.ts](file://miniprogram/api/ai.ts)
- [miniprogram/api/verification.ts](file://miniprogram/api/verification.ts)
- [miniprogram/api/heartbeat.ts](file://miniprogram/api/heartbeat.ts)
- [miniprogram/api/conversation.ts](file://miniprogram/api/conversation.ts)
- [miniprogram/api/memory.ts](file://miniprogram/api/memory.ts)
- [miniprogram/api/voice.ts](file://miniprogram/api/voice.ts)
- [miniprogram/api/trait_refresh.ts](file://miniprogram/api/trait_refresh.ts)
- [frontend/src/main.tsx](file://frontend/src/main.tsx)
- [frontend/src/App.tsx](file://frontend/src/App.tsx)
- [frontend/package.json](file://frontend/package.json)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [frontend/tsconfig.json](file://frontend/tsconfig.json)
- [frontend/tailwind.config.ts](file://frontend/tailwind.config.ts)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/pyproject.toml](file://backend/pyproject.toml)
- [docker-compose.yml](file://docker-compose.yml)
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
This document explains the WeChat Mini Program architecture and the Taro-based cross-platform implementation within the project. It covers the project layout, build configuration, Taro-specific setup, app entry points, global configuration, TypeScript compilation, and development workflow. It also documents Taro’s cross-platform abstraction and WeChat-specific adaptations used in the mini program.

## Project Structure
The repository is organized into multiple runtime targets:
- miniprogram: WeChat Mini Program sources and assets
- frontend: Web application built with Vite and React (used as a Taro target)
- backend: Python FastAPI service
- ios: iOS native Swift application
- docs: Architectural and productization artifacts

Key directories and files relevant to the mini program:
- Application bootstrap and configuration: app.ts, app.json, project.config.json, tsconfig.json, config.ts
- Global store and utilities: store/, utils/
- Pages and components: pages/, components/, custom-tab-bar/
- API clients and services: api/

```mermaid
graph TB
subgraph "Mini Program"
A_app_ts["miniprogram/app.ts"]
A_app_json["miniprogram/app.json"]
A_project_config["miniprogram/project.config.json"]
A_tsconfig["miniprogram/tsconfig.json"]
A_config["miniprogram/config.ts"]
A_store["miniprogram/store/store.ts"]
A_utils["miniprogram/utils/*"]
A_pages["miniprogram/pages/*"]
A_components["miniprogram/components/*"]
A_tabbar["miniprogram/custom-tab-bar/index.ts"]
A_api["miniprogram/api/*"]
end
subgraph "Web Frontend (Taro)"
F_main["frontend/src/main.tsx"]
F_app["frontend/src/App.tsx"]
F_pkg["frontend/package.json"]
F_vite["frontend/vite.config.ts"]
F_ts["frontend/tsconfig.json"]
F_tailwind["frontend/tailwind.config.ts"]
end
subgraph "Backend"
B_main["backend/app/main.py"]
B_cfg["backend/app/config.py"]
B_pyproj["backend/pyproject.toml"]
end
A_app_ts --> A_app_json
A_app_ts --> A_config
A_app_ts --> A_store
A_app_ts --> A_api
A_app_ts --> A_pages
A_app_ts --> A_components
A_app_ts --> A_tabbar
F_main --> F_app
F_pkg --> F_vite
F_pkg --> F_ts
F_pkg --> F_tailwind
A_api --> B_main
B_main --> B_cfg
B_pyproj --> B_main
```

**Diagram sources**
- [miniprogram/app.ts](file://miniprogram/app.ts)
- [miniprogram/app.json](file://miniprogram/app.json)
- [miniprogram/project.config.json](file://miniprogram/project.config.json)
- [miniprogram/tsconfig.json](file://miniprogram/tsconfig.json)
- [miniprogram/config.ts](file://miniprogram/config.ts)
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)
- [miniprogram/utils/constants.ts](file://miniprogram/utils/constants.ts)
- [miniprogram/utils/logger.ts](file://miniprogram/utils/logger.ts)
- [miniprogram/utils/format.ts](file://miniprogram/utils/format.ts)
- [miniprogram/utils/toast.ts](file://miniprogram/utils/toast.ts)
- [miniprogram/pages/chat/chat.ts](file://miniprogram/pages/chat/chat.ts)
- [miniprogram/pages/matches/matches.ts](file://miniprogram/pages/matches/matches.ts)
- [miniprogram/pages/discover/discover.ts](file://miniprogram/pages/discover/discover.ts)
- [miniprogram/pages/profile/profile.ts](file://miniprogram/pages/profile/profile.ts)
- [miniprogram/custom-tab-bar/index.ts](file://miniprogram/custom-tab-bar/index.ts)
- [miniprogram/components/chat-bubble/chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [miniprogram/components/trait-badge/trait-badge.ts](file://miniprogram/components/trait-badge/trait-badge.ts)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)
- [miniprogram/api/chat.ts](file://miniprogram/api/chat.ts)
- [miniprogram/api/auth.ts](file://miniprogram/api/auth.ts)
- [miniprogram/api/user.ts](file://miniprogram/api/user.ts)
- [miniprogram/api/match.ts](file://miniprogram/api/match.ts)
- [miniprogram/api/system.ts](file://miniprogram/api/system.ts)
- [miniprogram/api/companion.ts](file://miniprogram/api/companion.ts)
- [miniprogram/api/decision.ts](file://miniprogram/api/decision.ts)
- [miniprogram/api/ai.ts](file://miniprogram/api/ai.ts)
- [miniprogram/api/verification.ts](file://miniprogram/api/verification.ts)
- [miniprogram/api/heartbeat.ts](file://miniprogram/api/heartbeat.ts)
- [miniprogram/api/conversation.ts](file://miniprogram/api/conversation.ts)
- [miniprogram/api/memory.ts](file://miniprogram/api/memory.ts)
- [miniprogram/api/voice.ts](file://miniprogram/api/voice.ts)
- [miniprogram/api/trait_refresh.ts](file://miniprogram/api/trait_refresh.ts)
- [frontend/src/main.tsx](file://frontend/src/main.tsx)
- [frontend/src/App.tsx](file://frontend/src/App.tsx)
- [frontend/package.json](file://frontend/package.json)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [frontend/tsconfig.json](file://frontend/tsconfig.json)
- [frontend/tailwind.config.ts](file://frontend/tailwind.config.ts)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/pyproject.toml](file://backend/pyproject.toml)

**Section sources**
- [README.md](file://README.md)
- [PLAN.md](file://PLAN.md)

## Core Components
- Application entry and lifecycle
  - App bootstrap: miniprogram/app.ts initializes global state and routes
  - Global configuration: miniprogram/app.json defines pages, window, tabBar, and subPackages
  - Build and developer tools: miniprogram/project.config.json and miniprogram/tsconfig.json
  - Runtime configuration: miniprogram/config.ts centralizes environment and endpoints
- Store and utilities
  - Global store: miniprogram/store/store.ts manages shared state
  - Utilities: miniprogram/utils/* provide constants, logging, formatting, and toast helpers
- Pages and components
  - Feature pages: miniprogram/pages/* implement views such as chat, matches, discover, profile
  - Reusable components: miniprogram/components/* encapsulate UI elements
  - Custom tab bar: miniprogram/custom-tab-bar/index.ts implements bottom navigation
- API layer
  - HTTP client and typed APIs: miniprogram/api/* define client and domain endpoints

**Section sources**
- [miniprogram/app.ts](file://miniprogram/app.ts)
- [miniprogram/app.json](file://miniprogram/app.json)
- [miniprogram/project.config.json](file://miniprogram/project.config.json)
- [miniprogram/tsconfig.json](file://miniprogram/tsconfig.json)
- [miniprogram/config.ts](file://miniprogram/config.ts)
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)
- [miniprogram/utils/constants.ts](file://miniprogram/utils/constants.ts)
- [miniprogram/utils/logger.ts](file://miniprogram/utils/logger.ts)
- [miniprogram/utils/format.ts](file://miniprogram/utils/format.ts)
- [miniprogram/utils/toast.ts](file://miniprogram/utils/toast.ts)
- [miniprogram/pages/chat/chat.ts](file://miniprogram/pages/chat/chat.ts)
- [miniprogram/pages/matches/matches.ts](file://miniprogram/pages/matches/matches.ts)
- [miniprogram/pages/discover/discover.ts](file://miniprogram/pages/discover/discover.ts)
- [miniprogram/pages/profile/profile.ts](file://miniprogram/pages/profile/profile.ts)
- [miniprogram/custom-tab-bar/index.ts](file://miniprogram/custom-tab-bar/index.ts)
- [miniprogram/components/chat-bubble/chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [miniprogram/components/trait-badge/trait-badge.ts](file://miniprogram/components/trait-badge/trait-badge.ts)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)
- [miniprogram/api/chat.ts](file://miniprogram/api/chat.ts)
- [miniprogram/api/auth.ts](file://miniprogram/api/auth.ts)
- [miniprogram/api/user.ts](file://miniprogram/api/user.ts)
- [miniprogram/api/match.ts](file://miniprogram/api/match.ts)
- [miniprogram/api/system.ts](file://miniprogram/api/system.ts)
- [miniprogram/api/companion.ts](file://miniprogram/api/companion.ts)
- [miniprogram/api/decision.ts](file://miniprogram/api/decision.ts)
- [miniprogram/api/ai.ts](file://miniprogram/api/ai.ts)
- [miniprogram/api/verification.ts](file://miniprogram/api/verification.ts)
- [miniprogram/api/heartbeat.ts](file://miniprogram/api/heartbeat.ts)
- [miniprogram/api/conversation.ts](file://miniprogram/api/conversation.ts)
- [miniprogram/api/memory.ts](file://miniprogram/api/memory.ts)
- [miniprogram/api/voice.ts](file://miniprogram/api/voice.ts)
- [miniprogram/api/trait_refresh.ts](file://miniprogram/api/trait_refresh.ts)

## Architecture Overview
The mini program follows a layered architecture:
- Entry and routing: app.ts and app.json orchestrate lifecycle and page routing
- UI layer: pages/* and components/* implement views and reusable widgets
- State management: store/store.ts coordinates application-wide state
- API layer: api/* encapsulates HTTP client and domain-specific services
- Backend integration: API layer communicates with backend/app/main.py

```mermaid
graph TB
Entry["App Entry<br/>miniprogram/app.ts"] --> Routing["Global Routes<br/>miniprogram/app.json"]
Entry --> Store["Global Store<br/>miniprogram/store/store.ts"]
Entry --> TabBar["Custom Tab Bar<br/>miniprogram/custom-tab-bar/index.ts"]
Pages["Pages<br/>miniprogram/pages/*"] --> API["API Layer<br/>miniprogram/api/*"]
Components["Components<br/>miniprogram/components/*"] --> API
API --> Backend["Backend Service<br/>backend/app/main.py"]
Utils["Utilities<br/>miniprogram/utils/*"] --> API
Utils --> Pages
Utils --> Components
```

**Diagram sources**
- [miniprogram/app.ts](file://miniprogram/app.ts)
- [miniprogram/app.json](file://miniprogram/app.json)
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)
- [miniprogram/custom-tab-bar/index.ts](file://miniprogram/custom-tab-bar/index.ts)
- [miniprogram/pages/chat/chat.ts](file://miniprogram/pages/chat/chat.ts)
- [miniprogram/components/chat-bubble/chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)
- [backend/app/main.py](file://backend/app/main.py)

## Detailed Component Analysis

### App Entry and Global Configuration
- App initialization: miniprogram/app.ts sets up global state and integrates with the API layer
- Routing and pages: miniprogram/app.json declares pages, window defaults, tabBar, and subPackages
- Developer tooling: miniprogram/project.config.json configures WeChat DevTools and project metadata
- TypeScript configuration: miniprogram/tsconfig.json aligns compiler options for the mini program
- Runtime configuration: miniprogram/config.ts centralizes base URLs and environment flags

```mermaid
sequenceDiagram
participant Boot as "Boot"
participant AppTS as "app.ts"
participant AppJSON as "app.json"
participant Cfg as "config.ts"
Boot->>AppTS : Initialize app
AppTS->>Cfg : Load runtime config
AppTS->>AppJSON : Register pages and globals
AppTS-->>Boot : Ready
```

**Diagram sources**
- [miniprogram/app.ts](file://miniprogram/app.ts)
- [miniprogram/app.json](file://miniprogram/app.json)
- [miniprogram/config.ts](file://miniprogram/config.ts)

**Section sources**
- [miniprogram/app.ts](file://miniprogram/app.ts)
- [miniprogram/app.json](file://miniprogram/app.json)
- [miniprogram/project.config.json](file://miniprogram/project.config.json)
- [miniprogram/tsconfig.json](file://miniprogram/tsconfig.json)
- [miniprogram/config.ts](file://miniprogram/config.ts)

### Global Store and Utilities
- Store: miniprogram/store/store.ts maintains application state and exposes actions/selectors
- Constants: miniprogram/utils/constants.ts defines shared constants and identifiers
- Logging: miniprogram/utils/logger.ts wraps console logging with formatting
- Formatting: miniprogram/utils/format.ts provides text and number formatting helpers
- Toast: miniprogram/utils/toast.ts abstracts user feedback notifications

```mermaid
flowchart TD
Start(["Initialize Store"]) --> LoadCfg["Load Config<br/>config.ts"]
LoadCfg --> InitState["Initialize State<br/>store.ts"]
InitState --> ExposeAPI["Expose Actions/Selectors"]
ExposeAPI --> UseInPages["Used by Pages<br/>pages/*"]
ExposeAPI --> UseInComponents["Used by Components<br/>components/*"]
```

**Diagram sources**
- [miniprogram/config.ts](file://miniprogram/config.ts)
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)
- [miniprogram/utils/constants.ts](file://miniprogram/utils/constants.ts)
- [miniprogram/utils/logger.ts](file://miniprogram/utils/logger.ts)
- [miniprogram/utils/format.ts](file://miniprogram/utils/format.ts)
- [miniprogram/utils/toast.ts](file://miniprogram/utils/toast.ts)

**Section sources**
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)
- [miniprogram/utils/constants.ts](file://miniprogram/utils/constants.ts)
- [miniprogram/utils/logger.ts](file://miniprogram/utils/logger.ts)
- [miniprogram/utils/format.ts](file://miniprogram/utils/format.ts)
- [miniprogram/utils/toast.ts](file://miniprogram/utils/toast.ts)

### Pages and Navigation
- Chat page: miniprogram/pages/chat/chat.ts implements real-time messaging UI
- Matches page: miniprogram/pages/matches/matches.ts displays potential connections
- Discover page: miniprogram/pages/discover/discover.ts surfaces recommended profiles
- Profile page: miniprogram/pages/profile/profile.ts manages user profile
- Navigation: app.json tabBar and subPackages enable bottom navigation and code splitting

```mermaid
sequenceDiagram
participant User as "User"
participant TabBar as "Custom Tab Bar"
participant ChatPage as "Chat Page"
participant API as "API Layer"
User->>TabBar : Switch tab
TabBar-->>User : Render selected page
User->>ChatPage : Interact with chat
ChatPage->>API : Send/receive messages
API-->>ChatPage : Update UI
```

**Diagram sources**
- [miniprogram/custom-tab-bar/index.ts](file://miniprogram/custom-tab-bar/index.ts)
- [miniprogram/pages/chat/chat.ts](file://miniprogram/pages/chat/chat.ts)
- [miniprogram/api/chat.ts](file://miniprogram/api/chat.ts)

**Section sources**
- [miniprogram/pages/chat/chat.ts](file://miniprogram/pages/chat/chat.ts)
- [miniprogram/pages/matches/matches.ts](file://miniprogram/pages/matches/matches.ts)
- [miniprogram/pages/discover/discover.ts](file://miniprogram/pages/discover/discover.ts)
- [miniprogram/pages/profile/profile.ts](file://miniprogram/pages/profile/profile.ts)
- [miniprogram/app.json](file://miniprogram/app.json)

### Components and UI Abstractions
- Chat bubble: miniprogram/components/chat-bubble/chat-bubble.ts renders message UI
- Trait badge: miniprogram/components/trait-badge/trait-badge.ts displays traits
- Reusability: components are registered via their JSON/WXML/WXSS files and imported by pages

```mermaid
classDiagram
class ChatBubble {
+render()
+setData()
}
class TraitBadge {
+render()
+applyStyles()
}
class Pages {
+useComponents()
+bindEvents()
}
Pages --> ChatBubble : "imports"
Pages --> TraitBadge : "imports"
```

**Diagram sources**
- [miniprogram/components/chat-bubble/chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [miniprogram/components/trait-badge/trait-badge.ts](file://miniprogram/components/trait-badge/trait-badge.ts)
- [miniprogram/pages/chat/chat.ts](file://miniprogram/pages/chat/chat.ts)

**Section sources**
- [miniprogram/components/chat-bubble/chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [miniprogram/components/trait-badge/trait-badge.ts](file://miniprogram/components/trait-badge/trait-badge.ts)

### API Layer and Backend Integration
- Client: miniprogram/api/client.ts configures HTTP client and interceptors
- Domain APIs: miniprogram/api/chat.ts, auth.ts, user.ts, match.ts, system.ts, companion.ts, decision.ts, ai.ts, verification.ts, heartbeat.ts, conversation.ts, memory.ts, voice.ts, trait_refresh.ts encapsulate backend endpoints
- Centralized configuration: miniprogram/config.ts supplies base URLs and flags

```mermaid
sequenceDiagram
participant Page as "Page"
participant API as "API Module"
participant Client as "HTTP Client"
participant Backend as "Backend Service"
Page->>API : Call action
API->>Client : Send request
Client->>Backend : HTTP request
Backend-->>Client : Response
Client-->>API : Parse response
API-->>Page : Update state/UI
```

**Diagram sources**
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)
- [miniprogram/api/chat.ts](file://miniprogram/api/chat.ts)
- [miniprogram/api/auth.ts](file://miniprogram/api/auth.ts)
- [miniprogram/api/user.ts](file://miniprogram/api/user.ts)
- [miniprogram/api/match.ts](file://miniprogram/api/match.ts)
- [miniprogram/api/system.ts](file://miniprogram/api/system.ts)
- [miniprogram/api/companion.ts](file://miniprogram/api/companion.ts)
- [miniprogram/api/decision.ts](file://miniprogram/api/decision.ts)
- [miniprogram/api/ai.ts](file://miniprogram/api/ai.ts)
- [miniprogram/api/verification.ts](file://miniprogram/api/verification.ts)
- [miniprogram/api/heartbeat.ts](file://miniprogram/api/heartbeat.ts)
- [miniprogram/api/conversation.ts](file://miniprogram/api/conversation.ts)
- [miniprogram/api/memory.ts](file://miniprogram/api/memory.ts)
- [miniprogram/api/voice.ts](file://miniprogram/api/voice.ts)
- [miniprogram/api/trait_refresh.ts](file://miniprogram/api/trait_refresh.ts)
- [backend/app/main.py](file://backend/app/main.py)

**Section sources**
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)
- [miniprogram/api/chat.ts](file://miniprogram/api/chat.ts)
- [miniprogram/api/auth.ts](file://miniprogram/api/auth.ts)
- [miniprogram/api/user.ts](file://miniprogram/api/user.ts)
- [miniprogram/api/match.ts](file://miniprogram/api/match.ts)
- [miniprogram/api/system.ts](file://miniprogram/api/system.ts)
- [miniprogram/api/companion.ts](file://miniprogram/api/companion.ts)
- [miniprogram/api/decision.ts](file://miniprogram/api/decision.ts)
- [miniprogram/api/ai.ts](file://miniprogram/api/ai.ts)
- [miniprogram/api/verification.ts](file://miniprogram/api/verification.ts)
- [miniprogram/api/heartbeat.ts](file://miniprogram/api/heartbeat.ts)
- [miniprogram/api/conversation.ts](file://miniprogram/api/conversation.ts)
- [miniprogram/api/memory.ts](file://miniprogram/api/memory.ts)
- [miniprogram/api/voice.ts](file://miniprogram/api/voice.ts)
- [miniprogram/api/trait_refresh.ts](file://miniprogram/api/trait_refresh.ts)
- [miniprogram/config.ts](file://miniprogram/config.ts)
- [backend/app/main.py](file://backend/app/main.py)

### Taro Cross-Platform Abstraction and WeChat Adaptations
- Taro target: The web frontend (frontend/) serves as a Taro target, enabling shared UI logic across platforms
- Shared UI and logic: Components and pages under frontend/src can be compiled to multiple targets including WeChat Mini Program
- WeChat-specific adaptations: miniprogram/ contains platform-specific assets, pages, and components that override or complement the Taro-generated output
- Build configuration: frontend/vite.config.ts and frontend/package.json define Taro build pipeline and plugins; miniprogram/tsconfig.json ensures type safety for the mini program

```mermaid
graph LR
TaroSrc["Taro Source<br/>frontend/src/*"] --> Vite["Build Pipeline<br/>frontend/vite.config.ts"]
Vite --> WebOut["Web Output"]
Vite --> MiniOut["Mini Program Output<br/>miniprogram/*"]
MiniOut --> WeChat["WeChat DevTools"]
```

**Diagram sources**
- [frontend/src/main.tsx](file://frontend/src/main.tsx)
- [frontend/src/App.tsx](file://frontend/src/App.tsx)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [frontend/package.json](file://frontend/package.json)
- [miniprogram/tsconfig.json](file://miniprogram/tsconfig.json)

**Section sources**
- [frontend/src/main.tsx](file://frontend/src/main.tsx)
- [frontend/src/App.tsx](file://frontend/src/App.tsx)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [frontend/package.json](file://frontend/package.json)
- [miniprogram/tsconfig.json](file://miniprogram/tsconfig.json)

## Dependency Analysis
- Internal dependencies
  - Pages depend on components and API modules
  - Components depend on utilities and store
  - API modules depend on the HTTP client and config
- External dependencies
  - Backend service exposed via backend/app/main.py
  - Build toolchain driven by frontend/vite.config.ts and frontend/package.json
- Configuration dependencies
  - app.json controls routing and navigation
  - project.config.json governs WeChat DevTools behavior
  - tsconfig.json enforces type safety across targets

```mermaid
graph TB
P_chat["pages/chat.ts"] --> C_chat["components/chat-bubble.ts"]
P_matches["pages/matches.ts"] --> C_badge["components/trait-badge.ts"]
P_chat --> A_chat["api/chat.ts"]
P_matches --> A_match["api/match.ts"]
A_chat --> Client["api/client.ts"]
A_match --> Client
Client --> Cfg["config.ts"]
Entry["app.ts"] --> P_chat
Entry --> P_matches
Entry --> TabBar["custom-tab-bar/index.ts"]
```

**Diagram sources**
- [miniprogram/pages/chat/chat.ts](file://miniprogram/pages/chat/chat.ts)
- [miniprogram/pages/matches/matches.ts](file://miniprogram/pages/matches/matches.ts)
- [miniprogram/components/chat-bubble/chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [miniprogram/components/trait-badge/trait-badge.ts](file://miniprogram/components/trait-badge/trait-badge.ts)
- [miniprogram/api/chat.ts](file://miniprogram/api/chat.ts)
- [miniprogram/api/match.ts](file://miniprogram/api/match.ts)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)
- [miniprogram/config.ts](file://miniprogram/config.ts)
- [miniprogram/app.ts](file://miniprogram/app.ts)
- [miniprogram/custom-tab-bar/index.ts](file://miniprogram/custom-tab-bar/index.ts)

**Section sources**
- [miniprogram/app.ts](file://miniprogram/app.ts)
- [miniprogram/app.json](file://miniprogram/app.json)
- [miniprogram/project.config.json](file://miniprogram/project.config.json)
- [miniprogram/tsconfig.json](file://miniprogram/tsconfig.json)
- [miniprogram/config.ts](file://miniprogram/config.ts)
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)
- [miniprogram/utils/constants.ts](file://miniprogram/utils/constants.ts)
- [miniprogram/utils/logger.ts](file://miniprogram/utils/logger.ts)
- [miniprogram/utils/format.ts](file://miniprogram/utils/format.ts)
- [miniprogram/utils/toast.ts](file://miniprogram/utils/toast.ts)
- [miniprogram/pages/chat/chat.ts](file://miniprogram/pages/chat/chat.ts)
- [miniprogram/pages/matches/matches.ts](file://miniprogram/pages/matches/matches.ts)
- [miniprogram/pages/discover/discover.ts](file://miniprogram/pages/discover/discover.ts)
- [miniprogram/pages/profile/profile.ts](file://miniprogram/pages/profile/profile.ts)
- [miniprogram/custom-tab-bar/index.ts](file://miniprogram/custom-tab-bar/index.ts)
- [miniprogram/components/chat-bubble/chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [miniprogram/components/trait-badge/trait-badge.ts](file://miniprogram/components/trait-badge/trait-badge.ts)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)
- [miniprogram/api/chat.ts](file://miniprogram/api/chat.ts)
- [miniprogram/api/auth.ts](file://miniprogram/api/auth.ts)
- [miniprogram/api/user.ts](file://miniprogram/api/user.ts)
- [miniprogram/api/match.ts](file://miniprogram/api/match.ts)
- [miniprogram/api/system.ts](file://miniprogram/api/system.ts)
- [miniprogram/api/companion.ts](file://miniprogram/api/companion.ts)
- [miniprogram/api/decision.ts](file://miniprogram/api/decision.ts)
- [miniprogram/api/ai.ts](file://miniprogram/api/ai.ts)
- [miniprogram/api/verification.ts](file://miniprogram/api/verification.ts)
- [miniprogram/api/heartbeat.ts](file://miniprogram/api/heartbeat.ts)
- [miniprogram/api/conversation.ts](file://miniprogram/api/conversation.ts)
- [miniprogram/api/memory.ts](file://miniprogram/api/memory.ts)
- [miniprogram/api/voice.ts](file://miniprogram/api/voice.ts)
- [miniprogram/api/trait_refresh.ts](file://miniprogram/api/trait_refresh.ts)
- [frontend/src/main.tsx](file://frontend/src/main.tsx)
- [frontend/src/App.tsx](file://frontend/src/App.tsx)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [frontend/package.json](file://frontend/package.json)
- [backend/app/main.py](file://backend/app/main.py)

## Performance Considerations
- Minimize payload sizes by leveraging subPackages in app.json for code splitting
- Use store/store.ts to avoid redundant network requests and maintain normalized state
- Prefer lightweight components and defer heavy computations to background tasks where applicable
- Configure miniprogram/tsconfig.json strictness to catch performance-related issues early
- Use frontend/vite.config.ts to optimize asset bundling and tree-shaking for Taro builds

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Build failures
  - Verify frontend/package.json dependencies and scripts
  - Confirm frontend/vite.config.ts plugin configurations
  - Check miniprogram/tsconfig.json for type errors
- Runtime issues
  - Inspect miniprogram/utils/logger.ts for structured logs
  - Use miniprogram/utils/toast.ts for user-visible feedback
  - Review miniprogram/api/client.ts interceptors for request/response anomalies
- Navigation problems
  - Validate miniprogram/app.json pages and tabBar configuration
  - Ensure miniprogram/custom-tab-bar/index.ts matches declared tabs

**Section sources**
- [frontend/package.json](file://frontend/package.json)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [miniprogram/tsconfig.json](file://miniprogram/tsconfig.json)
- [miniprogram/utils/logger.ts](file://miniprogram/utils/logger.ts)
- [miniprogram/utils/toast.ts](file://miniprogram/utils/toast.ts)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)
- [miniprogram/app.json](file://miniprogram/app.json)
- [miniprogram/custom-tab-bar/index.ts](file://miniprogram/custom-tab-bar/index.ts)

## Conclusion
The mini program leverages a clean separation of concerns: a robust entry and configuration layer, a modular UI with reusable components, a centralized store, and a strongly typed API layer. Taro enables shared UI logic across platforms while miniprogram/ provides WeChat-specific adaptations. The backend is cleanly decoupled and accessed via typed API modules. Together, these patterns support maintainability, scalability, and a smooth development workflow.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices
- Development workflow
  - Run backend: see backend/pyproject.toml and backend/app/main.py
  - Build and preview mini program: use WeChat DevTools with project.config.json
  - Build web target: use frontend/vite.config.ts and frontend/package.json
- Environment and deployment
  - docker-compose.yml orchestrates backend services
  - start.sh, stop.sh, and start-backend.sh provide operational scripts

**Section sources**
- [backend/pyproject.toml](file://backend/pyproject.toml)
- [backend/app/main.py](file://backend/app/main.py)
- [miniprogram/project.config.json](file://miniprogram/project.config.json)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [frontend/package.json](file://frontend/package.json)
- [docker-compose.yml](file://docker-compose.yml)
- [README.md](file://README.md)
- [PLAN.md](file://PLAN.md)