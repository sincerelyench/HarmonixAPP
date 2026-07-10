# Pages and Routing

<cite>
**Referenced Files in This Document**
- [App.tsx](file://frontend/src/App.tsx)
- [main.tsx](file://frontend/src/main.tsx)
- [Chat.tsx](file://frontend/src/pages/Chat.tsx)
- [Decision.tsx](file://frontend/src/pages/Decision.tsx)
- [Discover.tsx](file://frontend/src/pages/Discover.tsx)
- [Intro.tsx](file://frontend/src/pages/Intro.tsx)
- [Matches.tsx](file://frontend/src/pages/Matches.tsx)
- [Onboarding.tsx](file://frontend/src/pages/Onboarding.tsx)
- [OnboardingReview.tsx](file://frontend/src/pages/OnboardingReview.tsx)
- [Profile.tsx](file://frontend/src/pages/Profile.tsx)
- [ReceivedInterests.tsx](file://frontend/src/pages/ReceivedInterests.tsx)
- [Verify.tsx](file://frontend/src/pages/Verify.tsx)
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)
- [HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)
- [chat.ts](file://frontend/src/api/chat.ts)
- [match.ts](file://frontend/src/api/match.ts)
- [user.ts](file://frontend/src/api/user.ts)
- [decision.ts](file://frontend/src/api/decision.ts)
- [auth.ts](file://frontend/src/api/auth.ts)
- [client.ts](file://frontend/src/api/client.ts)
- [store/app.ts](file://frontend/src/store/app.ts)
- [store/toast.ts](file://frontend/src/store/toast.ts)
- [package.json](file://frontend/package.json)
- [vite.config.ts](file://frontend/vite.config.ts)
- [tailwind.config.ts](file://frontend/tailwind.config.ts)
- [tsconfig.json](file://frontend/tsconfig.json)
- [index.html](file://frontend/index.html)
- [styles.css](file://frontend/src/styles.css)
</cite>

## Update Summary
**Changes Made**
- Updated routing configuration to reflect new page structure with Discover.tsx replacing Intro.tsx as main landing page
- Added comprehensive documentation for all page components including Chat, Decision, Discover, Onboarding, Profile and supporting pages
- Enhanced routing architecture documentation with new tab-based navigation system
- Expanded API integration documentation for streaming chat and companion services
- Updated dependency analysis to include new page-specific components and services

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
This document describes the page components and routing system for the frontend web application. It covers the React-based pages (Chat, Matches, Profile, Onboarding, Decision, Discover, and supporting interface pages), their routing configuration, navigation patterns, lifecycle management, data fetching strategies, and user interaction flows. It also documents the iOS routing implementation and how it aligns with the web pages.

## Project Structure
The frontend is a Vite-powered React application with TypeScript. Key areas:
- Pages: located under frontend/src/pages
- APIs: located under frontend/src/api
- Store: located under frontend/src/store
- App shell and routing: frontend/src/App.tsx and frontend/src/main.tsx
- iOS routing: ios/harmonix/harmonix/RootRouting.swift and related views
- Build and styling: vite.config.ts, tailwind.config.ts, tsconfig.json, index.html, styles.css

```mermaid
graph TB
subgraph "Web Frontend"
A["App Shell<br/>App.tsx"]
B["Routing Entry<br/>main.tsx"]
C["Pages<br/>pages/*.tsx"]
D["API Layer<br/>api/*.ts"]
E["Global Store<br/>store/*.ts"]
end
subgraph "iOS Frontend"
F["Root Routing<br/>RootRouting.swift"]
G["App Entry<br/>HarmonixApp.swift"]
H["Tab Shell<br/>MainTabShellView.swift"]
I["Page Views<br/>*.swift"]
end
A --> B
B --> C
C --> D
C --> E
G --> F
F --> H
H --> I
```

**Diagram sources**
- [App.tsx](file://frontend/src/App.tsx)
- [main.tsx](file://frontend/src/main.tsx)
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)
- [HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)

**Section sources**
- [App.tsx](file://frontend/src/App.tsx)
- [main.tsx](file://frontend/src/main.tsx)
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)
- [HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)

## Core Components
- App shell and routing entry define the top-level navigation and page composition.
- Pages encapsulate UI, lifecycle hooks, and data fetching for each route.
- API clients abstract network requests and integrate with backend services.
- Global store manages cross-page state and notifications.

Key implementation anchors:
- Web routing and page composition: [App.tsx](file://frontend/src/App.tsx), [main.tsx](file://frontend/src/main.tsx)
- iOS routing and tab shell: [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift), [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)
- API clients: [chat.ts](file://frontend/src/api/chat.ts), [match.ts](file://frontend/src/api/match.ts), [user.ts](file://frontend/src/api/user.ts), [decision.ts](file://frontend/src/api/decision.ts), [auth.ts](file://frontend/src/api/auth.ts), [client.ts](file://frontend/src/api/client.ts)
- Global store: [store/app.ts](file://frontend/src/store/app.ts), [store/toast.ts](file://frontend/src/store/toast.ts)

**Section sources**
- [App.tsx](file://frontend/src/App.tsx)
- [main.tsx](file://frontend/src/main.tsx)
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)
- [chat.ts](file://frontend/src/api/chat.ts)
- [match.ts](file://frontend/src/api/match.ts)
- [user.ts](file://frontend/src/api/user.ts)
- [decision.ts](file://frontend/src/api/decision.ts)
- [auth.ts](file://frontend/src/api/auth.ts)
- [client.ts](file://frontend/src/api/client.ts)
- [store/app.ts](file://frontend/src/store/app.ts)
- [store/toast.ts](file://frontend/src/store/toast.ts)

## Architecture Overview
The routing architecture combines a web-based SPA with an iOS native app. Both platforms expose similar logical pages but implement them via their respective frameworks.

```mermaid
graph TB
subgraph "Web SPA"
R1["main.tsx<br/>React Router entry"]
R2["App.tsx<br/>Routes and layout"]
P1["Chat.tsx"]
P2["Matches.tsx"]
P3["Profile.tsx"]
P4["Onboarding.tsx"]
P5["Decision.tsx"]
P6["Intro.tsx"]
P7["Discover.tsx"]
P8["OnboardingReview.tsx"]
P9["ReceivedInterests.tsx"]
P10["Verify.tsx"]
end
subgraph "iOS Native"
I1["RootRouting.swift<br/>Tab routes"]
I2["MainTabShellView.swift<br/>Tab bar"]
I3["UnifiedChatView.swift"]
I4["MatchesView.swift"]
I5["ProfileView.swift"]
I6["OnboardingView.swift"]
I7["DecisionView.swift"]
I8["IntroView.swift"]
I9["VoiceChatView.swift"]
end
R2 --> P1
R2 --> P2
R2 --> P3
R2 --> P4
R2 --> P5
R2 --> P6
R2 --> P7
R2 --> P8
R2 --> P9
R2 --> P10
I1 --> I2
I2 --> I3
I2 --> I4
I2 --> I5
I2 --> I6
I2 --> I7
I2 --> I8
I2 --> I9
```

**Diagram sources**
- [App.tsx](file://frontend/src/App.tsx)
- [main.tsx](file://frontend/src/main.tsx)
- [Chat.tsx](file://frontend/src/pages/Chat.tsx)
- [Matches.tsx](file://frontend/src/pages/Matches.tsx)
- [Profile.tsx](file://frontend/src/pages/Profile.tsx)
- [Onboarding.tsx](file://frontend/src/pages/Onboarding.tsx)
- [Decision.tsx](file://frontend/src/pages/Decision.tsx)
- [Intro.tsx](file://frontend/src/pages/Intro.tsx)
- [Discover.tsx](file://frontend/src/pages/Discover.tsx)
- [OnboardingReview.tsx](file://frontend/src/pages/OnboardingReview.tsx)
- [ReceivedInterests.tsx](file://frontend/src/pages/ReceivedInterests.tsx)
- [Verify.tsx](file://frontend/src/pages/Verify.tsx)
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)

## Detailed Component Analysis

### Chat Page
Purpose: Hosts real-time conversational AI interactions with streaming responses and optional voice mode.

Key behaviors:
- Streams AI responses and updates UI incrementally.
- Manages conversation history and message composition.
- Integrates with backend chat service via API client.
- Supports lifecycle cleanup to cancel in-flight requests and stop audio.

```mermaid
sequenceDiagram
participant U as "User"
participant P as "Chat.tsx"
participant API as "chat.ts"
participant S as "backend"
U->>P : "Compose message"
P->>API : "send(message)"
API->>S : "POST /chat"
S-->>API : "streamed chunks"
API-->>P : "onMessage(data)"
P->>P : "update UI with streamed text"
U->>P : "Stop/Cancel"
P->>API : "cancel()"
API->>S : "abort stream"
```

**Diagram sources**
- [Chat.tsx](file://frontend/src/pages/Chat.tsx)
- [chat.ts](file://frontend/src/api/chat.ts)

**Section sources**
- [Chat.tsx](file://frontend/src/pages/Chat.tsx)
- [chat.ts](file://frontend/src/api/chat.ts)

### Matches Page
Purpose: Displays potential companions and match cards with interactive actions.

Key behaviors:
- Fetches match suggestions from backend.
- Renders match cards with traits and action buttons.
- Handles user decisions per match (e.g., accept/reject).
- Integrates with decision engine via API.

```mermaid
sequenceDiagram
participant U as "User"
participant P as "Matches.tsx"
participant API as "match.ts"
participant S as "backend"
P->>API : "fetchMatches()"
API->>S : "GET /match"
S-->>API : "matches list"
API-->>P : "matches"
P->>P : "render match cards"
U->>P : "Tap action"
P->>API : "submitDecision(matchId, choice)"
API->>S : "POST /decision"
S-->>API : "result"
API-->>P : "success"
P->>P : "update UI and navigate"
```

**Diagram sources**
- [Matches.tsx](file://frontend/src/pages/Matches.tsx)
- [match.ts](file://frontend/src/api/match.ts)
- [decision.ts](file://frontend/src/api/decision.ts)

**Section sources**
- [Matches.tsx](file://frontend/src/pages/Matches.tsx)
- [match.ts](file://frontend/src/api/match.ts)
- [decision.ts](file://frontend/src/api/decision.ts)

### Profile Page
Purpose: Allows users to view and manage personal profile information.

Key behaviors:
- Loads user profile data from backend.
- Provides editing capabilities and persistence.
- Integrates with user API client.

```mermaid
flowchart TD
Start(["Open Profile"]) --> Load["Load user data"]
Load --> Edit{"Edit requested?"}
Edit --> |Yes| Save["Save profile changes"]
Save --> Confirm["Show success toast"]
Edit --> |No| View["View current profile"]
Confirm --> End(["Done"])
View --> End
```

**Diagram sources**
- [Profile.tsx](file://frontend/src/pages/Profile.tsx)
- [user.ts](file://frontend/src/api/user.ts)

**Section sources**
- [Profile.tsx](file://frontend/src/pages/Profile.tsx)
- [user.ts](file://frontend/src/api/user.ts)

### Onboarding and OnboardingReview Pages
Purpose: Guides new users through initial setup and review steps.

Key behaviors:
- Collects user preferences and traits during onboarding.
- Reviews selections before finalizing.
- Persists onboarding state and transitions to home.

```mermaid
sequenceDiagram
participant U as "User"
participant O as "Onboarding.tsx"
participant OR as "OnboardingReview.tsx"
participant A as "auth.ts"
participant S as "backend"
U->>O : "Complete onboarding form"
O->>A : "submitOnboarding(data)"
A->>S : "POST /auth/onboard"
S-->>A : "OK"
A-->>O : "success"
O->>OR : "Navigate to review"
U->>OR : "Confirm selections"
OR->>A : "finalizeOnboarding()"
A->>S : "POST /auth/onboard/finalize"
S-->>A : "OK"
A-->>OR : "success"
OR-->>U : "Redirect to home"
```

**Diagram sources**
- [Onboarding.tsx](file://frontend/src/pages/Onboarding.tsx)
- [OnboardingReview.tsx](file://frontend/src/pages/OnboardingReview.tsx)
- [auth.ts](file://frontend/src/api/auth.ts)

**Section sources**
- [Onboarding.tsx](file://frontend/src/pages/Onboarding.tsx)
- [OnboardingReview.tsx](file://frontend/src/pages/OnboardingReview.tsx)
- [auth.ts](file://frontend/src/api/auth.ts)

### Decision Page
Purpose: Presents decision-making scenarios and captures user choices.

Key behaviors:
- Loads decision prompts from backend.
- Accepts user choice and submits to decision engine.
- Navigates upon completion.

```mermaid
sequenceDiagram
participant U as "User"
participant P as "Decision.tsx"
participant API as "decision.ts"
participant S as "backend"
P->>API : "fetchDecision()"
API->>S : "GET /decision"
S-->>API : "prompt"
API-->>P : "prompt"
U->>P : "Select option"
P->>API : "submitDecision(choice)"
API->>S : "POST /decision"
S-->>API : "result"
API-->>P : "success"
P-->>U : "Navigate to next step"
```

**Diagram sources**
- [Decision.tsx](file://frontend/src/pages/Decision.tsx)
- [decision.ts](file://frontend/src/api/decision.ts)

**Section sources**
- [Decision.tsx](file://frontend/src/pages/Decision.tsx)
- [decision.ts](file://frontend/src/api/decision.ts)

### Discover Page
Purpose: Primary exploration interface featuring AI-powered conversation and discovery features.

Key behaviors:
- Displays personalized greeting based on time of day.
- Provides topic-based conversation starter suggestions.
- Integrates companion AI chat with session management.
- Supports fullscreen chat overlay with history navigation.

```mermaid
flowchart TD
Start(["Discover Page"]) --> Greeting["Display time-based greeting"]
Greeting --> Topics["Load daily topics"]
Topics --> Chat["Open chat overlay"]
Chat --> Session["Manage chat sessions"]
Session --> History["Browse conversation history"]
History --> Chat
```

**Diagram sources**
- [Discover.tsx](file://frontend/src/pages/Discover.tsx)

**Section sources**
- [Discover.tsx](file://frontend/src/pages/Discover.tsx)

### Additional Interface Pages
- Intro: Initial landing page for new users with onboarding introduction.
- ReceivedInterests: Shows received interests from others with verification options.
- Verify: Identity verification flow for authenticity documentation.

These pages follow similar patterns: load data via API clients, render UI, handle user interactions, and navigate accordingly.

**Section sources**
- [Intro.tsx](file://frontend/src/pages/Intro.tsx)
- [ReceivedInterests.tsx](file://frontend/src/pages/ReceivedInterests.tsx)
- [Verify.tsx](file://frontend/src/pages/Verify.tsx)

## Dependency Analysis
Routing and navigation dependencies:
- Web: App.tsx defines routes and layouts; main.tsx bootstraps the router and app shell.
- iOS: RootRouting.swift defines tab-based navigation; MainTabShellView.swift hosts the tab bar and page views.
- API clients: Each page interacts with dedicated API modules (chat.ts, match.ts, user.ts, decision.ts, auth.ts, client.ts).
- Store: Global stores manage app-wide state and toast notifications.

```mermaid
graph LR
M["main.tsx"] --> A["App.tsx"]
A --> P1["Chat.tsx"]
A --> P2["Matches.tsx"]
A --> P3["Profile.tsx"]
A --> P4["Onboarding.tsx"]
A --> P5["Decision.tsx"]
A --> P6["Intro.tsx"]
A --> P7["Discover.tsx"]
A --> P8["OnboardingReview.tsx"]
A --> P9["ReceivedInterests.tsx"]
A --> P10["Verify.tsx"]
P1 --> C["chat.ts"]
P2 --> Mt["match.ts"]
P3 --> U["user.ts"]
P4 --> Au["auth.ts"]
P5 --> D["decision.ts"]
C --> Cl["client.ts"]
Mt --> Cl
U --> Cl
Au --> Cl
D --> Cl
A --> St["store/app.ts"]
P1 --> StT["store/toast.ts"]
```

**Diagram sources**
- [main.tsx](file://frontend/src/main.tsx)
- [App.tsx](file://frontend/src/App.tsx)
- [Chat.tsx](file://frontend/src/pages/Chat.tsx)
- [Matches.tsx](file://frontend/src/pages/Matches.tsx)
- [Profile.tsx](file://frontend/src/pages/Profile.tsx)
- [Onboarding.tsx](file://frontend/src/pages/Onboarding.tsx)
- [Decision.tsx](file://frontend/src/pages/Decision.tsx)
- [Intro.tsx](file://frontend/src/pages/Intro.tsx)
- [Discover.tsx](file://frontend/src/pages/Discover.tsx)
- [OnboardingReview.tsx](file://frontend/src/pages/OnboardingReview.tsx)
- [ReceivedInterests.tsx](file://frontend/src/pages/ReceivedInterests.tsx)
- [Verify.tsx](file://frontend/src/pages/Verify.tsx)
- [chat.ts](file://frontend/src/api/chat.ts)
- [match.ts](file://frontend/src/api/match.ts)
- [user.ts](file://frontend/src/api/user.ts)
- [auth.ts](file://frontend/src/api/auth.ts)
- [decision.ts](file://frontend/src/api/decision.ts)
- [client.ts](file://frontend/src/api/client.ts)
- [store/app.ts](file://frontend/src/store/app.ts)
- [store/toast.ts](file://frontend/src/store/toast.ts)

**Section sources**
- [main.tsx](file://frontend/src/main.tsx)
- [App.tsx](file://frontend/src/App.tsx)
- [chat.ts](file://frontend/src/api/chat.ts)
- [match.ts](file://frontend/src/api/match.ts)
- [user.ts](file://frontend/src/api/user.ts)
- [auth.ts](file://frontend/src/api/auth.ts)
- [decision.ts](file://frontend/src/api/decision.ts)
- [client.ts](file://frontend/src/api/client.ts)
- [store/app.ts](file://frontend/src/store/app.ts)
- [store/toast.ts](file://frontend/src/store/toast.ts)

## Performance Considerations
- Streaming responses: Prefer incremental rendering for long-running operations to improve perceived performance.
- Request cancellation: Ensure in-flight requests are canceled on unmount to avoid memory leaks and wasted bandwidth.
- Debounced inputs: For real-time features, debounce user inputs to reduce API churn.
- Lazy loading: Consider lazy-loading heavy pages to reduce initial bundle size.
- Caching: Implement caching for static or infrequently changing data to minimize network calls.

## Troubleshooting Guide
Common issues and resolutions:
- Navigation not working:
  - Verify routes are defined in the app shell and that the router is initialized in the entry file.
  - Check for typos in route paths and ensure page components are exported correctly.
- API failures:
  - Inspect API client error handling and ensure proper error propagation to UI.
  - Confirm backend endpoints are reachable and return expected responses.
- Lifecycle cleanup:
  - Ensure pages cancel ongoing streams or requests on unmount to prevent leaks.
- Toast notifications:
  - Verify global toast store is wired up and used consistently for feedback.

**Section sources**
- [App.tsx](file://frontend/src/App.tsx)
- [main.tsx](file://frontend/src/main.tsx)
- [store/toast.ts](file://frontend/src/store/toast.ts)

## Conclusion
The pages and routing system integrates a React SPA with an iOS native counterpart, exposing consistent logical pages across platforms. Each page follows a pattern of loading data via API clients, rendering UI, handling user interactions, and navigating accordingly. The architecture supports streaming responses, lifecycle cleanup, and centralized state management for a cohesive user experience.