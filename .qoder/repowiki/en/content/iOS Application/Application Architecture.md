# Application Architecture

<cite>
**Referenced Files in This Document**
- [HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)
- [ContentView.swift](file://ios/harmonix/harmonix/ContentView.swift)
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [Models.swift](file://ios/harmonix/harmonix/Models.swift)
- [Config.swift](file://ios/harmonix/harmonix/Config.swift)
- [DesignTokens.swift](file://ios/harmonix/harmonix/DesignTokens.swift)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [UnifiedChatView.swift](file://ios/harmonix/harmonix/UnifiedChatView.swift)
- [RelationshipChatView.swift](file://ios/harmonix/harmonix/RelationshipChatView.swift)
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)
- [MatchesView.swift](file://ios/harmonix/harmonix/MatchesView.swift)
- [ProfileView.swift](file://ios/harmonix/harmonix/ProfileView.swift)
- [DecisionView.swift](file://ios/harmonix/harmonix/DecisionView.swift)
- [IntroView.swift](file://ios/harmonix/harmonix/IntroView.swift)
- [OnboardingView.swift](file://ios/harmonix/harmonix/OnboardingView.swift)
- [OnboardingReviewView.swift](file://ios/harmonix/harmonix/OnboardingReviewView.swift)
- [VerifyView.swift](file://ios/harmonix/harmonix/VerifyView.swift)
- [ChatHistoryView.swift](file://ios/harmonix/harmonix/ChatHistoryView.swift)
- [ImprovementPlanView.swift](file://ios/harmonix/harmonix/ImprovementPlanView.swift)
- [TraitHelpers.swift](file://ios/harmonix/harmonix/TraitHelpers.swift)
- [VoiceModePolicy.swift](file://ios/harmonix/harmonix/VoiceModePolicy.swift)
- [VoiceOrbModePolicy.swift](file://ios/harmonix/harmonix/VoiceOrbModePolicy.swift)
- [VoiceTurnAggregator.swift](file://ios/harmonix/harmonix/VoiceTurnAggregator.swift)
- [GzipCodec.swift](file://ios/harmonix/harmonix/GzipCodec.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [StreamingAudioCapture.swift](file://ios/harmonix/harmonix/StreamingAudioCapture.swift)
- [VoiceToneOption.swift](file://ios/harmonix/harmonix/VoiceToneOption.swift)
- [README.md](file://ios/README.md)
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
This document describes the iOS application architecture for the Harmonix iOS client. It focuses on the SwiftUI application lifecycle, the main app entry point, tab-based navigation, routing mechanisms, MVVM implementation, state management, dependency injection, and modular separation between UI, business logic, and data-related concerns. The iOS app integrates real-time audio streaming, voice control plane communication, and conversational UIs while maintaining a clean separation of concerns across layers.

## Project Structure
The iOS application resides under ios/harmonix/harmonix/ and follows a feature-centric organization with clear separation between views, models, services, and infrastructure utilities. Key structural elements include:
- App entry point and lifecycle management
- Tab shell for primary navigation
- Feature views for chat, matches, profile, onboarding, and verification
- Centralized state and service orchestration
- Real-time audio pipeline and wire protocols
- Design tokens and configuration

```mermaid
graph TB
subgraph "App Lifecycle"
HA["HarmonixApp.swift"]
CT["ContentView.swift"]
MTS["MainTabShellView.swift"]
end
subgraph "State & DI"
AS["AppStore.swift"]
SVC["Services.swift"]
CFG["Config.swift"]
DT["DesignTokens.swift"]
end
subgraph "Feature Views"
UCV["UnifiedChatView.swift"]
RCV["RelationshipChatView.swift"]
VCV["VoiceChatView.swift"]
MV["MatchesView.swift"]
PV["ProfileView.swift"]
DV["DecisionView.swift"]
IV["IntroView.swift"]
OBV["OnboardingView.swift"]
OBRV["OnboardingReviewView.swift"]
VERV["VerifyView.swift"]
CHV["ChatHistoryView.swift"]
IPV["ImprovementPlanView.swift"]
end
subgraph "Realtime & Audio"
REW["RealtimeWireProtocol.swift"]
SAWP["SAUCWireProtocol.swift"]
RECtrl["RealtimeEngineController.swift"]
RA["RealtimeAudioPlayer.swift"]
SAC["StreamingAudioCapture.swift"]
SASC["StreamingASRClient.swift"]
VCP["VoiceControlPlaneClient.swift"]
VMP["VoiceModePolicy.swift"]
VOP["VoiceOrbModePolicy.swift"]
VTA["VoiceTurnAggregator.swift"]
VTone["VoiceToneOption.swift"]
end
HA --> CT
CT --> MTS
MTS --> UCV
MTS --> RCV
MTS --> VCV
MTS --> MV
MTS --> PV
MTS --> DV
MTS --> IV
MTS --> OBV
MTS --> OBRV
MTS --> VERV
MTS --> CHV
MTS --> IPV
AS --> SVC
SVC --> CFG
SVC --> RECtrl
SVC --> VCP
SVC --> SASC
SVC --> RA
SVC --> SAC
SVC --> REW
SVC --> SAWP
SVC --> VMP
SVC --> VOP
SVC --> VTA
SVC --> VTone
```

**Diagram sources**
- [HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [ContentView.swift](file://ios/harmonix/harmonix/ContentView.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [UnifiedChatView.swift](file://ios/harmonix/harmonix/UnifiedChatView.swift)
- [RelationshipChatView.swift](file://ios/harmonix/harmonix/RelationshipChatView.swift)
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)
- [MatchesView.swift](file://ios/harmonix/harmonix/MatchesView.swift)
- [ProfileView.swift](file://ios/harmonix/harmonix/ProfileView.swift)
- [DecisionView.swift](file://ios/harmonix/harmonix/DecisionView.swift)
- [IntroView.swift](file://ios/harmonix/harmonix/IntroView.swift)
- [OnboardingView.swift](file://ios/harmonix/harmonix/OnboardingView.swift)
- [OnboardingReviewView.swift](file://ios/harmonix/harmonix/OnboardingReviewView.swift)
- [VerifyView.swift](file://ios/harmonix/harmonix/VerifyView.swift)
- [ChatHistoryView.swift](file://ios/harmonix/harmonix/ChatHistoryView.swift)
- [ImprovementPlanView.swift](file://ios/harmonix/harmonix/ImprovementPlanView.swift)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [StreamingAudioCapture.swift](file://ios/harmonix/harmonix/StreamingAudioCapture.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [VoiceModePolicy.swift](file://ios/harmonix/harmonix/VoiceModePolicy.swift)
- [VoiceOrbModePolicy.swift](file://ios/harmonix/harmonix/VoiceOrbModePolicy.swift)
- [VoiceTurnAggregator.swift](file://ios/harmonix/harmonix/VoiceTurnAggregator.swift)
- [VoiceToneOption.swift](file://ios/harmonix/harmonix/VoiceToneOption.swift)

**Section sources**
- [HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)
- [ContentView.swift](file://ios/harmonix/harmonix/ContentView.swift)

## Core Components
- App entry point and lifecycle: The application defines a SwiftUI App type that initializes the central state store and presents the main tab shell.
- Central state store: A single-source-of-truth store orchestrates application-wide state and exposes observable properties for views.
- Services layer: Encapsulates network clients, audio capture, playback, and protocol implementations for realtime communication.
- Feature views: Modular SwiftUI views organized by domain (chat, matches, profile, onboarding, verification).
- Routing and navigation: A root routing mechanism coordinates navigation between views and manages deep-linking and transitions.
- Real-time audio pipeline: Specialized controllers and protocols handle audio capture, streaming, ASR, and player integration.

**Section sources**
- [HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)

## Architecture Overview
The iOS app follows a layered architecture:
- Presentation Layer: SwiftUI views and view models implementing MVVM.
- Domain Layer: Feature views and routing logic.
- Services Layer: Network clients, audio pipeline, and protocol implementations.
- Infrastructure Layer: Configuration, design tokens, codecs, and policies.

```mermaid
graph TB
subgraph "Presentation"
VM["ViewModels (implicit via ObservableObjects)"]
Views["SwiftUI Views"]
end
subgraph "Domain"
Routing["RootRouting.swift"]
Tabs["MainTabShellView.swift"]
end
subgraph "Services"
Store["AppStore.swift"]
Clients["VoiceControlPlaneClient.swift<br/>StreamingASRClient.swift"]
Engine["RealtimeEngineController.swift"]
Protocols["RealtimeWireProtocol.swift<br/>SAUCWireProtocol.swift"]
Audio["RealtimeAudioPlayer.swift<br/>StreamingAudioCapture.swift"]
end
subgraph "Infrastructure"
Config["Config.swift"]
Tokens["DesignTokens.swift"]
Helpers["TraitHelpers.swift<br/>VoiceModePolicy.swift<br/>VoiceOrbModePolicy.swift"]
Codec["GzipCodec.swift"]
end
Views --> VM
VM --> Store
Tabs --> Routing
Routing --> Views
Store --> Clients
Store --> Engine
Engine --> Protocols
Engine --> Audio
Clients --> Protocols
Store --> Config
Store --> Tokens
Store --> Helpers
Store --> Codec
```

**Diagram sources**
- [HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [Config.swift](file://ios/harmonix/harmonix/Config.swift)
- [DesignTokens.swift](file://ios/harmonix/harmonix/DesignTokens.swift)
- [TraitHelpers.swift](file://ios/harmonix/harmonix/TraitHelpers.swift)
- [VoiceModePolicy.swift](file://ios/harmonix/harmonix/VoiceModePolicy.swift)
- [VoiceOrbModePolicy.swift](file://ios/harmonix/harmonix/VoiceOrbModePolicy.swift)
- [GzipCodec.swift](file://ios/harmonix/harmonix/GzipCodec.swift)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [StreamingAudioCapture.swift](file://ios/harmonix/harmonix/StreamingAudioCapture.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)

## Detailed Component Analysis

### Application Lifecycle and Entry Point
- The app declares a SwiftUI App type as the entry point, establishing the initial environment and presenting the main tab shell.
- The main window content is composed of a tab-based shell that hosts feature views.
- The app initializes the central state store and passes it down to the tab shell for navigation and state coordination.

```mermaid
sequenceDiagram
participant System as "iOS System"
participant App as "HarmonixApp"
participant Content as "ContentView"
participant Tab as "MainTabShellView"
participant Store as "AppStore"
System->>App : Launch app
App->>Store : Initialize state store
App->>Content : Build root view
Content->>Tab : Present tab shell
Tab->>Store : Subscribe to state updates
Tab-->>System : Render tabs and active view
```

**Diagram sources**
- [HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [ContentView.swift](file://ios/harmonix/harmonix/ContentView.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)

**Section sources**
- [HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [ContentView.swift](file://ios/harmonix/harmonix/ContentView.swift)

### Tab-Based Navigation and Shell
- The tab shell serves as the primary container for the app’s main destinations.
- Each tab corresponds to a distinct feature view, enabling focused navigation and separation of concerns.
- The shell coordinates active tab selection and delegates routing responsibilities to the root routing module.

```mermaid
flowchart TD
Start(["Tab Shell Entry"]) --> SelectTab["Select Active Tab"]
SelectTab --> Route["Invoke RootRouting"]
Route --> Navigate{"Destination Known?"}
Navigate --> |Yes| LoadView["Load Target View"]
Navigate --> |No| Fallback["Show Error/Default"]
LoadView --> UpdateState["Update AppStore State"]
UpdateState --> Render["Render Selected View"]
Fallback --> Render
```

**Diagram sources**
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)

**Section sources**
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)

### MVVM Pattern Implementation
- Views are lightweight and declarative, focusing on rendering state and forwarding user actions.
- State is centralized in the store, exposing observable properties consumed by views.
- Business logic is encapsulated in services and controllers, keeping views free of domain complexity.
- View models are implicit through observable state and bindings; no explicit model classes are present in the analyzed files.

```mermaid
classDiagram
class AppStore {
+observable state
+actions()
+loaders()
}
class MainTabShellView {
+activeTab
+onTap()
}
class UnifiedChatView {
+bindings
+events()
}
class Services {
+clients
+engine
+protocols
}
MainTabShellView --> AppStore : "observes"
UnifiedChatView --> AppStore : "binds to"
Services --> AppStore : "updates"
```

**Diagram sources**
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)
- [UnifiedChatView.swift](file://ios/harmonix/harmonix/UnifiedChatView.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)

**Section sources**
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)
- [UnifiedChatView.swift](file://ios/harmonix/harmonix/UnifiedChatView.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)

### State Management Approaches
- Centralized store: A single store maintains application state and exposes observable properties.
- Service-driven updates: Services mutate state upon successful operations, ensuring consistency.
- Binding-driven UI: Views bind to store properties, reacting automatically to state changes.

```mermaid
sequenceDiagram
participant View as "Feature View"
participant Store as "AppStore"
participant Service as "Service"
participant Backend as "Remote API"
View->>Store : Request action
Store->>Service : Delegate operation
Service->>Backend : Perform request
Backend-->>Service : Response
Service->>Store : Commit state update
Store-->>View : Notify change
View-->>View : Re-render
```

**Diagram sources**
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)

**Section sources**
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)

### Dependency Injection Strategies
- Services are constructed and injected into the store, enabling controlled instantiation and testing.
- Configuration and design tokens are provided as shared resources.
- Real-time engine and audio components are wired through the services layer.

```mermaid
graph LR
DI["DI Container (implicit)"] --> Store["AppStore"]
Store --> Svc["Services"]
Svc --> Cfg["Config"]
Svc --> Tokens["DesignTokens"]
Svc --> Engine["RealtimeEngineController"]
Svc --> Clients["Clients"]
Svc --> Audio["Audio Pipeline"]
```

**Diagram sources**
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [Config.swift](file://ios/harmonix/harmonix/Config.swift)
- [DesignTokens.swift](file://ios/harmonix/harmonix/DesignTokens.swift)

**Section sources**
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [Config.swift](file://ios/harmonix/harmonix/Config.swift)
- [DesignTokens.swift](file://ios/harmonix/harmonix/DesignTokens.swift)

### Routing Mechanisms
- Root routing coordinates navigation between views and handles transitions.
- Routing integrates with the tab shell to ensure the correct view is presented for the selected tab.
- Deep linking and programmatic navigation are supported through the routing module.

```mermaid
flowchart TD
A["User Interaction"] --> B["Route Request"]
B --> C{"Target Tab?"}
C --> |Matches| D["Navigate to MatchesView"]
C --> |Profile| E["Navigate to ProfileView"]
C --> |Chat| F["Navigate to UnifiedChatView"]
C --> |Other| G["Fallback or Error"]
```

**Diagram sources**
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)

**Section sources**
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)

### View Hierarchy Organization
- The hierarchy starts at the app entry point, proceeds through the content view, and culminates in the tab shell hosting feature views.
- Each feature view encapsulates its own presentation logic and interacts with the store for state and actions.

```mermaid
graph TB
HA["HarmonixApp"] --> CV["ContentView"]
CV --> MTS["MainTabShellView"]
MTS --> UCV["UnifiedChatView"]
MTS --> RCV["RelationshipChatView"]
MTS --> VCV["VoiceChatView"]
MTS --> MV["MatchesView"]
MTS --> PV["ProfileView"]
MTS --> DV["DecisionView"]
MTS --> IV["IntroView"]
MTS --> OBV["OnboardingView"]
MTS --> OBRV["OnboardingReviewView"]
MTS --> VERV["VerifyView"]
MTS --> CHV["ChatHistoryView"]
MTS --> IPV["ImprovementPlanView"]
```

**Diagram sources**
- [HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [ContentView.swift](file://ios/harmonix/harmonix/ContentView.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)
- [UnifiedChatView.swift](file://ios/harmonix/harmonix/UnifiedChatView.swift)
- [RelationshipChatView.swift](file://ios/harmonix/harmonix/RelationshipChatView.swift)
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)
- [MatchesView.swift](file://ios/harmonix/harmonix/MatchesView.swift)
- [ProfileView.swift](file://ios/harmonix/harmonix/ProfileView.swift)
- [DecisionView.swift](file://ios/harmonix/harmonix/DecisionView.swift)
- [IntroView.swift](file://ios/harmonix/harmonix/IntroView.swift)
- [OnboardingView.swift](file://ios/harmonix/harmonix/OnboardingView.swift)
- [OnboardingReviewView.swift](file://ios/harmonix/harmonix/OnboardingReviewView.swift)
- [VerifyView.swift](file://ios/harmonix/harmonix/VerifyView.swift)
- [ChatHistoryView.swift](file://ios/harmonix/harmonix/ChatHistoryView.swift)
- [ImprovementPlanView.swift](file://ios/harmonix/harmonix/ImprovementPlanView.swift)

**Section sources**
- [HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [ContentView.swift](file://ios/harmonix/harmonix/ContentView.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)

### Real-Time Audio and Voice Control Plane
- The realtime engine controller orchestrates audio capture, streaming, ASR, and playback.
- Wire protocols define transport semantics for voice data and control messages.
- Voice control plane client communicates with backend services for session and policy management.
- Audio components include capture, player, and tone options for voice interactions.

```mermaid
sequenceDiagram
participant User as "User"
participant Capture as "StreamingAudioCapture"
participant Engine as "RealtimeEngineController"
participant ASR as "StreamingASRClient"
participant Player as "RealtimeAudioPlayer"
participant VP as "VoiceControlPlaneClient"
User->>Capture : Speak
Capture->>Engine : Stream audio frames
Engine->>ASR : Send audio to ASR
ASR-->>Engine : Transcribed text
Engine->>VP : Send control messages
VP-->>Engine : Responses
Engine->>Player : Play remote audio
Player-->>User : Playback
```

**Diagram sources**
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [StreamingAudioCapture.swift](file://ios/harmonix/harmonix/StreamingAudioCapture.swift)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)

**Section sources**
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [StreamingAudioCapture.swift](file://ios/harmonix/harmonix/StreamingAudioCapture.swift)
- [StreamingASRClient.swift](file://ios/harmonix/harmonix/StreamingASRClient.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)

### Models, Configuration, and Design Tokens
- Models define the shape of application data used across views and services.
- Configuration centralizes runtime settings and environment-specific values.
- Design tokens provide consistent theming and typography across the UI.

```mermaid
graph LR
Models["Models.swift"] --> Store["AppStore"]
Config["Config.swift"] --> Services["Services"]
Tokens["DesignTokens.swift"] --> Views["Views"]
```

**Diagram sources**
- [Models.swift](file://ios/harmonix/harmonix/Models.swift)
- [Config.swift](file://ios/harmonix/harmonix/Config.swift)
- [DesignTokens.swift](file://ios/harmonix/harmonix/DesignTokens.swift)
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)

**Section sources**
- [Models.swift](file://ios/harmonix/harmonix/Models.swift)
- [Config.swift](file://ios/harmonix/harmonix/Config.swift)
- [DesignTokens.swift](file://ios/harmonix/harmonix/DesignTokens.swift)

### Additional Utilities and Policies
- Trait helpers and voice policies support conversational behavior and UI feedback.
- Turn aggregation and codec utilities enhance audio processing and compression.
- Tone options configure voice characteristics for interaction.

```mermaid
graph TB
TH["TraitHelpers.swift"] --> Views
VMP["VoiceModePolicy.swift"] --> Engine["RealtimeEngineController"]
VOP["VoiceOrbModePolicy.swift"] --> Engine
VTA["VoiceTurnAggregator.swift"] --> Engine
GC["GzipCodec.swift"] --> Protocols["Protocols"]
VTone["VoiceToneOption.swift"] --> Player["RealtimeAudioPlayer"]
```

**Diagram sources**
- [TraitHelpers.swift](file://ios/harmonix/harmonix/TraitHelpers.swift)
- [VoiceModePolicy.swift](file://ios/harmonix/harmonix/VoiceModePolicy.swift)
- [VoiceOrbModePolicy.swift](file://ios/harmonix/harmonix/VoiceOrbModePolicy.swift)
- [VoiceTurnAggregator.swift](file://ios/harmonix/harmonix/VoiceTurnAggregator.swift)
- [GzipCodec.swift](file://ios/harmonix/harmonix/GzipCodec.swift)
- [VoiceToneOption.swift](file://ios/harmonix/harmonix/VoiceToneOption.swift)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)

**Section sources**
- [TraitHelpers.swift](file://ios/harmonix/harmonix/TraitHelpers.swift)
- [VoiceModePolicy.swift](file://ios/harmonix/harmonix/VoiceModePolicy.swift)
- [VoiceOrbModePolicy.swift](file://ios/harmonix/harmonix/VoiceOrbModePolicy.swift)
- [VoiceTurnAggregator.swift](file://ios/harmonix/harmonix/VoiceTurnAggregator.swift)
- [GzipCodec.swift](file://ios/harmonix/harmonix/GzipCodec.swift)
- [VoiceToneOption.swift](file://ios/harmonix/harmonix/VoiceToneOption.swift)

## Dependency Analysis
The app exhibits low coupling and high cohesion:
- Views depend on the store for state and actions.
- Services encapsulate external dependencies (network, audio, protocols).
- Configuration and design tokens are shared resources.
- Real-time components are isolated but coordinated by the engine controller.

```mermaid
graph TB
Views["Views"] --> Store["AppStore"]
Store --> Services["Services"]
Services --> Config["Config"]
Services --> Protocols["Protocols"]
Services --> Audio["Audio Pipeline"]
Protocols --> Engine["RealtimeEngineController"]
Audio --> Engine
```

**Diagram sources**
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [Config.swift](file://ios/harmonix/harmonix/Config.swift)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [RealtimeWireProtocol.swift](file://ios/harmonix/harmonix/RealtimeWireProtocol.swift)
- [SAUCWireProtocol.swift](file://ios/harmonix/harmonix/SAUCWireProtocol.swift)
- [RealtimeAudioPlayer.swift](file://ios/harmonix/harmonix/RealtimeAudioPlayer.swift)
- [StreamingAudioCapture.swift](file://ios/harmonix/harmonix/StreamingAudioCapture.swift)

**Section sources**
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [Config.swift](file://ios/harmonix/harmonix/Config.swift)
- [RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)

## Performance Considerations
- Centralized state reduces redundant computations and ensures consistent UI updates.
- Real-time audio processing should minimize latency; buffer sizes and codec choices impact responsiveness.
- Protocol implementations should batch or debounce messages to reduce overhead.
- View updates should leverage SwiftUI’s declarative rendering to avoid unnecessary recomputation.

## Troubleshooting Guide
- State desynchronization: Verify that all state mutations occur through the store and that views observe the correct properties.
- Audio pipeline stalls: Confirm that capture and playback are started/stopped consistently and that the engine controller receives proper lifecycle events.
- Protocol errors: Inspect wire protocol implementations and ensure message framing aligns with backend expectations.
- Configuration drift: Validate that configuration values are loaded correctly and applied before initializing services.

## Conclusion
The iOS application employs a clean, layered architecture with SwiftUI at the presentation layer, a centralized store for state, and a services layer for business logic and integrations. The tab-based navigation and routing system provide a cohesive user experience, while the real-time audio pipeline enables interactive voice features. Dependency injection and modular organization support maintainability and testability across UI, domain, and infrastructure concerns.