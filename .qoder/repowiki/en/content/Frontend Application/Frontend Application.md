# Frontend Application

<cite>
**Referenced Files in This Document**
- [main.tsx](file://frontend/src/main.tsx)
- [App.tsx](file://frontend/src/App.tsx)
- [package.json](file://frontend/package.json)
- [vite.config.ts](file://frontend/vite.config.ts)
- [tailwind.config.ts](file://frontend/tailwind.config.ts)
- [client.ts](file://frontend/src/api/client.ts)
- [app.ts](file://frontend/src/store/app.ts)
- [Chat.tsx](file://frontend/src/pages/Chat.tsx)
- [styles.css](file://frontend/src/styles.css)
- [tsconfig.json](file://frontend/tsconfig.json)
- [postcss.config.js](file://frontend/postcss.config.js)
- [ChatBubble.tsx](file://frontend/src/components/ChatBubble.tsx)
- [ErrorBoundary.tsx](file://frontend/src/components/ErrorBoundary.tsx)
- [toast.ts](file://frontend/src/store/toast.ts)
</cite>

## Update Summary
**Changes Made**
- Updated architecture overview to reflect TypeScript implementation with strict typing
- Added comprehensive TypeScript configuration and build process documentation
- Enhanced component library documentation with new reusable components
- Updated styling approach to include PostCSS and modern CSS processing
- Expanded state management documentation with dual-store pattern (Zustand + React Query)
- Added detailed component library analysis with design system implementation

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [TypeScript Implementation](#typescript-implementation)
7. [Component Library](#component-library)
8. [Build Process and Tooling](#build-process-and-tooling)
9. [Design System and Styling](#design-system-and-styling)
10. [State Management Architecture](#state-management-architecture)
11. [API Integration and Data Flow](#api-integration-and-data-flow)
12. [Responsive Mobile-First Design](#responsive-mobile-first-design)
13. [Testing Strategy](#testing-strategy)
14. [Performance Optimization](#performance-optimization)
15. [Deployment Configuration](#deployment-configuration)
16. [Troubleshooting Guide](#troubleshooting-guide)
17. [Conclusion](#conclusion)

## Introduction
This document describes the React web application frontend for the Harmonix project, featuring a modern mobile-first architecture built with TypeScript, Vite, and Tailwind CSS. The application implements a comprehensive state management system using Zustand and React Query, provides a rich component library with reusable UI elements, and follows strict type safety principles throughout the codebase. The frontend emphasizes responsive design patterns, real-time communication capabilities, and a cohesive design system that ensures consistent user experience across all interactions.

## Project Structure
The frontend follows a well-organized structure optimized for scalability and maintainability:

```mermaid
graph TB
subgraph "Entry Points"
A["main.tsx<br/>Application Bootstrap"]
B["index.html<br/>HTML Template"]
end
subgraph "Core Framework"
C["App.tsx<br/>Root Component"]
D["React Router<br/>SPA Navigation"]
E["ErrorBoundary<br/>Error Handling"]
end
subgraph "State Management"
F["Zustand Store<br/>app.ts"]
G["React Query<br/>Data Caching"]
H["Toast Store<br/>toast.ts"]
end
subgraph "API Layer"
I["client.ts<br/>HTTP Client"]
J["Auth API<br/>auth.ts"]
K["Chat API<br/>chat.ts"]
L["Match API<br/>match.ts"]
end
subgraph "Component Library"
M["ChatBubble.tsx<br/>Message Component"]
N["AvatarPlaceholder.tsx<br/>User Avatars"]
O["MatchCard.tsx<br/>Match Display"]
P["TraitBadge.tsx<br/>Trait Indicators"]
end
subgraph "Styling & Build"
Q["styles.css<br/>Global Styles"]
R["tailwind.config.ts<br/>Design Tokens"]
S["vite.config.ts<br/>Build Configuration"]
T["tsconfig.json<br/>TypeScript Settings"]
end
A --> C
C --> D
C --> F
C --> G
C --> E
F --> I
G --> I
I --> J
I --> K
I --> L
C --> M
C --> N
C --> O
C --> P
Q --> R
S --> T
```

**Diagram sources**
- [main.tsx:1-23](file://frontend/src/main.tsx#L1-L23)
- [App.tsx:1-208](file://frontend/src/App.tsx#L1-L208)
- [app.ts:1-30](file://frontend/src/store/app.ts#L1-L30)
- [client.ts:1-81](file://frontend/src/api/client.ts#L1-L81)
- [ChatBubble.tsx:1-48](file://frontend/src/components/ChatBubble.tsx#L1-L48)
- [styles.css:1-54](file://frontend/src/styles.css#L1-L54)
- [vite.config.ts:1-22](file://frontend/vite.config.ts#L1-L22)
- [tsconfig.json:1-16](file://frontend/tsconfig.json#L1-L16)

**Section sources**
- [main.tsx:1-23](file://frontend/src/main.tsx#L1-L23)
- [App.tsx:1-208](file://frontend/src/App.tsx#L1-L208)
- [package.json:1-40](file://frontend/package.json#L1-L40)
- [vite.config.ts:1-22](file://frontend/vite.config.ts#L1-L22)
- [tailwind.config.ts:1-43](file://frontend/tailwind.config.ts#L1-L43)
- [styles.css:1-54](file://frontend/src/styles.css#L1-L54)

## Core Components
The application consists of several interconnected layers that work together to provide a seamless user experience:

### Application Bootstrap Layer
- **main.tsx**: Initializes React Strict Mode, Error Boundary, React Query, and Router providers
- **index.html**: Minimal HTML template with viewport configuration for mobile-first design
- **ErrorBoundary**: Comprehensive error handling with user-friendly recovery interface

### Routing and Navigation
- **App.tsx**: Central routing component with intro gate, tab navigation, and dynamic route configuration
- **React Router**: SPA navigation with nested routes and programmatic navigation
- **Dynamic Tab System**: Context-aware tab switching based on user heartbeat status

### State Management Infrastructure
- **Zustand Store**: Lightweight global state management for user session and UI state
- **React Query**: Advanced caching, background synchronization, and optimistic updates
- **Toast System**: Non-blocking user feedback with automatic dismissal

### Component Library Foundation
- **ChatBubble**: Message display component with role-based styling and timestamp support
- **AvatarPlaceholder**: Consistent user avatar display with gradient backgrounds
- **MatchCard**: Interactive match display with status indicators and progress bars
- **TraitBadge**: Visual trait representation with color-coded categories

**Section sources**
- [main.tsx:1-23](file://frontend/src/main.tsx#L1-L23)
- [App.tsx:1-208](file://frontend/src/App.tsx#L1-L208)
- [Chat.tsx:1-391](file://frontend/src/pages/Chat.tsx#L1-L391)
- [client.ts:1-81](file://frontend/src/api/client.ts#L1-L81)
- [app.ts:1-30](file://frontend/src/store/app.ts#L1-L30)
- [styles.css:1-54](file://frontend/src/styles.css#L1-L54)

## Architecture Overview
The frontend implements a layered architecture with clear separation of concerns and type-safe implementations:

```mermaid
graph TB
subgraph "Presentation Layer"
A["App.tsx<br/>Root Component"]
B["Pages<br/>Chat.tsx, Discover.tsx, etc."]
C["Components<br/>ChatBubble.tsx, MatchCard.tsx"]
end
subgraph "State Management"
D["Zustand Store<br/>app.ts"]
E["React Query<br/>Data Cache"]
F["Local Storage<br/>Persistence Layer"]
end
subgraph "API Integration"
G["API Client<br/>client.ts"]
H["Auth Service<br/>auth.ts"]
I["Chat Service<br/>chat.ts"]
J["Match Service<br/>match.ts"]
end
subgraph "Infrastructure"
K["TypeScript<br/>Type Safety"]
L["Tailwind CSS<br/>Utility Classes"]
M["Vite<br/>Build Tooling"]
N["PostCSS<br/>CSS Processing"]
end
A --> B
A --> C
A --> D
A --> E
B --> G
C --> G
D --> G
E --> G
G --> H
G --> I
G --> J
K --> A
L --> C
M --> K
N --> L
```

**Diagram sources**
- [App.tsx:60-110](file://frontend/src/App.tsx#L60-L110)
- [Chat.tsx:82-391](file://frontend/src/pages/Chat.tsx#L82-L391)
- [app.ts:18-30](file://frontend/src/store/app.ts#L18-L30)
- [client.ts:30-81](file://frontend/src/api/client.ts#L30-L81)
- [styles.css:5-42](file://frontend/src/styles.css#L5-L42)
- [vite.config.ts:4-21](file://frontend/vite.config.ts#L4-L21)

**Section sources**
- [App.tsx:1-208](file://frontend/src/App.tsx#L1-L208)
- [Chat.tsx:1-391](file://frontend/src/pages/Chat.tsx#L1-L391)
- [app.ts:1-30](file://frontend/src/store/app.ts#L1-L30)
- [client.ts:1-81](file://frontend/src/api/client.ts#L1-L81)

## Detailed Component Analysis

### Application Bootstrap and Provider Configuration
The application bootstraps with a comprehensive provider stack that ensures type safety and robust error handling:

```mermaid
sequenceDiagram
participant Browser as "Browser"
participant Main as "main.tsx"
participant Error as "ErrorBoundary"
participant Query as "QueryClientProvider"
participant Router as "BrowserRouter"
participant App as "App.tsx"
Browser->>Main : Load application
Main->>Error : Wrap with ErrorBoundary
Error->>Query : Provide QueryClient
Query->>Router : Provide Router
Router->>App : Render root component
App->>App : Initialize Zustand store
App->>App : Setup React Query cache
```

**Diagram sources**
- [main.tsx:12-22](file://frontend/src/main.tsx#L12-L22)

**Section sources**
- [main.tsx:1-23](file://frontend/src/main.tsx#L1-L23)

### Root Application Component
The App component serves as the central orchestrator with sophisticated routing and state management:

```mermaid
flowchart TD
Start(["App Mount"]) --> LoadUser["Load user from store"]
LoadUser --> Login["Attempt wxLogin if needed"]
Login --> FetchMatches["useQuery: getMatches()"]
FetchMatches --> Heartbeat{"Heartbeat matches?"}
Heartbeat --> |Yes| TabsHB["AI/Chat/Profile tabs"]
Heartbeat --> |No| TabsNM["AI/Matches/Profile tabs"]
TabsHB --> Render["Render mobile viewport"]
TabsNM --> Render
Render --> Routes["Define routes"]
Routes --> TabBar["Render bottom tab bar"]
TabBar --> DynamicCount["Update match count badge"]
```

**Diagram sources**
- [App.tsx:60-110](file://frontend/src/App.tsx#L60-L110)

**Section sources**
- [App.tsx:1-208](file://frontend/src/App.tsx#L1-L208)
- [app.ts:1-30](file://frontend/src/store/app.ts#L1-L30)

### Chat Page Implementation
The Chat page demonstrates advanced real-time communication and state management:

```mermaid
sequenceDiagram
participant UI as "Chat.tsx"
participant Store as "Zustand Store"
participant API as "API Client"
participant SSE as "EventSource"
participant LS as "localStorage"
UI->>Store : Get currentUserId, selectedMatchId
UI->>API : Fetch matches via React Query
API-->>UI : Matches data
UI->>LS : Load saved messages
LS-->>UI : Messages array
UI->>API : Generate suggestion
API-->>UI : Suggestion response
UI->>UI : Update messages state
UI->>SSE : Connect to stream
SSE-->>UI : Streamed text chunks
UI->>LS : Persist messages
LS-->>UI : Confirmation
```

**Diagram sources**
- [Chat.tsx:82-391](file://frontend/src/pages/Chat.tsx#L82-L391)
- [client.ts:30-81](file://frontend/src/api/client.ts#L30-L81)

**Section sources**
- [Chat.tsx:1-391](file://frontend/src/pages/Chat.tsx#L1-L391)
- [client.ts:1-81](file://frontend/src/api/client.ts#L1-L81)

### API Layer Architecture
The API layer provides type-safe HTTP client with comprehensive error handling:

```mermaid
flowchart TD
Request["apiRequest(path, init)"] --> Auth["Extract token from store"]
Auth --> Fetch["fetch(API_BASE_URL + path)"]
Fetch --> Response{"response.ok?"}
Response --> |No| Parse["Parse error payload"]
Parse --> Throw["Throw ApiError"]
Response --> |Yes| Status{"status == 204?"}
Status --> |Yes| Empty["Return {}"]
Status --> |No| Json["Parse JSON response"]
Json --> Return["Return typed data"]
Throw --> Error["Error boundary handles"]
```

**Diagram sources**
- [client.ts:30-81](file://frontend/src/api/client.ts#L30-L81)

**Section sources**
- [client.ts:1-81](file://frontend/src/api/client.ts#L1-L81)

## TypeScript Implementation
The application leverages TypeScript for comprehensive type safety and developer experience enhancement:

### Type System Architecture
- **Strict Mode**: Enabled with comprehensive type checking and no implicit any
- **Module Resolution**: ESNext with Bundler resolution for optimal tree shaking
- **JSX Support**: React JSX transformation with proper type inference
- **DOM Types**: Full browser API type definitions

### Key Type Definitions
- **ApiErrorPayload**: Structured error response format with optional fields
- **AppState**: Comprehensive application state interface with actions
- **Message Interface**: Typed conversation message structure
- **ToastItem**: Notification system type with unique identifiers

### Build Configuration
- **Target**: ES2020 for modern browser compatibility
- **Libraries**: DOM and DOM.Iterable for web platform APIs
- **Output**: No emit (TypeScript only) with Vite handling compilation
- **Skip Checks**: Optimized build performance with skipLibCheck

**Section sources**
- [tsconfig.json:1-16](file://frontend/tsconfig.json#L1-L16)
- [package.json:22-37](file://frontend/package.json#L22-L37)

## Component Library
The component library provides reusable, accessible UI elements with consistent styling:

### Core Components

#### ChatBubble Component
- **Role-based Styling**: Different appearance for user vs assistant messages
- **Timestamp Support**: Optional message timestamps with localized formatting
- **Avatar Integration**: Flexible avatar display with gradient backgrounds
- **Responsive Design**: Adaptive bubble sizing and positioning

#### AvatarPlaceholder Component
- **Gradient Backgrounds**: Unique color schemes per user
- **Initial Extraction**: Automatic initials from user names
- **Size Variants**: Multiple size options for different contexts
- **Accessibility**: Proper ARIA attributes and semantic markup

#### MatchCard Component
- **Status Indicators**: Visual representation of match status (heartbeat, mutual, etc.)
- **Progress Visualization**: Percentage-based compatibility display
- **Interactive Elements**: Click handlers for match selection
- **Skeleton Loading**: Placeholder states during data fetching

#### TraitBadge Component
- **Color Coding**: Status-based color schemes
- **Visual Hierarchy**: Size variants for emphasis
- **Dynamic Content**: Runtime text and styling updates
- **Accessibility**: Screen reader friendly labels

**Section sources**
- [ChatBubble.tsx:1-48](file://frontend/src/components/ChatBubble.tsx#L1-L48)

## Build Process and Tooling
The build system utilizes Vite for optimal development experience and performance:

### Development Workflow
- **Hot Module Replacement**: Instant UI updates during development
- **Fast Server Startup**: Optimized dev server with zero-config setup
- **TypeScript Support**: Native TypeScript compilation with Vite
- **Source Maps**: Comprehensive debugging support

### Production Build Features
- **Tree Shaking**: Elimination of unused code
- **Code Splitting**: Optimal bundle loading strategies
- **Minification**: JavaScript and CSS optimization
- **Asset Optimization**: Image and font compression

### Testing Infrastructure
- **Vitest**: Fast unit testing framework with React testing utilities
- **jsdom Environment**: Browser-like testing environment
- **Coverage Reporting**: Code coverage analysis
- **Watch Mode**: Continuous testing during development

**Section sources**
- [package.json:6-13](file://frontend/package.json#L6-L13)
- [vite.config.ts:16-21](file://frontend/vite.config.ts#L16-L21)

## Design System and Styling
The styling architecture combines Tailwind CSS utility classes with custom design tokens:

### Design Token System
- **Color Palette**: Custom brand colors with semantic naming (primary, secondary, accent)
- **Typography Scale**: Consistent font family stack with system font fallbacks
- **Border Radius**: Multi-tiered radius system (sm, md, lg, xl, full)
- **Shadow System**: Layered shadow effects for depth perception
- **Spacing Scale**: Consistent spacing units for layout consistency

### Tailwind Configuration
- **Content Discovery**: Automatic scanning of TS/TSX files
- **Custom Extensions**: Brand-specific color palettes and shadow variants
- **Plugin System**: PostCSS integration for advanced CSS processing
- **Dark Mode**: Built-in dark mode support with custom configurations

### CSS Architecture
- **Utility-First**: Tailwind classes for rapid UI development
- **Custom Properties**: CSS variables for runtime theming
- **Component Styles**: Scoped styling for complex interactive elements
- **Responsive Breakpoints**: Mobile-first design with progressive enhancement

**Section sources**
- [styles.css:5-42](file://frontend/src/styles.css#L5-L42)
- [tailwind.config.ts:5-42](file://frontend/tailwind.config.ts#L5-L42)
- [postcss.config.js:1-7](file://frontend/postcss.config.js#L1-L7)

## State Management Architecture
The application implements a dual-store pattern combining Zustand for UI state and React Query for server state:

### Zustand Store Implementation
- **Global State**: User session, selected matches, UI preferences
- **Actions**: Immutable state updates with type-safe interfaces
- **Selectors**: Efficient state derivation and component subscriptions
- **Persistence**: Integration with localStorage for data longevity

### React Query Integration
- **Caching Strategy**: Intelligent caching with background refresh
- **Error Boundaries**: Automatic error propagation and retry logic
- **Optimistic Updates**: Immediate UI feedback with rollback on failure
- **Background Sync**: Continuous data synchronization

### Toast System
- **Non-blocking Notifications**: Automatic dismissal after timeout
- **Multiple Types**: Success, error, and info notification variants
- **Unique Identifiers**: Prevent duplicate notifications
- **Automatic Cleanup**: Memory management with automatic removal

**Section sources**
- [app.ts:18-30](file://frontend/src/store/app.ts#L18-L30)
- [toast.ts:17-28](file://frontend/src/store/toast.ts#L17-L28)

## API Integration and Data Flow
The API layer provides a comprehensive HTTP client with real-time streaming capabilities:

### HTTP Client Architecture
- **Base URL Configuration**: Environment-specific API endpoints
- **Authentication**: Automatic bearer token injection
- **Error Handling**: Structured error responses with metadata
- **Type Safety**: Generic response typing for compile-time validation

### Real-time Communication
- **EventSource Integration**: Server-sent events for streaming responses
- **Connection Management**: Automatic reconnection and cleanup
- **Token Authentication**: Secure JWT token passing via query parameters
- **Error Recovery**: Graceful handling of connection interruptions

### Data Persistence
- **Local Storage**: Conversation history and user preferences
- **Cache Invalidation**: Smart cache clearing based on user actions
- **Data Migration**: Version-aware data structure evolution
- **Backup Strategies**: Reliable data preservation across sessions

**Section sources**
- [client.ts:30-81](file://frontend/src/api/client.ts#L30-L81)

## Responsive Mobile-First Design
The application prioritizes mobile experience with adaptive design patterns:

### Mobile Viewport Configuration
- **Fixed Dimensions**: 390px width × 820px height for iPhone-sized viewport
- **Fluid Heights**: 92vh maximum height with minimum constraints
- **Safe Areas**: Proper padding for notch and home indicator compatibility
- **Orientation Support**: Smooth transitions between portrait and landscape

### Adaptive Layout System
- **Grid-Based Navigation**: Flexible tab bar with dynamic column counting
- **Scroll Management**: Optimized scrolling for conversation lists and message areas
- **Touch Targets**: Minimum 44px touch targets for accessibility compliance
- **Performance Optimization**: Hardware acceleration for smooth animations

### Component Responsiveness
- **Flexible Sizing**: Relative units for scalable component dimensions
- **Adaptive Typography**: Fluid font scaling based on viewport metrics
- **Touch-Friendly Interactions**: Appropriate spacing and gesture recognition
- **Performance Monitoring**: Animation frame optimization and resource management

**Section sources**
- [App.tsx:112-203](file://frontend/src/App.tsx#L112-L203)
- [Chat.tsx:169-391](file://frontend/src/pages/Chat.tsx#L169-L391)

## Testing Strategy
The testing infrastructure provides comprehensive coverage for critical application components:

### Unit Testing Framework
- **Vitest**: Lightning-fast test runner with Jest-compatible API
- **React Testing**: Specialized utilities for React component testing
- **Mock Strategies**: Comprehensive mocking for API and browser APIs
- **Snapshot Testing**: Visual regression prevention for component snapshots

### Test Coverage Areas
- **Component Rendering**: UI component structure and prop validation
- **State Management**: Store actions and state transitions
- **API Integration**: HTTP client behavior and error scenarios
- **User Interactions**: Event handling and user workflow validation

### Quality Assurance
- **Type Checking**: Compile-time error detection
- **Linting**: ESLint rules for code quality and consistency
- **Performance Metrics**: Bundle size analysis and runtime performance monitoring
- **Accessibility Testing**: WCAG compliance verification and screen reader compatibility

**Section sources**
- [package.json:10-12](file://frontend/package.json#L10-L12)
- [vite.config.ts:16-21](file://frontend/vite.config.ts#L16-L21)

## Performance Optimization
The application implements multiple optimization strategies for optimal user experience:

### Bundle Optimization
- **Tree Shaking**: Elimination of unused code through ES module imports
- **Code Splitting**: Route-based lazy loading for faster initial load times
- **Asset Optimization**: Compression and minification of static resources
- **CDN Integration**: External dependency delivery from optimized CDNs

### Runtime Performance
- **Virtual Scrolling**: Efficient rendering of large conversation lists
- **Memoization**: React.memo and useMemo for expensive computations
- **Efficient Re-rendering**: Selective component updates based on state changes
- **Resource Loading**: Lazy loading strategies for images and non-critical assets

### Network Optimization
- **Request Batching**: Consolidated API calls for improved efficiency
- **Cache Strategies**: Intelligent caching with automatic invalidation
- **Connection Pooling**: Optimized HTTP connection reuse
- **Offline Support**: Progressive enhancement for degraded network conditions

## Deployment Configuration
The deployment pipeline ensures reliable and scalable application delivery:

### Build Configuration
- **Production Optimization**: Minified bundles with dead code elimination
- **Environment Variables**: Secure configuration management for different environments
- **Asset Versioning**: Cache busting through content hashing
- **Bundle Analysis**: Detailed insights into bundle composition and optimization opportunities

### Development Workflow
- **Hot Reload**: Instant UI updates during development with preserved state
- **Debugging Support**: Source maps and development tools integration
- **Local Testing**: Comprehensive local testing environment setup
- **CI/CD Integration**: Automated testing and deployment pipelines

### Monitoring and Analytics
- **Performance Monitoring**: Real-time performance metrics and user experience tracking
- **Error Tracking**: Comprehensive error reporting and user impact analysis
- **Usage Analytics**: Feature adoption and user behavior insights
- **Health Checks**: Automated system health monitoring and alerting

**Section sources**
- [vite.config.ts:4-21](file://frontend/vite.config.ts#L4-L21)
- [package.json:6-13](file://frontend/package.json#L6-L13)

## Troubleshooting Guide

### Common Issues and Solutions

#### TypeScript Compilation Errors
- **Missing Dependencies**: Ensure all TypeScript dependencies are installed
- **Type Conflicts**: Check for conflicting type definitions
- **Module Resolution**: Verify path mapping and module resolution settings
- **Strict Mode Issues**: Address strict mode violations with proper type annotations

#### Build Process Problems
- **Vite Configuration**: Validate Vite config syntax and plugin compatibility
- **Environment Variables**: Check environment variable availability and formatting
- **Plugin Conflicts**: Resolve conflicts between Vite plugins and build tools
- **Memory Issues**: Monitor memory usage during large builds

#### Runtime Errors
- **API Connectivity**: Verify API base URL configuration and CORS settings
- **Authentication**: Check token validity and refresh mechanisms
- **State Corruption**: Implement state validation and recovery mechanisms
- **Memory Leaks**: Monitor for EventSource and subscription leaks

#### Performance Issues
- **Bundle Size**: Analyze bundle composition and eliminate unnecessary dependencies
- **Rendering Performance**: Optimize component rendering and state updates
- **Network Latency**: Implement caching strategies and connection optimization
- **Memory Usage**: Monitor memory consumption and implement cleanup strategies

**Section sources**
- [client.ts:12-28](file://frontend/src/api/client.ts#L12-L28)
- [client.ts:45-63](file://frontend/src/api/client.ts#L45-L63)
- [vite.config.ts:6-15](file://frontend/vite.config.ts#L6-L15)

## Conclusion
The Harmonix frontend represents a modern, scalable React application built with TypeScript, Vite, and Tailwind CSS. The architecture demonstrates best practices in component design, state management, and user experience optimization. The mobile-first approach ensures excellent performance across devices, while the comprehensive type system provides confidence in code quality and maintainability. The dual-store pattern combining Zustand and React Query creates a robust foundation for both UI state and server data management. With its extensive component library, thoughtful design system, and rigorous testing strategy, the application provides a solid foundation for continued feature development and user engagement.