# WebSocket Implementation

<cite>
**Referenced Files in This Document**
- [main.py](file://backend/app/main.py)
- [voice.py](file://backend/app/api/voice.py)
- [chat.py](file://backend/app/api/chat.py)
- [conversation.py](file://backend/app/api/conversation.py)
- [chat_service.py](file://backend/app/services/chat_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)
- [verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)
- [test_provider_session_broker.py](file://backend/tests/test_provider_session_broker.py)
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
This document provides comprehensive documentation for the WebSocket implementation in Harmonix, focusing on real-time bidirectional communication between clients and the server. It covers connection establishment, message handling patterns, event-driven architecture for chat functionality, message routing, broadcast mechanisms, connection lifecycle management, serialization formats, error handling strategies, and integration with chat services and conversation management systems.

## Project Structure
Harmonix implements WebSocket functionality across three primary layers:
- Backend API and services: Provides WebSocket endpoints and chat/conversation services.
- iOS client: Implements a WebSocket client with a custom wire protocol for real-time audio and text events.
- Test and verification scripts: Validate WebSocket connectivity and session modes.

```mermaid
graph TB
subgraph "Backend"
MAIN["main.py"]
VOICE_API["api/voice.py"]
CHAT_API["api/chat.py"]
CONV_API["api/conversation.py"]
CHAT_SRV["services/chat_service.py"]
CONV_SRV["services/conversation_service.py"]
PSB["services/provider_session_broker.py"]
end
subgraph "iOS Client"
RTC["RealtimeEngineController.swift"]
RWP["RealtimeWireProtocol.swift"]
VCV["VoiceChatView.swift"]
end
subgraph "Verification"
VERIFY["scripts/verify_doubao_stack.py"]
TEST_PSB["tests/test_provider_session_broker.py"]
end
RTC --> RWP
VCV --> RTC
MAIN --> VOICE_API
VOICE_API --> CHAT_SRV
VOICE_API --> CONV_SRV
VOICE_API --> PSB
VERIFY --> VOICE_API
TEST_PSB --> PSB
```

**Diagram sources**
- [main.py](file://backend/app/main.py)
- [voice.py](file://backend/app/api/voice.py)
- [chat.py](file://backend/app/api/chat.py)
- [conversation.py](file://backend/app/api/conversation.py)
- [chat_service.py](file://backend/app/services/chat_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)
- [verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)
- [test_provider_session_broker.py](file://backend/tests/test_provider_session_broker.py)

**Section sources**
- [main.py](file://backend/app/main.py)
- [voice.py](file://backend/app/api/voice.py)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)

## Core Components
- WebSocket endpoint in the backend: Exposes a WebSocket route for real-time audio/text sessions.
- iOS WebSocket client: Manages connection lifecycle, encodes/decodes messages using a custom wire protocol, and streams events to UI components.
- Chat service: Handles chat-related operations and integrates with WebSocket sessions.
- Conversation service: Manages conversation state and persistence during WebSocket sessions.
- Provider session broker: Selects connection modes (e.g., direct WebSocket ASR) and coordinates session lifecycle.
- Verification scripts: Validate WebSocket handshake and session behavior.

**Section sources**
- [voice.py](file://backend/app/api/voice.py)
- [chat_service.py](file://backend/app/services/chat_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)

## Architecture Overview
The WebSocket architecture follows an event-driven model:
- Clients establish a WebSocket connection to the backend.
- The backend routes incoming messages to appropriate handlers (chat/conversation services).
- Events are encoded/decoded using a custom wire protocol on the iOS client.
- Sessions are managed via a provider session broker, supporting direct WebSocket ASR mode.
- Broadcast-like behavior is achieved through conversation-scoped routing and event distribution.

```mermaid
sequenceDiagram
participant Client as "iOS Client"
participant WS as "WebSocket Endpoint"
participant Broker as "Provider Session Broker"
participant Chat as "Chat Service"
participant Conv as "Conversation Service"
Client->>WS : "StartConnection"
WS->>Broker : "Select connection mode"
Broker-->>WS : "Mode : direct_websocket_asr"
WS-->>Client : "ConnectionStarted"
Client->>WS : "Text/Speech Events"
WS->>Chat : "Route to chat handler"
Chat->>Conv : "Persist/update conversation"
Conv-->>WS : "Conversation state"
WS-->>Client : "Events/Responses"
Client->>WS : "FinishSession/FinishConnection"
WS-->>Client : "ConnectionFinished"
```

**Diagram sources**
- [voice.py](file://backend/app/api/voice.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [chat_service.py](file://backend/app/services/chat_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)

## Detailed Component Analysis

### Backend WebSocket Endpoint
The backend exposes a WebSocket route for real-time audio/text sessions. It integrates with chat and conversation services to manage session state and persist messages.

```mermaid
flowchart TD
Start(["WebSocket Request"]) --> Validate["Validate Headers/Auth"]
Validate --> Mode{"Connection Mode"}
Mode --> |Direct WebSocket ASR| SetupASR["Setup ASR Handler"]
Mode --> |Other| SetupDefault["Setup Default Handler"]
SetupASR --> Route["Route Messages to Handlers"]
SetupDefault --> Route
Route --> Persist["Persist/Update Conversation"]
Persist --> Respond["Send Responses/Events"]
Respond --> End(["Close/Continue Session"])
```

**Diagram sources**
- [voice.py](file://backend/app/api/voice.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)

**Section sources**
- [voice.py](file://backend/app/api/voice.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)

### iOS WebSocket Client
The iOS client manages WebSocket lifecycle and implements a custom wire protocol for encoding/decoding frames. It supports sending text input, initiating sessions, and handling received packets.

```mermaid
classDiagram
class RealtimeEngineController {
+String connectID
+String currentSessionID
+Bool isOpen
+Bool sessionEstablished
+sendStartConnection()
+sendTextInput(text)
+sendSayHello(text)
+sendFinishSession()
+sendFinishConnection()
+disconnect()
-receiveLoop()
-handlePacket(packet)
}
class RealtimeWireProtocol {
+encodeFullClientRequest(...)
+encodeJsonPush(...)
+decodeResponse(data)
}
RealtimeEngineController --> RealtimeWireProtocol : "encodes/decodes frames"
```

**Diagram sources**
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)

**Section sources**
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)

### Message Serialization and Wire Protocol
The iOS client uses a custom wire protocol to encode requests and decode responses. Frames carry metadata such as sequence numbers, event types, and JSON payloads. The backend decodes these frames and routes them to appropriate handlers.

```mermaid
sequenceDiagram
participant Client as "iOS Client"
participant Proto as "RealtimeWireProtocol"
participant Server as "Backend Handler"
Client->>Proto : "encodeFullClientRequest(event=1, payload)"
Proto-->>Client : "Frame"
Client->>Server : "WebSocket Send Frame"
Server->>Proto : "decodeResponse(frame)"
Proto-->>Server : "Parsed Packet"
Server-->>Client : "Encoded Response"
```

**Diagram sources**
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [voice.py](file://backend/app/api/voice.py)

**Section sources**
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [voice.py](file://backend/app/api/voice.py)

### Event-Driven Chat and Conversation Management
Chat and conversation services coordinate message routing and persistence during WebSocket sessions. Events are routed to handlers that update conversation state and respond to clients.

```mermaid
flowchart TD
Event["Incoming Event"] --> Parse["Parse Wire Protocol Frame"]
Parse --> Route{"Route by Event Type"}
Route --> |Text/Speech| ChatHandler["Chat Handler"]
Route --> |Session Control| SessionHandler["Session Handler"]
ChatHandler --> UpdateConv["Update Conversation State"]
SessionHandler --> ManageSession["Manage Session Lifecycle"]
UpdateConv --> Respond["Respond to Client"]
ManageSession --> Respond
```

**Diagram sources**
- [chat_service.py](file://backend/app/services/chat_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [voice.py](file://backend/app/api/voice.py)

**Section sources**
- [chat_service.py](file://backend/app/services/chat_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [voice.py](file://backend/app/api/voice.py)

### Connection Lifecycle Management
The connection lifecycle spans initiation, session establishment, ongoing communication, and termination. The iOS client ensures proper sequencing of lifecycle events and handles errors gracefully.

```mermaid
stateDiagram-v2
[*] --> Idle
Idle --> Connecting : "StartConnection"
Connecting --> Connected : "ConnectionStarted"
Connected --> SessionActive : "Session Established"
SessionActive --> SessionActive : "Handle Events"
SessionActive --> Disconnecting : "FinishSession"
Disconnecting --> Closing : "FinishConnection"
Closing --> Idle : "ConnectionFinished"
Connected --> Error : "ConnectionFailed"
Error --> Idle : "Reset"
```

**Diagram sources**
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)

**Section sources**
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)

### Broadcast Mechanisms
Broadcast-like behavior is achieved by routing events to conversation-scoped handlers. While not traditional pub/sub broadcasting, the system ensures that relevant participants receive updates based on conversation context.

**Section sources**
- [chat_service.py](file://backend/app/services/chat_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)

## Dependency Analysis
The WebSocket implementation depends on several backend services and iOS components. The provider session broker selects the appropriate connection mode, influencing how WebSocket frames are handled.

```mermaid
graph TB
VoiceAPI["api/voice.py"] --> ChatService["services/chat_service.py"]
VoiceAPI --> ConvService["services/conversation_service.py"]
VoiceAPI --> PSB["services/provider_session_broker.py"]
PSB --> VoiceAPI
IOSClient["RealtimeEngineController.swift"] --> WireProto["RealtimeWireProtocol.swift"]
IOSClient --> VoiceAPI
```

**Diagram sources**
- [voice.py](file://backend/app/api/voice.py)
- [chat_service.py](file://backend/app/services/chat_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)

**Section sources**
- [voice.py](file://backend/app/api/voice.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)

## Performance Considerations
- Minimize payload sizes by using compact JSON structures and efficient binary framing where applicable.
- Batch small events to reduce overhead and improve throughput.
- Implement backpressure handling to avoid overwhelming the client or server during bursts of activity.
- Use connection pooling and reuse strategies for long-lived sessions to reduce handshake overhead.
- Monitor latency and jitter for real-time audio/text streams and adjust buffer sizes accordingly.

## Troubleshooting Guide
Common issues and resolutions:
- Handshake failures: Validate headers and authentication tokens. Use verification scripts to confirm successful handshake.
- Session establishment errors: Ensure the selected connection mode matches client capabilities and backend configuration.
- Message decoding errors: Confirm wire protocol compatibility and payload correctness on both ends.
- Lifecycle misalignment: Verify the sequence of StartConnection, FinishSession, and FinishConnection events.
- Network interruptions: Implement reconnection logic with exponential backoff and session resumption where supported.

Validation and testing resources:
- Use verification scripts to test WebSocket connectivity and handshake outcomes.
- Run tests that assert provider session broker behavior and connection modes.

**Section sources**
- [verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)
- [test_provider_session_broker.py](file://backend/tests/test_provider_session_broker.py)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)

## Conclusion
Harmonix’s WebSocket implementation enables robust, real-time bidirectional communication between clients and the backend. Through a custom wire protocol, event-driven architecture, and integrated chat/conversation services, the system supports seamless audio/text interactions. Proper lifecycle management, serialization formats, and error handling ensure reliability across diverse client environments.