# Voice and Audio Processing

<cite>
**Referenced Files in This Document**
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [StreamingAudioCapture.swift](file://ios/harmonix/harmonix/StreamingAudioCapture.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)
- [voice.py](file://backend/app/api/voice.py)
- [voice-memory-service.py](file://backend/app/services/voice_memory_service.py)
- [voice-control-plane.md](file://docs/voice-control-plane.md)
- [voice-transport-session-split-plan.md](file://docs/voice-transport-session-split-plan.md)
- [doubao-voice-auth-research.md](file://docs/doubao-voice-auth-research.md)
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
This document explains Harmonix’s voice and audio processing capabilities across iOS and backend systems. It covers:
- Automatic Speech Recognition (ASR) streaming pipeline on iOS and backend orchestration
- Audio capture, conversion, and real-time streaming protocols
- Voice control plane and session lifecycle management
- Backend voice ledger service for turn accounting and session persistence
- Voice memory service integration for conversational context
- Real-time audio synchronization, quality optimization, and platform interoperability

## Project Structure
Harmonix separates voice/audio responsibilities across three layers:
- iOS real-time audio capture and streaming
- Wire protocol and ASR client on iOS
- Backend voice control plane, ledger, and memory services

```mermaid
graph TB
subgraph "iOS Layer"
CAP["StreamingAudioCapture.swift"]
ASRC["StreamingASRClient.swift"]
WIRE["SAUCWireProtocol.swift"]
CTRL["VoiceControlPlaneClient.swift"]
AUDIO["RealtimeAudioPlayer.swift"]
end
subgraph "Backend Layer"
API["backend/app/api/voice.py"]
LEDGER["backend/app/services/voice_ledger_service.py"]
MEMORY["backend/app/services/voice_memory_service.py"]
end
CAP --> ASRC
ASRC --> WIRE
CTRL --> API
API --> LEDGER
API --> MEMORY
AUDIO -. "player-side capture" .- CAP
```

**Diagram sources**
- [StreamingAudioCapture.swift:1-96](file://ios/harmonix/harmonix/StreamingAudioCapture.swift#L1-L96)
- [StreamingASRClient.swift:1-289](file://ios/harmonix/harmonix/StreamingASRClient.swift#L1-L289)
- [SAUCWireProtocol.swift:1-30](file://ios/harmonix/harmonix/SAUCWireProtocol.swift#L1-L30)
- [VoiceControlPlaneClient.swift:1-31](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L1-L31)
- [RealtimeAudioPlayer.swift:50-78](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift#L50-L78)
- [voice.py](file://backend/app/api/voice.py)
- [voice_ledger_service.py:28-302](file://backend/app/services/voice_ledger_service.py#L28-L302)
- [voice-memory-service.py](file://backend/app/services/voice_memory_service.py)

**Section sources**
- [StreamingAudioCapture.swift:1-96](file://ios/harmonix/harmonix/StreamingAudioCapture.swift#L1-L96)
- [StreamingASRClient.swift:1-289](file://ios/harmonix/harmonix/StreamingASRClient.swift#L1-L289)
- [SAUCWireProtocol.swift:1-30](file://ios/harmonix/harmonix/SAUCWireProtocol.swift#L1-L30)
- [VoiceControlPlaneClient.swift:1-31](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L1-L31)
- [RealtimeAudioPlayer.swift:50-78](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift#L50-L78)
- [voice.py](file://backend/app/api/voice.py)
- [voice_ledger_service.py:28-302](file://backend/app/services/voice_ledger_service.py#L28-L302)
- [voice-memory-service.py](file://backend/app/services/voice_memory_service.py)

## Core Components
- iOS audio capture and streaming pipeline
  - Captures microphone PCM frames, converts to 16 kHz mono, and streams via WebSocket to backend ASR
- iOS ASR client
  - Manages WebSocket handshake, encodes audio frames per wire protocol, and parses streaming transcription events
- iOS wire protocol
  - Encodes/decodes client requests and server responses for audio streaming and control
- iOS voice control plane client
  - Orchestrates backend bootstrap, session open, and turn commits
- Backend voice ledger service
  - Creates, retrieves, reactivates, and finalizes voice sessions; tracks turns and ingestion timestamps
- Backend voice memory service
  - Provides memory versioning and context for conversation continuity
- Backend voice API
  - Exposes endpoints for bootstrap, session open, turn commits, and finalized session retrieval

**Section sources**
- [StreamingAudioCapture.swift:1-96](file://ios/harmonix/harmonix/StreamingAudioCapture.swift#L1-L96)
- [StreamingASRClient.swift:22-124](file://ios/harmonix/harmonix/StreamingASRClient.swift#L22-L124)
- [SAUCWireProtocol.swift:1-30](file://ios/harmonix/harmonix/SAUCWireProtocol.swift#L1-L30)
- [VoiceControlPlaneClient.swift:1-31](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L1-L31)
- [voice_ledger_service.py:28-302](file://backend/app/services/voice_ledger_service.py#L28-L302)
- [voice-memory-service.py](file://backend/app/services/voice_memory_service.py)
- [voice.py](file://backend/app/api/voice.py)

## Architecture Overview
The voice architecture integrates iOS real-time audio capture with backend ASR and session control. The iOS ASR client streams audio frames to the backend, which orchestrates session lifecycle and memory-backed conversation context.

```mermaid
sequenceDiagram
participant UI as "Voice UI"
participant CAP as "StreamingAudioCapture"
participant ASR as "StreamingASRClient"
participant WIRE as "SAUCWireProtocol"
participant CTRL as "VoiceControlPlaneClient"
participant API as "Backend Voice API"
participant LEDGER as "VoiceLedgerService"
participant MEM as "VoiceMemoryService"
UI->>CTRL : "bootstrap(sessionID?, mode, matchID)"
CTRL->>API : "POST /voice/session/bootstrap"
API->>LEDGER : "create/get session"
API-->>CTRL : "provider metadata + session_id"
UI->>CAP : "start()"
CAP-->>ASR : "audio chunks"
ASR->>WIRE : "encode audio-only request"
ASR->>API : "WebSocket audio stream"
API->>LEDGER : "track turn ingestion"
API->>MEM : "fetch memory version"
API-->>UI : "transcription events"
UI->>CTRL : "commitTurn(final text)"
CTRL->>API : "POST /voice/turns"
API->>LEDGER : "commit turn"
API-->>UI : "ack + memory version"
UI->>CTRL : "finalize session"
CTRL->>API : "POST /voice/session/finalize"
API->>LEDGER : "finalize session"
```

**Diagram sources**
- [VoiceControlPlaneClient.swift:10-31](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L10-L31)
- [StreamingAudioCapture.swift:23-74](file://ios/harmonix/harmonix/StreamingAudioCapture.swift#L23-L74)
- [StreamingASRClient.swift:75-124](file://ios/harmonix/harmonix/StreamingASRClient.swift#L75-L124)
- [SAUCWireProtocol.swift:1-30](file://ios/harmonix/harmonix/SAUCWireProtocol.swift#L1-L30)
- [voice.py](file://backend/app/api/voice.py)
- [voice_ledger_service.py:28-302](file://backend/app/services/voice_ledger_service.py#L28-L302)
- [voice-memory-service.py](file://backend/app/services/voice_memory_service.py)

## Detailed Component Analysis

### iOS Audio Capture Pipeline
- Initializes AVAudioEngine, sets recording category, and installs a tap on the input node
- Converts captured PCM frames to 16 kHz mono 16-bit integer format
- Emits audio chunks to the ASR client for streaming

```mermaid
flowchart TD
Start(["Start Capture"]) --> SetSession["Set AVAudioSession Category<br/>playAndRecord + options"]
SetSession --> PrepareEngine["Prepare AVAudioEngine"]
PrepareEngine --> InstallTap["Install Input Tap<br/>bufferSize=1024"]
InstallTap --> ConvertLoop["Convert PCM Frames<br/>to 16kHz mono Int16"]
ConvertLoop --> EmitChunk["Emit Data Chunk to ASR Client"]
EmitChunk --> LoopBack["Repeat on Next Buffer"]
Start -. "Stop" .-> StopPath["Remove Tap + Stop Engine"]
```

**Diagram sources**
- [StreamingAudioCapture.swift:23-74](file://ios/harmonix/harmonix/StreamingAudioCapture.swift#L23-L74)

**Section sources**
- [StreamingAudioCapture.swift:1-96](file://ios/harmonix/harmonix/StreamingAudioCapture.swift#L1-L96)

### iOS ASR Streaming Client
- Establishes WebSocket connection using a handshake builder and ephemeral URLSession
- Encodes client requests using SAUC wire protocol
- Streams audio frames with sequence numbering and termination flag
- Receives and parses server responses, emitting partial and final transcription events
- Handles connection lifecycle and teardown

```mermaid
sequenceDiagram
participant ASRC as "StreamingASRClient"
participant WS as "URLSessionWebSocketTask"
participant WIRE as "SAUCWireProtocol"
participant Srv as "ASR Server"
ASRC->>WS : "connect() with handshake"
ASRC->>WIRE : "encodeFullClientRequest(seq, uid)"
ASRC->>WS : "send(.data(frame))"
loop "Streaming Audio Chunks"
ASRC->>WIRE : "encodeAudioOnlyRequest(seq, segment, isLast)"
ASRC->>WS : "send(.data(frame))"
WS-->>ASRC : "receive(.data)"
ASRC->>WIRE : "parseResponse(data)"
ASRC-->>ASRC : "emit partial/final events"
end
ASRC->>WS : "close() on completion"
```

**Diagram sources**
- [StreamingASRClient.swift:22-124](file://ios/harmonix/harmonix/StreamingASRClient.swift#L22-L124)
- [SAUCWireProtocol.swift:1-30](file://ios/harmonix/harmonix/SAUCWireProtocol.swift#L1-L30)

**Section sources**
- [StreamingASRClient.swift:1-289](file://ios/harmonix/harmonix/StreamingASRClient.swift#L1-L289)
- [SAUCWireProtocol.swift:1-30](file://ios/harmonix/harmonix/SAUCWireProtocol.swift#L1-L30)

### Wire Protocol Encoding/Decoding
- Defines message types for client full request, client audio-only request, server full response, and error response
- Uses sequence flags and JSON serialization markers
- Supports optional compression and error handling for malformed packets

```mermaid
classDiagram
class SAUCWireProtocol {
+encodeFullClientRequest(seq, uid)
+encodeAudioOnlyRequest(seq, segment, isLast)
+parseResponse(data)
<<static>>
}
class StreamingASRClient {
-webSocket
-session
-seq
+sendAudioChunk(data, isLast)
+close()
}
StreamingASRClient --> SAUCWireProtocol : "encodes/decodes"
```

**Diagram sources**
- [SAUCWireProtocol.swift:1-30](file://ios/harmonix/harmonix/SAUCWireProtocol.swift#L1-L30)
- [StreamingASRClient.swift:75-124](file://ios/harmonix/harmonix/StreamingASRClient.swift#L75-L124)

**Section sources**
- [SAUCWireProtocol.swift:1-30](file://ios/harmonix/harmonix/SAUCWireProtocol.swift#L1-L30)

### Voice Control Plane Client
- Bootstraps a session with backend, returning provider metadata and session ID
- Commits turns with final text and retrieves memory version
- Opens a new session or resumes an existing one depending on context

```mermaid
sequenceDiagram
participant UI as "Voice UI"
participant CTRL as "VoiceControlPlaneClient"
participant API as "Backend Voice API"
UI->>CTRL : "bootstrap(mode, matchID)"
CTRL->>API : "POST /voice/session/bootstrap"
API-->>CTRL : "provider metadata + session_id"
UI->>CTRL : "commitTurn(final text)"
CTRL->>API : "POST /voice/turns"
API-->>CTRL : "ack + memory version"
UI->>CTRL : "openSession(mode)"
CTRL->>API : "POST /voice/session/open"
```

**Diagram sources**
- [VoiceControlPlaneClient.swift:10-31](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L10-L31)
- [voice.py](file://backend/app/api/voice.py)

**Section sources**
- [VoiceControlPlaneClient.swift:1-31](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L1-L31)
- [voice.py](file://backend/app/api/voice.py)

### Backend Voice Ledger Service
- Manages voice sessions with creation, reactivation, and finalization
- Tracks last turn sequence and ingestion timestamps
- Provides recent turns listing for continuity and replay

```mermaid
flowchart TD
Create["create_session(user_id, mode, provider, match_id, provider_session_id)"] --> Active["status=ACTIVE"]
Get["get_session(session_id)"] --> Found{"found?"}
Found --> |Yes| ReturnSess["return session"]
Found --> |No| ReturnNone["return None"]
Reactivate["reactivate_session(session, provider_session_id)"] --> Active
Finalize["finalize_session(session)"] --> Final["status=FINALIZED"]
ListRecent["list_recent_turns(session_id, limit)"] --> Rows["ordered by sequence_no asc"]
```

**Diagram sources**
- [voice_ledger_service.py:28-302](file://backend/app/services/voice_ledger_service.py#L28-L302)

**Section sources**
- [voice_ledger_service.py:28-302](file://backend/app/services/voice_ledger_service.py#L28-L302)

### Voice Memory Service Integration
- Supplies memory versioning for turn commits and conversation continuity
- Ensures downstream services can align context with the latest memory state

**Section sources**
- [voice-memory-service.py](file://backend/app/services/voice_memory_service.py)

### Backend Voice API Endpoints
- Bootstrap endpoint initializes provider session metadata and backend voice session
- Turn commit endpoint persists final text and streams assistant replies
- Session finalize endpoint marks session as ended and persists final state

**Section sources**
- [voice.py](file://backend/app/api/voice.py)

## Dependency Analysis
The iOS and backend components interact through a strict control plane and wire protocol:

```mermaid
graph LR
CAP["StreamingAudioCapture"] --> ASRC["StreamingASRClient"]
ASRC --> WIRE["SAUCWireProtocol"]
CTRL["VoiceControlPlaneClient"] --> API["Backend Voice API"]
API --> LEDGER["VoiceLedgerService"]
API --> MEM["VoiceMemoryService"]
AUDIO["RealtimeAudioPlayer"] -. "player-side capture" .- CAP
```

**Diagram sources**
- [StreamingAudioCapture.swift:1-96](file://ios/harmonix/harmonix/StreamingAudioCapture.swift#L1-L96)
- [StreamingASRClient.swift:1-289](file://ios/harmonix/harmonix/StreamingASRClient.swift#L1-L289)
- [SAUCWireProtocol.swift:1-30](file://ios/harmonix/harmonix/SAUCWireProtocol.swift#L1-L30)
- [VoiceControlPlaneClient.swift:1-31](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L1-L31)
- [RealtimeAudioPlayer.swift:50-78](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift#L50-L78)
- [voice.py](file://backend/app/api/voice.py)
- [voice_ledger_service.py:28-302](file://backend/app/services/voice_ledger_service.py#L28-L302)
- [voice-memory-service.py](file://backend/app/services/voice_memory_service.py)

**Section sources**
- [voice-transport-session-split-plan.md:1-95](file://docs/voice-transport-session-split-plan.md#L1-L95)
- [voice-control-plane.md:279-292](file://docs/voice-control-plane.md#L279-L292)
- [doubao-voice-auth-research.md:442-458](file://docs/doubao-voice-auth-research.md#L442-L458)

## Performance Considerations
- Audio capture
  - Fixed 16 kHz sample rate and mono PCM reduce bandwidth and CPU overhead
  - Tap buffer size tuned to balance latency and throughput
- Streaming
  - Sequence-numbered frames enable reliable ordering and partial updates
  - Optional compression supported by wire protocol reduces payload size
- Backend session management
  - Efficient queries for latest session and recent turns minimize DB load
- Real-time synchronization
  - Backend tracks last ingestion timestamps to detect staleness and resync
- Cross-platform alignment
  - Consistent provider metadata and session IDs across iOS and backend ensure seamless mode switching without reconnecting

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Connection failures
  - Verify WebSocket handshake and HTTP response headers; inspect session delegate callbacks for errors
- Audio format issues
  - Ensure target format conversion succeeds and PCM buffers are valid before emission
- Protocol mismatches
  - Validate message types and sequence flags; handle decompression and JSON parsing errors
- Session lifecycle
  - Confirm bootstrap returns provider metadata and session ID; ensure finalize is called on exit
- Authentication and tokens
  - Use server-issued bootstrap distribution of provider credentials; avoid storing tokens longer than necessary

**Section sources**
- [StreamingASRClient.swift:3-20](file://ios/harmonix/harmonix/StreamingASRClient.swift#L3-L20)
- [StreamingAudioCapture.swift:33-44](file://ios/harmonix/harmonix/StreamingAudioCapture.swift#L33-L44)
- [SAUCWireProtocol.swift:26-30](file://ios/harmonix/harmonix/SAUCWireProtocol.swift#L26-L30)
- [voice-control-plane.md:279-292](file://docs/voice-control-plane.md#L279-L292)
- [doubao-voice-auth-research.md:442-458](file://docs/doubao-voice-auth-research.md#L442-L458)

## Conclusion
Harmonix implements a robust voice and audio pipeline that separates real-time transport (iOS) from backend control and persistence. The iOS stack captures, converts, and streams audio efficiently, while the backend manages sessions, turns, and memory-backed context. The documented control plane and wire protocol enable reliable real-time synchronization, quality optimization, and cross-platform interoperability.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Voice Control Plane Integration Checklist
- Bootstrap and persist session_id
- Connect provider realtime channel using bootstrap metadata
- Commit final text per turn via /voice/turns
- Finalize session on exit or conversation end
- Resume by retrieving session state via /voice/session/{session_id}

**Section sources**
- [voice-control-plane.md:279-292](file://docs/voice-control-plane.md#L279-L292)

### Transport/Session Split Plan Highlights
- Separate provider transport from backend logical session
- Preserve backend session semantics for onboarding, companion, and listening_record modes
- Enable mode switching without full provider reconnect

**Section sources**
- [voice-transport-session-split-plan.md:1-95](file://docs/voice-transport-session-split-plan.md#L1-L95)