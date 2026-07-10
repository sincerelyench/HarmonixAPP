# Voice Processing and Audio

<cite>
**Referenced Files in This Document**
- [GzipCodec.swift](file://ios/harmonix/harmonix/GzipCodec.swift)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [StreamingAudioCapture.swift](file://ios/harmonix/harmonix/StreamingAudioCapture.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [RealtimeEngineEvent.swift](file://ios/harmonix/harmonix/RealtimeEngineEvent.swift)
</cite>

## Update Summary
**Changes Made**
- Added comprehensive documentation for the new GzipCodec component and its role in audio compression
- Enhanced RealtimeAudioPlayer documentation with detailed micro-buffering and voice processing features
- Updated StreamingASRClient documentation to include Gzip compression integration
- Expanded wire protocol documentation to cover compression capabilities
- Added performance considerations for codec usage and buffer management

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
This document explains the iOS voice processing and audio capabilities in the Harmonix project. It focuses on:
- Real-time speech recognition via StreamingASRClient with Gzip compression
- Audio capture pipeline using AVFoundation with advanced voice processing
- Audio player integration with micro-buffering and real-time level monitoring
- RealtimeEngineController orchestration for voice sessions, buffers, and stream processing
- VoiceControlPlaneClient for bidirectional voice communication with the backend
- Audio session configuration, background audio handling, and iOS audio framework integration
- Voice quality optimization, latency reduction techniques, and error handling strategies

## Project Structure
The voice stack is implemented in Swift within the iOS module. Key files include:
- GzipCodec: Low-level compression/decompression utility using zlib for audio data
- StreamingASRClient: WebSocket-based streaming ASR client with Gzip compression support
- RealtimeEngineController: Orchestrates realtime voice sessions with compression-aware wire protocol
- StreamingAudioCapture: Captures microphone PCM audio at 16 kHz mono with voice processing
- RealtimeAudioPlayer: Plays PCM audio at 24 kHz mono with micro-buffering and level monitoring
- VoiceControlPlaneClient: Backend control plane client for session lifecycle management
- Wire protocols: RealtimeWireProtocol and SAUCWireProtocol define framing with compression support
- RealtimeEngineEvent: Enumerates controller events emitted to consumers

```mermaid
graph TB
subgraph "iOS Voice Stack"
GZIP["GzipCodec"]
CAP["StreamingAudioCapture"]
CTRL["RealtimeEngineController"]
ASR["StreamingASRClient"]
PLAYER["RealtimeAudioPlayer"]
CP["VoiceControlPlaneClient"]
RWP["RealtimeWireProtocol"]
SWP["SAUCWireProtocol"]
EVT["RealtimeEngineEvent"]
end
GZIP --> ASR
GZIP --> SWP
CAP --> CTRL
CTRL --> ASR
CTRL --> PLAYER
CTRL --> RWP
ASR --> SWP
CP --> CTRL
CTRL --> EVT
```

**Diagram sources**
- [GzipCodec.swift:1-71](file://ios/harmonix/harmonix/GzipCodec.swift#L1-L71)
- [StreamingAudioCapture.swift:1-97](file://ios/harmonix/harmonix/StreamingAudioCapture.swift#L1-L97)
- [RealtimeEngineController.swift:1-518](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L1-L518)
- [StreamingASRClient.swift:1-302](file://ios/harmonix/harmonix/StreamingASRClient.swift#L1-L302)
- [RealtimeAudioPlayer.swift:1-308](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift#L1-L308)
- [VoiceControlPlaneClient.swift:1-81](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L1-L81)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [RealtimeEngineEvent.swift](file://ios/harmonix/harmonix/RealtimeEngineEvent.swift)

**Section sources**
- [GzipCodec.swift:1-71](file://ios/harmonix/harmonix/GzipCodec.swift#L1-L71)
- [StreamingASRClient.swift:1-302](file://ios/harmonix/harmonix/StreamingASRClient.swift#L1-L302)
- [RealtimeEngineController.swift:1-518](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L1-L518)
- [StreamingAudioCapture.swift:1-97](file://ios/harmonix/harmonix/StreamingAudioCapture.swift#L1-L97)
- [RealtimeAudioPlayer.swift:1-308](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift#L1-L308)
- [VoiceControlPlaneClient.swift:1-81](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L1-L81)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [RealtimeEngineEvent.swift](file://ios/harmonix/harmonix/RealtimeEngineEvent.swift)

## Core Components
- GzipCodec: Provides low-level compression and decompression using zlib for audio data optimization
- StreamingASRClient: Manages a WebSocket connection to a streaming ASR service with Gzip compression support
- RealtimeEngineController: Orchestrates a realtime voice session with compression-aware wire protocol handling
- StreamingAudioCapture: Configures AVAudioSession for recording with voice processing, converts audio to 16 kHz mono PCM
- RealtimeAudioPlayer: Configures AVAudioSession for voice chat with micro-buffering, level monitoring, and voice processing
- VoiceControlPlaneClient: Wraps backend HTTP APIs for session lifecycle management with error mapping
- Wire protocols: RealtimeWireProtocol and SAUCWireProtocol define framing with compression capabilities

**Section sources**
- [GzipCodec.swift:4-71](file://ios/harmonix/harmonix/GzipCodec.swift#L4-L71)
- [StreamingASRClient.swift:22-100](file://ios/harmonix/harmonix/StreamingASRClient.swift#L22-L100)
- [RealtimeEngineController.swift:34-127](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L34-L127)
- [StreamingAudioCapture.swift:3-82](file://ios/harmonix/harmonix/StreamingAudioCapture.swift#L3-L82)
- [RealtimeAudioPlayer.swift:5-156](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift#L5-L156)
- [VoiceControlPlaneClient.swift:3-81](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L3-L81)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)

## Architecture Overview
The voice architecture integrates capture, transport, ASR, synthesis, and playback with compression optimization:
- Capture: Microphone PCM at 16 kHz mono with voice processing and echo cancellation
- Transport: RealtimeEngineController manages WebSocket connections with compression-aware framing
- ASR: StreamingASRClient with Gzip compression for audio segments and response parsing
- Player: RealtimeAudioPlayer with micro-buffering for 24 kHz mono playback and level monitoring
- Control Plane: VoiceControlPlaneClient coordinates session lifecycle with backend endpoints

```mermaid
sequenceDiagram
participant UI as "UI Layer"
participant CAP as "StreamingAudioCapture"
participant CTRL as "RealtimeEngineController"
participant ASR as "StreamingASRClient"
participant PLAYER as "RealtimeAudioPlayer"
participant CP as "VoiceControlPlaneClient"
UI->>CP : "bootstrap/open session"
CP-->>CTRL : "provider/ws info, sessionID"
UI->>CAP : "start()"
CAP-->>CTRL : "onAudioChunk(audio)"
CTRL->>ASR : "start(config) with Gzip"
ASR-->>CTRL : "events() : partial/final/completed"
CTRL->>PLAYER : "enqueueAudio(audio) with micro-buffering"
PLAYER-->>UI : "onPlaybackLevel/finished"
UI->>CTRL : "disconnect()"
CTRL->>CP : "finalize(sessionID)"
```

**Diagram sources**
- [StreamingAudioCapture.swift:23-74](file://ios/harmonix/harmonix/StreamingAudioCapture.swift#L23-L74)
- [RealtimeEngineController.swift:55-127](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L55-L127)
- [StreamingASRClient.swift:48-73](file://ios/harmonix/harmonix/StreamingASRClient.swift#L48-L73)
- [RealtimeAudioPlayer.swift:94-132](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift#L94-L132)
- [VoiceControlPlaneClient.swift:10-45](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L10-L45)

## Detailed Component Analysis

### GzipCodec
Responsibilities:
- Provides compression and decompression utilities using zlib for audio data optimization
- Implements streaming compression with configurable chunk sizes for memory efficiency
- Handles both compression and decompression with proper error handling

Key behaviors:
- Uses zlib library for high-performance compression/decompression
- Processes data in 16KB chunks to balance memory usage and performance
- Returns nil on compression failures and handles empty data gracefully
- Supports both deflate and inflate operations with proper stream management

```mermaid
classDiagram
class GzipCodec {
- compress(data) Data?
- decompress(data) Data?
}
class zlib {
+ deflateInit2_()
+ deflate()
+ inflateInit2_()
+ inflate()
}
GzipCodec --> zlib : "uses for compression"
```

**Diagram sources**
- [GzipCodec.swift:4-71](file://ios/harmonix/harmonix/GzipCodec.swift#L4-L71)

**Section sources**
- [GzipCodec.swift:4-71](file://ios/harmonix/harmonix/GzipCodec.swift#L4-L71)

### StreamingASRClient
Responsibilities:
- Establishes a WebSocket to an ASR endpoint with handshake and client metadata
- Encodes audio-only frames with Gzip compression and sends them in sequence
- Receives server packets, parses payloads, and yields partial/final transcripts and completion events
- Handles protocol parsing and text extraction heuristics with compression support

Key behaviors:
- Uses SAUCWireProtocol with Gzip compression for audio segments
- Emits AsyncThrowingStream of Event values with compression-aware processing
- Tracks sequence numbers and last-frame semantics with negative sequence for final frames
- Converts server payloads to text using multiple strategies with compression handling

```mermaid
classDiagram
class StreamingASRClient {
-webSocket
-session
-sessionDelegate
-seq
-isOpen
+start(config)
+events() AsyncThrowingStream
+sendAudioChunk(data, isLast)
+close()
-connect(config)
-sendFullClientRequest(uid)
-receiveOnePacket() ResponsePacket
-receiveMessages(continuation)
-extractText(from) ExtractedText
}
class SAUCWireProtocol {
+encodeAudioOnlyRequest(seq, segment, isLast) Data
+encodeFullClientRequest(seq, uid) Data
+parseResponse(Data) ResponsePacket
}
StreamingASRClient --> SAUCWireProtocol : "encodes/decodes with Gzip"
```

**Diagram sources**
- [StreamingASRClient.swift:22-284](file://ios/harmonix/harmonix/StreamingASRClient.swift#L22-L284)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)

**Section sources**
- [StreamingASRClient.swift:22-100](file://ios/harmonix/harmonix/StreamingASRClient.swift#L22-L100)
- [StreamingASRClient.swift:102-199](file://ios/harmonix/harmonix/StreamingASRClient.swift#L102-L199)
- [StreamingASRClient.swift:201-284](file://ios/harmonix/harmonix/StreamingASRClient.swift#L201-L284)

### RealtimeEngineController
Responsibilities:
- Manages a realtime voice session with backend via WebSocket with compression-aware framing
- Encodes/decodes RealtimeWireProtocol frames for connection/session/audio/text/ASR/TTS events
- Emits structured events (connection/session lifecycle, audio data, ASR deltas, assistant text deltas)
- Coordinates audio send and text input submission with proper error handling

Key behaviors:
- Builds WebSocket request with provider credentials and headers
- Maintains connection label and logs handshake responses with debug tracing
- Tracks session establishment and sequence numbers with compression support
- Parses and routes wire protocol events to consumers with proper error mapping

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
+start(bootstrap, userID, voiceTone, memorySummary, systemRole, dialogContext)
+events() AsyncThrowingStream
+sendAudio(data)
+sendTextInput(text)
+sendSayHello(text)
+disconnect()
-sendStartConnection()
-sendStartSession(...)
-sendFinishSession()
-sendFinishConnection()
-receiveLoop()
-handlePacket(packet)
}
class RealtimeWireProtocol {
+encodeFullClientRequest(...)
+encodeAudioOnlyPush(sessionID, audioData) Data
+encodeJsonPush(sessionID, jsonPayload, event) Data
+decodeResponse(Data) ResponsePacket
}
class RealtimeEngineEvent {
<<enumeration>>
connectionStarted
connectionFailed
connectionFinished
sessionStarted
sessionFinished
sessionFailed
sentenceStart
sentenceEnd
audioData
audioEnded
asrPartial
asrFinal
asrEnded
assistantTextDelta
assistantTextDone
usageResponse
error
debugTrace
}
RealtimeEngineController --> RealtimeWireProtocol : "encodes/decodes"
RealtimeEngineController --> RealtimeEngineEvent : "emits"
```

**Diagram sources**
- [RealtimeEngineController.swift:34-517](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L34-L517)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [RealtimeEngineEvent.swift](file://ios/harmonix/harmonix/RealtimeEngineEvent.swift)

**Section sources**
- [RealtimeEngineController.swift:34-127](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L34-L127)
- [RealtimeEngineController.swift:256-357](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L256-L357)
- [RealtimeEngineController.swift:361-482](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L361-L482)

### StreamingAudioCapture
Responsibilities:
- Requests recording permission
- Configures AVAudioSession for play-and-record with Bluetooth support and voice processing
- Installs an input tap on AVAudioEngine, converts PCM to 16 kHz mono Int16, and emits chunks

Key behaviors:
- Uses AVAudioConverter to resample and convert to mono with voice processing
- Emits on main queue to avoid threading issues
- Throws descriptive errors for format/conversion failures
- Integrates with voice processing for echo cancellation and noise reduction

```mermaid
flowchart TD
Start(["start()"]) --> Configure["Configure AVAudioSession<br/>Category=playAndRecord, Mode=default"]
Configure --> EnableVP["Enable Voice Processing<br/>AGC + Echo Cancellation"]
EnableVP --> PrepareEngine["Prepare AVAudioEngine"]
PrepareEngine --> InstallTap["Install input tap with buffer size"]
InstallTap --> Convert["Convert PCM to 16kHz mono Int16"]
Convert --> Emit["Emit Data chunk on main queue"]
Emit --> Running["isRunning = true"]
```

**Diagram sources**
- [StreamingAudioCapture.swift:23-74](file://ios/harmonix/harmonix/StreamingAudioCapture.swift#L23-L74)

**Section sources**
- [StreamingAudioCapture.swift:3-82](file://ios/harmonix/harmonix/StreamingAudioCapture.swift#L3-L82)

### RealtimeAudioPlayer
Responsibilities:
- Configures AVAudioSession for voice chat with voice processing and AGC
- Attaches AVAudioPlayerNode to the engine and connects to main mixer
- Schedules PCM buffers for playback with micro-buffering and completion callbacks
- Monitors playback levels and captures local audio for echo cancellation scenarios
- Enables voice processing (AGC, bypass flag) and monitors route changes

Key behaviors:
- Micro-schedules audio windows of 1440 samples (approximately 60ms) for reduced latency
- Computes RMS-based peak per window and reports on main queue
- Flushes playback by resetting player node and maintains playback state tracking
- Observes AVAudioSession route changes and logs detailed snapshots
- Integrates with voice processing for improved audio quality

```mermaid
flowchart TD
Start(["enqueueAudio(data)"]) --> Compute["Compute total samples and window size"]
Compute --> Loop{"More data?"}
Loop --> |Yes| BuildWindow["Build micro-buffer from window slice<br/>1440 samples per window"]
BuildWindow --> Schedule["scheduleBuffer + completion callback<br/>with peak calculation"]
Schedule --> Loop
Loop --> |No| Wait["Wait for completion callbacks"]
Wait --> Done(["Playback finished when scheduledCount reaches zero"])
```

**Diagram sources**
- [RealtimeAudioPlayer.swift:94-132](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift#L94-L132)

**Section sources**
- [RealtimeAudioPlayer.swift:5-156](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift#L5-L156)
- [RealtimeAudioPlayer.swift:158-236](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift#L158-L236)

### VoiceControlPlaneClient
Responsibilities:
- Provides typed HTTP endpoints for voice session lifecycle and text turns
- Maps API errors to domain-specific errors with detailed error handling
- Streams text turn responses for real-time text interactions

Key behaviors:
- Builds requests for bootstrap/open/commit/finalize/get session with proper error mapping
- Streams text-turn responses via APIClient with comprehensive error handling
- Translates HTTP error envelopes into VoiceControlPlaneError with detailed messages

```mermaid
sequenceDiagram
participant UI as "UI Layer"
participant CP as "VoiceControlPlaneClient"
participant API as "APIClient"
UI->>CP : "bootstrap/open"
CP->>API : "makeRequest(...)"
API-->>CP : "URLRequest"
CP->>API : "stream/send(URLRequest)"
API-->>CP : "VoiceBootstrapResponse / StreamEnvelope"
CP-->>UI : "Decoded response"
```

**Diagram sources**
- [VoiceControlPlaneClient.swift:10-58](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L10-L58)

**Section sources**
- [VoiceControlPlaneClient.swift:3-81](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L3-L81)

## Dependency Analysis
- GzipCodec provides compression/decompression utilities used by StreamingASRClient and SAUCWireProtocol
- StreamingASRClient depends on SAUCWireProtocol for frame encoding/decoding with Gzip compression and URLSessionWebSocketTask for transport
- RealtimeEngineController depends on RealtimeWireProtocol and URLSessionWebSocketTask for transport, and emits RealtimeEngineEvent to consumers
- StreamingAudioCapture depends on AVFoundation for capture and conversion with voice processing
- RealtimeAudioPlayer depends on AVFoundation for playback, routing, voice processing, and level monitoring
- VoiceControlPlaneClient depends on APIClient for HTTP transport and maps API errors

```mermaid
graph LR
GZIP["GzipCodec"] --> ASR["StreamingASRClient"]
GZIP --> SWP["SAUCWireProtocol"]
CAP["StreamingAudioCapture"] --> CTRL["RealtimeEngineController"]
CTRL --> ASR
CTRL --> PLAYER["RealtimeAudioPlayer"]
CTRL --> RWP["RealtimeWireProtocol"]
ASR --> SWP
CP["VoiceControlPlaneClient"] --> CTRL
```

**Diagram sources**
- [GzipCodec.swift:1-71](file://ios/harmonix/harmonix/GzipCodec.swift#L1-L71)
- [StreamingAudioCapture.swift:1-97](file://ios/harmonix/harmonix/StreamingAudioCapture.swift#L1-L97)
- [RealtimeEngineController.swift:1-518](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L1-L518)
- [StreamingASRClient.swift:1-302](file://ios/harmonix/harmonix/StreamingASRClient.swift#L1-L302)
- [RealtimeAudioPlayer.swift:1-308](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift#L1-L308)
- [VoiceControlPlaneClient.swift:1-81](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L1-L81)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)

**Section sources**
- [StreamingASRClient.swift:1-302](file://ios/harmonix/harmonix/StreamingASRClient.swift#L1-L302)
- [RealtimeEngineController.swift:1-518](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L1-L518)
- [StreamingAudioCapture.swift:1-97](file://ios/harmonix/harmonix/StreamingAudioCapture.swift#L1-L97)
- [RealtimeAudioPlayer.swift:1-308](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift#L1-L308)
- [VoiceControlPlaneClient.swift:1-81](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L1-L81)

## Performance Considerations
- Latency reduction
  - Micro-buffering: RealtimeAudioPlayer splits audio into 1440-sample windows (approximately 60ms) to reduce scheduling latency and improve responsiveness
  - Minimal conversion overhead: StreamingAudioCapture uses efficient AVAudioConverter and voice processing for echo cancellation
  - Non-blocking send: RealtimeEngineController and StreamingASRClient send frames asynchronously with compression-aware sequence handling
  - Gzip compression: SAUCWireProtocol compresses audio segments and responses to reduce bandwidth usage
- Buffer management
  - Player maintains scheduledCount and hasBufferedAudio flags to track playback state and trigger completion callbacks promptly
  - Capture buffers are sized to balance CPU usage and responsiveness with voice processing enabled
  - Compression buffers use 16KB chunks for optimal memory usage during audio processing
- Audio session tuning
  - Voice chat mode and voice processing enable AGC and echo cancellation for better voice quality
  - Route change monitoring ensures continuity when devices change
  - Voice processing AGC enabled on input/output nodes improves loudness consistency
- Quality optimization
  - Voice processing AGC enabled on input/output nodes improves loudness consistency
  - Separate sample rates for capture (16 kHz) and playback (24 kHz) align with backend expectations
  - Gzip compression reduces network bandwidth while maintaining audio quality

## Troubleshooting Guide
Common issues and diagnostics:
- Connection failures
  - RealtimeEngineController logs handshake status and headers; inspect debug traces for status codes and X-Tt-Logid
  - StreamingASRClient prints HTTP status and headers during WebSocket task completion
- Audio session problems
  - RealtimeAudioPlayer configures voice chat mode and enables voice processing; route changes are logged for diagnosis
  - StreamingAudioCapture sets category to playAndRecord with Bluetooth options; ensure permissions are granted
  - Voice processing issues can cause audio quality problems; check AGC and bypass settings
- Payload parsing errors
  - RealtimeEngineController extracts usage and error payloads; malformed packets yield error events
  - StreamingASRClient extracts text from multiple payload locations and flags; check definite/is_final flags
  - Gzip compression failures can cause parsing errors; verify compression/decompression operations
- API errors
  - VoiceControlPlaneClient maps HTTP error envelopes to domain-specific errors; inspect returned code/message
- Compression issues
  - GzipCodec returns nil on compression failures; check zlib initialization and memory allocation
  - SAUCWireProtocol handles decompression errors with detailed error messages
  - Compression ratio affects network performance; monitor compression effectiveness

**Section sources**
- [RealtimeEngineController.swift:8,104-109:8-18](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L8-L18)
- [RealtimeEngineController.swift:104-109](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L104-L109)
- [StreamingASRClient.swift:3,15-20:3-20](file://ios/harmonix/harmonix/StreamingASRClient.swift#L3-L20)
- [RealtimeAudioPlayer.swift:158-179](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift#L158-L179)
- [StreamingAudioCapture.swift:26-28](file://ios/harmonix/harmonix/StreamingAudioCapture.swift#L26-L28)
- [RealtimeEngineController.swift:390-482](file://ios/harmonix/harmonix/RealtimeEngineController.swift#L390-L482)
- [StreamingASRClient.swift:140-199](file://ios/harmonix/harmonix/StreamingASRClient.swift#L140-L199)
- [VoiceControlPlaneClient.swift:68-79](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L68-L79)

## Conclusion
The Harmonix iOS voice stack combines robust capture, transport, ASR, and playback subsystems with modern compression techniques:
- GzipCodec provides efficient compression/decompression for audio data optimization
- StreamingASRClient and RealtimeEngineController coordinate bidirectional voice communication with the backend using compression-aware wire protocols
- StreamingAudioCapture and RealtimeAudioPlayer integrate deeply with AVFoundation to deliver responsive, high-quality audio experiences with voice processing
- VoiceControlPlaneClient provides a clean interface to backend session management with comprehensive error handling
- The design emphasizes structured event emission, micro-buffering, voice processing, and compression to optimize latency, bandwidth, and quality