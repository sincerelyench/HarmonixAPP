# API Integration

<cite>
**Referenced Files in This Document**
- [client.ts](file://frontend/src/api/client.ts)
- [auth.ts](file://frontend/src/api/auth.ts)
- [chat.ts](file://frontend/src/api/chat.ts)
- [match.ts](file://frontend/src/api/match.ts)
- [user.ts](file://frontend/src/api/user.ts)
- [decision.ts](file://frontend/src/api/decision.ts)
- [companion.ts](file://frontend/src/api/companion.ts)
- [system.ts](file://frontend/src/api/system.ts)
- [verification.ts](file://frontend/src/api/verification.ts)
- [ai.ts](file://frontend/src/api/ai.ts)
- [app.ts](file://frontend/src/store/app.ts)
- [auth.py](file://backend/app/api/auth.py)
- [user.py](file://backend/app/api/user.py)
- [match.py](file://backend/app/api/match.py)
- [chat.py](file://backend/app/api/chat.py)
- [conversation.py](file://backend/app/api/conversation.py)
- [verification.py](file://backend/app/api/verification.py)
- [ai.py](file://backend/app/api/ai.py)
- [decision.py](file://backend/app/api/decision.py)
- [companion.py](file://backend/app/api/companion.py)
- [system.py](file://backend/app/api/system.py)
- [auth_service.py](file://backend/app/services/auth_service.py)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [heartbeat_service.py](file://backend/app/services/heartbeat_service.py)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [doubao-voice-auth-research.md](file://docs/doubao-voice-auth-research.md)
</cite>

## Update Summary
**Changes Made**
- Updated unified API client system documentation to reflect new typed endpoints for AI services, authentication, chat, companion interactions, decisions, matches, and user management
- Enhanced API module documentation with comprehensive type definitions and endpoint specifications
- Expanded backend API integration coverage with detailed route implementations
- Updated error handling and authentication flow documentation
- Added new AI and system API documentation sections

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Unified API Client System](#unified-api-client-system)
7. [Backend API Integration](#backend-api-integration)
8. [Dependency Analysis](#dependency-analysis)
9. [Performance Considerations](#performance-considerations)
10. [Troubleshooting Guide](#troubleshooting-guide)
11. [Conclusion](#conclusion)

## Introduction
This document provides comprehensive API integration documentation for the Harmonix platform, covering the new unified API client system with typed endpoints for AI services, authentication, chat, companion interactions, decisions, matches, and user management. The system features centralized client configuration, request/response handling, error management, authentication flows, and real-time communication via WebSockets. It explains how the frontend React clients integrate with backend services and documents the iOS client's real-time audio/protocol integration.

## Project Structure
The API integration spans three primary client platforms and a Python FastAPI backend with a unified client system:
- Frontend (React): unified API client with typed endpoints under frontend/src/api
- Backend (Python/FastAPI): modular API routes grouped by domain with comprehensive type safety
- iOS: native Swift client with WebSocket-based real-time engine and wire protocol

```mermaid
graph TB
subgraph "Frontend (React) - Unified API Client"
FE_Client["API Client<br/>client.ts"]
FE_Auth["Auth API<br/>auth.ts"]
FE_Chat["Chat API<br/>chat.ts"]
FE_Match["Match API<br/>match.ts"]
FE_User["User API<br/>user.ts"]
FE_Decision["Decision API<br/>decision.ts"]
FE_Companion["Companion API<br/>companion.ts"]
FE_System["System API<br/>system.ts"]
FE_Verification["Verification API<br/>verification.ts"]
FE_AI["AI API<br/>ai.ts"]
FE_Store["App Store<br/>app.ts"]
end
subgraph "Backend (FastAPI) - Typed Endpoints"
BE_Root["FastAPI App<br/>main.py"]
BE_Auth["Auth Routes<br/>auth.py"]
BE_User["User Routes<br/>user.py"]
BE_Match["Match Routes<br/>match.py"]
BE_Chat["Chat Routes<br/>chat.py"]
BE_AI["AI Routes<br/>ai.py"]
BE_Services["Service Layer<br/>services/*"]
end
subgraph "iOS (Swift)"
iOS_Client["APIClient<br/>Services.swift"]
iOS_RT["Realtime Engine<br/>RealtimeEngineController.swift"]
iOS_WP["Wire Protocol<br/>RealtimeWireProtocol.swift"]
iOS_CP["Control Plane Client<br/>VoiceControlPlaneClient.swift"]
end
FE_Client --> BE_Root
FE_Auth --> BE_Auth
FE_Chat --> BE_Chat
FE_Match --> BE_Match
FE_User --> BE_User
FE_Decision --> BE_Services
FE_Companion --> BE_Services
FE_System --> BE_Services
FE_Verification --> BE_Services
FE_AI --> BE_Services
FE_Store --> FE_Client
iOS_Client --> BE_Root
iOS_RT --> iOS_WP
iOS_CP --> iOS_RT
```

**Diagram sources**
- [client.ts:1-81](file://frontend/src/api/client.ts#L1-L81)
- [auth.ts:1-21](file://frontend/src/api/auth.ts#L1-L21)
- [chat.ts:1-13](file://frontend/src/api/chat.ts#L1-L13)
- [match.ts:1-64](file://frontend/src/api/match.ts#L1-L64)
- [user.ts:1-151](file://frontend/src/api/user.ts#L1-L151)
- [decision.ts:1-28](file://frontend/src/api/decision.ts#L1-L28)
- [companion.ts:1-120](file://frontend/src/api/companion.ts#L1-L120)
- [system.ts:1-22](file://frontend/src/api/system.ts#L1-L22)
- [verification.ts:1-48](file://frontend/src/api/verification.ts#L1-L48)
- [ai.ts:1-44](file://frontend/src/api/ai.ts#L1-L44)
- [app.ts](file://frontend/src/store/app.ts)
- [auth.py](file://backend/app/api/auth.py)
- [user.py](file://backend/app/api/user.py)
- [match.py](file://backend/app/api/match.py)
- [chat.py](file://backend/app/api/chat.py)
- [ai.py](file://backend/app/api/ai.py)
- [Services.swift:86-133](file://ios/harmonix/harmonix/Services.swift#L86-L133)
- [RealtimeEngineController.swift:1-517](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L1-L517)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)

**Section sources**
- [client.ts:1-81](file://frontend/src/api/client.ts#L1-L81)
- [auth.py](file://backend/app/api/auth.py)
- [Services.swift:86-133](file://ios/harmonix/harmonix/Services.swift#L86-L133)

## Core Components
This section outlines the foundational API integration elements across platforms with the new unified client system.

- **Frontend Unified API Client**
  - Centralized fetch wrapper with automatic bearer token injection from the app store
  - Typed error class with structured payload parsing for consistent error handling
  - Base URL configurable via environment variable with support for both JSON and multipart endpoints
  - Stream URL builder for EventSource connections with JWT token query parameters
  - Reference: [client.ts:1-81](file://frontend/src/api/client.ts#L1-L81)

- **Frontend API Modules with Type Safety**
  - Modular domain-specific API modules with comprehensive TypeScript interfaces
  - Each module composes typed requests using the shared client with proper type inference
  - Support for SSE streaming endpoints with specialized handlers
  - Multipart form data support for file uploads with error handling consistency
  - Reference examples:
    - [auth.ts](file://frontend/src/api/auth.ts)
    - [chat.ts](file://frontend/src/api/chat.ts)
    - [match.ts](file://frontend/src/api/match.ts)
    - [user.ts](file://frontend/src/api/user.ts)
    - [decision.ts](file://frontend/src/api/decision.ts)
    - [companion.ts](file://frontend/src/api/companion.ts)
    - [system.ts](file://frontend/src/api/system.ts)
    - [verification.ts](file://frontend/src/api/verification.ts)
    - [ai.ts](file://frontend/src/api/ai.ts)

- **Frontend App Store Integration**
  - Manages authentication state (token) consumed by the unified API client
  - Provides reactive state management for token updates across all API modules
  - Reference: [app.ts](file://frontend/src/store/app.ts)

- **Backend Authentication Service**
  - Implements authentication logic with JWT token issuance and validation
  - Supports WeChat login flow with development mode compatibility
  - Reference: [auth_service.py](file://backend/app/services/auth_service.py)

- **iOS APIClient with Unified Approach**
  - URLSession-based HTTP client with optional token provider
  - Supports query parameters and JSON body encoding with error handling
  - Reference: [Services.swift:86-133](file://ios/harmonix/harmonix/Services.swift#L86-L133)

- **iOS Realtime Engine**
  - WebSocket-driven engine with lifecycle events and wire protocol framing
  - Handles connection, session, and error events with comprehensive state management
  - Reference: [RealtimeEngineController.swift:1-517](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L1-L517)

**Section sources**
- [client.ts:1-81](file://frontend/src/api/client.ts#L1-L81)
- [auth.ts](file://frontend/src/api/auth.ts)
- [chat.ts](file://frontend/src/api/chat.ts)
- [match.ts](file://frontend/src/api/match.ts)
- [user.ts](file://frontend/src/api/user.ts)
- [decision.ts](file://frontend/src/api/decision.ts)
- [companion.ts](file://frontend/src/api/companion.ts)
- [system.ts](file://frontend/src/api/system.ts)
- [verification.ts](file://frontend/src/api/verification.ts)
- [ai.ts](file://frontend/src/api/ai.ts)
- [app.ts](file://frontend/src/store/app.ts)
- [auth_service.py](file://backend/app/services/auth_service.py)
- [Services.swift:86-133](file://ios/harmonix/harmonix/Services.swift#L86-L133)
- [RealtimeEngineController.swift:1-517](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L1-L517)

## Architecture Overview
The API integration architecture follows a clean separation of concerns with the new unified client system:
- Frontend React clients consume REST endpoints through a centralized API client with comprehensive type safety
- Backend FastAPI routes delegate to service layer for business logic with strict input/output validation
- iOS client integrates via HTTP and WebSocket for real-time audio/protocol sessions
- Shared error model enables consistent error handling across platforms with structured payloads
- Unified client system ensures consistent authentication, error handling, and request/response patterns

```mermaid
sequenceDiagram
participant FE as "Frontend Client<br/>Unified API Client"
participant BE as "Backend API<br/>FastAPI with Typed Endpoints"
participant SVC as "Service Layer<br/>services/*"
FE->>BE : "HTTP Request (Authorization : Bearer)"
BE->>SVC : "Validate & Invoke business logic"
SVC-->>BE : "Typed Domain response"
BE-->>FE : "HTTP Response (JSON) with type safety"
alt "Error Response"
BE-->>FE : "HTTP 4xx/5xx with structured error payload"
FE->>FE : "Parse ApiError and show user feedback"
end
```

**Diagram sources**
- [client.ts:30-81](file://frontend/src/api/client.ts#L30-L81)
- [auth.py](file://backend/app/api/auth.py)
- [auth_service.py](file://backend/app/services/auth_service.py)

## Detailed Component Analysis

### Frontend Unified API Client and Error Model
- **Purpose**: Provide a single fetch wrapper that injects Authorization headers and parses structured errors with comprehensive type safety
- **Key behaviors**:
  - Reads token from app store state reactively
  - Merges headers with caller-provided headers automatically
  - Parses error bodies into a typed ApiError with status, code, requestId, and details
  - Supports both JSON and multipart endpoints with appropriate content-type handling
  - Provides stream URL builder for EventSource connections with JWT token parameters
- **Error handling pattern**:
  - Non-OK responses trigger ApiError construction with structured payload parsing
  - Frontend modules catch ApiError and surface messages to users with consistent error handling
  - Special handling for 204 No Content responses with empty object return

```mermaid
classDiagram
class ApiError {
+number status
+string code
+string requestId
+unknown details
+constructor(status, payload, fallbackText)
}
class ApiClient {
+string API_BASE_URL
+apiRequest(path, init) Promise~T~
+buildStreamUrl(path, params) string
}
ApiClient --> ApiError : "throws on HTTP errors"
```

**Diagram sources**
- [client.ts:5-28](file://frontend/src/api/client.ts#L5-L28)
- [client.ts:30-81](file://frontend/src/api/client.ts#L30-L81)

**Section sources**
- [client.ts:1-81](file://frontend/src/api/client.ts#L1-L81)

### Authentication Flow and Token Management
- **Frontend**:
  - Token stored in app store and injected automatically by the unified API client
  - Auth API module handles WeChat login flow with JWT token exchange
  - Supports development mode with raw openid handling for testing
  - References:
    - [auth.ts](file://frontend/src/api/auth.ts)
    - [app.ts](file://frontend/src/store/app.ts)
- **Backend**:
  - Authentication service manages token issuance/validation with JWT
  - Supports WeChat jscode2session API integration for production
  - Development mode treats code as raw openid for easy testing
  - References:
    - [auth.py](file://backend/app/api/auth.py)
    - [auth_service.py](file://backend/app/services/auth_service.py)
- **iOS**:
  - APIClient supports tokenProvider closure for bearer token injection
  - References:
    - [Services.swift:86-133](file://ios/harmonix/harmonix/Services.swift#L86-L133)

```mermaid
sequenceDiagram
participant User as "User"
participant FE as "Frontend Auth Module"
participant BE as "Backend Auth API"
participant SVC as "Auth Service"
User->>FE : "Submit WeChat code"
FE->>BE : "POST /auth/wx_login"
BE->>SVC : "Validate WeChat code"
SVC-->>BE : "Issue JWT token"
BE-->>FE : "WxLoginResponse with token"
FE->>FE : "Persist token in store"
FE-->>User : "Authenticated with typed response"
```

**Diagram sources**
- [auth.ts](file://frontend/src/api/auth.ts)
- [auth.py](file://backend/app/api/auth.py)
- [auth_service.py](file://backend/app/services/auth_service.py)

**Section sources**
- [auth.ts](file://frontend/src/api/auth.ts)
- [auth.py](file://backend/app/api/auth.py)
- [auth_service.py](file://backend/app/services/auth_service.py)
- [app.ts](file://frontend/src/store/app.ts)
- [Services.swift:86-133](file://ios/harmonix/harmonix/Services.swift#L86-L133)

### Chat API Integration with SSE Support
- **Frontend**:
  - Chat API module composes requests to backend chat endpoints with type safety
  - Integrates with conversation service for message history and streaming via SSE
  - Supports both POST and GET streaming endpoints with different authentication approaches
  - References:
    - [chat.ts](file://frontend/src/api/chat.ts)
    - [conversation.py](file://backend/app/api/conversation.py)
    - [conversation_service.py](file://backend/app/services/conversation_service.py)
- **Backend**:
  - Chat routes expose endpoints for conversations, messages, suggestions, and streaming
  - Implements comprehensive SSE streaming with proper error handling and cleanup
  - Supports both POST (for server-to-server) and GET (for browser EventSource) streaming
  - References:
    - [chat.py](file://backend/app/api/chat.py)
    - [conversation.py](file://backend/app/api/conversation.py)

```mermaid
sequenceDiagram
participant FE as "Frontend Chat Module"
participant BE as "Backend Chat API"
participant SVC as "Conversation Service"
FE->>BE : "POST /chat/suggest"
BE->>SVC : "Generate chat suggestion"
SVC-->>BE : "Suggestion with context count"
BE-->>FE : "Typed suggestion response"
FE->>FE : "Build stream URL with JWT token"
FE->>BE : "SSE stream connection"
BE->>SVC : "Stream coaching response"
SVC-->>BE : "Token chunks via generator"
BE-->>FE : "SSE events : delta/meta/done/error"
```

**Diagram sources**
- [chat.ts](file://frontend/src/api/chat.ts)
- [chat.py](file://backend/app/api/chat.py)
- [conversation.py](file://backend/app/api/conversation.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)

**Section sources**
- [chat.ts](file://frontend/src/api/chat.ts)
- [chat.py](file://backend/app/api/chat.py)
- [conversation.py](file://backend/app/api/conversation.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)

### Match API Integration with Comprehensive Types
- **Frontend**:
  - Match API module coordinates with backend match endpoints with full TypeScript typing
  - Integrates with match engine for candidate generation, preferences, and feedback
  - Supports comprehensive match operations including confirmation, priority updates, and feedback
  - References:
    - [match.ts](file://frontend/src/api/match.ts)
    - [match_engine.py](file://backend/app/services/match_engine.py)
- **Backend**:
  - Match routes expose endpoints for profiles, preferences, confirmations, priorities, and feedback
  - Implements comprehensive match management with strict validation and canonical feedback tags
  - References:
    - [match.py](file://backend/app/api/match.py)

```mermaid
flowchart TD
Start(["Match Request"]) --> LoadPrefs["Load User Preferences"]
LoadPrefs --> CallEngine["Call Match Engine"]
CallEngine --> Results{"Matches Found?"}
Results --> |Yes| Serialize["Serialize Typed Match Profiles"]
Results --> |No| Empty["Return Empty List"]
Serialize --> ValidateFeedback["Validate Feedback Tags"]
ValidateFeedback --> PriorityUpdate["Update Priority if Needed"]
PriorityUpdate --> Done(["Return Typed Matches"])
Empty --> Done
```

**Diagram sources**
- [match.ts](file://frontend/src/api/match.ts)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [match.py](file://backend/app/api/match.py)

**Section sources**
- [match.ts](file://frontend/src/api/match.ts)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [match.py](file://backend/app/api/match.py)

### User API Integration with Onboarding and Verification
- **Frontend**:
  - User API module handles profile retrieval, updates, onboarding, and verification with comprehensive typing
  - Supports onboarding chat streaming with SSE for real-time AI interaction
  - References:
    - [user.ts](file://frontend/src/api/user.ts)
    - [verification.py](file://backend/app/api/verification.py)
- **Backend**:
  - User routes provide comprehensive profile management, onboarding workflows, and verification operations
  - Implements sophisticated onboarding chat with session management and trait extraction
  - References:
    - [user.py](file://backend/app/api/user.py)
    - [verification.py](file://backend/app/api/verification.py)

**Section sources**
- [user.ts](file://frontend/src/api/user.ts)
- [verification.ts](file://frontend/src/api/verification.ts)
- [user.py](file://backend/app/api/user.py)
- [verification.py](file://backend/app/api/verification.py)

### Decision and Companion APIs with Real-Time Streaming
- **Frontend**:
  - Decision API module coordinates with backend decision endpoints with comprehensive type safety
  - Companion API module integrates with companion services supporting real-time streaming
  - Both modules implement specialized SSE streaming with proper event handling
  - References:
    - [decision.ts](file://frontend/src/api/decision.ts)
    - [companion.ts](file://frontend/src/api/companion.ts)
- **Backend**:
  - Decision and companion routes expose domain-specific endpoints with proper validation
  - Implement comprehensive streaming capabilities with structured event formats
  - References:
    - [decision.py](file://backend/app/api/decision.py)
    - [companion.py](file://backend/app/api/companion.py)

**Section sources**
- [decision.ts](file://frontend/src/api/decision.ts)
- [companion.ts](file://frontend/src/api/companion.ts)
- [decision.py](file://backend/app/api/decision.py)
- [companion.py](file://backend/app/api/companion.py)

### AI and System APIs with Health Monitoring
- **Frontend**:
  - AI API module integrates with backend AI endpoints for daily questions and discovery topics
  - System API module coordinates with system health monitoring endpoints
  - Both modules provide comprehensive type safety and error handling
  - References:
    - [ai.ts](file://frontend/src/api/ai.ts)
    - [system.ts](file://frontend/src/api/system.ts)
- **Backend**:
  - AI and system routes expose endpoints for AI assistance, daily challenges, and system health
  - Implement comprehensive health monitoring with provider-specific checks
  - References:
    - [ai.py](file://backend/app/api/ai.py)
    - [system.py](file://backend/app/api/system.py)

**Section sources**
- [ai.ts](file://frontend/src/api/ai.ts)
- [system.ts](file://frontend/src/api/system.ts)
- [ai.py](file://backend/app/api/ai.py)
- [system.py](file://backend/app/api/system.py)

### iOS Real-Time Communication
- **APIClient**:
  - URLSession-based HTTP client with optional token provider and query items
  - Reference: [Services.swift:86-133](file://ios/harmonix/harmonix/Services.swift#L86-L133)
- **Realtime Engine**:
  - WebSocket controller with lifecycle events (start, finish, error) and comprehensive state management
  - Encodes/decodes frames via wire protocol with proper error handling
  - Reference: [RealtimeEngineController.swift:1-517](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L1-L517)
- **Wire Protocol**:
  - Defines encoding/decoding for client requests and server responses
  - Reference: [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- **Control Plane Client**:
  - Orchestrates voice control plane operations with proper coordination
  - Reference: [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)

```mermaid
sequenceDiagram
participant iOS as "iOS APIClient"
participant WS as "RealtimeEngineController"
participant WP as "RealtimeWireProtocol"
participant CP as "VoiceControlPlaneClient"
iOS->>WS : "Initialize WebSocket session"
WS->>WP : "Encode StartConnection"
WS-->>iOS : "ConnectionStarted event"
iOS->>WS : "Send audio/text frames"
WS->>WP : "Encode/Decode frames"
WS-->>iOS : "Events : started/finished/error"
iOS->>CP : "Coordinate control plane actions"
```

**Diagram sources**
- [Services.swift:86-133](file://ios/harmonix/harmonix/Services.swift#L86-L133)
- [RealtimeEngineController.swift:1-517](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L1-L517)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)

**Section sources**
- [Services.swift:86-133](file://ios/harmonix/harmonix/Services.swift#L86-L133)
- [RealtimeEngineController.swift:1-517](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L1-L517)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)

## Unified API Client System
The new unified API client system provides comprehensive type safety and consistent error handling across all API modules:

### Core Client Features
- **Centralized Request Handling**: Single apiRequest function handles all HTTP operations with automatic token injection
- **Type Safety**: Generic type parameter ensures compile-time type checking for all API responses
- **Error Normalization**: Consistent ApiError class with structured payload parsing across all endpoints
- **Streaming Support**: Specialized buildStreamUrl function for EventSource connections with JWT token handling
- **Environment Configuration**: Flexible base URL configuration via environment variables

### API Module Architecture
Each API module follows a consistent pattern:
- **Type Definitions**: Comprehensive TypeScript interfaces for all request/response objects
- **Endpoint Functions**: Typed functions with proper request/response validation
- **Error Handling**: Consistent ApiError propagation and user-friendly error messages
- **Streaming Support**: Specialized handlers for SSE endpoints with proper event parsing

### Backend Integration Patterns
- **Input Validation**: Pydantic models ensure strict input validation at API boundaries
- **Output Serialization**: Comprehensive response models with proper field validation
- **Error Standardization**: Consistent HTTP status codes and error payload structures
- **Service Layer Integration**: Clear separation between API routes and business logic services

**Section sources**
- [client.ts:1-81](file://frontend/src/api/client.ts#L1-L81)
- [auth.ts](file://frontend/src/api/auth.ts)
- [chat.ts](file://frontend/src/api/chat.ts)
- [match.ts](file://frontend/src/api/match.ts)
- [user.ts](file://frontend/src/api/user.ts)
- [decision.ts](file://frontend/src/api/decision.ts)
- [companion.ts](file://frontend/src/api/companion.ts)
- [system.ts](file://frontend/src/api/system.ts)
- [verification.ts](file://frontend/src/api/verification.ts)
- [ai.ts](file://frontend/src/api/ai.ts)

## Backend API Integration
The backend implements comprehensive API integration with strict type safety and validation:

### Authentication System
- **WeChat Login Flow**: Secure JWT token issuance with production/staging compatibility
- **Token Validation**: Robust JWT validation with proper error handling for expired/invalid tokens
- **Development Mode**: Raw openid support for easy testing and development

### User Management System
- **Onboarding Workflow**: Complete onboarding chat with session management and trait extraction
- **Profile Management**: Comprehensive user profile CRUD operations with validation
- **Verification Integration**: Avatar upload and document verification with proper file handling

### Match System
- **Candidate Generation**: Sophisticated matching algorithm with preference-based filtering
- **Interaction Tracking**: Comprehensive match lifecycle management with feedback collection
- **Priority Management**: Interest priority system with deadline tracking

### AI and System Services
- **Daily Challenges**: Personalized AI questions with reflection-based learning
- **Discovery Topics**: Context-aware topic suggestions for companion interactions
- **Health Monitoring**: Comprehensive system health checks with provider-specific diagnostics

**Section sources**
- [auth.py](file://backend/app/api/auth.py)
- [user.py](file://backend/app/api/user.py)
- [match.py](file://backend/app/api/match.py)
- [chat.py](file://backend/app/api/chat.py)
- [ai.py](file://backend/app/api/ai.py)
- [system.py](file://backend/app/api/system.py)

## Dependency Analysis
The unified API client system creates clear dependency relationships across the platform:

### Frontend Dependencies
- **API Modules**: All modules depend on the shared client and app store for consistent behavior
- **Type Dependencies**: Each module defines its own TypeScript interfaces for type safety
- **Service Integration**: Modules coordinate with backend services through well-defined endpoints

### Backend Dependencies
- **Route Dependencies**: All routes depend on service layer modules for business logic
- **Validation Dependencies**: Pydantic models ensure strict input/output validation
- **Database Dependencies**: SQLAlchemy sessions provide consistent database access patterns

### iOS Dependencies
- **Client Dependencies**: APIClient depends on build-configured base URL and token provider
- **Protocol Dependencies**: RealtimeEngineController depends on wire protocol and control plane client
- **State Dependencies**: Proper lifecycle management ensures resource cleanup and error recovery

```mermaid
graph LR
FE_Modules["Frontend API Modules"] --> FE_Client["Unified API Client"]
FE_Client --> FE_Store["App Store"]
BE_Routes["Backend Routes"] --> BE_Services["Service Layer"]
BE_Services --> BE_DB["Database Layer"]
iOS_APIClient["iOS APIClient"] --> iOS_WS["Realtime Engine"]
iOS_WS --> iOS_WP["Wire Protocol"]
iOS_WS --> iOS_CP["Control Plane Client"]
```

**Diagram sources**
- [client.ts:1-81](file://frontend/src/api/client.ts#L1-L81)
- [app.ts](file://frontend/src/store/app.ts)
- [auth.py](file://backend/app/api/auth.py)
- [auth_service.py](file://backend/app/services/auth_service.py)
- [Services.swift:86-133](file://ios/harmonix/harmonix/Services.swift#L86-L133)
- [RealtimeEngineController.swift:1-517](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L1-L517)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)

**Section sources**
- [client.ts:1-81](file://frontend/src/api/client.ts#L1-L81)
- [app.ts](file://frontend/src/store/app.ts)
- [auth.py](file://backend/app/api/auth.py)
- [auth_service.py](file://backend/app/services/auth_service.py)
- [Services.swift:86-133](file://ios/harmonix/harmonix/Services.swift#L86-L133)
- [RealtimeEngineController.swift:1-517](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L1-L517)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)

## Performance Considerations
The unified API client system introduces several performance optimizations:

### Frontend Optimizations
- **Client Reuse**: Single shared client reduces header duplication and improves consistency
- **Type Caching**: TypeScript interfaces enable compile-time optimization and better developer experience
- **Streaming Efficiency**: Specialized SSE handling minimizes memory usage for long-running streams
- **Error Early Exit**: Structured error handling prevents unnecessary processing of failed requests

### Backend Optimizations
- **Service Layer Caching**: Business logic services can implement caching strategies for expensive operations
- **Database Connection Pooling**: SQLAlchemy sessions provide efficient connection management
- **Asynchronous Processing**: Long-running tasks offloaded to background services
- **Pagination Strategy**: List endpoints implement efficient pagination for large datasets

### iOS Optimizations
- **WebSocket Lifecycle**: Careful connection management prevents resource leaks and improves reliability
- **Frame Encoding**: Efficient binary encoding reduces bandwidth usage for real-time communication
- **State Management**: Proper error recovery and retry mechanisms improve user experience

## Troubleshooting Guide
The unified API client system provides comprehensive debugging capabilities:

### Frontend Debugging
- **ApiError Analysis**: Inspect status, code, requestId, and details for precise diagnostics
- **Token Issues**: Verify token presence in store and Authorization header injection
- **Network Errors**: Confirm API_BASE_URL and CORS configuration
- **Streaming Issues**: Check EventSource URL construction and JWT token validity
- **Type Errors**: Leverage TypeScript compilation for early detection of type mismatches

### Backend Debugging
- **Authentication Failures**: Review auth service logic and token validation with proper error logging
- **Service Errors**: Check service layer for exceptions and validate Pydantic model constraints
- **Database Issues**: Monitor SQLAlchemy session usage and connection pooling
- **Streaming Problems**: Verify generator functions and proper SSE event formatting

### iOS Debugging
- **WebSocket Handshake**: Inspect HTTP status and headers during initial connection
- **Frame Decoding**: Validate wire protocol encoding and payload structure consistency
- **Memory Management**: Monitor connection lifecycle and proper cleanup of resources
- **Error Recovery**: Implement retry logic and graceful degradation for network failures

**Section sources**
- [client.ts:5-28](file://frontend/src/api/client.ts#L5-L28)
- [client.ts:30-81](file://frontend/src/api/client.ts#L30-L81)
- [app.ts](file://frontend/src/store/app.ts)
- [auth_service.py](file://backend/app/services/auth_service.py)
- [auth.py](file://backend/app/api/auth.py)
- [RealtimeEngineController.swift:1-517](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L1-L517)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)

## Conclusion
The Harmonix API integration leverages a comprehensive unified client system that provides consistent patterns across platforms with strong type safety and robust error handling. The new system features centralized authentication state management, modular domain APIs with comprehensive TypeScript interfaces, and seamless integration with backend services. The backend employs a service-layer architecture with strict validation and comprehensive error standardization. The iOS client implements a real-time engine with dedicated wire protocol support. Together, these components form a scalable and maintainable foundation for chat, user, match, authentication, AI, and companion interaction workflows, with clear extension points for future enhancements and comprehensive debugging capabilities.