# Automatic Speech Recognition (ASR)

<cite>
**Referenced Files in This Document**
- [asr_service.py](file://backend/app/services/asr_service.py)
- [test_asr_service.py](file://backend/tests/test_asr_service.py)
- [voice.py](file://backend/app/api/voice.py)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [StreamingAudioCapture.swift](file://ios/harmonix/harmonix/StreamingAudioCapture.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [VoiceTurnAggregator.swift](file://ios/harmonix/harmonix/VoiceTurnAggregator.swift)
- [config.py](file://backend/app/config.py)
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
This document describes the Automatic Speech Recognition (ASR) system in Harmonix, covering:
- Backend ASR service implementation integrating with the Doubao AI platform
- Real-time streaming ASR client for iOS
- Audio format handling and transcription quality optimization
- Configuration parameters, supported audio formats, latency considerations, and error handling strategies
- Examples of ASR service initialization, audio stream processing, and transcription result handling

The system supports both one-shot offline transcription and real-time streaming transcription via a WebSocket-based protocol.

## Project Structure
Harmonix organizes ASR-related logic across backend Python services and iOS Swift clients:
- Backend Python: ASR service, FastAPI voice endpoints, configuration
- iOS Swift: Streaming ASR client, wire protocol, capture and playback utilities, engine controller, and related orchestration components

```mermaid
graph TB
subgraph "Backend (Python)"
CFG["Config<br/>config.py"]
SVC["ASR Service<br/>asr_service.py"]
API["Voice API<br/>voice.py"]
TEST["ASR Tests<br/>test_asr_service.py"]
end
subgraph "iOS (Swift)"
IOS_CLIENT["StreamingASRClient<br/>StreamingASRClient.swift"]
IOS_PROTO["SAUC Wire Protocol<br/>SAUCWireProtocol.swift"]
IOS_CAP["StreamingAudioCapture<br/>StreamingAudioCapture.swift"]
IOS_PLAY["RealtimeAudioPlayer<br/>RealtimeAudioPlayer.swift"]
IOS_CTRL["RealtimeEngineController<br/>RealtimeEngineController.swift"]
IOS_CP["VoiceControlPlaneClient<br/>VoiceControlPlaneClient.swift"]
IOS_AGG["VoiceTurnAggregator<br/>VoiceTurnAggregator.swift"]
end
CFG --> SVC
SVC --> API
TEST --> SVC
IOS_CLIENT --> IOS_PROTO
IOS_CLIENT --> IOS_CAP
IOS_CLIENT --> IOS_PLAY
IOS_CLIENT --> IOS_CTRL
IOS_CLIENT --> IOS_CP
IOS_CLIENT --> IOS_AGG
```

**Diagram sources**
- [config.py](file://backend/app/config.py)
- [asr_service.py](file://backend/app/services/asr_service.py)
- [voice.py](file://backend/app/api/voice.py)
- [test_asr_service.py](file://backend/tests/test_asr_service.py)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [StreamingAudioCapture.swift](file://ios/harmonix/harmonix/StreamingAudioCapture.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [VoiceTurnAggregator.swift](file://ios/harmonix/harmonix/VoiceTurnAggregator.swift)

**Section sources**
- [asr_service.py:1-142](file://backend/app/services/asr_service.py#L1-L142)
- [voice.py:1-1013](file://backend/app/api/voice.py#L1-L1013)
- [StreamingASRClient.swift:1-302](file://ios/harmonix/harmonix/StreamingASRClient.swift#L1-L302)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)

## Core Components
- Backend ASR Service: Encapsulates Doubao integration, audio format detection, base64 encoding, request/response handling, and text extraction from diverse payload structures.
- Voice API: Provides endpoints to bootstrap sessions, open sessions, commit turns, and handle text-based turns with streaming responses.
- iOS StreamingASRClient: Implements a Swift actor-based WebSocket client for real-time streaming ASR, emitting partial and final transcription events.
- Wire Protocol: Defines encoding/decoding of audio frames and parsing of server responses.
- Capture/Playback: iOS utilities for capturing microphone audio and playing server audio feedback.
- Engine Controller and Control Plane: Orchestrate lifecycle and policy for real-time audio processing.
- Turn Aggregation: Aggregates partial results into coherent turns for session commits.

**Section sources**
- [asr_service.py:20-142](file://backend/app/services/asr_service.py#L20-L142)
- [voice.py:289-449](file://backend/app/api/voice.py#L289-L449)
- [StreamingASRClient.swift:22-284](file://ios/harmonix/harmonix/StreamingASRClient.swift#L22-L284)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)

## Architecture Overview
The ASR pipeline connects client audio capture to server-side recognition and back to the UI, with optional real-time streaming and turn aggregation.

```mermaid
sequenceDiagram
participant User as "User"
participant iOS as "iOS Client<br/>StreamingASRClient"
participant Proto as "Wire Protocol<br/>SAUCWireProtocol"
participant WS as "Doubao WebSocket"
participant Svc as "Backend ASR Service<br/>ASRService"
participant API as "Voice API<br/>FastAPI"
User->>iOS : Speak into microphone
iOS->>Proto : Encode audio chunks
iOS->>WS : Send audio frames
WS-->>iOS : Stream partial/final results
iOS->>Proto : Parse response packets
iOS->>API : Commit turn (final text)
API->>Svc : One-shot transcription (if needed)
Svc-->>API : Transcribed text
API-->>iOS : Turn committed, memory updated
iOS-->>User : Display text and audio feedback
```

**Diagram sources**
- [StreamingASRClient.swift:48-199](file://ios/harmonix/harmonix/StreamingASRClient.swift#L48-L199)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [asr_service.py:104-138](file://backend/app/services/asr_service.py#L104-L138)
- [voice.py:501-666](file://backend/app/api/voice.py#L501-L666)

## Detailed Component Analysis

### Backend ASR Service (Doubao Integration)
Responsibilities:
- Validate configuration (API key, resource ID)
- Detect audio format from content-type or filename
- Base64 encode audio bytes
- Build and send requests to Doubao recognition endpoint
- Extract final text from various payload shapes
- Normalize and validate responses; raise structured errors

Key behaviors:
- Audio format detection prefers content-type hints and falls back to filename extension
- Request body includes user ID, audio format, base64-encoded data, and model configuration
- Text extraction handles top-level text, nested result.text, merged utterances, and payload_msg variants
- Robust error handling for network failures and malformed payloads

```mermaid
classDiagram
class ASRService {
+transcribe_oneshot(audio_bytes, content_type, filename, user_id) str
-_ensure_configured() void
-_detect_audio_format(content_type, filename) str
-_extract_text(payload) str
-_request(headers, body) dict
}
class ASRServiceError {
+code str
+message str
+status_code int
}
ASRService ..> ASRServiceError : "raises"
```

**Diagram sources**
- [asr_service.py:20-142](file://backend/app/services/asr_service.py#L20-L142)

**Section sources**
- [asr_service.py:20-142](file://backend/app/services/asr_service.py#L20-L142)
- [test_asr_service.py:21-77](file://backend/tests/test_asr_service.py#L21-L77)

### Voice API Endpoints (Session and Turn Management)
Responsibilities:
- Bootstrap a voice session with provider session info and memory context
- Open a local voice session
- Commit turns with user and assistant transcripts, track interruptions and latency
- Handle text-based turns with SSE streaming for assistant replies
- Finalize sessions and mirror voice turns to conversation sessions

Highlights:
- Uses provider session broker to obtain Doubao credentials and WebSocket URLs
- Emits structured logs for telemetry and latency metrics
- Mirrors voice turns into conversation sessions for unified history

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Voice API"
participant Broker as "Provider Session Broker"
participant Ledger as "Voice Ledger Service"
participant Memory as "Voice Memory Service"
Client->>API : POST /voice/session/bootstrap
API->>Broker : Issue provider session
Broker-->>API : {ws_url, api_key, resource_id, ...}
API->>Ledger : Create/reactivate voice session
API->>Memory : Get bootstrap context
API-->>Client : VoiceBootstrapResponse
Client->>API : POST /voice/turns
API->>Ledger : Commit turn (user/assistant text)
API-->>Client : VoiceTurnCommitResponse
```

**Diagram sources**
- [voice.py:289-449](file://backend/app/api/voice.py#L289-L449)
- [voice.py:501-666](file://backend/app/api/voice.py#L501-L666)

**Section sources**
- [voice.py:289-449](file://backend/app/api/voice.py#L289-L449)
- [voice.py:501-666](file://backend/app/api/voice.py#L501-L666)

### iOS StreamingASRClient (Real-time Streaming)
Responsibilities:
- Establish WebSocket connection with handshake and client request
- Encode audio frames using SAUC wire protocol
- Receive and parse response packets
- Emit partial and final transcription events
- Manage connection lifecycle and cleanup

Processing logic:
- Maintains sequence numbers and distinguishes final vs. partial results
- Extracts text from multiple payload locations and merges utterances
- Handles explicit finality flags and definite markers
- Yields structured events to upstream components

```mermaid
sequenceDiagram
participant App as "App"
participant Client as "StreamingASRClient"
participant WS as "WebSocket"
participant Proto as "SAUCWireProtocol"
App->>Client : start(config)
Client->>WS : Connect and handshake
Client->>WS : Send full client request
WS-->>Client : Handshake response
loop Audio stream
App->>Client : sendAudioChunk(data, isLast)
Client->>Proto : encodeAudioOnlyRequest(seq, segment, isLast)
Client->>WS : Send frame
WS-->>Client : Partial/Final response
Client->>Proto : parseResponse(data)
Client-->>App : Event(.partial/.final/.completed)
end
App->>Client : close()
Client->>WS : Cancel and cleanup
```

**Diagram sources**
- [StreamingASRClient.swift:48-199](file://ios/harmonix/harmonix/StreamingASRClient.swift#L48-L199)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)

**Section sources**
- [StreamingASRClient.swift:22-284](file://ios/harmonix/harmonix/StreamingASRClient.swift#L22-L284)

### Wire Protocol and Utilities (iOS)
- SAUCWireProtocol: Encodes client requests (full and audio-only) and decodes server responses into typed packets
- StreamingAudioCapture: Captures microphone audio suitable for streaming
- RealtimeAudioPlayer: Plays server-provided audio feedback
- RealtimeEngineController: Coordinates engine lifecycle and policies
- VoiceControlPlaneClient: Manages control plane operations for voice sessions
- VoiceTurnAggregator: Aggregates partial results into coherent turns for commit

```mermaid
classDiagram
class SAUCWireProtocol {
+encodeFullClientRequest(seq, uid) Data
+encodeAudioOnlyRequest(seq, segment, isLast) Data
+parseResponse(data) ResponsePacket
}
class StreamingAudioCapture {
+start()
+stop()
}
class RealtimeAudioPlayer {
+play(Data)
}
class RealtimeEngineController {
+start()
+pause()
+resume()
+stop()
}
class VoiceControlPlaneClient {
+issueSession()
}
class VoiceTurnAggregator {
+aggregate(events) Turn
}
StreamingASRClient --> SAUCWireProtocol : "encodes/decodes"
StreamingASRClient --> StreamingAudioCapture : "captures"
StreamingASRClient --> RealtimeAudioPlayer : "plays"
StreamingASRClient --> RealtimeEngineController : "controls"
StreamingASRClient --> VoiceControlPlaneClient : "issues sessions"
StreamingASRClient --> VoiceTurnAggregator : "aggregates"
```

**Diagram sources**
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [StreamingASRClient.swift:1-302](file://ios/harmonix/harmonix/StreamingASRClient.swift#L1-L302)
- [StreamingAudioCapture.swift](file://ios/harmonix/harmonix/StreamingAudioCapture.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [VoiceTurnAggregator.swift](file://ios/harmonix/harmonix/VoiceTurnAggregator.swift)

**Section sources**
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [StreamingAudioCapture.swift](file://ios/harmonix/harmonix/StreamingAudioCapture.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [VoiceTurnAggregator.swift](file://ios/harmonix/harmonix/VoiceTurnAggregator.swift)

## Dependency Analysis
- Backend depends on configuration settings for Doubao credentials and endpoint
- Voice API orchestrates provider session issuance and delegates turn management to ledger and memory services
- iOS client depends on wire protocol and capture/playback utilities; emits events consumed by higher-level components

```mermaid
graph LR
CFG["config.py"] --> SVC["asr_service.py"]
SVC --> API["voice.py"]
TEST["test_asr_service.py"] --> SVC
IOS_CLIENT["StreamingASRClient.swift"] --> IOS_PROTO["SAUCWireProtocol.swift"]
IOS_CLIENT --> IOS_CAP["StreamingAudioCapture.swift"]
IOS_CLIENT --> IOS_PLAY["RealtimeAudioPlayer.swift"]
IOS_CLIENT --> IOS_CTRL["RealtimeEngineController.swift"]
IOS_CLIENT --> IOS_CP["VoiceControlPlaneClient.swift"]
IOS_CLIENT --> IOS_AGG["VoiceTurnAggregator.swift"]
API --> IOS_CLIENT
```

**Diagram sources**
- [config.py](file://backend/app/config.py)
- [asr_service.py](file://backend/app/services/asr_service.py)
- [voice.py](file://backend/app/api/voice.py)
- [test_asr_service.py](file://backend/tests/test_asr_service.py)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [StreamingAudioCapture.swift](file://ios/harmonix/harmonix/StreamingAudioCapture.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [VoiceTurnAggregator.swift](file://ios/harmonix/harmonix/VoiceTurnAggregator.swift)

**Section sources**
- [asr_service.py:1-142](file://backend/app/services/asr_service.py#L1-L142)
- [voice.py:1-1013](file://backend/app/api/voice.py#L1-L1013)
- [StreamingASRClient.swift:1-302](file://ios/harmonix/harmonix/StreamingASRClient.swift#L1-L302)

## Performance Considerations
- Latency
  - Real-time streaming reduces end-to-end latency by sending continuous audio chunks and receiving incremental results
  - Backend text-turn streaming provides early deltas for assistant responses
- Audio chunk sizing
  - iOS client sends variable-sized audio segments; optimal chunk sizes balance responsiveness and bandwidth
- Network timeouts
  - Backend ASR service uses configurable timeouts for Doubao requests
- Payload parsing
  - Efficient merging of utterances and early-exit on empty or non-final results minimizes processing overhead

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and strategies:
- Configuration missing
  - Symptom: ASR unavailable error raised during transcription
  - Action: Ensure API key and resource ID are configured; tests validate this behavior
- Malformed or unsupported audio format
  - Symptom: Incorrect format selection leading to recognition failure
  - Action: Verify content-type and filename extensions; backend defaults to m4a if ambiguous
- WebSocket errors
  - Symptom: Connection failures or protocol errors in iOS client
  - Action: Inspect handshake responses, explicit finality flags, and payload presence
- Network failures
  - Symptom: HTTP errors or JSON decode exceptions in backend requests
  - Action: Validate endpoint URL and retry with appropriate timeouts

**Section sources**
- [asr_service.py:20-102](file://backend/app/services/asr_service.py#L20-L102)
- [test_asr_service.py:21-37](file://backend/tests/test_asr_service.py#L21-L37)
- [StreamingASRClient.swift:102-138](file://ios/harmonix/harmonix/StreamingASRClient.swift#L102-L138)

## Conclusion
Harmonix implements a robust ASR system with:
- A configurable backend service integrating with Doubao for offline and streaming recognition
- A Swift-based real-time client with precise event emission for partial and final results
- Comprehensive audio format handling and payload extraction logic
- Strong error handling and structured logging for diagnostics
- Clear separation of concerns across configuration, service, API, and iOS client layers

This foundation enables responsive, high-quality voice experiences across modes such as onboarding, listening record, and general companion conversations.