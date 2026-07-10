# Pages and Components

<cite>
**Referenced Files in This Document**
- [app.json](file://miniprogram/app.json)
- [app.ts](file://miniprogram/app.ts)
- [store.ts](file://miniprogram/store/store.ts)
- [chat.json](file://miniprogram/pages/chat/chat.json)
- [chat.ts](file://miniprogram/pages/chat/chat.ts)
- [matches.json](file://miniprogram/pages/matches/matches.json)
- [matches.ts](file://miniprogram/pages/matches/matches.ts)
- [avatar-placeholder.json](file://miniprogram/components/avatar-placeholder/avatar-placeholder.json)
- [avatar-placeholder.ts](file://miniprogram/components/avatar-placeholder/avatar-placeholder.ts)
- [chat-bubble.json](file://miniprogram/components/chat-bubble/chat-bubble.json)
- [chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [match-card.json](file://miniprogram/components/match-card/match-card.json)
- [match-card.ts](file://miniprogram/components/match-card/match-card.ts)
- [skeleton-block.json](file://miniprogram/components/skeleton-block/skeleton-block.json)
- [skeleton-block.ts](file://miniprogram/components/skeleton-block/skeleton-block.ts)
- [streaming-text.json](file://miniprogram/components/streaming-text/streaming-text.json)
- [streaming-text.ts](file://miniprogram/components/streaming-text/streaming-text.ts)
- [trait-badge.json](file://miniprogram/components/trait-badge/trait-badge.json)
- [trait-badge.ts](file://miniprogram/components/trait-badge/trait-badge.ts)
- [trait-progress-bar.json](file://miniprogram/components/trait-progress-bar/trait-progress-bar.json)
- [trait-progress-bar.ts](file://miniprogram/components/trait-progress-bar/trait-progress-bar.ts)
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
This document describes the mini program’s page structure and component library. It explains each page’s functionality, navigation flow, and data binding patterns; documents the component architecture and reusable UI components with their properties; and covers page lifecycle management, event handling, and state management via a centralized store. It also outlines component composition patterns and inter-page communication mechanisms.

## Project Structure
The mini program is organized into:
- Application bootstrap and global state: app.ts, app.json, store/store.ts
- Pages: pages/chat, pages/matches, and others under pages/
- Reusable components: components/* (e.g., avatar-placeholder, chat-bubble, match-card, skeleton-block, streaming-text, trait-badge, trait-progress-bar)
- Tab bar and global component registration are configured in app.json

```mermaid
graph TB
subgraph "App Layer"
APP_TS["app.ts"]
APP_JSON["app.json"]
STORE_TS["store/store.ts"]
end
subgraph "Pages"
PAGE_CHAT["pages/chat/*"]
PAGE_MATCHES["pages/matches/*"]
end
subgraph "Components"
CMP_AV["components/avatar-placeholder/*"]
CMP_CB["components/chat-bubble/*"]
CMP_MC["components/match-card/*"]
CMP_SK["components/skeleton-block/*"]
CMP_ST["components/streaming-text/*"]
CMP_TB["components/trait-badge/*"]
CMP_TPB["components/trait-progress-bar/*"]
end
APP_JSON --> PAGE_CHAT
APP_JSON --> PAGE_MATCHES
APP_JSON --> CMP_AV
APP_JSON --> CMP_CB
APP_JSON --> CMP_MC
APP_JSON --> CMP_SK
APP_JSON --> CMP_ST
APP_JSON --> CMP_TB
APP_JSON --> CMP_TPB
APP_TS --> STORE_TS
PAGE_CHAT --> STORE_TS
PAGE_MATCHES --> STORE_TS
PAGE_CHAT --> CMP_AV
PAGE_CHAT --> CMP_CB
PAGE_CHAT --> CMP_ST
PAGE_MATCHES --> CMP_MC
PAGE_MATCHES --> CMP_SK
PAGE_MATCHES --> CMP_AV
```

**Diagram sources**
- [app.json:1-56](file://miniprogram/app.json#L1-L56)
- [app.ts:1-75](file://miniprogram/app.ts#L1-L75)
- [store.ts:1-103](file://miniprogram/store/store.ts#L1-L103)
- [chat.json:1-9](file://miniprogram/pages/chat/chat.json#L1-L9)
- [chat.ts:1-260](file://miniprogram/pages/chat/chat.ts#L1-L260)
- [matches.json:1-10](file://miniprogram/pages/matches/matches.json#L1-L10)
- [matches.ts:1-334](file://miniprogram/pages/matches/matches.ts#L1-L334)
- [avatar-placeholder.json](file://miniprogram/components/avatar-placeholder/avatar-placeholder.json)
- [chat-bubble.json](file://miniprogram/components/chat-bubble/chat-bubble.json)
- [match-card.json](file://miniprogram/components/match-card/match-card.json)
- [skeleton-block.json](file://miniprogram/components/skeleton-block/skeleton-block.json)
- [streaming-text.json](file://miniprogram/components/streaming-text/streaming-text.json)
- [trait-badge.json](file://miniprogram/components/trait-badge/trait-badge.json)
- [trait-progress-bar.json](file://miniprogram/components/trait-progress-bar/trait-progress-bar.json)

**Section sources**
- [app.json:1-56](file://miniprogram/app.json#L1-L56)
- [app.ts:1-75](file://miniprogram/app.ts#L1-L75)
- [store.ts:1-103](file://miniprogram/store/store.ts#L1-L103)

## Core Components
This section summarizes the global store and the reusable component library.

- Global store (typed, persisted):
  - Purpose: Session-wide state shared across pages, backed by wx.Storage and synchronized into app.globalData.
  - Keys: currentUserId, token, selectedMatchId, hasHeartbeat.
  - Persistence: load/save to storage; reset/clear helpers.
  - Interactions: pages read/write via store.get/set; app.ts initializes login and signals readiness.

- Reusable components:
  - avatar-placeholder: placeholder avatar visuals
  - chat-bubble: message bubble rendering
  - match-card: swipeable match card with actions
  - skeleton-block: skeleton placeholders for loading
  - streaming-text: incremental text streaming UI
  - trait-badge: label-like badges for traits
  - trait-progress-bar: progress-style indicators for traits

These components are globally registered in app.json and used by pages via usingComponents.

**Section sources**
- [store.ts:1-103](file://miniprogram/store/store.ts#L1-L103)
- [app.json:45-51](file://miniprogram/app.json#L45-L51)

## Architecture Overview
High-level runtime flow:
- App initialization triggers auto-login, sets globalData, and unblocks queued API calls.
- Pages bind to store state and react to lifecycle events.
- Components encapsulate UI and expose minimal properties/behaviors via templates and TypeScript.

```mermaid
sequenceDiagram
participant App as "App (app.ts)"
participant Store as "Store (store.ts)"
participant Page as "Page (chat.ts/matches.ts)"
participant Comp as "Components"
App->>App : onLaunch()
App->>Store : reset()
App->>App : _doLogin()
App->>Store : set("currentUserId","token")
App-->>Page : waitForLogin() resolves
Page->>Store : get("currentUserId"/"selectedMatchId")
Page->>Page : setData(...) binds to template
Page->>Comp : render via usingComponents
Page->>Store : set("selectedMatchId") on selection
```

**Diagram sources**
- [app.ts:9-75](file://miniprogram/app.ts#L9-L75)
- [store.ts:43-100](file://miniprogram/store/store.ts#L43-L100)
- [chat.ts:60-140](file://miniprogram/pages/chat/chat.ts#L60-L140)
- [matches.ts:21-118](file://miniprogram/pages/matches/matches.ts#L21-L118)

## Detailed Component Analysis

### Pages Overview
- Navigation and tabs:
  - app.json defines pages and a custom tab bar with four tabs: AI, 合拍, 心动, 我的.
  - Pages are navigable via switchTab/navigateTo routes from within pages.

- Data binding patterns:
  - Pages define initial data in Page({ data }), then update via setData during lifecycle and events.
  - Templates reference bound keys directly; components receive props via attributes.

- Lifecycle management:
  - onLoad: initialize state from store and local storage.
  - onShow: refresh dependent data (e.g., conversations, matches).
  - onUnload: clear timers to prevent leaks.
  - Pull-to-refresh supported in matches.

- Event handling:
  - Touch/input handlers update draft text, send messages, toggle streaming, and navigate.
  - Custom events from components bubble up for actions like confirm/like/pass/heartbeat.

- State management:
  - Centralized via store.get/set and persisted to storage.
  - Pages coordinate selections (e.g., selectedMatchId) and propagate to other pages.

**Section sources**
- [app.json:2-44](file://miniprogram/app.json#L2-L44)
- [chat.ts:60-260](file://miniprogram/pages/chat/chat.ts#L60-L260)
- [matches.ts:21-334](file://miniprogram/pages/matches/matches.ts#L21-L334)
- [store.ts:43-100](file://miniprogram/store/store.ts#L43-L100)

### Chat Page
- Functionality:
  - Displays conversation history per selected match.
  - Supports sending messages and simulating AI replies.
  - Provides quick “coach” suggestions and optional streaming AI prompts.

- Data binding:
  - Bound keys include userId, matchId, draft, messages, conversations, loading flags, streaming toggles, and scroll targets.

- Lifecycle:
  - onLoad loads messages from storage and conversations from backend.
  - onShow ensures tab bar is initialized and refreshes conversations.

- Events:
  - Draft input, send button, chip taps, empty-state CTA navigation, streaming toggle and prompt input.
  - Uses selectComponent to drive streaming-text component.

- Storage and persistence:
  - Messages stored per-user-per-match in wx.Storage.

```mermaid
sequenceDiagram
participant P as "Chat Page (chat.ts)"
participant S as "Store (store.ts)"
participant API as "API (chat.ts)"
participant ST as "Streaming Text Component"
P->>S : get("currentUserId","selectedMatchId")
P->>P : onLoad -> loadMessages(), _loadConversations()
P->>API : getMatches()
API-->>P : matches
P->>P : setData({conversations,messages})
P->>ST : selectComponent("#streamingText").reset()
P->>API : streamChat(matchId,prompt,tokenCb)
API-->>P : token callbacks
P->>ST : appendToken(token)
P->>P : saveMessages() on success
```

**Diagram sources**
- [chat.ts:60-260](file://miniprogram/pages/chat/chat.ts#L60-L260)
- [store.ts:43-100](file://miniprogram/store/store.ts#L43-L100)

**Section sources**
- [chat.json:1-9](file://miniprogram/pages/chat/chat.json#L1-L9)
- [chat.ts:1-260](file://miniprogram/pages/chat/chat.ts#L1-L260)

### Matches Page
- Functionality:
  - Lists potential matches and received interests.
  - Supports confirming interest, swiping-like actions, reordering, and sending heartbeat.
  - Provides a feedback sheet for match outcomes.

- Data binding:
  - Tabs: candidates/received.
  - Lists: matches, orderedMatches, priorityOrder.
  - Loading flags and computed counts.

- Lifecycle:
  - onLoad starts loading; onShow reinitializes tab and refreshes.
  - Pull-down refresh triggers reload.
  - Timer cleanup on unload.

- Events:
  - Confirm/like/pass/select/heartbeat actions.
  - Reorder via move-up/down.
  - Feedback sheet open/close/submit.

- Polling and retries:
  - When backend is computing, shows a transient “computing” state and retries with exponential-like delay.

```mermaid
flowchart TD
Start(["onLoad"]) --> Load["Call getMatches()"]
Load --> Resp{"Has matches?"}
Resp --> |No & retries left| ShowComputing["Set computingMatches=true<br/>Schedule retry"]
ShowComputing --> Wait["Wait _RETRY_DELAY_MS"]
Wait --> Load
Resp --> |Yes or retries exhausted| SetData["setData({matches,ordered,loading:false})"]
SetData --> Badge["Update tab bar badge"]
Badge --> End(["Ready"])
```

**Diagram sources**
- [matches.ts:79-127](file://miniprogram/pages/matches/matches.ts#L79-L127)

**Section sources**
- [matches.json:1-10](file://miniprogram/pages/matches/matches.json#L1-L10)
- [matches.ts:1-334](file://miniprogram/pages/matches/matches.ts#L1-L334)

### Component Library

#### avatar-placeholder
- Purpose: Placeholder avatar visuals.
- Registration: Globally registered in app.json.
- Usage: Rendered by pages where avatars are not yet available.

**Section sources**
- [avatar-placeholder.json](file://miniprogram/components/avatar-placeholder/avatar-placeholder.json)
- [avatar-placeholder.ts](file://miniprogram/components/avatar-placeholder/avatar-placeholder.ts)
- [app.json:45-51](file://miniprogram/app.json#L45-L51)

#### chat-bubble
- Purpose: Renders user and assistant messages.
- Registration: Used by chat page.

**Section sources**
- [chat-bubble.json](file://miniprogram/components/chat-bubble/chat-bubble.json)
- [chat-bubble.ts](file://miniprogram/components/chat-bubble/chat-bubble.ts)
- [chat.json:3-7](file://miniprogram/pages/chat/chat.json#L3-L7)

#### match-card
- Purpose: Swipeable match card with actions (confirm, like, pass, heartbeat).
- Registration: Used by matches page.

**Section sources**
- [match-card.json](file://miniprogram/components/match-card/match-card.json)
- [match-card.ts](file://miniprogram/components/match-card/match-card.ts)
- [matches.json:4-8](file://miniprogram/pages/matches/matches.json#L4-L8)

#### skeleton-block
- Purpose: Skeleton placeholders for loading states.
- Registration: Used by matches page.

**Section sources**
- [skeleton-block.json](file://miniprogram/components/skeleton-block/skeleton-block.json)
- [skeleton-block.ts](file://miniprogram/components/skeleton-block/skeleton-block.ts)
- [matches.json:6-7](file://miniprogram/pages/matches/matches.json#L6-L7)

#### streaming-text
- Purpose: Incremental text streaming UI for AI suggestions.
- Registration: Used by chat page.

**Section sources**
- [streaming-text.json](file://miniprogram/components/streaming-text/streaming-text.json)
- [streaming-text.ts](file://miniprogram/components/streaming-text/streaming-text.ts)
- [chat.json:6-7](file://miniprogram/pages/chat/chat.json#L6-L7)

#### trait-badge
- Purpose: Labels/badges representing traits.
- Registration: Globally registered in app.json.

**Section sources**
- [trait-badge.json](file://miniprogram/components/trait-badge/trait-badge.json)
- [trait-badge.ts](file://miniprogram/components/trait-badge/trait-badge.ts)
- [app.json:47-47](file://miniprogram/app.json#L47-L47)

#### trait-progress-bar
- Purpose: Progress-style indicators for traits.
- Registration: Globally registered in app.json.

**Section sources**
- [trait-progress-bar.json](file://miniprogram/components/trait-progress-bar/trait-progress-bar.json)
- [trait-progress-bar.ts](file://miniprogram/components/trait-progress-bar/trait-progress-bar.ts)
- [app.json:48-48](file://miniprogram/app.json#L48-L48)

## Dependency Analysis
- Pages depend on:
  - store.ts for global state and persistence
  - app.ts for login orchestration and waitForLogin
  - API modules (referenced in pages) for data fetching
  - Components for UI rendering

- Components are decoupled from pages; they receive data via attributes and emit custom events upward.

```mermaid
graph LR
APP["app.ts"] --> STORE["store.ts"]
PAGE_CHAT["pages/chat/chat.ts"] --> STORE
PAGE_MATCHES["pages/matches/matches.ts"] --> STORE
PAGE_CHAT --> CMP_AV["avatar-placeholder"]
PAGE_CHAT --> CMP_CB["chat-bubble"]
PAGE_CHAT --> CMP_ST["streaming-text"]
PAGE_MATCHES --> CMP_MC["match-card"]
PAGE_MATCHES --> CMP_SK["skeleton-block"]
PAGE_MATCHES --> CMP_AV
```

**Diagram sources**
- [app.ts:1-75](file://miniprogram/app.ts#L1-L75)
- [store.ts:1-103](file://miniprogram/store/store.ts#L1-L103)
- [chat.ts:1-260](file://miniprogram/pages/chat/chat.ts#L1-L260)
- [matches.ts:1-334](file://miniprogram/pages/matches/matches.ts#L1-L334)
- [app.json:45-51](file://miniprogram/app.json#L45-L51)

**Section sources**
- [app.json:1-56](file://miniprogram/app.json#L1-L56)
- [store.ts:1-103](file://miniprogram/store/store.ts#L1-L103)
- [chat.ts:1-260](file://miniprogram/pages/chat/chat.ts#L1-L260)
- [matches.ts:1-334](file://miniprogram/pages/matches/matches.ts#L1-L334)

## Performance Considerations
- Minimize setData churn: batch updates when possible to reduce re-renders.
- Debounce/poll judiciously: matches page retries with bounded attempts and delays to avoid excessive network load.
- Persist frequently: use store and wx.Storage to avoid recomputation across foreground/background transitions.
- Lazy loading: enable lazy code loading for components as configured.

## Troubleshooting Guide
- Login not completing:
  - Ensure app.waitForLogin() is awaited before making authenticated requests.
  - Check console logs for wx.login failures and error propagation.

- Unauthenticated state:
  - Pages gracefully handle missing token; verify store token is set after login.

- Chat messages not persisting:
  - Confirm storage keys follow the pattern per-user-per-match and that save/load functions are invoked.

- Matches polling:
  - If computing state persists, verify retry counters and delays; check network errors and backend status.

- Streaming text not updating:
  - Ensure selectComponent("#streamingText") resolves and appendToken/reset are called in order.

**Section sources**
- [app.ts:63-70](file://miniprogram/app.ts#L63-L70)
- [chat.ts:43-58](file://miniprogram/pages/chat/chat.ts#L43-L58)
- [matches.ts:101-127](file://miniprogram/pages/matches/matches.ts#L101-L127)
- [store.ts:35-41](file://miniprogram/store/store.ts#L35-L41)

## Conclusion
The mini program employs a clean separation of concerns: a centralized store manages global state, pages orchestrate UI and interactions, and reusable components encapsulate presentation logic. The tabbed navigation and component-driven architecture enable scalable UI development. Following the documented patterns for lifecycle, events, and state management ensures predictable behavior and maintainability.