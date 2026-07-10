# Data Management and Persistence

<cite>
**Referenced Files in This Document**
- [Models.swift](file://ios/harmonix/harmonix/Models.swift)
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [Config.swift](file://ios/harmonix/harmonix/Config.swift)
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [GzipCodec.swift](file://ios/harmonix/harmonix/GzipCodec.swift)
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
This document explains iOS data management and persistence strategies in the Harmonix project. It covers core data models, Codable implementations, local state and routing, API services, streaming data handling, offline-first behavior, caching, error handling, retry strategies, and privacy/security practices. The goal is to help developers understand how data flows through the app, how SwiftUI integrates with reactive state, and how offline capabilities are handled.

## Project Structure
The iOS module is organized around a central AppStore for state, a set of typed models for API payloads, a service layer for network operations, and configuration helpers for base URLs and error handling.

```mermaid
graph TB
subgraph "iOS Module"
AS["AppStore.swift"]
RS["RootRouting.swift"]
CFG["Config.swift"]
SVC["Services.swift"]
M["Models.swift"]
VCP["VoiceControlPlaneClient.swift"]
GZ["GzipCodec.swift"]
end
AS --> RS
AS --> SVC
AS --> CFG
SVC --> CFG
SVC --> M
VCP --> SVC
VCP --> M
GZ -. "compression/decompression" .- SVC
```

**Diagram sources**
- [AppStore.swift:1-294](file://ios/harmonix/harmonix/AppStore.swift#L1-L294)
- [RootRouting.swift:1-72](file://ios/harmonix/harmonix/RootRouting.swift#L1-L72)
- [Config.swift:1-78](file://ios/harmonix/harmonix/Config.swift#L1-L78)
- [Services.swift:1-852](file://ios/harmonix/harmonix/Services.swift#L1-L852)
- [Models.swift:1-1149](file://ios/harmonix/harmonix/Models.swift#L1-L1149)
- [VoiceControlPlaneClient.swift:1-81](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L1-L81)
- [GzipCodec.swift:1-71](file://ios/harmonix/harmonix/GzipCodec.swift#L1-L71)

**Section sources**
- [AppStore.swift:1-294](file://ios/harmonix/harmonix/AppStore.swift#L1-L294)
- [RootRouting.swift:1-72](file://ios/harmonix/harmonix/RootRouting.swift#L1-L72)
- [Config.swift:1-78](file://ios/harmonix/harmonix/Config.swift#L1-L78)
- [Services.swift:1-852](file://ios/harmonix/harmonix/Services.swift#L1-L852)
- [Models.swift:1-1149](file://ios/harmonix/harmonix/Models.swift#L1-L1149)
- [VoiceControlPlaneClient.swift:1-81](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L1-L81)
- [GzipCodec.swift:1-71](file://ios/harmonix/harmonix/GzipCodec.swift#L1-L71)

## Core Components
- AppStore: Centralized reactive state with @Observable, orchestrates bootstrapping, routing, and offline-first reconciliation.
- Services: Typed API clients per domain (auth, user, onboard, companion, conversation, speech, match, heartbeat, decision, verify).
- VoiceControlPlaneClient: Specialized client for voice sessions and streaming.
- Models: Codable structs/enums for all API payloads, including streaming envelopes and JSONValue polymorphism.
- Config: Environment-driven base URL resolution and APIError mapping.
- RootRouting: Pure routing logic reconciled against server-provided onboarding state.

**Section sources**
- [AppStore.swift:11-294](file://ios/harmonix/harmonix/AppStore.swift#L11-L294)
- [Services.swift:468-852](file://ios/harmonix/harmonix/Services.swift#L468-L852)
- [VoiceControlPlaneClient.swift:3-81](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L3-L81)
- [Models.swift:1-1149](file://ios/harmonix/harmonix/Models.swift#L1-L1149)
- [Config.swift:3-78](file://ios/harmonix/harmonix/Config.swift#L3-L78)
- [RootRouting.swift:16-72](file://ios/harmonix/harmonix/RootRouting.swift#L16-L72)

## Architecture Overview
The app follows a layered architecture:
- Presentation (SwiftUI) observes AppStore for reactive UI updates.
- AppStore coordinates services and maintains local flags and caches.
- Services encapsulate APIClient and expose domain-specific methods.
- APIClient handles HTTP requests, multipart uploads, and streaming.
- VoiceControlPlaneClient adds voice-specific endpoints and error mapping.
- Models define strict data contracts for all payloads.

```mermaid
sequenceDiagram
participant View as "SwiftUI Views"
participant Store as "AppStore"
participant Auth as "AuthService"
participant API as "APIClient"
participant Keychain as "KeychainStore"
View->>Store : "bootstrap()"
Store->>Auth : "loginDev()"
Auth->>API : "makeRequest + send"
API-->>Auth : "WxLoginResponse"
Auth->>Keychain : "store token + user ID"
Auth-->>Store : "WxLoginResponse"
Store->>Store : "refreshProfileState()"
Store->>API : "send(UserProfileResponse)"
API-->>Store : "UserProfileResponse"
Store->>Store : "syncFlowState(from profile)"
Store-->>View : "@Observable triggers updates"
```

**Diagram sources**
- [AppStore.swift:125-164](file://ios/harmonix/harmonix/AppStore.swift#L125-L164)
- [Services.swift:478-500](file://ios/harmonix/harmonix/Services.swift#L478-L500)
- [Services.swift:86-297](file://ios/harmonix/harmonix/Services.swift#L86-L297)
- [Config.swift:33-38](file://ios/harmonix/harmonix/Config.swift#L33-L38)

## Detailed Component Analysis

### AppStore: Centralized State and Routing
Responsibilities:
- Initialize services and bind token provider to AuthService.
- Bootstrapping: auto-login dev flow, fetch profile, and refresh heartbeat state.
- Offline-first routing: reconcile local flags with server onboarding stage.
- Local UserDefaults-backed flags for intro/onboarding/heartbeat.
- Reactive UI via @Observable and @MainActor.

Key behaviors:
- Bootstrap guards against repeated runs and sets busy/idle.
- Profile sync recovers from unauthorized by clearing and re-logging in.
- Flow gates are reconciled server-side; local flags are overwritten to prevent stale states.
- Heartbeat detection scans matches for heartbeat status.

```mermaid
flowchart TD
Start(["bootstrap()"]) --> CheckBootstrapped{"Already bootstrapped?"}
CheckBootstrapped --> |Yes| End
CheckBootstrapped --> |No| SetBusy["Set isBusy=true"]
SetBusy --> HasToken{"Has access token?"}
HasToken --> |No| DevLogin["AuthService.loginDev()"]
DevLogin --> SaveUserID["Save current user ID"]
HasToken --> |Yes| RefreshProfile["refreshProfileState()"]
RefreshProfile --> Unauthorized{"Unauthorized?"}
Unauthorized --> |Yes| Recover["recoverAuthSession()"]
Recover --> RefreshProfile
Unauthorized --> |No| Continue["Continue"]
Continue --> RefreshHB["refreshHeartbeatState()"]
RefreshHB --> Done["Set isBootstrapped=true<br/>Set isBusy=false"]
Done --> End
```

**Diagram sources**
- [AppStore.swift:125-144](file://ios/harmonix/harmonix/AppStore.swift#L125-L144)
- [AppStore.swift:146-164](file://ios/harmonix/harmonix/AppStore.swift#L146-L164)
- [AppStore.swift:166-176](file://ios/harmonix/harmonix/AppStore.swift#L166-L176)

**Section sources**
- [AppStore.swift:11-294](file://ios/harmonix/harmonix/AppStore.swift#L11-L294)
- [RootRouting.swift:42-71](file://ios/harmonix/harmonix/RootRouting.swift#L42-L71)

### Services Layer: API Communication and Offline Capability
APIClient:
- Builds requests with optional auth header and encodes AnyEncodable bodies.
- Sends JSON responses and decodes typed models.
- Provides multipart upload helpers for audio files and raw data.
- Streams SSE-like events via AsyncThrowingStream, parsing StreamEnvelope and token deltas.

Domain Services:
- AuthService: stores tokens and user ID in KeychainStore.
- UserService: profile patch/get, avatar upload, relationship profile.
- OnboardService: session retrieval, streaming onboard chat, extraction.
- CompanionService: streaming chat and coaching.
- ConversationService: sessions listing/detail/delete/risk/clear.
- SpeechService: audio recording and transcription via APIClient upload.
- MatchService: matches, received interests, feedback tags, confirm, priorities, preferences.
- HeartbeatService: match lists, messages, sending, AI suggestions.
- DecisionService: decision retrieval and heartbeat confirmation.
- VerifyService: status and document upload.

Offline capability:
- AppStore advances local UI state even if server patch fails (offline resilience).
- Profile sync keeps local fallback when network errors occur.
- Heartbeat refresh falls back to last known state on failures.

```mermaid
classDiagram
class APIClient {
+makeRequest(...)
+uploadFile(...)
+uploadData(...)
+send(...)
+stream(...)
+streamTokens(...)
}
class AuthService {
+loginDev()
+getToken()
+getUserID()
+clear()
}
class UserService {
+patchMe(...)
+me()
+uploadAvatar(...)
+relationshipProfile()
+patchRelationshipProfile(...)
+traitRefreshCandidates(...)
}
class OnboardService {
+getSession()
+streamChat(...)
+extract(...)
}
class CompanionService {
+streamChat(...)
+streamCoaching(...)
}
class ConversationService {
+listSessions(...)
+getSession(...)
+deleteSession(...)
+checkDeleteRisk(...)
+getClearStats()
+clearAllSessions()
}
class SpeechService {
+requestPermission()
+startRecording()
+stopAndTranscribe()
+stopRecordingData()
+cancelRecording()
}
class MatchService {
+getMatches()
+getReceivedInterests()
+feedbackTags()
+confirmMatch(...)
+updatePriority(...)
+submitFeedback(...)
+preferences()
+patchPreferences(...)
}
class HeartbeatService {
+listMatches()
+listMessages(...)
+sendMessage(...)
+suggestReply(...)
}
class DecisionService {
+getDecision(...)
+confirmHeartbeat(...)
}
class VerifyService {
+getStatus()
+uploadDocument(...)
}
AuthService --> APIClient : "uses"
UserService --> APIClient : "uses"
OnboardService --> APIClient : "uses"
CompanionService --> APIClient : "uses"
ConversationService --> APIClient : "uses"
SpeechService --> APIClient : "uses"
MatchService --> APIClient : "uses"
HeartbeatService --> APIClient : "uses"
DecisionService --> APIClient : "uses"
VerifyService --> APIClient : "uses"
```

**Diagram sources**
- [Services.swift:86-297](file://ios/harmonix/harmonix/Services.swift#L86-L297)
- [Services.swift:468-852](file://ios/harmonix/harmonix/Services.swift#L468-L852)

**Section sources**
- [Services.swift:86-297](file://ios/harmonix/harmonix/Services.swift#L86-L297)
- [Services.swift:468-852](file://ios/harmonix/harmonix/Services.swift#L468-L852)

### Voice Control Plane Client
Specialized client for voice sessions:
- Session bootstrap/open/finalize.
- Turn commit and text-based turn streaming.
- Maps APIError to VoiceControlPlaneError for richer diagnostics.

```mermaid
sequenceDiagram
participant Store as "AppStore"
participant VCP as "VoiceControlPlaneClient"
participant API as "APIClient"
participant Model as "Voice* models"
Store->>VCP : "bootstrap(...)"
VCP->>API : "makeRequest + send(VoiceBootstrapRequest)"
API-->>VCP : "VoiceBootstrapResponse"
VCP-->>Store : "VoiceBootstrapResponse"
Store->>VCP : "openSession(...)"
VCP->>API : "send(VoiceSessionOpenRequest)"
API-->>VCP : "VoiceSessionOpenResponse"
Store->>VCP : "textTurn(sessionID, text)"
VCP->>API : "stream(VoiceTextTurnRequest)"
API-->>Store : "AsyncThrowingStream<StreamEnvelope>"
```

**Diagram sources**
- [VoiceControlPlaneClient.swift:10-58](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L10-L58)
- [Services.swift:86-297](file://ios/harmonix/harmonix/Services.swift#L86-L297)
- [Models.swift:550-722](file://ios/harmonix/harmonix/Models.swift#L550-L722)

**Section sources**
- [VoiceControlPlaneClient.swift:3-81](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L3-L81)
- [Models.swift:550-722](file://ios/harmonix/harmonix/Models.swift#L550-L722)

### Data Models and Codable Implementations
- Extensive use of Decodable/Encodable structs with explicit CodingKeys for snake_case JSON.
- Enumerations for modes and statuses (e.g., VoiceSessionMode).
- Polymorphic JSONValue supporting nested JSON structures.
- StreamEnvelope and StreamEvent for streaming responses.
- ChatMessage model with identity and streaming flags.
- Rich domain models for profiles, traits, matches, conversations, heartbeat, and verification.

Validation and safety:
- Optional decoding for nullable fields.
- Explicit error types for unsupported JSON values.
- Strict decoding with localized error mapping.

**Section sources**
- [Models.swift:23-1149](file://ios/harmonix/harmonix/Models.swift#L23-L1149)

### Configuration and Base URL Resolution
BuildConfig selects base URL depending on simulator/device and environment variable override, normalizing localhost/127.0.0.1 to device default.

APIError consolidates HTTP, decoding, and unauthorized errors with user-friendly messages and structured parsing of APIErrorEnvelope.

**Section sources**
- [Config.swift:3-78](file://ios/harmonix/harmonix/Config.swift#L3-L78)

### Compression Utilities
GzipCodec provides nonisolated compression and decompression helpers for Data, enabling efficient transport of binary payloads.

**Section sources**
- [GzipCodec.swift:4-71](file://ios/harmonix/harmonix/GzipCodec.swift#L4-L71)

## Dependency Analysis
- AppStore depends on all services and UserDefaults for flags; services depend on APIClient; APIClient depends on Config and KeychainStore indirectly via AuthService.
- VoiceControlPlaneClient composes APIClient and uses voice-specific models.
- RootRouting is pure and independent, used by AppStore to reconcile routing.

```mermaid
graph LR
AS["AppStore"] --> RS["RootRouting"]
AS --> Svc["Services"]
Svc --> API["APIClient"]
API --> CFG["Config"]
Svc --> KVS["KeychainStore"]
VCP["VoiceControlPlaneClient"] --> API
VCP --> M["Models"]
```

**Diagram sources**
- [AppStore.swift:11-123](file://ios/harmonix/harmonix/AppStore.swift#L11-L123)
- [Services.swift:86-100](file://ios/harmonix/harmonix/Services.swift#L86-L100)
- [Config.swift:33-38](file://ios/harmonix/harmonix/Config.swift#L33-L38)
- [VoiceControlPlaneClient.swift:3-8](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L3-L8)

**Section sources**
- [AppStore.swift:11-123](file://ios/harmonix/harmonix/AppStore.swift#L11-L123)
- [Services.swift:86-100](file://ios/harmonix/harmonix/Services.swift#L86-L100)
- [VoiceControlPlaneClient.swift:3-8](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L3-L8)

## Performance Considerations
- Streaming: AsyncThrowingStream minimizes memory overhead by yielding incremental tokens/events.
- Audio recording: Uses temporary files and validates size to avoid empty uploads.
- Compression: GzipCodec can reduce payload sizes for large binary data.
- Caching: UserDefaults-backed flags provide immediate UI responsiveness during network operations.
- Offline-first: Local state advancement prevents jank and improves perceived performance.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and handling:
- Unauthorized: AppStore.refreshProfileState() triggers recoverAuthSession() to re-login and retry.
- Network errors: APIClient.send() maps HTTP status codes and decoding failures to APIError; VoiceControlPlaneClient maps to VoiceControlPlaneError.
- Speech errors: SpeechServiceError enumerates recorder setup, recording start, missing/empty files, and empty transcriptions.
- Streaming: APIClient.stream() logs events and finishes on completion/error; ensure proper cancellation on view deactivation.

**Section sources**
- [AppStore.swift:146-176](file://ios/harmonix/harmonix/AppStore.swift#L146-L176)
- [Services.swift:6-27](file://ios/harmonix/harmonix/Services.swift#L6-L27)
- [Services.swift:196-297](file://ios/harmonix/harmonix/Services.swift#L196-L297)
- [VoiceControlPlaneClient.swift:68-80](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift#L68-L80)

## Conclusion
The iOS module implements a robust, offline-first data architecture centered on a reactive AppStore, strict Codable models, and a well-encapsulated services layer. APIClient and streaming utilities enable efficient real-time voice interactions, while Keychain-backed auth and UserDefaults flags ensure resilient local state. Error handling and retry logic are integrated across layers to maintain reliability and user experience.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Privacy and Secure Storage Practices
- Tokens and user identifiers are stored in the iOS Keychain via KeychainStore, protecting credentials from casual access.
- UserDefaults is used only for non-sensitive UI flags and fast-paint caches; sensitive data remains in Keychain.
- Environment-based base URL normalization prevents accidental exposure to localhost endpoints on device builds.

**Section sources**
- [Services.swift:29-72](file://ios/harmonix/harmonix/Services.swift#L29-L72)
- [Config.swift:15-38](file://ios/harmonix/harmonix/Config.swift#L15-L38)