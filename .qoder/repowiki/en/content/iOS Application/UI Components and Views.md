# UI Components and Views

<cite>
**Referenced Files in This Document**
- [HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [ContentView.swift](file://ios/harmonix/harmonix/ContentView.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)
- [UnifiedChatView.swift](file://ios/harmonix/harmonix/UnifiedChatView.swift)
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)
- [MatchesView.swift](file://ios/harmonix/harmonix/MatchesView.swift)
- [ProfileView.swift](file://ios/harmonix/harmonix/ProfileView.swift)
- [OnboardingView.swift](file://ios/harmonix/harmonix/OnboardingView.swift)
- [DecisionView.swift](file://ios/harmonix/harmonix/DecisionView.swift)
- [Models.swift](file://ios/harmonix/harmonix/Models.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [DesignTokens.swift](file://ios/harmonix/harmonix/DesignTokens.swift)
- [TraitHelpers.swift](file://ios/harmonix/harmonix/TraitHelpers.swift)
- [voice-orb-redesign-spec.md](file://docs/voice-orb-redesign-spec.md)
- [voice-orb-technical-direction.md](file://docs/voice-orb-technical-direction.md)
</cite>

## Update Summary
**Changes Made**
- Updated MatchesView section to document the major UI redesign with modern card-based design system and enhanced preference panel components
- Added comprehensive documentation for the new 'Expressed' (已表达) tab with local state management fallback mechanism (localExpressedMatchIDs)
- Enhanced ProfileView documentation to include avatar image loading security improvements with URL sanitization
- Updated service methods documentation to cover getExpressedInterests() and declineMatch(matchID:)
- Added detailed coverage of new preference panel components with improved visual hierarchy and error handling
- Enhanced state management documentation to cover expressedItems, pendingDeclineIDs, and localExpressedMatchIDs

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Dependency Analysis](#dependency-analysis)
7. [Performance Considerations](#performance-considerations)
8. [Accessibility and Adaptive Layout](#accessibility-and-adaptive-layout)
9. [Troubleshooting Guide](#troubleshooting-guide)
10. [Conclusion](#conclusion)

## Introduction
This document provides comprehensive documentation for the iOS UI components and views that compose the Harmonix application. It focuses on major screens including UnifiedChatView, VoiceChatView, MatchesView, ProfileView, OnboardingView, and DecisionView. It explains SwiftUI view composition patterns, custom view modifiers, reusable component design, view lifecycle, state binding with @State and @Binding, inter-view communication, accessibility, dynamic type support, adaptive layouts, and custom UI elements such as the Voice Orb, trait badges, and progress indicators.

## Project Structure
The iOS application is organized around SwiftUI views and a central AppStore for state management. Views are composed within a tab shell and navigation stack, with routing orchestrated by a root router. Design tokens define consistent colors, typography, and spacing. Voice-related UI is encapsulated in VoiceChatView and a dedicated Voice Orb component.

```mermaid
graph TB
subgraph "App Shell"
A["HarmonixApp.swift"]
B["ContentView.swift"]
C["MainTabShellView.swift"]
D["RootRouting.swift"]
end
subgraph "Screens"
U["UnifiedChatView.swift"]
V["VoiceChatView.swift"]
M["MatchesView.swift"]
P["ProfileView.swift"]
O["OnboardingView.swift"]
DE["DecisionView.swift"]
end
subgraph "Data & Services"
MS["Models.swift"]
SV["Services.swift"]
end
subgraph "Design & Helpers"
T["DesignTokens.swift"]
TH["TraitHelpers.swift"]
end
A --> B --> C --> D
D --> U
D --> V
D --> M
D --> P
D --> O
D --> DE
M --> MS
M --> SV
U --> T
V --> T
M --> T
P --> T
O --> T
DE --> T
U --> TH
M --> TH
```

**Diagram sources**
- [HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [ContentView.swift](file://ios/harmonix/harmonix/ContentView.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)
- [UnifiedChatView.swift](file://ios/harmonix/harmonix/UnifiedChatView.swift)
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)
- [MatchesView.swift](file://ios/harmonix/harmonix/MatchesView.swift)
- [ProfileView.swift](file://ios/harmonix/harmonix/ProfileView.swift)
- [OnboardingView.swift](file://ios/harmonix/harmonix/OnboardingView.swift)
- [DecisionView.swift](file://ios/harmonix/harmonix/DecisionView.swift)
- [Models.swift](file://ios/harmonix/harmonix/Models.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [DesignTokens.swift](file://ios/harmonix/harmonix/DesignTokens.swift)
- [TraitHelpers.swift](file://ios/harmonix/harmonix/TraitHelpers.swift)

**Section sources**
- [HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [ContentView.swift](file://ios/harmonix/harmonix/ContentView.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)

## Core Components
This section outlines the primary SwiftUI views and their responsibilities, state bindings, and composition patterns.

- UnifiedChatView
  - Purpose: Central chat hub integrating conversation history, real-time voice entry, relationship profile insights, and composer bar.
  - Key states: @State for loading flags, sessions/messages, title/subtitle, draft, selection generation, relationship profile, recent updates, and voice entry toggles. @FocusState for input focus.
  - Composition: Uses NavigationStack, ZStack backgrounds, and modular sections (top bar, profile summary card, conversation card, composer). Presents VoiceChatView via fullScreenCover for companion and listening modes.
  - Lifecycle hooks: .task to load sessions and profile; .onChange to react to pending session ID handoffs.
  - Inter-view communication: Passes AppStore to VoiceChatView; uses store.pendingSessionID for session handoff.

- VoiceChatView
  - Purpose: Real-time voice interface with live transcript panel, microphone status, Voice Orb, status hints, and composer bar.
  - States: @Environment for dismiss and accessibility; @Bindable store; companionSessionID, initialMode, entryContext; internal State for sessionID, mode, onboarding opening message.
  - Composition: ZStack with background layer, VStack of top bar, live transcript, mic status, Voice Orb, status hint, and composer bar.
  - Inter-view communication: Emits entryContext and passes store to VoiceOrbView.

- MatchesView
  - Purpose: Discovery and interaction with potential matches, featuring a modern card-based design system with three-tab interface (Candidates, Expressed, Received), enhanced preference panel components, and comprehensive outgoing interest tracking with read receipts.
  - Key states: @State for matches, orderedIDs, pendingConfirmIDs, pendingDeclineIDs, expressedItems, receivedItems, localExpressedMatchIDs, expressedEndpointUnavailable; @Bindable store.
  - Composition: Three-tab interface using HXSegmented with scrollable lists, preference chips, score breakdown strips, deadline indicators, action buttons, and new preference panel components with improved visual hierarchy.
  - Actions: movePriority(index:direction:) updates rank via service; confirm(matchID:) triggers confirmation flow with local state fallback; decline(matchID:) handles declining interests; navigates to DecisionView per match.
  - **Updated**: Now includes comprehensive outgoing interest tracking with status indicators (confirmed, declined, waiting) and read receipts through the new 'Expressed' tab, enhanced fallback mechanism with localExpressedMatchIDs, and modern card-based design system.

- ProfileView
  - Purpose: User profile management including basic info editing, relationship profile editing, avatar upload with enhanced security, and session history.
  - States: @State for loading, profile, relationship profile, verify status, sessions; @State for edit sheets; @State for avatar item and upload flag.
  - Composition: Refreshable profile sheet with edit sheets for basic and relationship profiles; avatar picker integration with URL sanitization for security.
  - **Updated**: Enhanced avatar image loading with URL sanitization to prevent security vulnerabilities by filtering suspicious image URLs containing atlas, texture, uv, spritesheet, or sprite-sheet fragments.

- OnboardingView
  - Purpose: Guided onboarding with voice entry and session loading.
  - States: @Bindable store; @State for showVoiceEntry; internal task to load session and present VoiceChatView.
  - Inter-view communication: fullScreenCover presents VoiceChatView with onboarding entry context.

- DecisionView
  - Purpose: Decision-making screen for a selected match, accessed from MatchesView.
  - Composition: Navigated-to view receiving matchID and candidateUserID via NavigationLink.

**Section sources**
- [UnifiedChatView.swift](file://ios/harmonix/harmonix/UnifiedChatView.swift)
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)
- [MatchesView.swift](file://ios/harmonix/harmonix/MatchesView.swift)
- [ProfileView.swift](file://ios/harmonix/harmonix/ProfileView.swift)
- [OnboardingView.swift](file://ios/harmonix/harmonix/OnboardingView.swift)
- [DecisionView.swift](file://ios/harmonix/harmonix/DecisionView.swift)

## Architecture Overview
The application uses a centralized AppStore for state management and a routing layer to orchestrate navigation between views. VoiceChatView composes the Voice Orb, which encapsulates complex motion logic. DesignTokens provide consistent theming across views.

```mermaid
sequenceDiagram
participant App as "HarmonixApp"
participant Content as "ContentView"
participant Tab as "MainTabShellView"
participant Router as "RootRouting"
participant Screen as "UnifiedChatView"
participant Voice as "VoiceChatView"
participant Orb as "VoiceOrbView"
App->>Content : Initialize
Content->>Tab : Build tab shell
Tab->>Router : Set up routes
Router->>Screen : Present UnifiedChatView
Screen->>Voice : fullScreenCover on voice entry
Voice->>Orb : Render with visualMode and playbackEnergy
Orb-->>Voice : Animated orb visuals
Voice-->>Screen : Dismiss to UnifiedChatView
```

**Diagram sources**
- [HarmonixApp.swift](file://ios/harmonix/harmonix/HarmonixApp.swift)
- [ContentView.swift](file://ios/harmonix/harmonix/ContentView.swift)
- [MainTabShellView.swift](file://ios/harmonix/harmonix/MainTabShellView.swift)
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)
- [UnifiedChatView.swift](file://ios/harmonix/harmonix/UnifiedChatView.swift)
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)
- [VoiceOrbView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)

## Detailed Component Analysis

### UnifiedChatView
- Composition patterns:
  - NavigationStack with ZStack background for gradient page background.
  - Modular sections: topBar, profileSummaryCard, conversationCard, composerSection.
  - Conditional presentation of VoiceChatView via fullScreenCover for companion and listening modes.
- State binding:
  - @State for loading flags, sessions/messages, title/subtitle, draft, selectionGeneration, relationshipProfile, recentUpdates, and voice entry toggles.
  - @FocusState for input focus management.
- Lifecycle:
  - .task to consume pending session ID and load sessions/profile.
  - .onChange to handle pending session ID handoffs.
- Inter-view communication:
  - Passes AppStore to VoiceChatView; uses store.pendingSessionID to open the latest session.

```mermaid
sequenceDiagram
participant U as "UnifiedChatView"
participant Store as "AppStore"
participant VC as "VoiceChatView"
U->>U : .task loadSessions()
U->>U : .task loadProfileSummary()
U->>Store : read pendingSessionID
U->>VC : fullScreenCover companion
VC-->>U : dismiss
U->>Store : clear pendingSessionID
```

**Diagram sources**
- [UnifiedChatView.swift](file://ios/harmonix/harmonix/UnifiedChatView.swift)

**Section sources**
- [UnifiedChatView.swift](file://ios/harmonix/harmonix/UnifiedChatView.swift)

### VoiceChatView
- Composition patterns:
  - ZStack background layer and VStack of topBar, liveTranscriptPanel, micStatusBadge, VoiceOrbView, statusHint, and composerBar.
  - Internal state initialization for sessionID, mode, and onboarding opening message based on EntryContext.
- State binding:
  - @Bindable store; @Environment for dismiss and accessibilityReduceMotion.
- Inter-view communication:
  - Emits entryContext and passes store to VoiceOrbView.

```mermaid
sequenceDiagram
participant O as "OnboardingView"
participant VC as "VoiceChatView"
participant Store as "AppStore"
O->>O : .task loadSession()
O->>VC : fullScreenCover with onboarding context
VC->>Store : use store for voice sync status
VC-->>O : dismiss to OnboardingView
```

**Diagram sources**
- [OnboardingView.swift](file://ios/harmonix/harmonix/OnboardingView.swift)
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)

**Section sources**
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)
- [OnboardingView.swift](file://ios/harmonix/harmonix/OnboardingView.swift)

### Voice Orb (VoiceOrbView)
- Purpose: Animated, state-driven orb representing idle/listening, user speaking, and AI speaking modes.
- Implementation:
  - TimelineView drives frame-by-frame animations at ~60fps.
  - OrbConfiguration defines colors, glow, halo, blur, and motion parameters per visual mode.
  - Motion parameters include baseScale, breathAmount, pulseRate, driftRate, rotation rates, and lift.
  - Playback energy influences speaking visuals; rotation applies to listening mode.
- Design guidance:
  - Soft gradient layers, no hard highlights or candy-like colors.
  - Stable center of mass, soft diffusion, and gentle halo.
  - Preserve readability against bright backgrounds.

```mermaid
classDiagram
class VoiceOrbView {
+visualMode : VoiceOrbMode
+playbackEnergy : CGFloat
+body : some View
-orbSize : CGFloat
-configuration : OrbConfiguration
-rotationDegrees(time) CGFloat
-clampedScale(value) CGFloat
}
class OrbConfiguration {
+topColor : Color
+midColor : Color
+bottomColor : Color
+coreGlow : Color
+haloColor : Color
+haloOpacity : CGFloat
+haloScale : CGFloat
+haloBlur : CGFloat
+coreBlur : CGFloat
+sheenOpacity : CGFloat
+motion : OrbMotionLayer
}
class OrbMotionLayer {
+baseScale : CGFloat
+breathAmount : CGFloat
+pulseRate : CGFloat
+cadencePulseBoost : CGFloat
+driftRate : CGFloat
+driftAmount : CGFloat
+rotationBaseRate : CGFloat
+rotationActivityRate : CGFloat
+lift : CGFloat
}
VoiceOrbView --> OrbConfiguration : "uses"
OrbConfiguration --> OrbMotionLayer : "contains"
```

**Diagram sources**
- [VoiceOrbView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)

**Section sources**
- [VoiceOrbView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)
- [voice-orb-redesign-spec.md](file://docs/voice-orb-redesign-spec.md)
- [voice-orb-technical-direction.md](file://docs/voice-orb-technical-direction.md)

### MatchesView
- Composition patterns:
  - Modern card-based design system with three-tab interface using HXSegmented with Candidates (合拍候选), Expressed (已表达), and Received (收到的心动) tabs.
  - Scrollable lists of match cards with preference chips, score breakdown strip, deadline indicator, and action buttons.
  - Priority adjustment via arrow buttons; navigation to DecisionView per match.
  - **New**: Comprehensive outgoing interest tracking with status indicators and read receipts through the new 'Expressed' tab.
  - **New**: Enhanced preference panel components with improved visual hierarchy, icon-based panels, and better error handling.
- State binding:
  - @Bindable store; @State for matches, orderedIDs, pendingConfirmIDs, pendingDeclineIDs, expressedItems, receivedItems, localExpressedMatchIDs, expressedEndpointUnavailable.
- Actions:
  - movePriority(index:direction:) updates rank via service and handles errors.
  - confirm(matchID:) manages pending confirmations with local state fallback and defers cleanup.
  - decline(matchID:) handles declining received interests with proper state management.
  - **New**: loadExpressedIfNeeded() fetches outgoing interests with read receipt status and fallback mechanism.
  - **New**: savePreferences() validates age ranges and handles preference updates with error feedback.
- **Updated Data Models**:
  - ExpressedInterestItem: Represents outgoing match interests with fields for other_confirmed, other_declined, seen_by_other flags.
  - ExpressedInterestsResponse: Container for the list of expressed interests.
  - MatchPreferencesPatch: Handles preference updates with validation.
  - MatchPreferencesResponse: Contains user preferences with min/max age, gender, locations, dealbreakers, and priority tags.
- **New Service Methods**:
  - getExpressedInterests(): Fetches outgoing match interests from backend.
  - declineMatch(matchID:): Handles declining received interests.
  - preferences(): Loads current match preferences.
  - patchPreferences(_): Updates match preferences with validation.
- **Enhanced Fallback Mechanism**:
  - localExpressedMatchIDs: Local state set to track confirmed matches when backend endpoint is unavailable.
  - fallbackExpressedMatches: Computed property that combines API data with local state for seamless user experience.
  - expressedEndpointUnavailable: Flag to indicate when backend expressed interests endpoint is not available.

```mermaid
flowchart TD
Start(["User taps Confirm"]) --> CheckPending{"matchID in pendingConfirmIDs?"}
CheckPending --> |Yes| Abort["Abort action"]
CheckPending --> |No| AddPending["Add to pendingConfirmIDs"]
AddPending --> CallService["Call matchService.confirm()"]
CallService --> Success{"Success?"}
Success --> |Yes| AddLocal["Add to localExpressedMatchIDs<br/>Remove from pendingConfirmIDs"]
AddLocal --> RefreshAll["Refresh all tabs:<br/>candidates, expressed, received"]
Success --> |No| ShowError["store.errorMessage = error.localizedDescription<br/>Reload candidates"]
RefreshAll --> End(["Done"])
ShowError --> End
subgraph "Expressed Interest Flow"
E1["User confirms interest"] --> E2["Add to localExpressedMatchIDs"]
E2 --> E3["Move to Expressed tab"]
E3 --> E4["Track read receipts"]
E4 --> E5["Update status indicators"]
E5 --> E6["Show '对方已查看' when seen"]
E6 --> E7["Fallback if endpoint unavailable"]
end
```

**Diagram sources**
- [MatchesView.swift](file://ios/harmonix/harmonix/MatchesView.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)

**Section sources**
- [MatchesView.swift](file://ios/harmonix/harmonix/MatchesView.swift)
- [Models.swift](file://ios/harmonix/harmonix/Models.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)

### ProfileView
- Composition patterns:
  - Refreshable profile sheet with edit sheets for basic and relationship profiles.
  - Avatar upload via PhotosPicker bound to @State avatarItem with enhanced security.
  - **New**: Enhanced avatar image loading with URL sanitization to prevent security vulnerabilities.
- State binding:
  - @State for loading, profile, relationship profile, verify status, sessions; @State for edit sheets; @State for avatar upload flag.
- Inter-view communication:
  - Sheets present edit forms; saves update via store services.
- **Security Enhancements**:
  - URL sanitization in HXAvatar component filters suspicious image URLs containing atlas, texture, uv, spritesheet, or sprite-sheet fragments.
  - Graceful fallback to gradient initials when image loading fails or URL is blocked.
  - Progress indication during image loading with proper error handling.

**Section sources**
- [ProfileView.swift](file://ios/harmonix/harmonix/ProfileView.swift)
- [DesignTokens.swift](file://ios/harmonix/harmonix/DesignTokens.swift)

### DecisionView
- Composition patterns:
  - Navigated-to view from MatchesView; receives matchID and candidateUserID via NavigationLink.
- State binding:
  - @Bindable store; parameters passed from parent.

**Section sources**
- [DecisionView.swift](file://ios/harmonix/harmonix/DecisionView.swift)
- [MatchesView.swift](file://ios/harmonix/harmonix/MatchesView.swift)

## Dependency Analysis
- AppStore dependency: All major views bind @Bindable store to coordinate state and service calls.
- Routing dependency: RootRouting orchestrates navigation among UnifiedChatView, VoiceChatView, MatchesView, ProfileView, OnboardingView, and DecisionView.
- Design tokens: DesignTokens provide consistent color and style definitions used across views.
- Trait helpers: TraitHelpers supports trait-related UI logic and rendering.
- **New**: Match service dependencies for expressed interests, decline operations, and preference management.
- **New**: Security enhancements through URL sanitization in avatar loading.

```mermaid
graph LR
Store["AppStore (@Bindable)"] --> U["UnifiedChatView"]
Store --> V["VoiceChatView"]
Store --> M["MatchesView"]
Store --> P["ProfileView"]
Store --> O["OnboardingView"]
Store --> DE["DecisionView"]
Router["RootRouting"] --> U
Router --> V
Router --> M
Router --> P
Router --> O
Router --> DE
Tokens["DesignTokens"] --> U
Tokens --> V
Tokens --> M
Tokens --> P
Tokens --> O
Tokens --> DE
TH["TraitHelpers"] --> M
TH --> U
MatchSvc["MatchService"] --> M
Model["Models"] --> M
Security["URL Sanitization"] --> P
```

**Diagram sources**
- [UnifiedChatView.swift](file://ios/harmonix/harmonix/UnifiedChatView.swift)
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)
- [MatchesView.swift](file://ios/harmonix/harmonix/MatchesView.swift)
- [ProfileView.swift](file://ios/harmonix/harmonix/ProfileView.swift)
- [OnboardingView.swift](file://ios/harmonix/harmonix/OnboardingView.swift)
- [DecisionView.swift](file://ios/harmonix/harmonix/DecisionView.swift)
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)
- [DesignTokens.swift](file://ios/harmonix/harmonix/DesignTokens.swift)
- [TraitHelpers.swift](file://ios/harmonix/harmonix/TraitHelpers.swift)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [Models.swift](file://ios/harmonix/harmonix/Models.swift)

**Section sources**
- [RootRouting.swift](file://ios/harmonix/harmonix/RootRouting.swift)
- [DesignTokens.swift](file://ios/harmonix/harmonix/DesignTokens.swift)
- [TraitHelpers.swift](file://ios/harmonix/harmonix/TraitHelpers.swift)

## Performance Considerations
- Voice Orb animation:
  - TimelineView runs at a fixed minimum interval to ensure smoothness without unnecessary redraws.
  - Motion parameters are tuned to avoid excessive scale or blur that could degrade performance on lower-end devices.
- View composition:
  - Use of lazy lists and conditional rendering reduces layout overhead.
  - Avoid heavy computations in body; precompute where possible and rely on @State/@Binding for reactivity.
  - **New**: Efficient sorting of expressed items by confirmation status and score to minimize re-renders.
  - **New**: Optimized refresh strategy for expressed interests to avoid unnecessary network calls.
- State updates:
  - Batch related state changes to minimize recomposition.
  - Use .onChange judiciously to avoid tight loops.
  - **New**: Local state management with localExpressedMatchIDs reduces network calls and improves responsiveness.
- **New**: Image loading optimization with URL sanitization prevents unnecessary network requests for invalid URLs.

## Accessibility and Adaptive Layout
- Dynamic Type:
  - Typography uses system fonts with scalable sizes; ensure labels adapt to Dynamic Type settings by avoiding fixed sizing where possible.
- VoiceOver:
  - Provide meaningful accessibility labels for interactive elements (buttons, badges, profile actions).
  - Use .accessibilityAction to expose custom gestures where appropriate.
  - **New**: Status indicators for expressed interests should be accessible to VoiceOver users.
- Motion Preferences:
  - Respect accessibilityReduceMotion to tone down animations in Voice Orb and transitions.
- Adaptive Layout:
  - Use padding and spacers to maintain consistent spacing across device sizes.
  - Prefer .frame(minHeight:) and flexible layouts for status hints and panels.
  - **New**: Expressions tab content adapts well to different screen sizes with proper scrolling behavior.
  - **New**: Preference panel components use responsive layouts with proper spacing and alignment.

## Troubleshooting Guide
- Voice sync failures:
  - OnboardingView monitors store.voiceSyncStatus and surfaces errors via store.errorMessage; ensure to reset status after handling.
- Session handoff:
  - UnifiedChatView consumes store.pendingSessionID on appear to open the latest session; verify pending ID clearing after use.
- Priority updates:
  - MatchesView sets pendingPriorityIDs during rank updates; ensure proper error handling and fallback to reload candidates on failure.
- Avatar uploads:
  - ProfileView binds avatarItem to trigger upload; verify PhotosPicker integration and handle upload state appropriately.
  - **New**: Check URL sanitization logs if avatar images fail to load due to security filtering.
- **New**: Expressed interests loading:
  - loadExpressedIfNeeded() uses force parameter to prevent duplicate requests; check isLoadingExpressed flag before making API calls.
  - Decline operations set pendingDeclineIDs to prevent duplicate submissions; ensure proper cleanup after completion.
  - Read receipt status updates should trigger UI refreshes through proper state binding.
  - **New**: When expressed endpoint returns 404, fallback to localExpressedMatchIDs for seamless user experience.
  - **New**: Preference validation ensures age ranges are between 18-100 and minimum doesn't exceed maximum.
  - **New**: Error handling displays user-friendly messages for preference save failures.

**Section sources**
- [OnboardingView.swift](file://ios/harmonix/harmonix/OnboardingView.swift)
- [UnifiedChatView.swift](file://ios/harmonix/harmonix/UnifiedChatView.swift)
- [MatchesView.swift](file://ios/harmonix/harmonix/MatchesView.swift)
- [ProfileView.swift](file://ios/harmonix/harmonix/ProfileView.swift)
- [DesignTokens.swift](file://ios/harmonix/harmonix/DesignTokens.swift)

## Conclusion
The iOS UI components are designed around a cohesive SwiftUI architecture with centralized state management and a clear routing layer. UnifiedChatView and VoiceChatView provide the core conversational experience, while MatchesView, ProfileView, OnboardingView, and DecisionView support discovery, identity, and decision-making workflows. The major UI redesign introduces a modern card-based design system with enhanced preference panel components, improved visual hierarchy, and robust error handling. The new 'Expressed' tab in MatchesView enhances the matching experience by providing comprehensive outgoing interest tracking with read receipts, status indicators, and a sophisticated fallback mechanism using localExpressedMatchIDs. ProfileView now includes enhanced security measures with URL sanitization for avatar image loading. The Voice Orb exemplifies advanced SwiftUI animation techniques with careful attention to performance and accessibility. Design tokens and helper utilities ensure consistent theming and behavior across views, while the new preference panel components provide an intuitive interface for managing match preferences with proper validation and user feedback.