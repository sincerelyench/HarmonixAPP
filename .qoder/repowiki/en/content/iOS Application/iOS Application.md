# iOS Application

<cite>
**Referenced Files in This Document**
- [HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [ContentView.swift](file://ios/harmonix/harmonix/ContentView.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)
- [UnifiedChatView.swift](file://ios/harmonix/harmonix/UnifiedChatView.swift)
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [StreamingAudioCapture.swift](file://ios/harmonix/harmonix/StreamingAudioCapture.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeEngineEvent.swift](file://ios/harmonix/harmonix/RealtimeEngineEvent.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [VoiceModePolicy.swift](file://ios/harmonix/harmonix/VoiceModePolicy.swift)
- [VoiceOrbModePolicy.swift](file://ios/harmonix/harmonix/VoiceOrbModePolicy.swift)
- [VoiceTurnAggregator.swift](file://ios/harmonix/harmonix/VoiceTurnAggregator.swift)
- [VoiceToneOption.swift](file://ios/harmonix/harmonix/VoiceToneOption.swift)
- [DesignTokens.swift](file://ios/harmonix/harmonix/DesignTokens.swift)
- [Models.swift](file://ios/harmonix/harmonix/Models.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [Config.swift](file://ios/harmonix/harmonix/Config.swift)
- [GzipCodec.swift](file://ios/harmonix/harmonix/GzipCodec.swift)
- [TraitHelpers.swift](file://ios/harmonix/harmonix/TraitHelpers.swift)
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)
- [README.md](file://ios/README.md)
- [SETUP.md](file://ios/SETUP.md)
</cite>

## Update Summary
**Changes Made**
- Updated VoiceChatView documentation to reflect its massive scale (3,388 lines) and comprehensive feature set
- Enhanced RealtimeEngineController documentation with detailed actor-based architecture and WebSocket management
- Expanded UnifiedChatView documentation covering unified chat experience and service integration
- Added comprehensive service layer documentation including AppStore and all service classes
- Updated architecture diagrams to reflect the new comprehensive service-oriented design
- Enhanced protocol documentation for RealtimeWireProtocol and SAUCWireProtocol
- Added detailed audio processing pipeline documentation

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Service Layer Architecture](#service-layer-architecture)
7. [Audio Processing Pipeline](#audio-processing-pipeline)
8. [Protocol Definitions](#protocol-definitions)
9. [State Management Patterns](#state-management-patterns)
10. [iOS-Specific Features](#ios-specific-features)
11. [Build Configuration and Deployment](#build-configuration-and-deployment)
12. [Performance Considerations](#performance-considerations)
13. [Troubleshooting Guide](#troubleshooting-guide)
14. [Conclusion](#conclusion)

## Introduction
This document describes the native iOS application for the Harmonix project, built with SwiftUI and modern Swift concurrency patterns. The application features a comprehensive voice processing pipeline with real-time audio streaming, sophisticated state management using @ObservableObject, and a service-oriented architecture that handles complex conversational AI interactions. The application supports multiple voice modes including companion chat, listening record, and onboarding with advanced real-time audio processing capabilities.

## Project Structure
The iOS application resides under ios/harmonix/harmonix and follows a modular architecture with distinct layers for UI, services, audio processing, and protocol definitions. The structure emphasizes separation of concerns with comprehensive service layers and robust state management.

```mermaid
graph TB
subgraph "Application Entry"
A["HarmonixApp.swift"]
B["ContentView.swift"]
end
subgraph "Navigation & Routing"
C["MainTabShellView.swift"]
D["RootRouting.swift"]
E["UnifiedChatView.swift"]
end
subgraph "Voice Processing Core"
F["VoiceChatView.swift"]
G["RealtimeEngineController.swift"]
H["StreamingAudioCapture.swift"]
I["RealtimeAudioPlayer.swift"]
J["StreamingASRClient.swift"]
end
subgraph "Protocol Layer"
K["RealtimeWireProtocol.swift"]
L["SAUCWireProtocol.swift"]
M["VoiceControlPlaneClient.swift"]
end
subgraph "Service Layer"
N["AppStore.swift"]
O["Services.swift"]
P["AuthService.swift"]
Q["UserService.swift"]
R["CompanionService.swift"]
S["ConversationService.swift"]
end
subgraph "Supporting Modules"
T["DesignTokens.swift"]
U["Models.swift"]
V["Config.swift"]
W["GzipCodec.swift"]
X["VoiceModePolicy.swift"]
Y["VoiceOrbModePolicy.swift"]
Z["VoiceTurnAggregator.swift"]
AA["VoiceToneOption.swift"]
BB["TraitHelpers.swift"]
```

**Diagram sources**
- [HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [ContentView.swift](file://ios/harmonix/harmonix/ContentView.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)
- [UnifiedChatView.swift](file://ios/harmonix/harmonix/UnifiedChatView.swift)
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [StreamingAudioCapture.swift](file://ios/harmonix/harmonix/StreamingAudioCapture.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [AuthService.swift](file://ios/harmonix/harmonix/AuthService.swift)
- [UserService.swift](file://ios/harmonix/harmonix/UserService.swift)
- [CompanionService.swift](file://ios/harmonix/harmonix/CompanionService.swift)
- [ConversationService.swift](file://ios/harmonix/harmonix/ConversationService.swift)
- [DesignTokens.swift](file://ios/harmonix/harmonix/DesignTokens.swift)
- [Models.swift](file://ios/harmonix/harmonix/Models.swift)
- [Config.swift](file://ios/harmonix/harmonix/Config.swift)
- [GzipCodec.swift](file://ios/harmonix/harmonix/GzipCodec.swift)
- [VoiceModePolicy.swift](file://ios/harmonix/harmonix/VoiceModePolicy.swift)
- [VoiceOrbModePolicy.swift](file://ios/harmonix/harmonix/VoiceOrbModePolicy.swift)
- [VoiceTurnAggregator.swift](file://ios/harmonix/harmonix/VoiceTurnAggregator.swift)
- [VoiceToneOption.swift](file://ios/harmonix/harmonix/VoiceToneOption.swift)
- [TraitHelpers.swift](file://ios/harmonix/harmonix/TraitHelpers.swift)

## Core Components
The application consists of several major architectural layers:

- **Application Entry Point**: HarmonixApp initializes the app lifecycle and sets up the primary window scene
- **Navigation Shell**: MainTabShellView provides tabbed navigation with RootRouting managing route state
- **Unified Chat Experience**: UnifiedChatView combines text-based and voice-based conversations
- **Voice Processing Engine**: VoiceChatView with RealtimeEngineController coordinates real-time audio processing
- **Service Layer**: Comprehensive service classes handle authentication, user management, and API communication
- **Audio Pipeline**: StreamingAudioCapture, RealtimeAudioPlayer, and StreamingASRClient manage audio I/O
- **Protocol Layer**: RealtimeWireProtocol and SAUCWireProtocol define transport semantics
- **Policy Management**: VoiceModePolicy and VoiceOrbModePolicy enforce behavioral constraints

**Section sources**
- [HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)
- [UnifiedChatView.swift](file://ios/harmonix/harmonix/UnifiedChatView.swift)
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)

## Architecture Overview
The application follows a layered architecture with clear separation between UI, business logic, and infrastructure concerns. The RealtimeEngineController serves as the central coordinator for audio processing, while the AppStore manages application state and coordinates service interactions.

```mermaid
graph TB
subgraph "Presentation Layer"
UI1["MainTabShellView"]
UI2["RootRouting"]
UI3["UnifiedChatView"]
UI4["VoiceChatView"]
end
subgraph "State Management"
SM1["AppStore (@Observable)"]
SM2["VoiceChatView State"]
SM3["UnifiedChatView State"]
end
subgraph "Service Layer"
SL1["AuthService"]
SL2["UserService"]
SL3["CompanionService"]
SL4["ConversationService"]
SL5["SpeechService"]
end
subgraph "Audio Processing"
AP1["RealtimeEngineController"]
AP2["StreamingAudioCapture"]
AP3["RealtimeAudioPlayer"]
AP4["StreamingASRClient"]
end
subgraph "Transport Layer"
TL1["RealtimeWireProtocol"]
TL2["SAUCWireProtocol"]
TL3["VoiceControlPlaneClient"]
end
UI1 --> UI2
UI2 --> UI3
UI2 --> UI4
UI3 --> SM1
UI4 --> SM2
SM1 --> SL1
SM1 --> SL2
SM1 --> SL3
SM1 --> SL4
SM1 --> SL5
UI3 --> AP1
UI4 --> AP1
AP1 --> AP2
AP1 --> AP3
AP1 --> AP4
AP1 --> TL1
AP1 --> TL2
AP1 --> TL3
```

**Diagram sources**
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)
- [UnifiedChatView.swift](file://ios/harmonix/harmonix/UnifiedChatView.swift)
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [StreamingAudioCapture.swift](file://ios/harmonix/harmonix/StreamingAudioCapture.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)

## Detailed Component Analysis

### VoiceChatView - Comprehensive Voice Experience
VoiceChatView is a sophisticated SwiftUI component spanning 3,388 lines that provides a complete voice interaction experience. It supports multiple modes including companion chat, listening record, and onboarding with advanced real-time audio processing.

**Key Features:**
- Multi-mode voice interaction (companion, listening record, onboarding)
- Real-time audio streaming with ASR and TTS integration
- Advanced UI with particle effects and visual feedback
- Comprehensive state management for voice sessions
- Profile coverage tracking for onboarding mode
- Interactive voice settings and tone selection

**Architecture Highlights:**
- Uses @Bindable for reactive state management
- Integrates VoiceTurnAggregator for conversation flow control
- Implements comprehensive error handling and recovery
- Supports voice mode switching and runtime adaptation

```mermaid
sequenceDiagram
participant UI as "VoiceChatView"
participant Engine as "RealtimeEngineController"
participant ASR as "StreamingASRClient"
participant Audio as "RealtimeAudioPlayer"
UI->>Engine : "startVoiceSession()"
Engine->>ASR : "configureASR()"
Engine->>Audio : "configureAudio()"
loop "Real-time Processing"
ASR-->>Engine : "transcriptChunk"
Engine->>UI : "updateTranscript"
Audio-->>Engine : "audioFrame"
Engine->>Audio : "playbackAudio"
end
Engine-->>UI : "sessionEvents"
```

**Diagram sources**
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)

**Section sources**
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)

### RealtimeEngineController - Actor-Based Audio Coordination
RealtimeEngineController is a sophisticated actor-based component that manages the complete real-time audio processing pipeline. Built with Swift concurrency actors, it provides thread-safe coordination of audio capture, transmission, and playback.

**Key Architectural Features:**
- Actor-based design for thread safety
- Comprehensive WebSocket management with custom delegate
- Real-time event streaming via AsyncThrowingStream
- Protocol-agnostic design supporting multiple providers
- Robust error handling and recovery mechanisms

**Technical Implementation:**
- Uses URLSessionWebSocketTask for real-time communication
- Implements custom RealtimeSessionDelegate for connection management
- Handles bidirectional audio streaming with proper sequencing
- Manages connection lifecycle with proper cleanup

**Section sources**
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeEngineEvent.swift](file://ios/harmonix/harmonix/RealtimeEngineEvent.swift)

### UnifiedChatView - Integrated Communication Hub
UnifiedChatView provides a comprehensive chat experience that seamlessly integrates text-based conversations with voice interactions. It serves as a central hub for managing conversation history and coordinating between different communication modes.

**Core Responsibilities:**
- Manages conversation sessions across multiple modes
- Coordinates between text chat and voice chat experiences
- Handles session history and navigation
- Integrates with the AppStore for centralized state management
- Provides quick access to voice chat modes

**Integration Points:**
- Full-screen covers for voice chat experiences
- Sheet presentations for conversation history
- Service integration for conversation management
- State synchronization with AppStore

**Section sources**
- [UnifiedChatView.swift](file://ios/harmonix/harmonix/UnifiedChatView.swift)

## Service Layer Architecture
The application implements a comprehensive service layer that abstracts API communication and business logic. The AppStore coordinates all services and provides centralized state management.

### AppStore - Central State Coordinator
AppStore serves as the central coordinator for all application services and state management. It implements @Observable for reactive updates and manages the complete application lifecycle.

**Service Composition:**
- AuthService: Authentication and user session management
- UserService: User profile and relationship management
- OnboardService: Onboarding and personality trait extraction
- CompanionService: AI companion chat functionality
- ConversationService: Conversation history and management
- SpeechService: Audio recording and speech-to-text
- VoiceControlPlaneClient: Voice session orchestration
- MatchService: Compatibility matching
- HeartbeatService: Activity monitoring
- DecisionService: Decision-making support
- VerifyService: Identity verification
- AIService: General AI functionality

**State Management:**
- @MainActor annotation for UI thread safety
- Comprehensive routing state management
- User preference and configuration storage
- Error handling and recovery mechanisms

**Section sources**
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)

### Service Classes - Specialized Functionality
Each service class encapsulates specific business functionality with clear responsibilities and interfaces.

**AuthService**: Handles authentication flows and token management
**UserService**: Manages user profiles, settings, and relationship data
**OnboardService**: Coordinates personality trait extraction and onboarding
**CompanionService**: Provides AI companion chat with streaming responses
**ConversationService**: Manages conversation sessions and history
**SpeechService**: Handles audio recording and speech-to-text conversion
**MatchService**: Processes compatibility matching algorithms
**HeartbeatService**: Monitors user activity and engagement
**DecisionService**: Supports decision-making processes
**VerifyService**: Handles identity verification workflows
**AIService**: Provides general AI assistance and recommendations

**Section sources**
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)

## Audio Processing Pipeline
The audio processing pipeline implements a sophisticated real-time audio streaming system with multiple components working together to provide seamless voice interaction.

### StreamingAudioCapture - Audio Input Management
StreamingAudioCapture provides high-quality audio capture with automatic format conversion and buffering.

**Key Features:**
- AVAudioEngine-based audio capture
- Automatic format conversion to PCM 16-bit, 16kHz mono
- Tap-based buffer processing for real-time audio chunks
- Permission handling for microphone access
- Error recovery and state management

**Technical Specifications:**
- Sample rate: 16kHz
- Bit depth: 16-bit
- Channels: Mono
- Buffer size: 1024 frames
- Format conversion: AVAudioConverter

**Section sources**
- [StreamingAudioCapture.swift](file://ios/harmonix/harmonix/StreamingAudioCapture.swift)

### RealtimeAudioPlayer - Audio Output Management
RealtimeAudioPlayer handles audio playback with advanced features for voice processing and level monitoring.

**Advanced Features:**
- Voice processing enabled for echo cancellation and noise reduction
- Real-time audio level monitoring and peak detection
- Buffered playback with completion callbacks
- Route change monitoring for audio session management
- Voice processing AGC (Automatic Gain Control)

**Technical Implementation:**
- AVAudioEngine with player node
- Voice processing bypass control
- Real-time peak calculation from PCM data
- Audio session category and mode management

**Section sources**
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)

### StreamingASRClient - Real-time Speech Recognition
StreamingASRClient provides real-time speech-to-text conversion with WebSocket-based communication.

**Protocol Support:**
- Custom SAUCWireProtocol for audio streaming
- WebSocket-based real-time communication
- Audio chunk streaming with sequence numbering
- Partial and final transcription results
- Error handling and connection management

**Features:**
- Audio chunk compression using GzipCodec
- Sequence-based audio chunking
- Real-time transcription with intermediate results
- Connection handshake and validation
- Graceful error recovery

**Section sources**
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)

## Protocol Definitions
The application implements custom binary protocols for efficient real-time communication with voice providers.

### RealtimeWireProtocol - Primary Transport Protocol
RealtimeWireProtocol defines the binary protocol for real-time voice communication with comprehensive event handling.

**Protocol Structure:**
- Binary frame format with versioning
- Header-based message routing
- Event-based communication model
- Sequence number management
- Identifier field support for connections and sessions

**Message Types:**
- Full client requests with JSON payloads
- Audio-only requests for streaming audio
- Full server responses with event categorization
- Audio-only responses for streaming audio
- Error responses with detailed error codes

**Event Categories:**
- Connection events (1-99)
- Session events (100-199)
- Task events (200-299)
- ASR events (450-459)
- Audio events (350-359)
- Assistant events (550-559)

**Section sources**
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)

### SAUCWireProtocol - Alternative Transport Protocol
SAUCWireProtocol provides an alternative binary protocol for specific voice provider integrations.

**Protocol Characteristics:**
- Simplified header structure
- Gzip compression support
- JSON payload serialization
- Audio chunk streaming with compression
- Sequence-based message ordering

**Implementation Details:**
- Header word count specification
- Message type and flag encoding
- Payload compression and decompression
- Error code and message handling
- Event categorization and processing

**Section sources**
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)

## State Management Patterns
The application employs modern Swift state management patterns with a focus on reactive updates and thread safety.

### Reactive State Management
- @ObservableObject for domain state management
- @State and @Binding for UI-driven state
- @Bindable for SwiftUI integration
- AsyncThrowingStream for event-based updates
- Actor-based isolation for thread safety

### Centralized State Coordination
AppStore provides centralized state management with:
- Global application state
- User session management
- Service coordination
- Error handling and recovery
- Routing state management

### Voice Session State Management
VoiceChatView implements comprehensive state management for:
- Real-time audio processing state
- Conversation flow control
- UI state synchronization
- Error recovery and restoration
- Mode switching and adaptation

**Section sources**
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)

## iOS-Specific Features
The application leverages iOS-specific capabilities for optimal user experience and performance.

### Audio Framework Integration
- AVFoundation for audio capture and playback
- AVAudioEngine for advanced audio processing
- Voice processing features for echo cancellation
- Audio session management and routing
- Bluetooth audio device support

### Permission Management
- Microphone permission handling
- Runtime permission requests
- Privacy compliance features
- User consent flows

### Accessibility Features
- Dynamic type support
- VoiceOver integration
- Semantic labeling
- Focus management
- Motion reduction support

### Performance Optimizations
- Background audio session configuration
- Efficient memory management
- Low-latency audio processing
- Battery optimization techniques
- Network efficiency measures

**Section sources**
- [StreamingAudioCapture.swift](file://ios/harmonix/harmonix/StreamingAudioCapture.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)

## Build Configuration and Deployment
The iOS application uses modern Xcode project configuration with comprehensive dependency management.

### Project Structure
- Single workspace with primary iOS target
- Swift Package Manager for dependencies
- Asset catalog management
- Localization support
- Code signing and provisioning

### Dependencies
- Foundation and UIKit frameworks
- AVFoundation for audio processing
- OSLog for structured logging
- Observation framework for state management
- Custom protocol implementations

### Build Configuration
- Debug and Release configurations
- Swift concurrency support
- Modern Swift language features
- iOS deployment target configuration
- Architecture-specific optimizations

**Section sources**
- [README.md](file://ios/README.md)
- [SETUP.md](file://ios/SETUP.md)

## Performance Considerations
The application implements numerous optimizations for mobile device performance and battery life.

### Audio Processing Optimization
- Minimal buffer sizes for low latency
- Efficient format conversion algorithms
- Thread-safe audio processing
- Real-time performance monitoring
- Memory-efficient audio buffering

### Network Efficiency
- WebSocket-based real-time communication
- Protocol compression for reduced bandwidth
- Connection pooling and reuse
- Error recovery with exponential backoff
- Offline capability support

### Memory Management
- Proper resource cleanup and release
- Weak reference usage to prevent retain cycles
- Efficient data structures for audio processing
- Memory pressure handling
- Background processing optimization

### Battery Life Considerations
- Audio session power management
- Efficient wake-up scheduling
- Background processing throttling
- Network activity optimization
- CPU usage minimization

**Section sources**
- [GzipCodec.swift](file://ios/harmonix/harmonix/GzipCodec.swift)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [StreamingAudioCapture.swift](file://ios/harmonix/harmonix/StreamingAudioCapture.swift)

## Troubleshooting Guide
Common issues and solutions for the iOS application.

### Audio Issues
- **Microphone permissions**: Ensure proper permission handling and user consent
- **Audio session conflicts**: Verify audio session categories and modes
- **Latency problems**: Check buffer sizes and processing thread priority
- **Audio quality issues**: Validate format conversion and sample rate settings

### Network Connectivity
- **WebSocket connection failures**: Implement proper retry logic and error handling
- **Real-time communication stalls**: Monitor connection health and reconnection attempts
- **Protocol mismatch**: Validate protocol versions and message formats
- **Timeout issues**: Adjust timeout values and connection keep-alive settings

### State Management
- **Stale state issues**: Implement proper state synchronization and refresh mechanisms
- **Concurrent access problems**: Use actor-based isolation and thread-safe patterns
- **Memory leaks**: Verify proper cleanup and weak reference usage
- **UI responsiveness**: Ensure long-running operations are performed on background threads

### Voice Processing
- **ASR accuracy issues**: Validate audio quality and microphone positioning
- **TTS synthesis problems**: Check audio format compatibility and playback configuration
- **Voice mode policy violations**: Ensure proper mode validation and enforcement
- **Session state corruption**: Implement proper session cleanup and recovery

**Section sources**
- [StreamingAudioCapture.swift](file://ios/harmonix/harmonix/StreamingAudioCapture.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)

## Conclusion
The iOS application demonstrates a sophisticated approach to building real-time voice interaction experiences on mobile platforms. The comprehensive service layer, actor-based architecture, and integrated audio processing pipeline provide a robust foundation for advanced conversational AI applications. The modular design enables easy maintenance and future enhancements while the performance optimizations ensure excellent user experience on mobile devices. The application successfully balances complexity with usability, providing both powerful voice capabilities and intuitive user interfaces.