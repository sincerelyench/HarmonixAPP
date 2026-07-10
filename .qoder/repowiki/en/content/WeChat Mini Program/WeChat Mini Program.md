# WeChat Mini Program

<cite>
**Referenced Files in This Document**
- [app.ts](file://miniprogram/app.ts)
- [app.json](file://miniprogram/app.json)
- [project.config.json](file://miniprogram/project.config.json)
- [config.ts](file://miniprogram/config.ts)
- [store.ts](file://miniprogram/store/store.ts)
- [chat.ts](file://miniprogram/pages/chat/chat.ts)
- [discover.ts](file://miniprogram/pages/discover/discover.ts)
- [matches.ts](file://miniprogram/pages/matches/matches.ts)
- [onboarding.ts](file://miniprogram/pages/onboarding/onboarding.ts)
- [profile.ts](file://miniprogram/pages/profile/profile.ts)
- [verify.ts](file://miniprogram/pages/verify/verify.ts)
- [decision.ts](file://miniprogram/pages/decision/decision.ts)
- [intro.ts](file://miniprogram/pages/intro/intro.ts)
- [avatar-placeholder.ts](file://miniprogram/components/avatar-placeholder/avatar-placeholder.ts)
- [chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [match-card.ts](file://miniprogram/components/match-card/match-card.ts)
- [streaming-text.ts](file://miniprogram/components/streaming-text/streaming-text.ts)
- [trait-badge.ts](file://miniprogram/components/trait-badge/trait-badge.ts)
- [trait-progress-bar.ts](file://miniprogram/components/trait-progress-bar/trait-progress-bar.ts)
- [custom-tab-bar.ts](file://miniprogram/custom-tab-bar/index.ts)
- [ai.ts](file://miniprogram/api/ai.ts)
- [auth.ts](file://miniprogram/api/auth.ts)
- [chat-api.ts](file://miniprogram/api/chat.ts)
- [client.ts](file://miniprogram/api/client.ts)
- [companion.ts](file://miniprogram/api/companion.ts)
- [decision-api.ts](file://miniprogram/api/decision.ts)
- [match-api.ts](file://miniprogram/api/match.ts)
- [system.ts](file://miniprogram/api/system.ts)
- [user.ts](file://miniprogram/api/user.ts)
- [constants.ts](file://miniprogram/utils/constants.ts)
- [format.ts](file://miniprogram/utils/format.ts)
- [logger.ts](file://miniprogram/utils/logger.ts)
- [toast.ts](file://miniprogram/utils/toast.ts)
- [package.json](file://frontend/package.json)
- [vite.config.ts](file://frontend/vite.config.ts)
- [tsconfig.json](file://frontend/tsconfig.json)
- [tailwind.config.ts](file://frontend/tailwind.config.ts)
- [App.tsx](file://frontend/src/App.tsx)
- [main.tsx](file://frontend/src/main.tsx)
- [chat.tsx](file://frontend/src/pages/Chat.tsx)
- [matches.tsx](file://frontend/src/pages/Matches.tsx)
- [onboarding.tsx](file://frontend/src/pages/Onboarding.tsx)
- [profile.tsx](file://frontend/src/pages/Profile.tsx)
- [verify.tsx](file://frontend/src/pages/Verify.tsx)
- [decision.tsx](file://frontend/src/pages/Decision.tsx)
- [intro.tsx](file://frontend/src/pages/Intro.tsx)
- [ChatBubble.tsx](file://frontend/src/components/ChatBubble.tsx)
- [MatchCard.tsx](file://frontend/src/components/MatchCard.tsx)
- [StreamingText.tsx](file://frontend/src/components/StreamingText.tsx)
- [TraitBadge.tsx](file://frontend/src/components/TraitBadge.tsx)
- [TraitProgressBar.tsx](file://frontend/src/components/TraitProgressBar.tsx)
- [AvatarPlaceholder.tsx](file://frontend/src/components/AvatarPlaceholder.tsx)
- [PageSkeleton.tsx](file://frontend/src/components/PageSkeleton.tsx)
- [ToastHost.tsx](file://frontend/src/components/ToastHost.tsx)
- [ErrorBoundary.tsx](file://frontend/src/components/ErrorBoundary.tsx)
- [app-store.ts](file://frontend/src/store/app.ts)
- [toast-store.ts](file://frontend/src/store/toast.ts)
- [backend-main.py](file://backend/main.py)
- [backend-config.py](file://backend/app/config.py)
- [backend-deps.py](file://backend/app/api/deps.py)
- [backend-chat-api.py](file://backend/app/api/chat.py)
- [backend-match-api.py](file://backend/app/api/match.py)
- [backend-user-api.py](file://backend/app/api/user.py)
- [backend-auth-api.py](file://backend/app/api/auth.py)
- [backend-verification-api.py](file://backend/app/api/verification.py)
- [backend-ai-api.py](file://backend/app/api/ai.py)
- [backend-system-api.py](file://backend/app/api/system.py)
- [backend-voice-api.py](file://backend/app/api/voice.py)
- [backend-conversation-api.py](file://backend/app/api/conversation.py)
- [backend-decision-api.py](file://backend/app/api/decision.py)
- [backend-companion-api.py](file://backend/app/api/companion.py)
- [backend-memory-api.py](file://backend/app/api/memory.py)
- [backend-heartbeat-api.py](file://backend/app/api/heartbeat.py)
- [backend-database.py](file://backend/app/db/database.py)
- [backend-redis.py](file://backend/app/db/redis.py)
- [backend-asr-service.py](file://backend/app/services/asr_service.py)
- [backend-chat-service.py](file://backend/app/services/chat_service.py)
- [backend-conversation-service.py](file://backend/app/services/conversation_service.py)
- [backend-match-engine.py](file://backend/app/services/match_engine.py)
- [backend-llm-service.py](file://backend/app/services/llm_service.py)
- [backend-memory-service.py](file://backend/app/services/memory_service.py)
- [backend-verification-service.py](file://backend/app/services/verification_service.py)
- [backend-voice-memory-service.py](file://backend/app/services/voice_memory_service.py)
- [backend-voice-ledger-service.py](file://backend/app/services/voice_ledger_service.py)
- [backend-relationship-profile-service.py](file://backend/app/services/relationship_profile_service.py)
- [backend-event-service.py](file://backend/app/services/event_service.py)
- [backend-traits-refresh-service.py](file://backend/app/services/trait_refresh_service.py)
- [backend-onboard-chat-service.py](file://backend/app/services/onboard_chat_service.py)
- [backend-provider-session-broker.py](file://backend/app/services/provider_session_broker.py)
- [backend-user-modeling.py](file://backend/app/services/user_modeling.py)
- [backend-decision-engine.py](file://backend/app/services/decision_engine.py)
- [backend-logging.py](file://backend/app/utils/logging.py)
- [backend-errors.py](file://backend/app/utils/errors.py)
- [backend-scoring.py](file://backend/app/utils/scoring.py)
- [backend-embedding.py](file://backend/app/utils/embedding.py)
- [backend-request-context.py](file://backend/app/utils/request_context.py)
- [backend-ngrok-diagnostics.py](file://backend/app/utils/ngrok_diagnostics.py)
- [backend-health.py](file://backend/app/main.py)
</cite>

## Update Summary
**Changes Made**
- Updated architecture overview to reflect new TypeScript-first implementation
- Enhanced component library documentation with custom component patterns
- Added comprehensive page-based architecture analysis
- Expanded API integration section with streaming capabilities
- Updated state management documentation with typed store implementation
- Enhanced WeChat ecosystem integration with custom tab bar patterns
- Added detailed build and deployment configuration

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
This document describes the WeChat Mini Program implementation built with TypeScript and Taro. It explains the modern TypeScript-based architecture, component system, page navigation, WeChat-specific APIs integration, mini program structure, component library usage, and WeChat ecosystem integration. The implementation features a comprehensive page-based architecture with custom components, typed state management, and advanced streaming capabilities for AI interactions.

## Project Structure
The project is organized into multiple platforms and domains with a modern TypeScript-first approach:
- Miniprogram: WeChat Mini Program implementation under miniprogram/, featuring TypeScript pages, components, APIs, store, utils, and configuration
- Frontend: Cross-platform React/Taro web application under frontend/, including shared components and pages
- Backend: Python FastAPI service under backend/, providing AI, chat, matching, user, and related capabilities
- Docs and skills: Productization and technical documentation under docs/

The WeChat Mini Program follows a page-based architecture with TypeScript-first development:
- Application bootstrap and global configuration in app.ts and app.json with TypeScript typing
- Page-level modules under pages/ with TypeScript logic, WXML templates, WXSS styles, and JSON configuration
- Reusable components under components/ implementing encapsulated UI and behavior with TypeScript properties
- API clients under api/ for backend communication with typed responses
- Global store under store/ for typed state management with wx.Storage persistence
- Utilities under utils/ for constants, formatting, logging, and toast helpers
- Project configuration under project.config.json and WeChat IDE settings

```mermaid
graph TB
subgraph "Miniprogram - TypeScript Architecture"
A["app.ts<br/>TypeScript App Entry"]
PAGES["pages/*<br/>chat.ts, discover.ts, matches.ts,<br/>onboarding.ts, profile.ts, verify.ts,<br/>decision.ts, intro.ts"]
CMPTS["components/*<br/>chat-bubble.ts, match-card.ts,<br/>streaming-text.ts, trait-badge.ts"]
API["api/*<br/>auth.ts, chat.ts, match.ts, user.ts,<br/>ai.ts, system.ts, decision.ts, companion.ts"]
STORE["store/store.ts<br/>Typed Store with Persistence"]
UTILS["utils/*<br/>constants.ts, format.ts, logger.ts, toast.ts"]
CFG["config.ts<br/>Environment Configuration"]
end
A --> PAGES
A --> STORE
A --> CFG
PAGES --> API
PAGES --> CMPTS
CMPTS --> UTILS
API --> UTILS
```

**Diagram sources**
- [app.ts](file://miniprogram/app.ts)
- [app.json](file://miniprogram/app.json)
- [project.config.json](file://miniprogram/project.config.json)
- [store.ts](file://miniprogram/store/store.ts)
- [chat.ts](file://miniprogram/pages/chat/chat.ts)
- [discover.ts](file://miniprogram/pages/discover/discover.ts)
- [matches.ts](file://miniprogram/pages/matches/matches.ts)
- [onboarding.ts](file://miniprogram/pages/onboarding/onboarding.ts)
- [profile.ts](file://miniprogram/pages/profile/profile.ts)
- [verify.ts](file://miniprogram/pages/verify/verify.ts)
- [decision.ts](file://miniprogram/pages/decision/decision.ts)
- [intro.ts](file://miniprogram/pages/intro/intro.ts)
- [chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [match-card.ts](file://miniprogram/components/match-card/match-card.ts)
- [streaming-text.ts](file://miniprogram/components/streaming-text/streaming-text.ts)
- [trait-badge.ts](file://miniprogram/components/trait-badge/trait-badge.ts)
- [trait-progress-bar.ts](file://miniprogram/components/trait-progress-bar/trait-progress-bar.ts)
- [ai.ts](file://miniprogram/api/ai.ts)
- [auth.ts](file://miniprogram/api/auth.ts)
- [chat-api.ts](file://miniprogram/api/chat.ts)
- [client.ts](file://miniprogram/api/client.ts)
- [companion.ts](file://miniprogram/api/companion.ts)
- [decision-api.ts](file://miniprogram/api/decision.ts)
- [match-api.ts](file://miniprogram/api/match.ts)
- [system.ts](file://miniprogram/api/system.ts)
- [user.ts](file://miniprogram/api/user.ts)
- [constants.ts](file://miniprogram/utils/constants.ts)
- [format.ts](file://miniprogram/utils/format.ts)
- [logger.ts](file://miniprogram/utils/logger.ts)
- [toast.ts](file://miniprogram/utils/toast.ts)
- [config.ts](file://miniprogram/config.ts)

**Section sources**
- [app.ts](file://miniprogram/app.ts)
- [app.json](file://miniprogram/app.json)
- [project.config.json](file://miniprogram/project.config.json)
- [store.ts](file://miniprogram/store/store.ts)
- [config.ts](file://miniprogram/config.ts)

## Core Components
The WeChat Mini Program implements a comprehensive TypeScript-based component system:

- **Application bootstrap and lifecycle**: app.ts initializes global state with TypeScript interfaces and WeChat lifecycle hooks. The application supports both development and production environments with automatic environment detection.
- **Typed pages**: Each page module pairs a TypeScript file with WXML/WXSS/JSON to render views and handle interactions with full type safety.
- **Custom components**: Encapsulated UI elements with TypeScript properties and isolated logic, reusable across pages with proper typing.
- **Typed API layer**: Strongly-typed clients for backend services with comprehensive error handling and response validation.
- **Typed store**: Global state management with TypeScript interfaces for type-safe state operations and wx.Storage persistence.
- **Utility functions**: Shared helpers for constants, formatting, logging with structured logging and toast notifications.

**Section sources**
- [app.ts](file://miniprogram/app.ts)
- [app.json](file://miniprogram/app.json)
- [store.ts](file://miniprogram/store/store.ts)
- [constants.ts](file://miniprogram/utils/constants.ts)
- [format.ts](file://miniprogram/utils/format.ts)
- [logger.ts](file://miniprogram/utils/logger.ts)
- [toast.ts](file://miniprogram/utils/toast.ts)
- [config.ts](file://miniprogram/config.ts)

## Architecture Overview
The WeChat Mini Program follows a modern layered architecture with TypeScript-first development:

- **Presentation Layer**: Pages and Components implement UI and interactions with TypeScript interfaces and type safety.
- **Domain Layer**: API clients encapsulate backend calls with strong typing and comprehensive error handling.
- **State Management**: Typed global store coordinates application state with wx.Storage persistence.
- **Platform Integration**: WeChat SDK APIs are accessed via Taro's unified TypeScript APIs with proper typing.

```mermaid
graph TB
UI["Pages & Components<br/>TypeScript Interfaces"] --> API["Typed API Clients<br/>Strong Typing"]
UI --> STATE["Typed Global Store<br/>wx.Storage Persistence"]
API --> BACKEND["Backend (FastAPI)<br/>Type-Safe Responses"]
UI --> WECHAT["WeChat SDK APIs<br/>TypeScript Integration"]
STATE --> WECHAT
```

**Diagram sources**
- [chat.ts](file://miniprogram/pages/chat/chat.ts)
- [discover.ts](file://miniprogram/pages/discover/discover.ts)
- [matches.ts](file://miniprogram/pages/matches/matches.ts)
- [onboarding.ts](file://miniprogram/pages/onboarding/onboarding.ts)
- [profile.ts](file://miniprogram/pages/profile/profile.ts)
- [verify.ts](file://miniprogram/pages/verify/verify.ts)
- [decision.ts](file://miniprogram/pages/decision/decision.ts)
- [intro.ts](file://miniprogram/pages/intro/intro.ts)
- [ai.ts](file://miniprogram/api/ai.ts)
- [auth.ts](file://miniprogram/api/auth.ts)
- [chat-api.ts](file://miniprogram/api/chat.ts)
- [match-api.ts](file://miniprogram/api/match.ts)
- [user.ts](file://miniprogram/api/user.ts)
- [store.ts](file://miniprogram/store/store.ts)
- [client.ts](file://miniprogram/api/client.ts)

## Detailed Component Analysis

### Application Bootstrap and Navigation
The application bootstraps with TypeScript-first development and intelligent environment detection:

- app.ts sets up global lifecycle with TypeScript interfaces and initial state management
- app.json declares pages, window defaults, custom tab bar, and plugin configurations with TypeScript typing
- project.config.json holds WeChat IDE project settings with environment-specific configurations
- Environment detection automatically switches between development, trial, and production modes

```mermaid
sequenceDiagram
participant MP as "Mini Program Runtime"
participant APP as "app.ts<br/>TypeScript App"
participant CFG as "app.json<br/>Configuration"
participant TAB as "custom-tab-bar<br/>TypeScript Component"
MP->>APP : "Launch"
APP->>CFG : "Load pages and window config"
APP->>TAB : "Initialize custom tab bar"
APP-->>MP : "Ready with TypeScript typing"
```

**Diagram sources**
- [app.ts](file://miniprogram/app.ts)
- [app.json](file://miniprogram/app.json)
- [custom-tab-bar.ts](file://miniprogram/custom-tab-bar/index.ts)
- [config.ts](file://miniprogram/config.ts)

**Section sources**
- [app.ts](file://miniprogram/app.ts)
- [app.json](file://miniprogram/app.json)
- [project.config.json](file://miniprogram/project.config.json)
- [custom-tab-bar.ts](file://miniprogram/custom-tab-bar/index.ts)
- [config.ts](file://miniprogram/config.ts)

### Page Navigation and Routing
Each page module implements a comprehensive TypeScript-based navigation system:

- TypeScript pages with proper interfaces for data, lifecycle methods, and event handlers
- Navigation uses Taro's navigateTo/reLaunch/tabBar switching with type safety
- Tab bar is customized via custom-tab-bar with TypeScript component definition
- Page lifecycle methods (onLoad, onShow, onHide) with proper TypeScript typing
- Event handlers with WechatMiniprogram.Event types for type-safe event processing

```mermaid
sequenceDiagram
participant UI as "Page UI<br/>TypeScript Interface"
participant NAV as "Taro Router<br/>Type Safety"
participant TAB as "Custom Tab Bar<br/>TypeScript Component"
participant PAGE as "Target Page<br/>TypeScript Logic"
UI->>NAV : "navigateTo({ url })"
NAV->>PAGE : "Load page assets with typing"
PAGE-->>UI : "Render view with TypeScript props"
UI->>TAB : "switchTab({ index })"
TAB->>PAGE : "Activate tab page with TypeScript"
```

**Diagram sources**
- [chat.ts](file://miniprogram/pages/chat/chat.ts)
- [discover.ts](file://miniprogram/pages/discover/discover.ts)
- [matches.ts](file://miniprogram/pages/matches/matches.ts)
- [onboarding.ts](file://miniprogram/pages/onboarding/onboarding.ts)
- [profile.ts](file://miniprogram/pages/profile/profile.ts)
- [verify.ts](file://miniprogram/pages/verify/verify.ts)
- [decision.ts](file://miniprogram/pages/decision/decision.ts)
- [intro.ts](file://miniprogram/pages/intro/intro.ts)
- [custom-tab-bar.ts](file://miniprogram/custom-tab-bar/index.ts)

**Section sources**
- [chat.ts](file://miniprogram/pages/chat/chat.ts)
- [discover.ts](file://miniprogram/pages/discover/discover.ts)
- [matches.ts](file://miniprogram/pages/matches/matches.ts)
- [onboarding.ts](file://miniprogram/pages/onboarding/onboarding.ts)
- [profile.ts](file://miniprogram/pages/profile/profile.ts)
- [verify.ts](file://miniprogram/pages/verify/verify.ts)
- [decision.ts](file://miniprogram/pages/decision/decision.ts)
- [intro.ts](file://miniprogram/pages/intro/intro.ts)
- [custom-tab-bar.ts](file://miniprogram/custom-tab-bar/index.ts)

### Component Library and UI Patterns
The component library implements TypeScript-first development with comprehensive typing:

- **chat-bubble**: Renders user/assistant messages with TypeScript properties for role, text, and timestamp
- **match-card**: Displays candidate profiles with TypeScript properties for candidate data and action handlers
- **streaming-text**: Renders text progressively for LLM-like effects with TypeScript streaming interface
- **trait-badge and trait-progress-bar**: Visual indicators for personality traits with TypeScript property typing
- **avatar-placeholder**: Fallback avatar rendering with TypeScript sizing and styling properties
- **PageSkeleton and ToastHost**: Skeleton loading and toast notification containers with TypeScript props

```mermaid
classDiagram
class ChatBubble {
+properties : "role : string, text : string, timestamp : string"
+render()
}
class MatchCard {
+properties : "candidate : object, onAction : function"
+render()
}
class StreamingText {
+properties : "text : string, speed : number"
+appendToken(token : string)
+reset()
}
class TraitBadge {
+properties : "trait : string, value : number"
+render()
}
class TraitProgressBar {
+properties : "traits : object[]"
+render()
}
class AvatarPlaceholder {
+properties : "size : number, name : string"
+render()
}
class PageSkeleton {
+properties : "loading : boolean"
+render()
}
class ToastHost {
+properties : "toasts : object[]"
+render()
}
```

**Diagram sources**
- [chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [match-card.ts](file://miniprogram/components/match-card/match-card.ts)
- [streaming-text.ts](file://miniprogram/components/streaming-text/streaming-text.ts)
- [trait-badge.ts](file://miniprogram/components/trait-badge/trait-badge.ts)
- [trait-progress-bar.ts](file://miniprogram/components/trait-progress-bar/trait-progress-bar.ts)
- [avatar-placeholder.ts](file://miniprogram/components/avatar-placeholder/avatar-placeholder.ts)
- [PageSkeleton.tsx](file://frontend/src/components/PageSkeleton.tsx)
- [ToastHost.tsx](file://frontend/src/components/ToastHost.tsx)

**Section sources**
- [chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [match-card.ts](file://miniprogram/components/match-card/match-card.ts)
- [streaming-text.ts](file://miniprogram/components/streaming-text/streaming-text.ts)
- [trait-badge.ts](file://miniprogram/components/trait-badge/trait-badge.ts)
- [trait-progress-bar.ts](file://miniprogram/components/trait-progress-bar/trait-progress-bar.ts)
- [avatar-placeholder.ts](file://miniprogram/components/avatar-placeholder/avatar-placeholder.ts)

### API Integration and Backend Communication
The API layer implements comprehensive TypeScript integration with backend services:

- **Typed API clients**: Encapsulate HTTP requests to backend services with TypeScript interfaces
- **client.ts**: Centralizes base URL, headers, and request/response handling with comprehensive error types
- **streaming support**: Advanced streaming capabilities using wx.request with enableChunked for SSE emulation
- **Authentication queue**: Intelligent login queuing system that handles API calls before authentication completes
- **Error handling**: Comprehensive error types with structured error payloads and request IDs

```mermaid
sequenceDiagram
participant PAGE as "Page<br/>TypeScript Interface"
participant API as "API Client<br/>Typed Response"
participant HTTP as "HTTP Client<br/>Type Safety"
participant STREAM as "Streaming Handler<br/>Chunked Processing"
participant BE as "Backend<br/>FastAPI Service"
PAGE->>API : "invoke() with TypeScript params"
API->>HTTP : "sendRequest() with typed headers"
HTTP->>BE : "HTTP Request with Auth"
BE-->>HTTP : "Typed Response with Error Handling"
HTTP-->>API : "Parsed Result with Type Safety"
API-->>PAGE : "Data with TypeScript Interface"
PAGE->>STREAM : "Start streaming with typed callback"
STREAM->>BE : "SSE Stream with Token Validation"
BE-->>STREAM : "Chunked Tokens"
STREAM-->>PAGE : "Typed Streaming Events"
```

**Diagram sources**
- [client.ts](file://miniprogram/api/client.ts)
- [auth.ts](file://miniprogram/api/auth.ts)
- [chat-api.ts](file://miniprogram/api/chat.ts)
- [match-api.ts](file://miniprogram/api/match.ts)
- [user.ts](file://miniprogram/api/user.ts)
- [ai.ts](file://miniprogram/api/ai.ts)
- [system.ts](file://miniprogram/api/system.ts)
- [decision-api.ts](file://miniprogram/api/decision.ts)
- [companion.ts](file://miniprogram/api/companion.ts)

**Section sources**
- [client.ts](file://miniprogram/api/client.ts)
- [auth.ts](file://miniprogram/api/auth.ts)
- [chat-api.ts](file://miniprogram/api/chat.ts)
- [match-api.ts](file://miniprogram/api/match.ts)
- [user.ts](file://miniprogram/api/user.ts)
- [ai.ts](file://miniprogram/api/ai.ts)
- [system.ts](file://miniprogram/api/system.ts)
- [decision-api.ts](file://miniprogram/api/decision.ts)
- [companion.ts](file://miniprogram/api/companion.ts)

### State Management
The global store implements comprehensive TypeScript-based state management:

- **Typed Store Interface**: StoreData interface defines all state properties with proper typing
- **Persistence**: wx.Storage integration for session survival across background/foreground cycles
- **Cross-platform compatibility**: Mirrors React Zustand store structure for frontend consistency
- **User switching**: Support for seamless user account switching with state cleanup
- **Token management**: Secure token handling with automatic clearing on logout

```mermaid
flowchart TD
Start(["Store Init<br/>Typed Interface"]) --> Load["Load from wx.Storage<br/>Type Validation"]
Load --> Subscribe["Pages subscribe to store<br/>Type-safe updates"]
Subscribe --> Dispatch["Dispatch actions<br/>Type-safe state changes"]
Dispatch --> Update["Update state<br/>Automatic persistence"]
Update --> Sync["Sync to app.globalData<br/>Cross-component access"]
Sync --> Render["Re-render affected UI<br/>Type-safe props"]
Render --> End(["Done"])
```

**Diagram sources**
- [store.ts](file://miniprogram/store/store.ts)
- [chat.ts](file://miniprogram/pages/chat/chat.ts)
- [matches.ts](file://miniprogram/pages/matches/matches.ts)
- [onboarding.ts](file://miniprogram/pages/onboarding/onboarding.ts)
- [profile.ts](file://miniprogram/pages/profile/profile.ts)
- [verify.ts](file://miniprogram/pages/verify/verify.ts)
- [decision.ts](file://miniprogram/pages/decision/decision.ts)
- [intro.ts](file://miniprogram/pages/intro/intro.ts)

**Section sources**
- [store.ts](file://miniprogram/store/store.ts)

### WeChat Ecosystem Integration
The implementation provides comprehensive WeChat ecosystem integration with TypeScript support:

- **Environment-aware configuration**: Automatic detection of develop/trial/release environments
- **Custom tab bar**: TypeScript-based navigation with dynamic tab states and heartbeats
- **Storage integration**: wx.Storage APIs for persistent state management
- **Logging system**: Dual-layer logging with real-time and local persistence
- **Toast notifications**: Comprehensive toast and modal systems with TypeScript typing
- **Format utilities**: Helper functions for display names, scores, and trait formatting

```mermaid
graph TB
MP["Mini Program<br/>TypeScript Runtime"] --> Taro["Taro Unified APIs<br/>TypeScript Support"]
Taro --> Storage["wx.Storage<br/>Type Safety"]
Taro --> Network["Network APIs<br/>Typed Requests"]
Taro --> Media["Media APIs<br/>Type Safety"]
Taro --> Device["Device APIs<br/>Type Safety"]
MP --> TabBar["WeChat TabBar<br/>TypeScript Component"]
MP --> Login["WeChat Login<br/>Type Safety"]
MP --> Share["WeChat Share<br/>Type Safety"]
MP --> Logger["Structured Logging<br/>Dual Layer System"]
MP --> Toast["Toast System<br/>Type-Safe Notifications"]
```

**Diagram sources**
- [app.ts](file://miniprogram/app.ts)
- [custom-tab-bar.ts](file://miniprogram/custom-tab-bar/index.ts)
- [logger.ts](file://miniprogram/utils/logger.ts)
- [toast.ts](file://miniprogram/utils/toast.ts)
- [config.ts](file://miniprogram/config.ts)

**Section sources**
- [app.ts](file://miniprogram/app.ts)
- [custom-tab-bar.ts](file://miniprogram/custom-tab-bar/index.ts)
- [logger.ts](file://miniprogram/utils/logger.ts)
- [toast.ts](file://miniprogram/utils/toast.ts)
- [config.ts](file://miniprogram/config.ts)

## Dependency Analysis
The dependency graph reflects the modern TypeScript-based architecture:

- **Pages depend on typed API clients and components**: Full type safety across page-to-API and page-to-component relationships
- **Components depend on utilities**: TypeScript utilities for formatting and logging with proper typing
- **API clients depend on HTTP client and backend endpoints**: Strong typing for all API interactions
- **Store coordinates state across pages**: Type-safe state management with persistence
- **Environment configuration drives all API bases**: TypeScript configuration management

```mermaid
graph LR
P_CHAT["pages/chat.ts<br/>TypeScript Page"] --> C_API["api/chat.ts<br/>Typed API"]
P_MATCHES["pages/matches.ts<br/>TypeScript Page"] --> C_API
P_ONBOARD["pages/onboarding.ts<br/>TypeScript Page"] --> C_API
P_PROFILE["pages/profile.ts<br/>TypeScript Page"] --> C_API
P_VERIFY["pages/verify.ts<br/>TypeScript Page"] --> C_API
P_DECISION["pages/decision.ts<br/>TypeScript Page"] --> C_API
P_INTRO["pages/intro.ts<br/>TypeScript Page"] --> C_API
C_API --> C_CLIENT["api/client.ts<br/>Typed HTTP Client"]
C_CLIENT --> CONFIG["config.ts<br/>Environment Config"]
C_CLIENT --> BACKEND["Backend<br/>Type-Safe Responses"]
P_CHAT --> C_COMP["components/*<br/>TypeScript Components"]
P_MATCHES --> C_COMP
P_ONBOARD --> C_COMP
P_PROFILE --> C_COMP
P_VERIFY --> C_COMP
P_DECISION --> C_COMP
P_INTRO --> C_COMP
C_COMP --> U_UTILS["utils/*<br/>Typed Utilities"]
U_UTILS --> LOGGER["utils/logger.ts<br/>Structured Logging"]
U_UTILS --> FORMAT["utils/format.ts<br/>Type-Safe Formatting"]
U_UTILS --> TOAST["utils/toast.ts<br/>Type-Safe Toast"]
```

**Diagram sources**
- [chat.ts](file://miniprogram/pages/chat/chat.ts)
- [matches.ts](file://miniprogram/pages/matches/matches.ts)
- [onboarding.ts](file://miniprogram/pages/onboarding/onboarding.ts)
- [profile.ts](file://miniprogram/pages/profile/profile.ts)
- [verify.ts](file://miniprogram/pages/verify/verify.ts)
- [decision.ts](file://miniprogram/pages/decision/decision.ts)
- [intro.ts](file://miniprogram/pages/intro/intro.ts)
- [chat-api.ts](file://miniprogram/api/chat.ts)
- [client.ts](file://miniprogram/api/client.ts)
- [chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [match-card.ts](file://miniprogram/components/match-card/match-card.ts)
- [streaming-text.ts](file://miniprogram/components/streaming-text/streaming-text.ts)
- [trait-badge.ts](file://miniprogram/components/trait-badge/trait-badge.ts)
- [trait-progress-bar.ts](file://miniprogram/components/trait-progress-bar/trait-progress-bar.ts)
- [constants.ts](file://miniprogram/utils/constants.ts)
- [format.ts](file://miniprogram/utils/format.ts)
- [logger.ts](file://miniprogram/utils/logger.ts)
- [toast.ts](file://miniprogram/utils/toast.ts)
- [config.ts](file://miniprogram/config.ts)

**Section sources**
- [chat.ts](file://miniprogram/pages/chat/chat.ts)
- [matches.ts](file://miniprogram/pages/matches/matches.ts)
- [onboarding.ts](file://miniprogram/pages/onboarding/onboarding.ts)
- [profile.ts](file://miniprogram/pages/profile/profile.ts)
- [verify.ts](file://miniprogram/pages/verify/verify.ts)
- [decision.ts](file://miniprogram/pages/decision/decision.ts)
- [intro.ts](file://miniprogram/pages/intro/intro.ts)
- [chat-api.ts](file://miniprogram/api/chat.ts)
- [client.ts](file://miniprogram/api/client.ts)
- [chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [match-card.ts](file://miniprogram/components/match-card/match-card.ts)
- [streaming-text.ts](file://miniprogram/components/streaming-text/streaming-text.ts)
- [trait-badge.ts](file://miniprogram/components/trait-badge/trait-badge.ts)
- [trait-progress-bar.ts](file://miniprogram/components/trait-progress-bar/trait-progress-bar.ts)
- [constants.ts](file://miniprogram/utils/constants.ts)
- [format.ts](file://miniprogram/utils/format.ts)
- [logger.ts](file://miniprogram/utils/logger.ts)
- [toast.ts](file://miniprogram/utils/toast.ts)
- [config.ts](file://miniprogram/config.ts)

## Performance Considerations
The TypeScript-based implementation provides several performance optimizations:

- **Lazy-loading**: Heavy components and images are lazy-loaded to reduce initial bundle size
- **Virtualized lists**: Long conversations or match feeds use virtualization for optimal performance
- **Debounced events**: Input events are debounced and API polling is throttled to minimize network requests
- **Efficient re-renders**: State and props are structured to minimize unnecessary re-renders
- **Local caching**: Frequently accessed data is cached locally using wx.Storage APIs
- **Image optimization**: Image assets are optimized and unnecessary network requests are avoided
- **Incremental rendering**: Streaming text components use progressive rendering for better user experience
- **TypeScript optimization**: Compile-time type checking reduces runtime errors and improves performance

## Troubleshooting Guide
Comprehensive troubleshooting with TypeScript support:

- **Structured logging**: Centralized logger utility with dual-layer logging (real-time and local persistence)
- **Type-safe toasts**: Lightweight feedback mechanism for user notifications with TypeScript typing
- **Error boundaries**: Critical UI sections wrapped to prevent crashes with proper error handling
- **Network diagnostics**: HTTP client wrappers with comprehensive request/response error capture
- **Environment validation**: Base URLs and API keys validated through TypeScript configuration
- **Type safety**: Compile-time type checking prevents common runtime errors
- **Debugging support**: Real-time logging accessible via WeChat DevTools for TypeScript debugging

**Section sources**
- [logger.ts](file://miniprogram/utils/logger.ts)
- [toast.ts](file://miniprogram/utils/toast.ts)
- [client.ts](file://miniprogram/api/client.ts)
- [config.ts](file://miniprogram/config.ts)

## Conclusion
The WeChat Mini Program leverages TypeScript and Taro to deliver a modern, type-safe, and highly maintainable cross-platform experience. The implementation features a comprehensive page-based architecture with custom components, typed API clients, global store with persistence, and deep WeChat ecosystem integration. The TypeScript-first approach ensures compile-time type safety, while the modular architecture enables easy maintenance and extension. By following the documented patterns—component-driven UI with TypeScript typing, strongly-typed API clients, global store with persistence, and WeChat-specific integrations—you can effectively extend and maintain the mini program.

## Appendices

### Build and Deployment
The TypeScript-based build and deployment process:

- **Build process**: Use Taro CLI with TypeScript compilation for WeChat Mini Program target
- **Environment configuration**: Automatic environment detection for develop/trial/production modes
- **Preview and upload**: Use WeChat DevTools for preview and upload via project.config.json settings
- **CI/CD pipeline**: Automated builds and deployments using GitHub Actions with TypeScript validation
- **TypeScript compilation**: Strict type checking during build process ensures code quality

### Cross-Platform Considerations
TypeScript-first approach to cross-platform development:

- **Taro framework**: Enables sharing UI and logic across Web, Mini Program, and Native targets with TypeScript
- **Conditional compilation**: Runtime checks ensure platform-specific behavior with type safety
- **TypeScript abstraction**: Platform differences are explicitly handled behind TypeScript interfaces
- **Shared components**: React components can be adapted for WeChat Mini Program with proper typing
- **State synchronization**: Global store maintains consistent state across platforms with type safety

### TypeScript Integration Benefits
The implementation demonstrates comprehensive TypeScript integration:

- **Compile-time safety**: All API calls, component props, and state operations are type-checked
- **IDE support**: Full IntelliSense and autocompletion for all components and APIs
- **Refactoring safety**: Type definitions enable safe refactoring across the entire codebase
- **Documentation**: TypeScript interfaces serve as living documentation for component APIs
- **Error prevention**: Many runtime errors are caught during compilation with TypeScript checking