# State Management

<cite>
**Referenced Files in This Document**
- [app.ts](file://frontend/src/store/app.ts)
- [toast.ts](file://frontend/src/store/toast.ts)
- [ToastHost.tsx](file://frontend/src/components/ToastHost.tsx)
- [App.tsx](file://frontend/src/App.tsx)
- [main.tsx](file://frontend/src/main.tsx)
- [Chat.tsx](file://frontend/src/pages/Chat.tsx)
- [Matches.tsx](file://frontend/src/pages/Matches.tsx)
- [Onboarding.tsx](file://frontend/src/pages/Onboarding.tsx)
- [Decision.tsx](file://frontend/src/pages/Decision.tsx)
- [Profile.tsx](file://frontend/src/pages/Profile.tsx)
- [Verify.tsx](file://frontend/src/pages/Verify.tsx)
- [Intro.tsx](file://frontend/src/pages/Intro.tsx)
- [ReceivedInterests.tsx](file://frontend/src/pages/ReceivedInterests.tsx)
- [match.ts](file://frontend/src/api/match.ts)
- [chat.ts](file://frontend/src/api/chat.ts)
- [user.ts](file://frontend/src/api/user.ts)
- [decision.ts](file://frontend/src/api/decision.ts)
- [client.ts](file://frontend/src/api/client.ts)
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
This document explains the state management architecture of the React frontend, focusing on React hooks, custom stores, and the toast notification system. It describes the application state structure, store patterns, data flow, side effects handling, and persistence strategies. It also provides examples of consuming and modifying state across components.

## Project Structure
The React frontend organizes state management under a dedicated store module and exposes providers via the application entry. The primary stores are:
- Application-wide state: managed in a custom store module
- Toast notifications: managed in a separate store module and rendered by a host component

The application bootstraps providers in the main entry and wraps page components with the store providers. Pages consume state via React hooks and dispatch actions to update store state.

```mermaid
graph TB
subgraph "Application Entry"
MAIN["main.tsx"]
APP["App.tsx"]
end
subgraph "State Stores"
STORE_APP["store/app.ts"]
STORE_TOAST["store/toast.ts"]
end
subgraph "UI Layer"
PAGES["Pages (Chat.tsx, Matches.tsx, Onboarding.tsx, Decision.tsx, Profile.tsx, Verify.tsx, Intro.tsx, ReceivedInterests.tsx)"]
TOAST_HOST["components/ToastHost.tsx"]
end
subgraph "API Layer"
API_CLIENT["api/client.ts"]
API_MATCH["api/match.ts"]
API_CHAT["api/chat.ts"]
API_USER["api/user.ts"]
API_DECISION["api/decision.ts"]
end
MAIN --> APP
APP --> STORE_APP
APP --> STORE_TOAST
STORE_APP --> PAGES
STORE_TOAST --> TOAST_HOST
PAGES --> API_CLIENT
API_CLIENT --> API_MATCH
API_CLIENT --> API_CHAT
API_CLIENT --> API_USER
API_CLIENT --> API_DECISION
```

**Diagram sources**
- [main.tsx](file://frontend/src/main.tsx)
- [App.tsx](file://frontend/src/App.tsx)
- [app.ts](file://frontend/src/store/app.ts)
- [toast.ts](file://frontend/src/store/toast.ts)
- [ToastHost.tsx](file://frontend/src/components/ToastHost.tsx)
- [Chat.tsx](file://frontend/src/pages/Chat.tsx)
- [Matches.tsx](file://frontend/src/pages/Matches.tsx)
- [Onboarding.tsx](file://frontend/src/pages/Onboarding.tsx)
- [Decision.tsx](file://frontend/src/pages/Decision.tsx)
- [Profile.tsx](file://frontend/src/pages/Profile.tsx)
- [Verify.tsx](file://frontend/src/pages/Verify.tsx)
- [Intro.tsx](file://frontend/src/pages/Intro.tsx)
- [ReceivedInterests.tsx](file://frontend/src/pages/ReceivedInterests.tsx)
- [client.ts](file://frontend/src/api/client.ts)
- [match.ts](file://frontend/src/api/match.ts)
- [chat.ts](file://frontend/src/api/chat.ts)
- [user.ts](file://frontend/src/api/user.ts)
- [decision.ts](file://frontend/src/api/decision.ts)

**Section sources**
- [main.tsx](file://frontend/src/main.tsx)
- [App.tsx](file://frontend/src/App.tsx)

## Core Components
- Application Store (app.ts): Defines the shape of global application state, action creators, and reducers. Exposes a React hook for consuming state and dispatching actions.
- Toast Store (toast.ts): Manages toast notifications with actions to enqueue, dequeue, and dismiss messages. Provides a React hook for consumers.
- Toast Host (ToastHost.tsx): Renders queued toasts and handles dismissal transitions.
- API Client (client.ts): Centralizes HTTP requests and integrates with the store for optimistic updates and error handling.
- Pages: React functional components that use hooks to read/write state and trigger side effects via API calls.

Key patterns:
- Custom hooks encapsulate state logic and expose typed selectors and dispatchers.
- Actions are pure functions that compute new state based on previous state and payload.
- Side effects (API calls) are triggered from components and update state via actions.
- Toast notifications are enqueued via the toast store and rendered by the host component.

**Section sources**
- [app.ts](file://frontend/src/store/app.ts)
- [toast.ts](file://frontend/src/store/toast.ts)
- [ToastHost.tsx](file://frontend/src/components/ToastHost.tsx)
- [client.ts](file://frontend/src/api/client.ts)

## Architecture Overview
The state management architecture follows a unidirectional data flow:
1. Components call action dispatchers exposed by custom hooks.
2. Action handlers compute new state and return it.
3. React re-renders affected components with updated state.
4. Side effects (e.g., API calls) are initiated from components and commit state updates upon completion.
5. Toast notifications are enqueued via the toast store and displayed by the host component.

```mermaid
sequenceDiagram
participant Page as "Page Component"
participant Store as "Custom Store Hook"
participant Actions as "Action Handlers"
participant API as "API Client"
participant Toast as "Toast Store"
Page->>Store : "dispatch(action(payload))"
Store->>Actions : "compute(newState)"
Actions-->>Store : "newState"
Store-->>Page : "updated state"
Page->>API : "perform side effect"
API-->>Page : "result/error"
Page->>Store : "dispatch(updateAction(result))"
Page->>Toast : "enqueue({message, type})"
Toast-->>Page : "toast visible"
```

**Diagram sources**
- [app.ts](file://frontend/src/store/app.ts)
- [toast.ts](file://frontend/src/store/toast.ts)
- [client.ts](file://frontend/src/api/client.ts)

## Detailed Component Analysis

### Application Store (Global App State)
The application store defines:
- State shape: a single object containing normalized application data and UI flags.
- Action creators: functions that describe state mutations.
- Reducer: pure function computing next state from current state and action.
- Custom hook: exposes state and dispatch function to components.

Patterns:
- Immutable updates: new state objects replace old ones.
- Selectors: derived state computed from base state.
- Dispatch pattern: components pass action payloads to the dispatcher.

Common state keys:
- Authentication and user profile
- Active conversation/session identifiers
- UI flags (loading, error, modal visibility)
- Feature flags and preferences

Side effects:
- API calls are initiated from components and committed via actions.
- Errors are dispatched to update error state and trigger toast notifications.

Persistence:
- Session storage for short-lived flags.
- Local storage for persisted preferences and tokens.

Examples of usage:
- Reading state: const { user, ui } = useAppSelector(state => ({ user: state.user, ui: state.ui }))
- Dispatching actions: useAppDispatch()(setLoading(true))

**Section sources**
- [app.ts](file://frontend/src/store/app.ts)

### Toast Notification System
The toast store manages:
- A queue of toasts with unique identifiers and metadata (message, severity, duration).
- Actions to enqueue, dequeue, and dismiss toasts.
- A React hook exposing enqueue/dequeue functions and current queue.

Rendering:
- ToastHost renders the queue and handles dismissal animations.
- Toasts are dismissed after a timeout or by user interaction.

Usage patterns:
- Enqueue a success message after a successful API call.
- Enqueue an error toast when an API call fails.
- Dismiss toasts programmatically when navigating away.

**Section sources**
- [toast.ts](file://frontend/src/store/toast.ts)
- [ToastHost.tsx](file://frontend/src/components/ToastHost.tsx)

### API Integration and Side Effects
The API client centralizes HTTP requests and integrates with the store:
- Wraps requests with loading flags and error handling.
- Commits optimistic updates and rollbacks on failure.
- Dispatches toast notifications for user feedback.

Typical flows:
- Fetch data -> set loading -> dispatch success -> set idle
- On error -> dispatch error -> enqueue toast -> set idle

**Section sources**
- [client.ts](file://frontend/src/api/client.ts)
- [match.ts](file://frontend/src/api/match.ts)
- [chat.ts](file://frontend/src/api/chat.ts)
- [user.ts](file://frontend/src/api/user.ts)
- [decision.ts](file://frontend/src/api/decision.ts)

### State Consumption and Modification Across Components
- Chat page: consumes conversation state, dispatches typing/loading flags, enqueues toasts for errors.
- Matches page: reads match suggestions, dispatches selection actions, triggers match API calls.
- Onboarding page: updates onboarding progress state, persists preferences.
- Decision page: reads decision context, dispatches choices, handles async outcomes.
- Profile page: updates user profile fields, commits via API, shows success toast.
- Verify page: triggers verification steps, updates verification state.
- Intro and ReceivedInterests pages: manage onboarding and discovery UI flags.

Patterns:
- Each page composes multiple selectors and dispatchers from the app store.
- Side effects are isolated in API modules and coordinated via store actions.
- Toasts are used consistently for user feedback across asynchronous operations.

**Section sources**
- [Chat.tsx](file://frontend/src/pages/Chat.tsx)
- [Matches.tsx](file://frontend/src/pages/Matches.tsx)
- [Onboarding.tsx](file://frontend/src/pages/Onboarding.tsx)
- [Decision.tsx](file://frontend/src/pages/Decision.tsx)
- [Profile.tsx](file://frontend/src/pages/Profile.tsx)
- [Verify.tsx](file://frontend/src/pages/Verify.tsx)
- [Intro.tsx](file://frontend/src/pages/Intro.tsx)
- [ReceivedInterests.tsx](file://frontend/src/pages/ReceivedInterests.tsx)

## Dependency Analysis
The store modules depend on React hooks and are consumed by pages. The API client depends on the store for state updates and on toast store for user feedback. The toast host depends on the toast store for rendering.

```mermaid
graph LR
APP_TS["store/app.ts"] --> PAGES_ALL["All Pages"]
TOAST_TS["store/toast.ts"] --> TOAST_HOST["components/ToastHost.tsx"]
CLIENT_TS["api/client.ts"] --> APP_TS
CLIENT_TS --> TOAST_TS
PAGES_ALL --> CLIENT_TS
```

**Diagram sources**
- [app.ts](file://frontend/src/store/app.ts)
- [toast.ts](file://frontend/src/store/toast.ts)
- [ToastHost.tsx](file://frontend/src/components/ToastHost.tsx)
- [client.ts](file://frontend/src/api/client.ts)

**Section sources**
- [app.ts](file://frontend/src/store/app.ts)
- [toast.ts](file://frontend/src/store/toast.ts)
- [client.ts](file://frontend/src/api/client.ts)

## Performance Considerations
- Keep state flat and normalized to minimize re-renders.
- Use selector-based hooks to subscribe to only the needed slices of state.
- Debounce or throttle frequent updates (e.g., typing indicators).
- Persist only essential data to reduce cold-start latency.
- Batch related updates to avoid intermediate renders.
- Memoize derived values and callbacks passed to child components.

## Troubleshooting Guide
Common issues and resolutions:
- State not updating after API calls:
  - Ensure actions are dispatched with correct payloads.
  - Verify reducer logic computes new state immutably.
- Toasts not appearing:
  - Confirm enqueue action is called and queue is rendered by ToastHost.
  - Check toast store subscription in the host component.
- Infinite re-renders:
  - Avoid inline object/array creation in selectors.
  - Use memoized selectors and stable callback references.
- Asynchronous errors:
  - Dispatch error actions and enqueue user-friendly toasts.
  - Reset loading flags after success or failure.

**Section sources**
- [toast.ts](file://frontend/src/store/toast.ts)
- [ToastHost.tsx](file://frontend/src/components/ToastHost.tsx)
- [client.ts](file://frontend/src/api/client.ts)

## Conclusion
The React frontend employs a clean, predictable state management architecture centered on custom hooks and custom stores. Global application state and toast notifications are decoupled from UI components, enabling maintainable and testable code. Side effects are isolated in API modules and integrated via actions, while toast notifications provide immediate user feedback. Persistence strategies focus on lightweight, user-centric data to improve performance and reliability.