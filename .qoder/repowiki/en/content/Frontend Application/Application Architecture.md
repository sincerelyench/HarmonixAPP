# Application Architecture

<cite>
**Referenced Files in This Document**
- [package.json](file://未命名/frontend/package.json)
- [vite.config.ts](file://未命名/frontend/vite.config.ts)
- [tsconfig.json](file://未命名/frontend/tsconfig.json)
- [main.tsx](file://未命名/frontend/src/main.tsx)
- [App.tsx](file://未命名/frontend/src/App.tsx)
- [client.ts](file://未命名/frontend/src/api/client.ts)
- [app.ts](file://未命名/frontend/src/store/app.ts)
- [auth.ts](file://未命名/frontend/src/api/auth.ts)
- [match.ts](file://未命名/frontend/src/api/match.ts)
- [chat.ts](file://未命名/frontend/src/api/chat.ts)
- [ToastHost.tsx](file://未命名/frontend/src/components/ToastHost.tsx)
- [ErrorBoundary.tsx](file://未命名/frontend/src/components/ErrorBoundary.tsx)
- [styles.css](file://未命名/frontend/src/styles.css)
- [index.html](file://未命名/frontend/index.html)
- [tailwind.config.ts](file://未命名/frontend/tailwind.config.ts)
- [postcss.config.js](file://未命名/frontend/postcss.config.js)
- [eslint.config.js](file://未命名/frontend/eslint.config.js)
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
This document describes the React application architecture for the Harmonix project. It explains the overall application structure, component hierarchy, and architectural patterns used. It documents the Vite build configuration, TypeScript setup, and development environment. It covers the main application entry point, routing configuration, and integration patterns with external libraries. It also outlines the modular structure, code organization principles, and dependency management strategy.

## Project Structure
The frontend is organized into several key areas:
- Entry point and providers: main.tsx initializes React, React Query, React Router, and the Error Boundary.
- Application shell and routing: App.tsx defines routes, tab navigation, and conditional UI based on user state.
- API layer: Centralized client.ts handles authenticated requests, streaming URLs, and error handling.
- State management: Zustand store (app.ts) manages user session, tokens, and UI state.
- Pages: Feature-specific screens under pages/.
- Shared components: Reusable UI components under components/.
- Styles and design system: Tailwind CSS configured via tailwind.config.ts and PostCSS via postcss.config.js.
- Tooling: Vite for dev/build, TypeScript for type safety, ESLint for linting, Vitest for testing.

```mermaid
graph TB
subgraph "Entry Point"
M["main.tsx"]
E["ErrorBoundary.tsx"]
end
subgraph "Routing & Shell"
A["App.tsx"]
R["react-router-dom"]
end
subgraph "State Management"
Z["Zustand Store (app.ts)"]
end
subgraph "API Layer"
C["client.ts"]
AUTH["auth.ts"]
MATCH["match.ts"]
CHAT["chat.ts"]
end
subgraph "UI"
PAGES["Pages (/src/pages)"]
CMPS["Components (/src/components)"]
STYLES["styles.css"]
end
subgraph "Tooling"
V["Vite (vite.config.ts)"]
TS["TypeScript (tsconfig.json)"]
TW["Tailwind (tailwind.config.ts)"]
PC["PostCSS (postcss.config.js)"]
ESL["ESLint (eslint.config.js)"]
end
M --> E
E --> A
A --> R
A --> Z
A --> PAGES
A --> CMPS
A --> STYLES
PAGES --> C
CMPS --> C
C --> AUTH
C --> MATCH
C --> CHAT
V --> TS
V --> ESL
V --> TW
V --> PC
```

**Diagram sources**
- [main.tsx:1-23](file://未命名/frontend/src/main.tsx#L1-L23)
- [App.tsx:1-208](file://未命名/frontend/src/App.tsx#L1-L208)
- [client.ts:1-81](file://未命名/frontend/src/api/client.ts#L1-L81)
- [app.ts:1-30](file://未命名/frontend/src/store/app.ts#L1-L30)
- [vite.config.ts:1-22](file://未命名/frontend/vite.config.ts#L1-L22)
- [tsconfig.json:1-16](file://未命名/frontend/tsconfig.json#L1-L16)
- [tailwind.config.ts](file://未命名/frontend/tailwind.config.ts)
- [postcss.config.js](file://未命名/frontend/postcss.config.js)
- [eslint.config.js](file://未命名/frontend/eslint.config.js)

**Section sources**
- [package.json:1-40](file://未命名/frontend/package.json#L1-L40)
- [vite.config.ts:1-22](file://未命名/frontend/vite.config.ts#L1-L22)
- [tsconfig.json:1-16](file://未命名/frontend/tsconfig.json#L1-L16)
- [main.tsx:1-23](file://未命名/frontend/src/main.tsx#L1-L23)
- [App.tsx:1-208](file://未命名/frontend/src/App.tsx#L1-L208)

## Core Components
- Application shell and routing: App.tsx orchestrates route rendering, tab bar generation, and conditional navigation based on user heartbeat state. It integrates React Router for declarative routing and renders page components.
- Global providers: main.tsx wraps the app with ErrorBoundary, React Query Provider, and BrowserRouter, establishing cross-cutting concerns for error handling, caching, and navigation.
- API client: client.ts centralizes HTTP requests, token injection, error parsing, and SSE URL construction. It exposes typed apiRequest and buildStreamUrl helpers.
- State management: app.ts uses Zustand to manage current user ID, token, selected match, custom input, and heartbeat flag. Actions update state consistently.
- UI foundation: ToastHost provides global notifications; ErrorBoundary ensures graceful failure handling.

**Section sources**
- [App.tsx:60-208](file://未命名/frontend/src/App.tsx#L60-L208)
- [main.tsx:10-22](file://未命名/frontend/src/main.tsx#L10-L22)
- [client.ts:30-81](file://未命名/frontend/src/api/client.ts#L30-L81)
- [app.ts:18-30](file://未命名/frontend/src/store/app.ts#L18-L30)
- [ToastHost.tsx](file://未命名/frontend/src/components/ToastHost.tsx)
- [ErrorBoundary.tsx](file://未命名/frontend/src/components/ErrorBoundary.tsx)

## Architecture Overview
The application follows a layered architecture:
- Presentation layer: React components and pages.
- Routing layer: React Router manages navigation and nested routes.
- State layer: Zustand stores global UI/session state.
- Data layer: React Query manages server state caching and invalidation.
- API layer: Centralized client with typed request/response handling and error modeling.
- Infrastructure layer: Vite dev server, TypeScript compiler, Tailwind CSS, and PostCSS pipeline.

```mermaid
graph TB
UI["React Components<br/>Pages & Shared Components"]
ROUTER["React Router"]
STORE["Zustand Store"]
QUERY["React Query"]
API["API Client (client.ts)"]
BACKEND["Backend API"]
UI --> ROUTER
UI --> STORE
UI --> QUERY
UI --> API
ROUTER --> UI
STORE --> UI
QUERY --> UI
API --> BACKEND
```

**Diagram sources**
- [App.tsx:152-165](file://未命名/frontend/src/App.tsx#L152-L165)
- [main.tsx:3-22](file://未命名/frontend/src/main.tsx#L3-L22)
- [client.ts:30-81](file://未命名/frontend/src/api/client.ts#L30-L81)
- [app.ts:18-30](file://未命名/frontend/src/store/app.ts#L18-L30)

## Detailed Component Analysis

### Application Entry Point and Providers
The entry point initializes the React root, installs the ErrorBoundary, sets up React Query, and mounts the router around the App component. This establishes the foundational infrastructure for the rest of the app.

```mermaid
sequenceDiagram
participant DOM as "index.html"
participant Main as "main.tsx"
participant EB as "ErrorBoundary.tsx"
participant RQ as "React Query"
participant BR as "BrowserRouter"
participant App as "App.tsx"
DOM->>Main : Load script
Main->>EB : Wrap app
Main->>RQ : Provide QueryClient
Main->>BR : Wrap App
Main->>App : Render App
```

**Diagram sources**
- [main.tsx:12-22](file://未命名/frontend/src/main.tsx#L12-L22)
- [index.html](file://未命名/frontend/index.html)

**Section sources**
- [main.tsx:1-23](file://未命名/frontend/src/main.tsx#L1-L23)
- [index.html](file://未命名/frontend/index.html)

### Routing and Navigation
App.tsx defines routes for all pages and dynamically generates the bottom tab bar. It redirects first-time users to an intro flow and conditionally switches tabs based on heartbeat presence. The IntroGate component checks local storage and navigates accordingly.

```mermaid
flowchart TD
Start(["App mount"]) --> CheckIntro["Check localStorage for intro seen"]
CheckIntro --> HasIntro{"Intro seen?"}
HasIntro --> |No| RedirectIntro["Navigate to /intro"]
HasIntro --> |Yes| RenderDiscover["Render DiscoverPage"]
RenderDiscover --> SetupTabs["Compute tabs based on heartbeat"]
SetupTabs --> RenderTabs["Render bottom tab bar"]
RedirectIntro --> RenderTabs
```

**Diagram sources**
- [App.tsx:21-27](file://未命名/frontend/src/App.tsx#L21-L27)
- [App.tsx:152-165](file://未命名/frontend/src/App.tsx#L152-L165)
- [App.tsx:100-111](file://未命名/frontend/src/App.tsx#L100-L111)

**Section sources**
- [App.tsx:152-165](file://未命名/frontend/src/App.tsx#L152-L165)
- [App.tsx:21-27](file://未命名/frontend/src/App.tsx#L21-L27)

### API Layer and Error Handling
The API client encapsulates HTTP communication, injecting Authorization headers when present, parsing structured error payloads, and supporting SSE via buildStreamUrl. It throws a typed ApiError for non-OK responses.

```mermaid
sequenceDiagram
participant Comp as "Component"
participant Client as "client.ts"
participant Fetch as "fetch"
participant BE as "Backend"
Comp->>Client : apiRequest(path, init)
Client->>Client : Read token from store
Client->>Fetch : POST/GET with headers
Fetch-->>Client : Response (ok or error)
alt Response ok
Client-->>Comp : Parsed JSON or {}
else Response error
Client->>Client : Parse payload or raw text
Client-->>Comp : Throw ApiError
end
```

**Diagram sources**
- [client.ts:30-81](file://未命名/frontend/src/api/client.ts#L30-L81)

**Section sources**
- [client.ts:30-81](file://未命名/frontend/src/api/client.ts#L30-L81)

### State Management with Zustand
The Zustand store holds user identity, token, selected match, custom input, and heartbeat flag. Actions update state and drive UI behavior (e.g., resetting heartbeat when switching users).

```mermaid
classDiagram
class AppState {
+number currentUserId
+string|null token
+number|null selectedMatchId
+string customUserInput
+boolean hasHeartbeat
+setCurrentUserId(id)
+setToken(token)
+setCustomUserInput(value)
+setSelectedMatchId(id)
+setHasHeartbeat(value)
}
class useAppStore {
+getState()
+setState()
+subscribe()
}
useAppStore --> AppState : "manages"
```

**Diagram sources**
- [app.ts:3-16](file://未命名/frontend/src/store/app.ts#L3-L16)
- [app.ts:18-30](file://未命名/frontend/src/store/app.ts#L18-L30)

**Section sources**
- [app.ts:18-30](file://未命名/frontend/src/store/app.ts#L18-L30)

### Build and Development Environment
- Vite configuration enables React plugin, local dev server with host binding, and an API proxy to the backend. It also configures Vitest with jsdom and glob patterns.
- TypeScript targets ES2020 with Bundler module resolution, JSX via react-jsx, strict mode, and DOM/libraries included.
- Tailwind and PostCSS are configured for utility-first styling and autoprefixing.
- ESLint enforces code quality with React hooks and refresh plugins.

```mermaid
graph LR
Dev["Developer"] --> ViteDev["Vite Dev Server"]
ViteDev --> Proxy["/api -> http://localhost:8000"]
ViteDev --> React["React Plugin"]
ViteDev --> Types["TypeScript Types"]
ViteDev --> Tailwind["Tailwind + PostCSS"]
ViteDev --> Tests["Vitest"]
```

**Diagram sources**
- [vite.config.ts:4-21](file://未命名/frontend/vite.config.ts#L4-L21)
- [tsconfig.json:2-13](file://未命名/frontend/tsconfig.json#L2-L13)
- [tailwind.config.ts](file://未命名/frontend/tailwind.config.ts)
- [postcss.config.js](file://未命名/frontend/postcss.config.js)
- [eslint.config.js](file://未命名/frontend/eslint.config.js)

**Section sources**
- [vite.config.ts:1-22](file://未命名/frontend/vite.config.ts#L1-L22)
- [tsconfig.json:1-16](file://未命名/frontend/tsconfig.json#L1-L16)
- [package.json:6-13](file://未命名/frontend/package.json#L6-L13)

## Dependency Analysis
External libraries and their roles:
- React and React DOM: UI framework and renderer.
- react-router-dom: Declarative routing and navigation.
- @tanstack/react-query: Server state caching and synchronization.
- zustand: Lightweight state management.
- Development: Vite, TypeScript, Tailwind CSS, PostCSS, ESLint, Vitest.

```mermaid
graph TB
React["@tanstack/react-query"]
Router["react-router-dom"]
Zustand["zustand"]
ReactDOM["react-dom"]
React --> ReactDOM
React --> Router
Zustand --> React
```

**Diagram sources**
- [package.json:14-20](file://未命名/frontend/package.json#L14-L20)

**Section sources**
- [package.json:14-38](file://未命名/frontend/package.json#L14-L38)

## Performance Considerations
- Prefer React Query for efficient caching and background refetching to minimize redundant network calls.
- Use selective state updates in Zustand to avoid unnecessary re-renders.
- Keep components pure and memoized where appropriate to reduce render overhead.
- Leverage Vite's fast HMR and optimized production builds for development and deployment.

## Troubleshooting Guide
Common issues and resolutions:
- API proxy not working: Verify Vite proxy target and CORS settings; ensure backend is running on the configured port.
- Authentication failures: Confirm token availability in the Zustand store and Authorization header injection in the API client.
- Type errors: Run TypeScript checks and align component props with store/state types.
- Lint warnings: Address ESLint violations to maintain code quality.
- Test failures: Use Vitest commands to run unit tests and debug failing assertions.

**Section sources**
- [vite.config.ts:9-14](file://未命名/frontend/vite.config.ts#L9-L14)
- [client.ts:30-81](file://未命名/frontend/src/api/client.ts#L30-L81)
- [package.json:10-12](file://未命名/frontend/package.json#L10-L12)

## Conclusion
The React application employs a clean, layered architecture with clear separation of concerns. Vite streamlines development and build processes, while TypeScript, ESLint, and Tailwind ensure code quality and consistent styling. React Router, React Query, and Zustand provide robust routing, state, and data management. The centralized API client and error model improve reliability and developer productivity. This structure supports scalable feature development and maintainable codebases.