# Real-time Communication

<cite>
**Referenced Files in This Document**
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [GzipCodec.swift](file://ios/harmonix/harmonix/GzipCodec.swift)
- [heartbeat.py](file://backend/app/api/heartbeat.py)
- [heartbeat.py](file://backend/app/schemas/heartbeat.py)
- [event.py](file://backend/app/models/event.py)
- [heartbeat_service.py](file://backend/app/services/heartbeat_service.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [verification.py](file://backend/app/api/verification.py)
- [models.swift](file://ios/harmonix/harmonix/Models.swift)
- [ios-realtime-progress.md](file://docs/ios-realtime-progress.md)
- [ai-conversation-verification-matrix.md](file://docs/ai-conversation-verification-matrix.md)
- [smoke_e2e.py](file://backend/scripts/smoke_e2e.py)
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
This document describes the real-time communication systems in Harmonix, focusing on the iOS client’s WebSocket transport, wire protocol framing, session lifecycle, and backend heartbeat and event services. It explains the event-driven architecture, message protocols, state synchronization across platforms, connection lifecycle management, error recovery strategies, performance optimizations, and security measures for real-time communications.

## Project Structure
Harmonix implements real-time features across three layers:
- iOS client: WebSocket transport controller, wire protocol encoders/decoders, and codec utilities.
- Backend services: heartbeat API and service, event model, and provider session broker.
- Cross-platform models: shared response models for heartbeat confirmations and verification status.

```mermaid
graph TB
subgraph "iOS Client"
RTC["RealtimeEngineController.swift"]
RWP["RealtimeWireProtocol.swift"]
SWP["SAUCWireProtocol.swift"]
GZC["GzipCodec.swift"]
end
subgraph "Backend"
HB_API["api/heartbeat.py"]
HB_SVC["services/heartbeat_service.py"]
EVT["models/event.py"]
PSB["services/provider_session_broker.py"]
end
subgraph "Shared Models"
IOS_MODELS["ios/harmonix/harmonix/Models.swift"]
end
RTC --> RWP
RTC --> SWP
RTC --> GZC
RTC -- "WebSocket frames" --> HB_API
HB_API --> HB_SVC
HB_SVC --> EVT
HB_API --> PSB
IOS_MODELS -. "response models" .- HB_API
```

**Diagram sources**
- [RealtimeEngineController.swift:1-371](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L1-L371)
- [RealtimeWireProtocol.swift:1-251](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift#L1-L251)
- [SAUCWireProtocol.swift:32-216](file://ios/harmonix/harmonix/SAUCWireProtocol.swift#L32-L216)
- [GzipCodec.swift](file://ios/harmonix/harmonix/GzipCodec.swift)
- [heartbeat.py](file://backend/app/api/heartbeat.py)
- [heartbeat_service.py](file://backend/app/services/heartbeat_service.py)
- [event.py](file://backend/app/models/event.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [models.swift:1086-1148](file://ios/harmonix/harmonix/Models.swift#L1086-L1148)

**Section sources**
- [RealtimeEngineController.swift:1-371](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L1-L371)
- [RealtimeWireProtocol.swift:1-251](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift#L1-L251)
- [SAUCWireProtocol.swift:32-216](file://ios/harmonix/harmonix/SAUCWireProtocol.swift#L32-L216)
- [heartbeat.py](file://backend/app/api/heartbeat.py)
- [heartbeat_service.py](file://backend/app/services/heartbeat_service.py)
- [event.py](file://backend/app/models/event.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [models.swift:1086-1148](file://ios/harmonix/harmonix/Models.swift#L1086-L1148)

## Core Components
- iOS WebSocket Engine Controller: Manages connection establishment, session handshake, message send/receive loops, graceful disconnect, and debug tracing.
- Real-time Wire Protocol: Encodes/decodes frames with versioned headers, optional sequence numbers, event IDs, serialization, and compression flags.
- SAUC Wire Protocol: Encodes/decodes client requests and parses server responses with sequence, event, and JSON payload handling.
- Backend Heartbeat API and Service: Provides heartbeat endpoints and service logic for match eligibility and confirmation.
- Event Model: Defines event records persisted for real-time activity.
- Provider Session Broker: Coordinates runtime sessions with external providers.
- Shared Models: Decodable models for heartbeat confirmations and verification responses.

**Section sources**
- [RealtimeEngineController.swift:1-371](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L1-L371)
- [RealtimeWireProtocol.swift:1-251](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift#L1-L251)
- [SAUCWireProtocol.swift:32-216](file://ios/harmonix/harmonix/SAUCWireProtocol.swift#L32-L216)
- [heartbeat.py](file://backend/app/api/heartbeat.py)
- [heartbeat_service.py](file://backend/app/services/heartbeat_service.py)
- [event.py](file://backend/app/models/event.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [models.swift:1086-1148](file://ios/harmonix/harmonix/Models.swift#L1086-L1148)

## Architecture Overview
The real-time system is event-driven and layered:
- iOS client initiates a WebSocket session, sends connection/session control frames, and streams audio/text payloads framed by the wire protocol.
- Backend services process heartbeat requests, maintain session state, and persist events.
- Responses are streamed back to the client with sequence and event metadata, enabling resumable, ordered delivery.
- Security and verification are enforced via backend endpoints and admin review controls.

```mermaid
sequenceDiagram
participant IOS as "iOS Client"
participant WS as "WebSocket Transport"
participant API as "Backend Heartbeat API"
participant SVC as "Heartbeat Service"
participant DB as "Event Store"
IOS->>WS : "StartConnection"
WS->>API : "HTTP Upgrade to WebSocket"
API-->>WS : "Handshake OK"
IOS->>WS : "StartSession (event=100+)"
WS->>API : "Heartbeat Request"
API->>SVC : "Validate match eligibility"
SVC->>DB : "Persist event"
SVC-->>API : "Confirmation"
API-->>WS : "Heartbeat Confirm Response"
WS-->>IOS : "Deliver response packet"
IOS->>WS : "FinishSession / FinishConnection"
WS-->>IOS : "Disconnect"
```

**Diagram sources**
- [RealtimeEngineController.swift:256-357](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L256-L357)
- [RealtimeWireProtocol.swift:64-90](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift#L64-L90)
- [heartbeat.py](file://backend/app/api/heartbeat.py)
- [heartbeat_service.py](file://backend/app/services/heartbeat_service.py)
- [event.py](file://backend/app/models/event.py)

## Detailed Component Analysis

### iOS WebSocket Engine Controller
Responsibilities:
- Establishes WebSocket connection and handles HTTP upgrade responses.
- Implements connection/session control messages: StartConnection, StartSession, FinishSession, FinishConnection.
- Encodes and sends JSON payloads using the real-time wire protocol.
- Runs a receive loop to decode incoming frames and emit events.
- Provides graceful disconnect with cleanup of socket and session resources.

Key behaviors:
- Sequence management for outbound frames.
- Conditional sending gated by connection and session state.
- Debug tracing and error propagation via a continuation stream.

```mermaid
flowchart TD
Start(["Connect"]) --> SendStartConnection["Send StartConnection"]
SendStartConnection --> Open{"WebSocket Open?"}
Open --> |No| Error["Emit error and finish"]
Open --> |Yes| ReceiveLoop["Receive Loop"]
ReceiveLoop --> Decode["Decode Frame"]
Decode --> Type{"Message Type"}
Type --> |Response| Dispatch["Dispatch to UI/Engine"]
Type --> |Error| HandleErr["Handle Error"]
Dispatch --> ReceiveLoop
HandleErr --> ReceiveLoop
ReceiveLoop --> Disconnect{"Disconnect requested?"}
Disconnect --> |Yes| SendFinishSession["Send FinishSession"]
SendFinishSession --> SendFinishConnection["Send FinishConnection"]
SendFinishConnection --> Cleanup["Cancel socket and invalidate session"]
Cleanup --> End(["Done"])
```

**Diagram sources**
- [RealtimeEngineController.swift:204-248](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L204-L248)
- [RealtimeEngineController.swift:361-371](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L361-L371)

**Section sources**
- [RealtimeEngineController.swift:1-371](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L1-L371)

### Real-time Wire Protocol
Responsibilities:
- Builds protocol headers with version, message type, flags, serialization, and compression.
- Encodes/decodes frames with optional sequence number and event ID.
- Supports connect/session-scoped identifiers embedded in frames.
- Provides parsing of payload length and payload data.

Key elements:
- Message types: full client request, audio-only request, full server response, audio-only response, error.
- Flags: positive/negative sequence, last-frame marker, presence of event.
- Serialization: JSON or raw.
- Compression: GZIP.

```mermaid
classDiagram
class RealtimeWireProtocol {
+buildHeader(messageType, flags, serialization, compression) Data
+buildFlags(sequence, event) FrameFlags
+encodeFullClientRequest(seq, event, connectID, sessionID, payload) Data
+encodeJsonPush(sessionID, jsonPayload, event) Data
+parseFrame(data) ResponsePacket
}
class ResponsePacket {
+messageType
+sequence
+event
+errorCode
+errorMessage
+connectID
+sessionID
+payload
}
RealtimeWireProtocol --> ResponsePacket : "produces"
```

**Diagram sources**
- [RealtimeWireProtocol.swift:64-90](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift#L64-L90)
- [RealtimeWireProtocol.swift:227-251](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift#L227-L251)

**Section sources**
- [RealtimeWireProtocol.swift:1-251](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift#L1-L251)

### SAUC Wire Protocol
Responsibilities:
- Encodes full client requests with sequence, UID, and model name.
- Parses server responses including sequence, event, code, and JSON payload.
- Applies GZIP decompression and JSON parsing for payloads.
- Emits structured errors for malformed headers, decompression failures, and JSON parsing errors.

```mermaid
flowchart TD
Encode["Encode Full Client Request"] --> Header["Build Header<br/>+ Flags + Serialization + Compression"]
Header --> Seq["Append Sequence"]
Seq --> Payload["Compress JSON Payload"]
Payload --> Frame["Assemble Frame"]
Parse["Parse Response"] --> CheckHeader["Validate Header Size"]
CheckHeader --> ExtractMeta["Extract Flags, Event, Code"]
ExtractMeta --> Decompress["Decompress Payload"]
Decompress --> JSON["Parse JSON"]
JSON --> Done["Return ResponsePacket"]
```

**Diagram sources**
- [SAUCWireProtocol.swift:54-62](file://ios/harmonix/harmonix/SAUCWireProtocol.swift#L54-L62)
- [SAUCWireProtocol.swift:110-183](file://ios/harmonix/harmonix/SAUCWireProtocol.swift#L110-L183)
- [GzipCodec.swift](file://ios/harmonix/harmonix/GzipCodec.swift)

**Section sources**
- [SAUCWireProtocol.swift:32-216](file://ios/harmonix/harmonix/SAUCWireProtocol.swift#L32-L216)
- [GzipCodec.swift](file://ios/harmonix/harmonix/GzipCodec.swift)

### Backend Heartbeat API and Service
Responsibilities:
- Exposes endpoints to handle heartbeat requests and confirmations.
- Validates match eligibility and persists events.
- Integrates with the provider session broker for runtime coordination.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Heartbeat API"
participant Svc as "Heartbeat Service"
participant DB as "Event Model"
Client->>API : "Heartbeat Request"
API->>Svc : "Validate match eligibility"
Svc->>DB : "Insert event record"
Svc-->>API : "Heartbeat confirmation"
API-->>Client : "HeartbeatConfirmResponse"
```

**Diagram sources**
- [heartbeat.py](file://backend/app/api/heartbeat.py)
- [heartbeat_service.py](file://backend/app/services/heartbeat_service.py)
- [event.py](file://backend/app/models/event.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)

**Section sources**
- [heartbeat.py](file://backend/app/api/heartbeat.py)
- [heartbeat_service.py](file://backend/app/services/heartbeat_service.py)
- [event.py](file://backend/app/models/event.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)

### Cross-Platform Models
Responsibilities:
- Define decodable models for heartbeat confirmations and verification responses used by the iOS client.

```mermaid
classDiagram
class HeartbeatConfirmResponse {
+matchId : Int
+status : String
+confirmedUserIds : [Int]
}
class VerifyDocumentItem {
+docType : String
+status : String
+reviewerNote : String?
}
class VerifyStatusResponse {
+userId : Int
+documents : [VerifyDocumentItem]
}
```

**Diagram sources**
- [models.swift:1106-1138](file://ios/harmonix/harmonix/Models.swift#L1106-L1138)
- [models.swift:1118-1148](file://ios/harmonix/harmonix/Models.swift#L1118-L1148)

**Section sources**
- [models.swift:1086-1148](file://ios/harmonix/harmonix/Models.swift#L1086-L1148)

## Dependency Analysis
- iOS client depends on:
  - RealtimeWireProtocol for frame construction and parsing.
  - SAUCWireProtocol for auxiliary request encoding and response parsing.
  - GzipCodec for payload compression/decompression.
  - URLSessionWebSocketTask for transport.
- Backend depends on:
  - SQLAlchemy models for persistence.
  - Services for business logic.
  - Provider session broker for runtime orchestration.

```mermaid
graph LR
RTC["RealtimeEngineController"] --> RWP["RealtimeWireProtocol"]
RTC --> SWP["SAUCWireProtocol"]
RTC --> GZC["GzipCodec"]
HB_API["heartbeat.py"] --> HB_SVC["heartbeat_service.py"]
HB_SVC --> EVT["event.py"]
HB_API --> PSB["provider_session_broker.py"]
```

**Diagram sources**
- [RealtimeEngineController.swift:1-371](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L1-L371)
- [RealtimeWireProtocol.swift:1-251](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift#L1-L251)
- [SAUCWireProtocol.swift:32-216](file://ios/harmonix/harmonix/SAUCWireProtocol.swift#L32-L216)
- [GzipCodec.swift](file://ios/harmonix/harmonix/GzipCodec.swift)
- [heartbeat.py](file://backend/app/api/heartbeat.py)
- [heartbeat_service.py](file://backend/app/services/heartbeat_service.py)
- [event.py](file://backend/app/models/event.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)

**Section sources**
- [RealtimeEngineController.swift:1-371](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L1-L371)
- [RealtimeWireProtocol.swift:1-251](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift#L1-L251)
- [SAUCWireProtocol.swift:32-216](file://ios/harmonix/harmonix/SAUCWireProtocol.swift#L32-L216)
- [heartbeat.py](file://backend/app/api/heartbeat.py)
- [heartbeat_service.py](file://backend/app/services/heartbeat_service.py)
- [event.py](file://backend/app/models/event.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)

## Performance Considerations
- Payload compression: Use GZIP for JSON payloads to reduce bandwidth.
- Minimal headers: Protocol supports compact headers with optional fields to minimize overhead.
- Ordered delivery: Sequence numbers enable reliable reordering and partial loss recovery.
- Backpressure awareness: Client-side receive loop guards against repeated errors and exits gracefully.
- Offload heavy work: Keep WebSocket receive loop non-blocking; delegate CPU-intensive tasks to background queues.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and recovery strategies:
- WebSocket receive errors: The receive loop emits a debug trace and an error event, then exits the loop to trigger disconnection.
- Handshake failures: Inspect HTTP status and headers during the delegate callback to diagnose upgrade problems.
- Session teardown: Ensure FinishSession is sent before FinishConnection to properly terminate the session.
- Payload parsing failures: Validate JSON payloads and compression flags; fall back to raw payloads if needed.
- Backend heartbeat validation: Confirm match eligibility and event persistence; inspect logs for service errors.

**Section sources**
- [RealtimeEngineController.swift:8-18](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L8-L18)
- [RealtimeEngineController.swift:361-371](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L361-L371)
- [SAUCWireProtocol.swift:32-44](file://ios/harmonix/harmonix/SAUCWireProtocol.swift#L32-L44)

## Conclusion
Harmonix’s real-time system combines a robust iOS WebSocket engine with a custom wire protocol and backend heartbeat services. The design emphasizes event-driven messaging, ordered delivery, compression, and resilient lifecycle management. Security and verification are integrated via backend endpoints and admin-controlled reviews. Ongoing hardening efforts focus on abuse limits, structured error mapping, and contract testing for session resumption.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Security Measures for Real-time Communications
- Admin review controls: Verification endpoints enforce HMAC-based admin key checks to prevent timing-based key enumeration.
- Structured error mapping: iOS UI can map voice control-plane-specific error codes for clearer diagnostics.
- Abuse prevention: Planned auth/limits beyond per-turn intervals, including IP/user/session quotas.

**Section sources**
- [verification.py:116-122](file://backend/app/api/verification.py#L116-L122)
- [ios-realtime-progress.md:130-135](file://docs/ios-realtime-progress.md#L130-L135)

### Verification Matrix for Real-time Features
- Manual verification targets include real-device voice-first continuity, onboarding-to-chat-to-voice loops, and listening-record mode writes.
- Remaining checks highlight provider/runtime behavior under actual connection failure and interruption scenarios.

**Section sources**
- [ai-conversation-verification-matrix.md:79-99](file://docs/ai-conversation-verification-matrix.md#L79-L99)

### End-to-End Smoke Test References
- The smoke test exercises verification status retrieval and admin review patching, ensuring backend verification endpoints integrate with the broader system.

**Section sources**
- [smoke_e2e.py:212-237](file://backend/scripts/smoke_e2e.py#L212-L237)