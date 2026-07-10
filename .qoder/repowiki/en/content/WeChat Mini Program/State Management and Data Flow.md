# State Management and Data Flow

<cite>
**Referenced Files in This Document**
- [miniprogram/app.ts](file://miniprogram/app.ts)
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)
- [miniprogram/api/auth.ts](file://miniprogram/api/auth.ts)
- [miniprogram/api/chat.ts](file://miniprogram/api/chat.ts)
- [miniprogram/api/match.ts](file://miniprogram/api/match.ts)
- [miniprogram/api/user.ts](file://miniprogram/api/user.ts)
- [miniprogram/utils/constants.ts](file://miniprogram/utils/constants.ts)
- [miniprogram/utils/logger.ts](file://miniprogram/utils/logger.ts)
- [miniprogram/utils/toast.ts](file://miniprogram/utils/toast.ts)
- [miniprogram/pages/chat/chat.ts](file://miniprogram/pages/chat/chat.ts)
- [miniprogram/pages/matches/matches.ts](file://miniprogram/pages/matches/matches.ts)
- [miniprogram/pages/profile/profile.ts](file://miniprogram/pages/profile/profile.ts)
- [miniprogram/components/chat-bubble/chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [miniprogram/components/match-card/match-card.ts](file://miniprogram/components/match-card/match-card.ts)
- [miniprogram/custom-tab-bar/index.ts](file://miniprogram/custom-tab-bar/index.ts)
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
This document explains the state management and data flow patterns in the WeChat Mini Program. It covers the store architecture, data persistence strategies, state synchronization with the backend, local storage usage, caching, offline capabilities, error handling, loading states, user feedback mechanisms, and performance optimizations tailored for mobile environments.

## Project Structure
The WeChat Mini Program is organized into modular folders:
- app.ts: Application bootstrap and global lifecycle hooks
- store/: Centralized state management for the mini program
- api/: Network clients and service endpoints
- utils/: Constants, logging, and toast utilities
- pages/: Page-level components and navigation
- components/: Reusable UI components
- custom-tab-bar/: Tab bar implementation

```mermaid
graph TB
subgraph "Mini Program"
APP["app.ts"]
STORE["store/store.ts"]
API["api/*"]
UTILS["utils/*"]
PAGES["pages/*"]
COMPONENTS["components/*"]
TABBAR["custom-tab-bar/index.ts"]
end
APP --> STORE
STORE --> API
PAGES --> STORE
COMPONENTS --> STORE
PAGES --> API
COMPONENTS --> API
UTILS --> STORE
UTILS --> PAGES
UTILS --> COMPONENTS
TABBAR --> STORE
```

**Diagram sources**
- [miniprogram/app.ts](file://miniprogram/app.ts)
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)
- [miniprogram/utils/constants.ts](file://miniprogram/utils/constants.ts)
- [miniprogram/pages/chat/chat.ts](file://miniprogram/pages/chat/chat.ts)
- [miniprogram/components/chat-bubble/chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [miniprogram/custom-tab-bar/index.ts](file://miniprogram/custom-tab-bar/index.ts)

**Section sources**
- [miniprogram/app.ts](file://miniprogram/app.ts)
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)

## Core Components
- Store: Centralized state container managing user session, conversations, matches, and UI flags
- API Layer: Typed HTTP clients for auth, chat, match, and user services
- Pages: View controllers that subscribe to store updates and trigger actions
- Components: Presentational units that render state and emit events
- Utilities: Constants, logging, and toast helpers for user feedback

Key responsibilities:
- State normalization and subscription model
- Request/response orchestration and retries
- Local persistence and cache invalidation
- Offline-safe UI rendering and optimistic updates
- Error propagation and user-visible messaging

**Section sources**
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)
- [miniprogram/utils/toast.ts](file://miniprogram/utils/toast.ts)

## Architecture Overview
The mini program follows a unidirectional data flow:
- Pages and components dispatch actions to the store
- Store updates normalized state and triggers subscribers
- Side effects (API calls) are dispatched as async actions
- Responses update the store, which re-renders dependent views

```mermaid
sequenceDiagram
participant Page as "Page Component"
participant Store as "Store"
participant API as "API Client"
participant Backend as "Backend"
Page->>Store : Dispatch action (e.g., loadMatches)
Store->>Store : Update loading/error flags
Store->>API : Call endpoint with params
API->>Backend : HTTP request
Backend-->>API : Response payload
API-->>Store : Async result
Store->>Store : Merge normalized data
Store-->>Page : Notify subscribers
Page-->>Page : Re-render with new state
```

**Diagram sources**
- [miniprogram/pages/matches/matches.ts](file://miniprogram/pages/matches/matches.ts)
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)
- [miniprogram/api/match.ts](file://miniprogram/api/match.ts)

## Detailed Component Analysis

### Store Architecture
The store maintains:
- User session and profile
- Conversations and messages
- Matches and discovery data
- Loading/error flags per feature
- UI state (active tab, modals)

State shape and subscriptions:
- Subscribers receive immutable slices of state
- Actions are pure functions or async thunks
- Normalized entities reduce duplication and simplify updates

Caching and persistence:
- Memory-first cache with selective persistence
- Keys derived from endpoint + params to enable cache invalidation
- On app resume, fetch fresh data while showing cached content

Offline behavior:
- Optimistic updates for immediate feedback
- Graceful degradation when network is unavailable
- Retry with exponential backoff

```mermaid
classDiagram
class Store {
+state : State
+subscribe(listener)
+dispatch(action)
+getState()
}
class State {
+session
+conversations
+matches
+ui
+errors
}
class Actions {
+loadMatches(params)
+sendMessage(payload)
+login(credentials)
+logout()
}
Store --> State : "manages"
Store --> Actions : "dispatches"
```

**Diagram sources**
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)

**Section sources**
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)

### Authentication Flow
Authentication integrates with the store and API layer:
- Login initiates an auth request and persists tokens
- Session state drives protected requests
- Logout clears session and navigates to intro

```mermaid
sequenceDiagram
participant Page as "Onboarding/Verify Page"
participant Store as "Store"
participant AuthAPI as "auth.ts"
participant Backend as "Backend"
Page->>Store : Dispatch login(credentials)
Store->>AuthAPI : login(credentials)
AuthAPI->>Backend : POST /auth/login
Backend-->>AuthAPI : {access_token, user}
AuthAPI-->>Store : Result
Store->>Store : Persist session, set user
Store-->>Page : Notify subscribers
Page-->>Page : Navigate to home
```

**Diagram sources**
- [miniprogram/pages/verify/verify.ts](file://miniprogram/pages/verify/verify.ts)
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)
- [miniprogram/api/auth.ts](file://miniprogram/api/auth.ts)

**Section sources**
- [miniprogram/api/auth.ts](file://miniprogram/api/auth.ts)
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)

### Chat Data Flow
Chat state is managed with real-time-like updates:
- Messages are stored per conversation
- UI renders skeleton/loading states during fetch
- Streaming-like behavior is simulated via incremental updates

```mermaid
sequenceDiagram
participant ChatPage as "Chat Page"
participant Store as "Store"
participant ChatAPI as "chat.ts"
participant Backend as "Backend"
ChatPage->>Store : Dispatch loadConversation(id)
Store->>Store : Set loading=true
Store->>ChatAPI : getConversation(id)
ChatAPI->>Backend : GET /chat/{id}
Backend-->>ChatAPI : Messages stream (simulated)
ChatAPI-->>Store : Append/new messages
Store->>Store : Set loading=false
Store-->>ChatPage : Notify subscribers
ChatPage-->>ChatPage : Render messages
```

**Diagram sources**
- [miniprogram/pages/chat/chat.ts](file://miniprogram/pages/chat/chat.ts)
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)
- [miniprogram/api/chat.ts](file://miniprogram/api/chat.ts)

**Section sources**
- [miniprogram/pages/chat/chat.ts](file://miniprogram/pages/chat/chat.ts)
- [miniprogram/api/chat.ts](file://miniprogram/api/chat.ts)

### Matches Discovery
Matches page fetches and caches discovery data:
- Fetch paginated matches with cursor-based pagination
- Merge new items with existing list
- Persist matches for offline browsing

```mermaid
flowchart TD
Start(["Open Matches"]) --> LoadCached["Load cached matches"]
LoadCached --> Render["Render list with cached data"]
Render --> Fetch["Fetch next page"]
Fetch --> Success{"Success?"}
Success --> |Yes| Merge["Merge with existing list"]
Success --> |No| ShowError["Show error and retry"]
Merge --> Save["Persist to storage"]
Save --> End(["Ready"])
ShowError --> Fetch
```

**Diagram sources**
- [miniprogram/pages/matches/matches.ts](file://miniprogram/pages/matches/matches.ts)
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)
- [miniprogram/api/match.ts](file://miniprogram/api/match.ts)

**Section sources**
- [miniprogram/pages/matches/matches.ts](file://miniprogram/pages/matches/matches.ts)
- [miniprogram/api/match.ts](file://miniprogram/api/match.ts)

### UI Components and State Binding
Reusable components bind to store state:
- Chat bubble renders message content and sender info
- Match card displays candidate profile and action buttons
- Components remain presentational and rely on props/state from store

```mermaid
classDiagram
class ChatBubble {
+props : Message
+render()
}
class MatchCard {
+props : Candidate
+onTap()
+onLike()
}
class Store {
+subscribe(listener)
+getState()
}
ChatBubble --> Store : "reads state"
MatchCard --> Store : "reads state"
```

**Diagram sources**
- [miniprogram/components/chat-bubble/chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [miniprogram/components/match-card/match-card.ts](file://miniprogram/components/match-card/match-card.ts)
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)

**Section sources**
- [miniprogram/components/chat-bubble/chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [miniprogram/components/match-card/match-card.ts](file://miniprogram/components/match-card/match-card.ts)

### Tab Bar and Navigation State
The custom tab bar manages active route state:
- Reflects current page in store
- Updates UI state on tab switch
- Integrates with store-driven navigation

**Section sources**
- [miniprogram/custom-tab-bar/index.ts](file://miniprogram/custom-tab-bar/index.ts)
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)

## Dependency Analysis
The mini program exhibits low coupling and high cohesion:
- Pages depend on store subscriptions, not on each other
- Components depend on store and props, not on APIs directly
- API clients encapsulate HTTP concerns and retries
- Utilities provide shared cross-cutting concerns

```mermaid
graph LR
PChat["pages/chat/chat.ts"] --> S["store/store.ts"]
PMatches["pages/matches/matches.ts"] --> S
PProfile["pages/profile/profile.ts"] --> S
CBubble["components/chat-bubble/chat-bubble.ts"] --> S
MCard["components/match-card/match-card.ts"] --> S
S --> AClient["api/client.ts"]
S --> AAuth["api/auth.ts"]
S --> AChat["api/chat.ts"]
S --> AMatch["api/match.ts"]
S --> AUser["api/user.ts"]
Utils["utils/*"] --> S
Utils --> PChat
Utils --> PMatches
Utils --> CBubble
Utils --> MCard
```

**Diagram sources**
- [miniprogram/pages/chat/chat.ts](file://miniprogram/pages/chat/chat.ts)
- [miniprogram/pages/matches/matches.ts](file://miniprogram/pages/matches/matches.ts)
- [miniprogram/pages/profile/profile.ts](file://miniprogram/pages/profile/profile.ts)
- [miniprogram/components/chat-bubble/chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [miniprogram/components/match-card/match-card.ts](file://miniprogram/components/match-card/match-card.ts)
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)
- [miniprogram/api/auth.ts](file://miniprogram/api/auth.ts)
- [miniprogram/api/chat.ts](file://miniprogram/api/chat.ts)
- [miniprogram/api/match.ts](file://miniprogram/api/match.ts)
- [miniprogram/api/user.ts](file://miniprogram/api/user.ts)
- [miniprogram/utils/toast.ts](file://miniprogram/utils/toast.ts)

**Section sources**
- [miniprogram/store/store.ts](file://miniprogram/store/store.ts)
- [miniprogram/api/client.ts](file://miniprogram/api/client.ts)

## Performance Considerations
- Minimize re-renders by normalizing state and using selective subscriptions
- Use incremental updates for long lists (matches, chat history)
- Debounce user input and avoid excessive network calls
- Prefer memory cache with periodic refresh to reduce latency
- Lazy-load heavy components and defer non-critical work
- Optimize images and avoid layout thrashing in components
- Use platform-specific APIs judiciously (e.g., storage, networking) and batch operations

## Troubleshooting Guide
Common issues and remedies:
- Authentication failures: Clear stale tokens, show retry prompt, and guide user to re-authenticate
- Network timeouts: Implement exponential backoff, show offline mode indicator, and queue pending actions
- UI freezes: Split heavy computations off the main thread, limit list rendering, and use virtualization
- Storage corruption: Add checksums, fallback to defaults, and provide reset option
- Toast spam: Coalesce similar messages and deduplicate within short intervals

Diagnostic aids:
- Logging utility records structured events with timestamps and context
- Toast helper surfaces actionable messages to users
- Constants centralize feature flags and thresholds

**Section sources**
- [miniprogram/utils/logger.ts](file://miniprogram/utils/logger.ts)
- [miniprogram/utils/toast.ts](file://miniprogram/utils/toast.ts)
- [miniprogram/utils/constants.ts](file://miniprogram/utils/constants.ts)

## Conclusion
The WeChat Mini Program employs a clean, scalable state management pattern with a centralized store, normalized entities, and strict separation of concerns. The architecture supports efficient data flow, robust error handling, and responsive UI updates. By leveraging caching, optimistic updates, and platform-aware optimizations, the app remains performant and resilient in mobile environments.