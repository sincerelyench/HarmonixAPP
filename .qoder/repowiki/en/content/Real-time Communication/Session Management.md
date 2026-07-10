# Session Management

<cite>
**Referenced Files in This Document**
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [RealtimeEngineEvent.swift](file://ios/harmonix/harmonix/RealtimeEngineEvent.swift)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [heartbeat.py](file://backend/app/api/heartbeat.py)
- [heartbeat_service.py](file://backend/app/services/heartbeat_service.py)
- [request_context.py](file://backend/app/utils/request_context.py)
- [auth.py](file://backend/app/api/auth.py)
- [auth_service.py](file://backend/app/services/auth_service.py)
- [test_provider_session_broker.py](file://backend/tests/test_provider_session_broker.py)
- [test_heartbeat_api.py](file://backend/tests/test_heartbeat_api.py)
- [test_heartbeat_service.py](file://backend/tests/test_heartbeat_service.py)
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
This document describes session management for real-time communication in the project. It covers session lifecycle from creation to termination, request context handling, session state tracking, concurrent connection management, token management, expiration policies, cleanup procedures, and integration with authentication services and security measures. The focus is on the iOS real-time engine and the backend provider session broker, along with supporting heartbeat and authentication services.

## Project Structure
The session management spans two primary areas:
- iOS real-time engine: WebSocket transport, wire protocol framing, and session lifecycle orchestration.
- Backend provider session broker: issuing provider-specific session credentials and metadata for direct client-to-provider connections.

```mermaid
graph TB
subgraph "iOS Client"
A["RealtimeEngineController.swift"]
B["RealtimeWireProtocol.swift"]
C["RealtimeEngineEvent.swift"]
end
subgraph "Backend"
D["provider_session_broker.py"]
E["heartbeat.py"]
F["heartbeat_service.py"]
G["auth.py"]
H["auth_service.py"]
I["request_context.py"]
end
A --> |"WebSocket handshake<br/>headers and frames"| B
A --> |"events stream"| C
D --> |"provider session metadata"| A
E --> |"authorization via"| G
F --> |"business logic"| E
G --> |"auth middleware"| I
```

**Diagram sources**
- [RealtimeEngineController.swift:1-371](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L1-L371)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [RealtimeEngineEvent.swift](file://ios/harmonix/harmonix/RealtimeEngineEvent.swift)
- [provider_session_broker.py:1-56](file://backend/app/services/provider_session_broker.py#L1-L56)
- [heartbeat.py:1-47](file://backend/app/api/heartbeat.py#L1-L47)
- [heartbeat_service.py:64-93](file://backend/app/services/heartbeat_service.py#L64-L93)
- [auth.py](file://backend/app/api/auth.py)
- [auth_service.py](file://backend/app/services/auth_service.py)
- [request_context.py](file://backend/app/utils/request_context.py)

**Section sources**
- [RealtimeEngineController.swift:1-371](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L1-L371)
- [provider_session_broker.py:1-56](file://backend/app/services/provider_session_broker.py#L1-L56)

## Core Components
- iOS RealtimeEngineController: Manages WebSocket connection, session establishment, sending audio/text events, and graceful disconnection. Tracks connection state and session ID.
- RealtimeWireProtocol: Encodes/decodes client requests and media frames for the real-time transport.
- ProviderSessionBroker: Issues provider sessions with credentials and metadata for direct client connections.
- Heartbeat API and Service: Provide authorization checks and message operations used during sessions.
- Authentication API and Service: Enforce user identity and permissions for protected endpoints.
- Request Context Utility: Centralizes contextual request metadata for downstream services.

**Section sources**
- [RealtimeEngineController.swift:34-127](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L34-L127)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [provider_session_broker.py:37-56](file://backend/app/services/provider_session_broker.py#L37-L56)
- [heartbeat.py:1-47](file://backend/app/api/heartbeat.py#L1-L47)
- [heartbeat_service.py:64-93](file://backend/app/services/heartbeat_service.py#L64-L93)
- [auth.py](file://backend/app/api/auth.py)
- [auth_service.py](file://backend/app/services/auth_service.py)
- [request_context.py](file://backend/app/utils/request_context.py)

## Architecture Overview
The real-time session architecture integrates client-side orchestration with backend credential issuance and server-side authorization.

```mermaid
sequenceDiagram
participant Client as "iOS Client"
participant Engine as "RealtimeEngineController"
participant WS as "WebSocket Transport"
participant Broker as "ProviderSessionBroker"
participant Backend as "Backend API"
Client->>Engine : Initialize controller
Engine->>Broker : Request provider session metadata
Broker-->>Engine : ProviderSession (ws_url, tokens, ids)
Engine->>WS : Configure request with headers (tokens, ids)
Engine->>WS : Send StartConnection
WS-->>Engine : ConnectionStarted
Engine->>WS : Send StartSession (sessionID)
WS-->>Engine : SessionStarted
Engine->>WS : Stream audio/text frames
Engine->>WS : Send FinishSession / FinishConnection
Engine->>WS : Cancel task and cleanup
```

**Diagram sources**
- [RealtimeEngineController.swift:91-127](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L91-L127)
- [provider_session_broker.py:45-56](file://backend/app/services/provider_session_broker.py#L45-L56)

## Detailed Component Analysis

### iOS RealtimeEngineController
Responsibilities:
- Establishes a WebSocket connection with provider-specific headers.
- Sends lifecycle commands: StartConnection, StartSession, FinishSession, FinishConnection.
- Streams audio and text events bound to the active session.
- Tracks connection state, session ID, and sequence numbers.
- Handles receive loop and error propagation via an events stream.

Key behaviors:
- Header injection includes identifiers and tokens for provider authentication.
- Session state transitions are guarded by open/closed flags and established markers.
- Disconnection cancels the WebSocket task and invalidates the session.

```mermaid
classDiagram
class RealtimeEngineController {
-webSocket
-session
-continuation
-connectID
-currentSessionID
-isOpen
-clientSeq
-sessionEstablished
+events() AsyncThrowingStream
+connect(endpoint, headers) async
+sendAudio(data) async
+sendTextInput(text) async
+sendSayHello(text) async
+disconnect() async
-sendStartConnection() async throws
-sendFinishSession() async throws
-sendFinishConnection() async throws
-receiveLoop() async
}
```

**Diagram sources**
- [RealtimeEngineController.swift:34-371](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L34-L371)

**Section sources**
- [RealtimeEngineController.swift:34-127](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L34-L127)
- [RealtimeEngineController.swift:204-248](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L204-L248)
- [RealtimeEngineController.swift:256-357](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L256-L357)
- [RealtimeEngineController.swift:361-371](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L361-L371)

### RealtimeWireProtocol
Responsibilities:
- Encodes client requests and media frames with sequence numbers, event types, and session identifiers.
- Provides framing for audio-only pushes and JSON payloads.

Integration:
- Used by the controller to construct outbound frames for lifecycle and media events.

**Section sources**
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)

### ProviderSessionBroker
Responsibilities:
- Issues provider sessions containing provider metadata, connection mode, WebSocket endpoint, and credentials.
- Returns session tokens and identifiers required by the client for direct provider connections.
- Supports different modes (e.g., listening record) and delegates to provider-specific issuers.

```mermaid
classDiagram
class ProviderSessionBroker {
+issue_session(user_id, mode, provider, match_id) ProviderSession
}
class ProviderSession {
+provider
+connection_mode
+ws_url
+ws_uri
+api_key
+app_id
+app_key
+access_token
+resource_id
+session_token
+expires_at
+provider_session_id
+start_engine_payload
}
ProviderSessionBroker --> ProviderSession : "creates"
```

**Diagram sources**
- [provider_session_broker.py:37-56](file://backend/app/services/provider_session_broker.py#L37-L56)
- [provider_session_broker.py:20-35](file://backend/app/services/provider_session_broker.py#L20-L35)

**Section sources**
- [provider_session_broker.py:45-56](file://backend/app/services/provider_session_broker.py#L45-L56)
- [provider_session_broker.py:20-35](file://backend/app/services/provider_session_broker.py#L20-L35)

### Heartbeat API and Service
Responsibilities:
- Provide authorization-checked endpoints for heartbeat-related operations.
- Enforce membership and status constraints for match-based messaging.
- Clean content validation and persistence.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "heartbeat.py"
participant Service as "heartbeat_service.py"
participant Auth as "auth.py"
participant Ctx as "request_context.py"
Client->>API : GET /heartbeat/{match_id}/messages
API->>Ctx : Extract request context
API->>Auth : get_current_user()
Auth-->>API : user_id
API->>Service : list_messages(db, match_id, user_id)
Service-->>API : messages
API-->>Client : HeartbeatMessageListResponse
```

**Diagram sources**
- [heartbeat.py:31-47](file://backend/app/api/heartbeat.py#L31-L47)
- [heartbeat_service.py:64-93](file://backend/app/services/heartbeat_service.py#L64-L93)
- [auth.py](file://backend/app/api/auth.py)
- [request_context.py](file://backend/app/utils/request_context.py)

**Section sources**
- [heartbeat.py:22-47](file://backend/app/api/heartbeat.py#L22-L47)
- [heartbeat_service.py:64-93](file://backend/app/services/heartbeat_service.py#L64-L93)
- [test_heartbeat_api.py:59-86](file://backend/tests/test_heartbeat_api.py#L59-L86)
- [test_heartbeat_service.py:18-41](file://backend/tests/test_heartbeat_service.py#L18-L41)

### Authentication Integration
Responsibilities:
- Authentication middleware enforces user identity for protected endpoints.
- Request context utility centralizes contextual metadata extraction for downstream services.

```mermaid
flowchart TD
Start(["Incoming Request"]) --> GetAuth["auth.py get_current_user()"]
GetAuth --> Ctx["request_context.py extract context"]
Ctx --> Handler["Route Handler"]
Handler --> Service["Service Layer"]
Service --> End(["Response"])
```

**Diagram sources**
- [auth.py](file://backend/app/api/auth.py)
- [request_context.py](file://backend/app/utils/request_context.py)

**Section sources**
- [auth.py](file://backend/app/api/auth.py)
- [request_context.py](file://backend/app/utils/request_context.py)

## Dependency Analysis
- iOS controller depends on wire protocol for framing and on provider session broker for credentials.
- Backend API depends on authentication middleware and request context for authorization and context extraction.
- Heartbeat service depends on database session and authorization checks.

```mermaid
graph LR
Engine["RealtimeEngineController"] --> Proto["RealtimeWireProtocol"]
Engine --> Broker["ProviderSessionBroker"]
API["heartbeat.py"] --> Auth["auth.py"]
API --> Ctx["request_context.py"]
API --> Service["heartbeat_service.py"]
```

**Diagram sources**
- [RealtimeEngineController.swift:34-127](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L34-L127)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [provider_session_broker.py:37-56](file://backend/app/services/provider_session_broker.py#L37-L56)
- [heartbeat.py:1-47](file://backend/app/api/heartbeat.py#L1-L47)
- [auth.py](file://backend/app/api/auth.py)
- [request_context.py](file://backend/app/utils/request_context.py)
- [heartbeat_service.py:64-93](file://backend/app/services/heartbeat_service.py#L64-L93)

**Section sources**
- [RealtimeEngineController.swift:34-127](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L34-L127)
- [provider_session_broker.py:37-56](file://backend/app/services/provider_session_broker.py#L37-L56)
- [heartbeat.py:1-47](file://backend/app/api/heartbeat.py#L1-L47)
- [auth.py](file://backend/app/api/auth.py)
- [request_context.py](file://backend/app/utils/request_context.py)
- [heartbeat_service.py:64-93](file://backend/app/services/heartbeat_service.py#L64-L93)

## Performance Considerations
- Minimize round-trips by batching lifecycle commands and reusing the WebSocket connection.
- Use non-blocking send/receive loops to avoid UI thread blocking on the iOS side.
- Apply backpressure on audio/text input to prevent overwhelming the provider pipeline.
- Cache provider session metadata when safe and appropriate to reduce repeated issuance overhead.
- Monitor connection timeouts and retry strategies for resilient real-time transport.

## Troubleshooting Guide
Common issues and diagnostics:
- WebSocket handshake failures: Inspect HTTP status codes and headers logged during handshake.
- Session not established: Verify StartSession was sent after ConnectionStarted and that session ID is set.
- Audio/text send failures: Confirm the session is established and the socket is open before sending.
- Provider session issuance errors: Validate provider configuration and credentials; see test fixtures for expected settings.
- Authorization errors: Ensure authentication middleware is invoked and user context is present for protected endpoints.

Diagnostics references:
- Handshake and connection logs in the controller’s debug trace.
- Provider session settings snapshot and restoration in tests.
- Heartbeat permission and validation errors surfaced by service and API layers.

**Section sources**
- [RealtimeEngineController.swift:8-32](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L8-L32)
- [RealtimeEngineController.swift:361-371](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L361-L371)
- [test_provider_session_broker.py:8-30](file://backend/tests/test_provider_session_broker.py#L8-L30)
- [heartbeat.py:43-46](file://backend/app/api/heartbeat.py#L43-L46)
- [heartbeat_service.py:81-83](file://backend/app/services/heartbeat_service.py#L81-L83)

## Conclusion
The session management system combines an iOS-driven real-time engine with backend provider session issuance and robust authorization. The controller orchestrates lifecycle events, encodes frames, and manages connection state, while the backend supplies provider credentials and enforces access control. Together, they enable secure, reliable real-time communication with clear separation of concerns and observable behavior for diagnostics and maintenance.