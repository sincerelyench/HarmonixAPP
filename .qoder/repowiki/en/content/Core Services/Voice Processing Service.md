# Voice Processing Service

<cite>
**Referenced Files in This Document**
- [voice.py](file://backend/app/api/voice.py)
- [voice.py](file://backend/app/models/voice.py)
- [voice.py](file://backend/app/schemas/voice.py)
- [voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)
- [voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [asr_service.py](file://backend/app/services/asr_service.py)
- [test_voice_api.py](file://backend/tests/test_voice_api.py)
- [test_voice_ledger_service.py](file://backend/tests/test_voice_ledger_service.py)
- [test_asr_service.py](file://backend/tests/test_asr_service.py)
- [voice-control-plane.md](file://docs/voice-control-plane.md)
- [voice-transport-session-split-plan.md](file://docs/voice-transport-session-split-plan.md)
- [voice-onboarding-traits-refresh-spec.md](file://docs/voice-onboarding-traits-refresh-spec.md)
- [voice-orb-technical-direction.md](file://docs/voice-orb-technical-direction.md)
- [doubao-unification-spec.md](file://docs/doubao-unification-spec.md)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [VoiceModePolicy.swift](file://ios/harmonix/harmonix/VoiceModePolicy.swift)
- [VoiceOrbModePolicy.swift](file://ios/harmonix/harmonix/VoiceOrbModePolicy.swift)
- [VoiceTurnAggregator.swift](file://ios/harmonix/harmonix/VoiceTurnAggregator.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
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
This document describes the voice processing service that powers real-time audio streaming, automatic speech recognition (ASR), text-to-speech (TTS), and voice session management. It explains how the backend integrates with iOS clients via wire protocols, how sessions are tracked and audited, and how voice authentication, audio quality, and latency are optimized. It also covers streaming protocols, buffer management, voice mode policies, and practical usage examples for voice APIs.

## Project Structure
The voice subsystem spans backend Python services and schemas, iOS Swift real-time engine components, and supporting documentation. The backend exposes voice endpoints, manages voice sessions and ledger entries, and coordinates ASR/TTS flows. The iOS app implements real-time capture, playback, and control plane communication.

```mermaid
graph TB
subgraph "Backend"
API["Voice API<br/>(backend/app/api/voice.py)"]
Ledger["Voice Ledger Service<br/>(backend/app/services/voice_ledger_service.py)"]
Memory["Voice Memory Service<br/>(backend/app/services/voice_memory_service.py)"]
ASR["ASR Service<br/>(backend/app/services/asr_service.py)"]
Models["Voice Models<br/>(backend/app/models/voice.py)"]
Schemas["Voice Schemas<br/>(backend/app/schemas/voice.py)"]
end
subgraph "iOS Client"
Engine["RealtimeEngineController.swift"]
Player["RealtimeAudioPlayer.swift"]
Capture["StreamingASRClient.swift"]
Control["VoiceControlPlaneClient.swift"]
Mode["VoiceModePolicy.swift"]
OrbMode["VoiceOrbModePolicy.swift"]
Aggregator["VoiceTurnAggregator.swift"]
SAUC["SAUCWireProtocol.swift"]
RT["RealtimeWireProtocol.swift"]
end
Docs["Voice Docs<br/>(docs/*.md)"]
API --> Ledger
API --> Memory
API --> ASR
API --> Models
API --> Schemas
Engine --> Capture
Engine --> Player
Engine --> Control
Engine --> Mode
Engine --> OrbMode
Engine --> Aggregator
Engine --> SAUC
Engine --> RT
API -. references .-> Docs
Engine -. references .-> Docs
```

**Diagram sources**
- [voice.py](file://backend/app/api/voice.py)
- [voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)
- [voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [asr_service.py](file://backend/app/services/asr_service.py)
- [voice.py](file://backend/app/models/voice.py)
- [voice.py](file://backend/app/schemas/voice.py)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [VoiceModePolicy.swift](file://ios/harmonix/harmonix/VoiceModePolicy.swift)
- [VoiceOrbModePolicy.swift](file://ios/harmonix/harmonix/VoiceOrbModePolicy.swift)
- [VoiceTurnAggregator.swift](file://ios/harmonix/harmonix/VoiceTurnAggregator.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)

**Section sources**
- [voice.py](file://backend/app/api/voice.py)
- [voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)
- [voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [asr_service.py](file://backend/app/services/asr_service.py)
- [voice.py](file://backend/app/models/voice.py)
- [voice.py](file://backend/app/schemas/voice.py)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [VoiceModePolicy.swift](file://ios/harmonix/harmonix/VoiceModePolicy.swift)
- [VoiceOrbModePolicy.swift](file://ios/harmonix/harmonix/VoiceOrbModePolicy.swift)
- [VoiceTurnAggregator.swift](file://ios/harmonix/harmonix/VoiceTurnAggregator.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)

## Core Components
- Voice API: Exposes endpoints for voice session lifecycle, streaming control, and session queries.
- Voice Ledger Service: Tracks session events, timing, and outcomes for auditing and analytics.
- Voice Memory Service: Manages transient voice session state and buffers.
- ASR Service: Integrates with external ASR providers for real-time transcription.
- Voice Models and Schemas: Define domain entities and request/response contracts for voice operations.
- iOS Realtime Engine: Implements audio capture, playback, wire protocols, and voice mode policies.

**Section sources**
- [voice.py](file://backend/app/api/voice.py)
- [voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)
- [voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [asr_service.py](file://backend/app/services/asr_service.py)
- [voice.py](file://backend/app/models/voice.py)
- [voice.py](file://backend/app/schemas/voice.py)

## Architecture Overview
The voice architecture couples a backend voice control plane with iOS real-time audio engines. The backend orchestrates session creation, tracks ledger events, and coordinates ASR/TTS. The iOS client streams microphone audio, receives synthesized audio, and communicates via wire protocols to manage transport sessions and voice modes.

```mermaid
sequenceDiagram
participant Client as "iOS Client"
participant Engine as "RealtimeEngineController"
participant API as "Voice API"
participant Ledger as "Voice Ledger Service"
participant Memory as "Voice Memory Service"
participant ASR as "ASR Service"
Client->>Engine : Initialize voice session
Engine->>API : Create session / Join session
API->>Ledger : Log session start
API->>Memory : Allocate buffers
Engine->>Engine : Start capture/playback
Engine->>ASR : Stream audio frames
ASR-->>Engine : Transcribed text chunks
Engine->>Engine : Render synthesized audio
Engine-->>Client : Audio playback
Engine->>API : Heartbeat / Status update
API->>Ledger : Record events and metrics
Engine->>API : End session
API->>Memory : Cleanup buffers
API->>Ledger : Log session end
```

**Diagram sources**
- [voice.py](file://backend/app/api/voice.py)
- [voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)
- [voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [asr_service.py](file://backend/app/services/asr_service.py)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)

## Detailed Component Analysis

### Backend Voice API
Responsibilities:
- Session lifecycle: create, join, heartbeat, end.
- Streaming control: start/stop audio transmission.
- Session queries: retrieve current session state and history.
- Integration with ledger and memory services for auditability and buffering.

Key behaviors:
- Validates caller identity and permissions.
- Coordinates buffer allocation and cleanup.
- Emits ledger entries for session start/end and intermediate events.

Example usage patterns:
- Create a new voice session and receive a session identifier.
- Join an existing session using a session token.
- Send periodic heartbeat updates to keep the session alive.
- End the session to trigger cleanup and final ledger recording.

**Section sources**
- [voice.py](file://backend/app/api/voice.py)

### Voice Ledger Service
Responsibilities:
- Persist session events with timestamps and metadata.
- Provide read-back capability for diagnostics and analytics.
- Track session duration, interruptions, and quality markers.

Processing logic:
- Accepts structured event payloads.
- Writes to persistent storage and maintains counters/metrics.
- Supports filtering by user/session identifiers.

```mermaid
flowchart TD
Start(["Event Received"]) --> Validate["Validate Event Payload"]
Validate --> Valid{"Valid?"}
Valid --> |No| Reject["Reject with Error"]
Valid --> |Yes| Write["Write to Ledger Storage"]
Write --> Index["Update Index/Metrics"]
Index --> Ack["Acknowledge to Caller"]
Reject --> End(["End"])
Ack --> End
```

**Diagram sources**
- [voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)

**Section sources**
- [voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)

### Voice Memory Service
Responsibilities:
- Manage per-session buffers for incoming/outgoing audio.
- Apply buffer limits and eviction policies to prevent memory pressure.
- Coordinate with capture/playback threads to avoid starvation.

Processing logic:
- Allocates buffers on session start.
- Provides push/pop semantics for audio chunks.
- Triggers cleanup on session end.

```mermaid
flowchart TD
S(["Session Start"]) --> Init["Initialize Buffers"]
Init --> Push["Push Audio Chunks"]
Push --> Size{"Buffer Size OK?"}
Size --> |No| Evict["Evict Oldest Chunks"]
Size --> |Yes| Continue["Continue"]
Evict --> Continue
Continue --> Pop["Pop Audio Chunks"]
Pop --> Playback["Playback Loop"]
Playback --> Cleanup["Session End -> Cleanup"]
```

**Diagram sources**
- [voice_memory_service.py](file://backend/app/services/voice_memory_service.py)

**Section sources**
- [voice_memory_service.py](file://backend/app/services/voice_memory_service.py)

### ASR Service
Responsibilities:
- Stream captured audio to external ASR provider.
- Aggregate partial and final transcription results.
- Emit transcription events to the real-time pipeline.

Integration points:
- Receives raw PCM frames from capture engine.
- Returns text segments to the engine for synthesis and display.

```mermaid
sequenceDiagram
participant Capture as "StreamingASRClient"
participant ASR as "ASR Service"
participant Engine as "RealtimeEngineController"
Capture->>ASR : Send audio frame
ASR-->>Capture : Partial result
Capture->>Engine : Forward partial text
ASR-->>Capture : Final result
Capture->>Engine : Forward final text
```

**Diagram sources**
- [asr_service.py](file://backend/app/services/asr_service.py)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)

**Section sources**
- [asr_service.py](file://backend/app/services/asr_service.py)

### iOS Realtime Engine Components
- RealtimeEngineController: Central coordinator for capture, playback, and control.
- RealtimeAudioPlayer: Renders outgoing audio to speakers/headphones.
- StreamingASRClient: Streams microphone audio to backend/ASR.
- VoiceControlPlaneClient: Manages control plane messages and session state.
- VoiceModePolicy and VoiceOrbModePolicy: Enforce voice behavior policies (e.g., mute/unmute, mode transitions).
- VoiceTurnAggregator: Aggregates speaker turns and manages speaking state.
- SAUCWireProtocol and RealtimeWireProtocol: Transport-level protocols for real-time audio and control messages.

```mermaid
classDiagram
class RealtimeEngineController {
+start()
+stop()
+configureAudio()
+manageSession()
}
class RealtimeAudioPlayer {
+play(samples)
+pause()
+resume()
}
class StreamingASRClient {
+startCapture()
+stopCapture()
+streamFrame(frame)
}
class VoiceControlPlaneClient {
+joinSession(params)
+heartbeat()
+leaveSession()
}
class VoiceModePolicy {
+applyPolicy(mode)
}
class VoiceOrbModePolicy {
+evaluate()
}
class VoiceTurnAggregator {
+onTurnStart()
+onTurnEnd()
}
class SAUCWireProtocol {
+encode()
+decode()
}
class RealtimeWireProtocol {
+encode()
+decode()
}
RealtimeEngineController --> RealtimeAudioPlayer : "controls"
RealtimeEngineController --> StreamingASRClient : "coordinates"
RealtimeEngineController --> VoiceControlPlaneClient : "orchestrates"
RealtimeEngineController --> VoiceModePolicy : "enforces"
RealtimeEngineController --> VoiceOrbModePolicy : "evaluates"
RealtimeEngineController --> VoiceTurnAggregator : "manages"
VoiceControlPlaneClient --> SAUCWireProtocol : "uses"
VoiceControlPlaneClient --> RealtimeWireProtocol : "uses"
```

**Diagram sources**
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [VoiceModePolicy.swift](file://ios/harmonix/harmonix/VoiceModePolicy.swift)
- [VoiceOrbModePolicy.swift](file://ios/harmonix/harmonix/VoiceOrbModePolicy.swift)
- [VoiceTurnAggregator.swift](file://ios/harmonix/harmonix/VoiceTurnAggregator.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)

**Section sources**
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [VoiceModePolicy.swift](file://ios/harmonix/harmonix/VoiceModePolicy.swift)
- [VoiceOrbModePolicy.swift](file://ios/harmonix/harmonix/VoiceOrbModePolicy.swift)
- [VoiceTurnAggregator.swift](file://ios/harmonix/harmonix/VoiceTurnAggregator.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)

### Voice Control Plane Protocols
The control plane defines how the iOS client communicates session state, mode changes, and transport commands to the backend. It ensures reliable session management and policy enforcement.

```mermaid
sequenceDiagram
participant Client as "VoiceControlPlaneClient"
participant Backend as "Voice API"
participant Ledger as "Voice Ledger Service"
Client->>Backend : JoinSession(sessionId, mode)
Backend->>Ledger : Log join event
Client->>Backend : Heartbeat(timestamp, stats)
Client->>Backend : SetMode(policy)
Client->>Backend : LeaveSession()
Backend->>Ledger : Log leave event
```

**Diagram sources**
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [voice.py](file://backend/app/api/voice.py)
- [voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)

**Section sources**
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [voice.py](file://backend/app/api/voice.py)
- [voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)

### Voice Authentication
Voice authentication ensures secure session initiation and ongoing operations. It validates identities and enforces access controls before allowing audio streaming and ledger writes.

- Identity verification occurs during session join.
- Access tokens or session keys are validated against configured trust stores.
- Policy enforcement prevents unauthorized participation.

**Section sources**
- [voice.py](file://backend/app/api/voice.py)
- [voice.py](file://backend/app/schemas/voice.py)

### Audio Quality Optimization and Latency Reduction
Techniques implemented across components:
- Buffer sizing and adaptive chunking to minimize queue depth while avoiding underruns.
- Pre-buffering and predictive filling to reduce startup latency.
- Dynamic bitrate adjustment and packetization to balance throughput and jitter.
- Efficient codec selection and minimal pre/post-processing to reduce CPU overhead.
- Network-aware pacing in wire protocols to smooth out bandwidth variations.

**Section sources**
- [voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)

### Streaming Protocols, Buffer Management, and Voice Mode Policies
- Streaming protocols encapsulate audio frames and control signals with framing and sequencing.
- Buffer management enforces quotas and evicts stale data to maintain responsiveness.
- Voice mode policies govern muting, gain, echo cancellation, and turn-taking behavior.

**Section sources**
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [VoiceModePolicy.swift](file://ios/harmonix/harmonix/VoiceModePolicy.swift)
- [VoiceOrbModePolicy.swift](file://ios/harmonix/harmonix/VoiceOrbModePolicy.swift)

### Examples of Voice API Usage
- Creating a session: submit a request to the voice API with caller identity and desired voice mode. Receive a session identifier and join token.
- Joining a session: provide the join token to the VoiceControlPlaneClient; it will coordinate with the backend and initialize buffers.
- Streaming audio: start capture via the capture client; audio frames are streamed to the backend and forwarded to ASR.
- Receiving synthesized audio: render audio frames received from the backend via the player component.
- Heartbeats: periodically send heartbeat messages to keep the session alive and update the ledger.
- Ending a session: signal completion to the VoiceControlPlaneClient; backend cleans up buffers and records final ledger entries.

**Section sources**
- [voice.py](file://backend/app/api/voice.py)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)

### Audio Format Handling
- Input format: microphone audio is captured as raw PCM frames; the capture client packages frames according to the wire protocol.
- Output format: synthesized audio is delivered as PCM frames suitable for playback.
- Codec negotiation: wire protocols define payload formats; backend and client must align on sampling rate, channels, and frame size.

**Section sources**
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)

## Dependency Analysis
The backend voice stack depends on ledger and memory services for persistence and buffering, and on ASR for transcription. The iOS client depends on wire protocols and engine components to orchestrate real-time audio.

```mermaid
graph LR
API["Voice API"] --> Ledger["Voice Ledger Service"]
API --> Memory["Voice Memory Service"]
API --> ASR["ASR Service"]
Engine["RealtimeEngineController"] --> Capture["StreamingASRClient"]
Engine --> Player["RealtimeAudioPlayer"]
Engine --> Control["VoiceControlPlaneClient"]
Control --> SAUC["SAUCWireProtocol"]
Control --> RT["RealtimeWireProtocol"]
```

**Diagram sources**
- [voice.py](file://backend/app/api/voice.py)
- [voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)
- [voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [asr_service.py](file://backend/app/services/asr_service.py)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)

**Section sources**
- [voice.py](file://backend/app/api/voice.py)
- [voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)
- [voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [asr_service.py](file://backend/app/services/asr_service.py)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)

## Performance Considerations
- Minimize buffer depths to reduce latency; increase only when network jitter requires smoothing.
- Use predictive buffering to hide startup costs without overfilling memory.
- Prefer efficient codecs and packetization sizes aligned with round-trip times.
- Offload heavy processing to background threads; keep audio callbacks minimal.
- Monitor ledger metrics to detect session stalls or excessive retransmissions.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and remedies:
- Session fails to join: verify authentication credentials and session token validity; check backend logs for authorization failures.
- No audio output: confirm device permissions for microphone and speaker; ensure the player component is initialized and not paused.
- High latency: inspect buffer sizes and wire protocol pacing; review network diagnostics and adjust chunk sizes.
- Frequent disconnections: monitor heartbeat intervals and backend session timeouts; validate control plane connectivity.
- Ledger anomalies: query ledger entries for missing events or incorrect timestamps; reconcile discrepancies with client-side logs.

Validation via tests:
- Backend voice API tests assert endpoint correctness and error handling.
- Ledger service tests validate write/read consistency and indexing.
- ASR service tests verify transcription accuracy and stream integrity.

**Section sources**
- [test_voice_api.py](file://backend/tests/test_voice_api.py)
- [test_voice_ledger_service.py](file://backend/tests/test_voice_ledger_service.py)
- [test_asr_service.py](file://backend/tests/test_asr_service.py)

## Conclusion
The voice processing service integrates a robust backend with real-time iOS capabilities. Through careful buffer management, control plane protocols, and ledger-driven auditing, it delivers responsive, secure, and observable voice experiences. Adhering to the documented policies and leveraging the provided examples will help ensure reliable deployments and smooth operation.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices
- Voice control plane specification and transport session split plans are documented separately for operational alignment.
- Additional voice-related specifications cover onboarding, traits refresh, technical direction, and platform unification.

**Section sources**
- [voice-control-plane.md](file://docs/voice-control-plane.md)
- [voice-transport-session-split-plan.md](file://docs/voice-transport-session-split-plan.md)
- [voice-onboarding-traits-refresh-spec.md](file://docs/voice-onboarding-traits-refresh-spec.md)
- [voice-orb-technical-direction.md](file://docs/voice-orb-technical-direction.md)
- [doubao-unification-spec.md](file://docs/doubao-unification-spec.md)