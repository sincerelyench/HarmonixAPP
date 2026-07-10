# Component Library

<cite>
**Referenced Files in This Document**
- [ChatBubble.tsx](file://frontend/src/components/ChatBubble.tsx)
- [MatchCard.tsx](file://frontend/src/components/MatchCard.tsx)
- [TraitBadge.tsx](file://frontend/src/components/TraitBadge.tsx)
- [Skeleton.tsx](file://frontend/src/components/Skeleton.tsx)
- [ToastHost.tsx](file://frontend/src/components/ToastHost.tsx)
- [AvatarPlaceholder.tsx](file://frontend/src/components/AvatarPlaceholder.tsx)
- [ConsentModal.tsx](file://frontend/src/components/ConsentModal.tsx)
- [FeedbackModal.tsx](file://frontend/src/components/FeedbackModal.tsx)
- [toast.ts](file://frontend/src/store/toast.ts)
- [match.ts](file://frontend/src/api/match.ts)
- [tailwind.config.ts](file://frontend/tailwind.config.ts)
</cite>

## Update Summary
**Changes Made**
- Added comprehensive documentation for ConsentModal component
- Enhanced MatchCard component documentation with new features
- Updated component integration patterns and architecture overview
- Expanded design system coverage with new color tokens and styling approaches
- Improved accessibility considerations for consent and feedback flows

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Design System and Theming](#design-system-and-theming)
7. [Dependency Analysis](#dependency-analysis)
8. [Performance Considerations](#performance-considerations)
9. [Accessibility Guidelines](#accessibility-guidelines)
10. [Troubleshooting Guide](#troubleshooting-guide)
11. [Conclusion](#conclusion)

## Introduction
This document describes the React component library used in the frontend application. It focuses on seven reusable components: ChatBubble, MatchCard, TraitBadge, Skeleton, ToastHost, AvatarPlaceholder, ConsentModal, and FeedbackModal. For each component, we outline the props interface, usage patterns, styling approach, integration points, composition guidelines, prop validation, and accessibility considerations. We also describe the design system, theming support via Tailwind CSS, and responsive behavior.

## Project Structure
The component library resides under frontend/src/components and integrates with shared stores, APIs, and design tokens. Key supporting files include the Zustand toast store, the Tailwind configuration, and auxiliary components including ConsentModal for privacy management and FeedbackModal for user experience optimization.

```mermaid
graph TB
subgraph "Core UI Components"
CB["ChatBubble.tsx"]
MC["MatchCard.tsx"]
TB["TraitBadge.tsx"]
SK["Skeleton.tsx"]
TH["ToastHost.tsx"]
AP["AvatarPlaceholder.tsx"]
CM["ConsentModal.tsx"]
FM["FeedbackModal.tsx"]
end
subgraph "State Management"
TS["toast.ts (Zustand)"]
end
subgraph "API Layer"
MA["match.ts"]
end
subgraph "Design System"
TW["tailwind.config.ts"]
end
TH --> TS
MC --> AP
MC --> FM
MC --> MA
CB --> TW
MC --> TW
TB --> TW
SK --> TW
CM --> TW
FM --> TS
```

**Diagram sources**
- [ChatBubble.tsx:1-48](file://frontend/src/components/ChatBubble.tsx#L1-L48)
- [MatchCard.tsx:1-235](file://frontend/src/components/MatchCard.tsx#L1-L235)
- [TraitBadge.tsx:1-20](file://frontend/src/components/TraitBadge.tsx#L1-L20)
- [Skeleton.tsx:1-8](file://frontend/src/components/Skeleton.tsx#L1-L8)
- [ToastHost.tsx:1-24](file://frontend/src/components/ToastHost.tsx#L1-L24)
- [AvatarPlaceholder.tsx:1-44](file://frontend/src/components/AvatarPlaceholder.tsx#L1-L44)
- [ConsentModal.tsx:1-138](file://frontend/src/components/ConsentModal.tsx#L1-L138)
- [FeedbackModal.tsx:1-122](file://frontend/src/components/FeedbackModal.tsx#L1-L122)
- [toast.ts:1-28](file://frontend/src/store/toast.ts#L1-L28)
- [match.ts:1-64](file://frontend/src/api/match.ts#L1-L64)
- [tailwind.config.ts:1-43](file://frontend/tailwind.config.ts#L1-L43)

**Section sources**
- [ChatBubble.tsx:1-48](file://frontend/src/components/ChatBubble.tsx#L1-L48)
- [MatchCard.tsx:1-235](file://frontend/src/components/MatchCard.tsx#L1-L235)
- [TraitBadge.tsx:1-20](file://frontend/src/components/TraitBadge.tsx#L1-L20)
- [Skeleton.tsx:1-8](file://frontend/src/components/Skeleton.tsx#L1-L8)
- [ToastHost.tsx:1-24](file://frontend/src/components/ToastHost.tsx#L1-L24)
- [AvatarPlaceholder.tsx:1-44](file://frontend/src/components/AvatarPlaceholder.tsx#L1-L44)
- [ConsentModal.tsx:1-138](file://frontend/src/components/ConsentModal.tsx#L1-L138)
- [FeedbackModal.tsx:1-122](file://frontend/src/components/FeedbackModal.tsx#L1-L122)
- [toast.ts:1-28](file://frontend/src/store/toast.ts#L1-L28)
- [match.ts:1-64](file://frontend/src/api/match.ts#L1-L64)
- [tailwind.config.ts:1-43](file://frontend/tailwind.config.ts#L1-L43)

## Core Components
This section summarizes each component's purpose, props, styling approach, and integration patterns.

### ChatBubble
- **Purpose**: Renders a single chat message bubble with optional avatar and timestamp.
- **Props**: role ("user" | "assistant"), text (string), timestamp (optional), avatarName (optional).
- **Styling**: Uses Tailwind utility classes and inline styles for dynamic colors and radii; directional layout flips for user vs assistant.
- **Accessibility**: No explicit ARIA attributes; ensure parent containers provide context.
- **Integration**: Used in chat pages; relies on global design tokens via Tailwind.

### MatchCard
- **Purpose**: Presents a swipeable match candidate with image overlay, info, AI insight, action buttons, and feedback modal.
- **Props**: item (MatchItem), onSelect (optional), onLike (optional), onPass (optional), onConfirm (optional), confirmPending (boolean).
- **Styling**: Uses CSS-in-JS for dynamic sizing and gradients; leverages Tailwind for layout and shadows; responsive card layout.
- **Accessibility**: Buttons are keyboard focusable; ensure touch-friendly targets and sufficient contrast.
- **Integration**: Consumes AvatarPlaceholder for fallback images; opens FeedbackModal; interacts with match API.

### TraitBadge
- **Purpose**: Displays a pill-shaped label-value pair for traits or interests.
- **Props**: label (string), value (string).
- **Styling**: Fixed background with rounded corners; typography scales for label/value.
- **Accessibility**: Keep text readable; ensure sufficient color contrast against background.
- **Integration**: Used in profile and discovery views.

### Skeleton
- **Purpose**: Lightweight skeleton loader with animated pulse effect.
- **Props**: className (optional).
- **Styling**: Utility classes for animation and background; accepts extra class for customization.
- **Accessibility**: Animated elements are presentational; avoid motion-sensitive designs for sensitive users.
- **Integration**: Used wherever content is loading asynchronously.

### ToastHost
- **Purpose**: Global toast notification renderer anchored at the top center.
- **Props**: none (reads from Zustand store).
- **Styling**: Positioned absolutely; uses color variants per toast type; spacing and shadows for elevation.
- **Accessibility**: Non-interactive; auto-dismiss after a timeout; ensure screen readers announce changes via ARIA live regions if needed.
- **Integration**: Driven by Zustand store; renders items emitted by push/remove actions.

### AvatarPlaceholder
- **Purpose**: Generates unique avatar placeholders with gradient backgrounds and initials.
- **Props**: name (string), size (number, default: 44), className (string, optional).
- **Styling**: Dynamic gradient backgrounds based on name hash; initials calculated from name segments.
- **Accessibility**: Provides fallback "?" when no initials available; ensures sufficient contrast.
- **Integration**: Used as fallback for images in MatchCard and other components.

### ConsentModal
- **Purpose**: Manages user consent preferences for data collection with tiered privacy controls.
- **Props**: onConfirm (function receiving ConsentChoices).
- **Styling**: Full-screen modal with backdrop blur; card layout with gradient accents.
- **Accessibility**: Required fields are non-interactive; toggle states clearly indicated.
- **Integration**: Used on first app entry; manages text, photo, and avatar consent choices.

### FeedbackModal
- **Purpose**: Collects user feedback for match quality with preset tags and free-form text.
- **Props**: matchId (number), onClose (function), onSubmitted (function).
- **Styling**: Bottom-sheet modal with gradient header; interactive toggle states.
- **Accessibility**: Disabled states handled appropriately; form controls accessible.
- **Integration**: Triggered from MatchCard; integrates with toast store for feedback responses.

**Section sources**
- [ChatBubble.tsx:1-48](file://frontend/src/components/ChatBubble.tsx#L1-L48)
- [MatchCard.tsx:46-53](file://frontend/src/components/MatchCard.tsx#L46-L53)
- [TraitBadge.tsx:1-20](file://frontend/src/components/TraitBadge.tsx#L1-L20)
- [Skeleton.tsx:1-8](file://frontend/src/components/Skeleton.tsx#L1-L8)
- [ToastHost.tsx:1-24](file://frontend/src/components/ToastHost.tsx#L1-L24)
- [AvatarPlaceholder.tsx:10-15](file://frontend/src/components/AvatarPlaceholder.tsx#L10-L15)
- [ConsentModal.tsx:10-14](file://frontend/src/components/ConsentModal.tsx#L10-L14)
- [FeedbackModal.tsx:17-21](file://frontend/src/components/FeedbackModal.tsx#L17-L21)
- [toast.ts:1-28](file://frontend/src/store/toast.ts#L1-L28)
- [match.ts:3-13](file://frontend/src/api/match.ts#L3-L13)

## Architecture Overview
The components integrate with a centralized toast store, match-related APIs, and consent management system. MatchCard composes AvatarPlaceholder, FeedbackModal, and ConsentModal, while ChatBubble relies on Tailwind tokens. The design system is defined in Tailwind configuration with comprehensive color schemes and typography.

```mermaid
sequenceDiagram
participant User as "User"
participant CM as "ConsentModal"
participant MC as "MatchCard"
participant FM as "FeedbackModal"
participant API as "match.ts"
participant Store as "toast.ts"
User->>CM : View consent options
CM->>User : Display tiered consent choices
User->>CM : Submit consent preferences
CM->>Store : push(success, message)
Store-->>CM : items updated
CM-->>User : Close modal
User->>MC : Click "Not Suitable?"
MC->>FM : Open feedback modal
User->>FM : Select tags / write text
FM->>API : submitMatchFeedback(matchId,...)
API-->>FM : Success/Failure
FM->>Store : push(success|error, message)
Store-->>FM : items updated
FM-->>User : Close modal
```

**Diagram sources**
- [ConsentModal.tsx:44-137](file://frontend/src/components/ConsentModal.tsx#L44-L137)
- [MatchCard.tsx:226-232](file://frontend/src/components/MatchCard.tsx#L226-L232)
- [FeedbackModal.tsx:28-40](file://frontend/src/components/FeedbackModal.tsx#L28-L40)
- [match.ts:51-62](file://frontend/src/api/match.ts#L51-L62)
- [toast.ts:17-27](file://frontend/src/store/toast.ts#L17-L27)

## Detailed Component Analysis

### ChatBubble
- **Props interface**
  - role: "user" | "assistant"
  - text: string
  - timestamp?: string
  - avatarName?: string
- **Usage patterns**
  - Render alternating bubbles for user and assistant roles.
  - Optional timestamp below the bubble.
- **Styling approach**
  - Dynamic avatar background and bubble radius based on role.
  - Flexbox layout with mirrored alignment for user messages.
- **Accessibility**
  - Ensure surrounding context communicates speaker identity.
- **Composition guidelines**
  - Wrap multiple bubbles in a scrollable container.
  - Pair with typing indicators or status badges when appropriate.

```mermaid
flowchart TD
Start(["Render ChatBubble"]) --> RoleCheck{"role == 'user'?"}
RoleCheck --> |Yes| UserLayout["Row-reversed layout<br/>Right-aligned bubble"]
RoleCheck --> |No| AssistantLayout["Row layout<br/>Left-aligned bubble"]
UserLayout --> AvatarHide["Hide avatar"]
AssistantLayout --> AvatarShow["Show avatar with initials"]
AvatarHide --> BubbleStyle["Bubble style: user palette"]
AvatarShow --> BubbleStyle
BubbleStyle --> Timestamp{"timestamp provided?"}
Timestamp --> |Yes| ShowTS["Render timestamp"]
Timestamp --> |No| SkipTS["Skip timestamp"]
ShowTS --> End(["Done"])
SkipTS --> End
```

**Diagram sources**
- [ChatBubble.tsx:8-47](file://frontend/src/components/ChatBubble.tsx#L8-L47)

**Section sources**
- [ChatBubble.tsx:1-48](file://frontend/src/components/ChatBubble.tsx#L1-L48)

### MatchCard
- **Props interface**
  - item: MatchItem
  - onSelect?: () => void
  - onLike?: () => void
  - onPass?: () => void
  - onConfirm?: () => void
  - confirmPending?: boolean
- **Usage patterns**
  - Display a candidate with overlay info and AI insight.
  - Trigger actions via onLike/onPass/onConfirm callbacks.
- **Styling approach**
  - CSS-in-JS for dynamic sizes and gradients; Tailwind for layout and shadows.
  - Responsive card with overlay gradient and backdrop blur effects.
- **Accessibility**
  - Buttons have visible focus states; ensure tap targets are at least 44px.
- **Integration patterns**
  - Uses AvatarPlaceholder for fallback images.
  - Opens FeedbackModal for negative feedback.
  - Interacts with match API for confirmations and feedback submission.

```mermaid
classDiagram
class MatchCard {
+Props item : MatchItem
+Props onSelect() : void
+Props onLike() : void
+Props onPass() : void
+Props onConfirm() : void
+Props confirmPending : boolean
}
class AvatarPlaceholder {
+Props name : string
+Props size : number
+Props className : string
}
class FeedbackModal {
+Props matchId : number
+Props onClose() : void
+Props onSubmitted() : void
}
class MatchItem {
+number id
+number candidate_user_id
+number score
+string status
+Record~string,number~ score_breakdown
+string? ai_reason_text
+number? interest_priority
+string? wait_deadline
}
MatchCard --> AvatarPlaceholder : "fallback image"
MatchCard --> FeedbackModal : "opens"
MatchCard --> MatchItem : "renders"
```

**Diagram sources**
- [MatchCard.tsx:46-53](file://frontend/src/components/MatchCard.tsx#L46-L53)
- [AvatarPlaceholder.tsx:10-15](file://frontend/src/components/AvatarPlaceholder.tsx#L10-L15)
- [FeedbackModal.tsx:17-21](file://frontend/src/components/FeedbackModal.tsx#L17-L21)
- [match.ts:3-13](file://frontend/src/api/match.ts#L3-L13)

**Section sources**
- [MatchCard.tsx:1-235](file://frontend/src/components/MatchCard.tsx#L1-L235)
- [AvatarPlaceholder.tsx:1-44](file://frontend/src/components/AvatarPlaceholder.tsx#L1-L44)
- [FeedbackModal.tsx:1-122](file://frontend/src/components/FeedbackModal.tsx#L1-L122)
- [match.ts:1-64](file://frontend/src/api/match.ts#L1-L64)

### TraitBadge
- **Props interface**
  - label: string
  - value: string
- **Usage patterns**
  - Display trait or interest pairs in compact rows.
- **Styling approach**
  - Fixed background with rounded pill shape; small caps label and medium-weight value.
- **Accessibility**
  - Maintain readable contrast; avoid relying solely on color to convey meaning.

```mermaid
flowchart TD
StartTB(["Render TraitBadge"]) --> Label["Render label (uppercase, small)"]
Label --> Value["Render value (medium weight)"]
Value --> EndTB(["Done"])
```

**Diagram sources**
- [TraitBadge.tsx:7-19](file://frontend/src/components/TraitBadge.tsx#L7-L19)

**Section sources**
- [TraitBadge.tsx:1-20](file://frontend/src/components/TraitBadge.tsx#L1-L20)

### Skeleton
- **Props interface**
  - className?: string
- **Usage patterns**
  - Wrap content areas during async loads; apply extra className for subtle variations.
- **Styling approach**
  - Utility classes for animation and background; minimal footprint.

```mermaid
flowchart TD
StartSK(["Render Skeleton"]) --> Pulse["Apply animate-pulse"]
Pulse --> BG["Apply bg-slate-200/70"]
BG --> Extra["Merge className"]
Extra --> EndSK(["Done"])
```

**Diagram sources**
- [Skeleton.tsx:5-7](file://frontend/src/components/Skeleton.tsx#L5-L7)

**Section sources**
- [Skeleton.tsx:1-8](file://frontend/src/components/Skeleton.tsx#L1-L8)

### ToastHost
- **Props interface**
  - none (reads from Zustand store)
- **Usage patterns**
  - Mount once in the app shell; dispatch toasts via store actions.
- **Styling approach**
  - Fixed position at top center; color-coded by type; spacing and shadows for elevation.
- **Integration patterns**
  - Reads items from useToastStore; auto-dismiss after a timeout.

```mermaid
sequenceDiagram
participant Caller as "Any Component"
participant Store as "useToastStore"
participant Host as "ToastHost"
Caller->>Store : push(type, message)
Store-->>Caller : id generated
Store-->>Host : items updated
Host-->>Caller : renders toast
Timer->>Store : setTimeout(2400ms)
Store-->>Host : remove(id)
Host-->>Caller : hides toast
```

**Diagram sources**
- [ToastHost.tsx:3-23](file://frontend/src/components/ToastHost.tsx#L3-L23)
- [toast.ts:17-27](file://frontend/src/store/toast.ts#L17-L27)

**Section sources**
- [ToastHost.tsx:1-24](file://frontend/src/components/ToastHost.tsx#L1-L24)
- [toast.ts:1-28](file://frontend/src/store/toast.ts#L1-L28)

### AvatarPlaceholder
- **Props interface**
  - name: string
  - size?: number (default: 44)
  - className?: string
- **Usage patterns**
  - Generate unique avatars for user profiles and candidates.
  - Fallback when images fail to load.
- **Styling approach**
  - Dynamic gradient backgrounds based on name hash; initials calculated from name segments.
  - Size scaling with proportional font sizing.
- **Accessibility**
  - Provides fallback "?" when no initials available; ensures sufficient contrast.

```mermaid
flowchart TD
StartAP(["Render AvatarPlaceholder"]) --> Initials["Extract initials from name"]
Initials --> Seed["Calculate hash seed from name"]
Seed --> Gradient["Select gradient from palette"]
Gradient --> Size["Apply size and font scaling"]
Size --> Render["Render avatar with initials"]
Render --> EndAP(["Done"])
```

**Diagram sources**
- [AvatarPlaceholder.tsx:17-43](file://frontend/src/components/AvatarPlaceholder.tsx#L17-L43)

**Section sources**
- [AvatarPlaceholder.tsx:1-44](file://frontend/src/components/AvatarPlaceholder.tsx#L1-L44)

### ConsentModal
- **Props interface**
  - onConfirm: (choices: ConsentChoices) => void
- **Usage patterns**
  - Display on first app entry to collect user consent preferences.
  - Manage three-tier consent system: text (required), photo (optional), avatar (optional).
- **Styling approach**
  - Full-screen modal with backdrop blur; card layout with gradient accents.
  - Interactive toggle states with visual feedback.
- **Accessibility**
  - Required fields are non-interactive; toggle states clearly indicated.
  - Touch-friendly target areas with sufficient spacing.

```mermaid
flowchart TD
StartCM(["Render ConsentModal"]) --> Tiers["Display three consent tiers"]
Tiers --> PhotoToggle["Handle photo toggle state"]
Tiers --> AvatarToggle["Handle avatar toggle state"]
PhotoToggle --> Validate{"Validate selections"}
AvatarToggle --> Validate
Validate --> Submit["Submit consent choices"]
Submit --> Close["Close modal"]
Close --> EndCM(["Done"])
```

**Diagram sources**
- [ConsentModal.tsx:44-137](file://frontend/src/components/ConsentModal.tsx#L44-L137)

**Section sources**
- [ConsentModal.tsx:1-138](file://frontend/src/components/ConsentModal.tsx#L1-L138)

### FeedbackModal
- **Props interface**
  - matchId: number
  - onClose: () => void
  - onSubmitted: () => void
- **Usage patterns**
  - Open from MatchCard when user selects "Not Suitable?"
  - Collect feedback with preset tags and optional free-form text.
- **Styling approach**
  - Bottom-sheet modal with gradient header; interactive toggle states.
  - Form controls with focus states and disabled handling.
- **Integration patterns**
  - Uses react-query for feedback submission; integrates with toast store.

```mermaid
sequenceDiagram
participant User as "User"
participant MC as "MatchCard"
participant FM as "FeedbackModal"
participant API as "match.ts"
participant Store as "toast.ts"
User->>MC : Click "Not Suitable?"
MC->>FM : Open modal
User->>FM : Select preset tags
User->>FM : Enter free-form text
FM->>API : submitMatchFeedback(matchId, text, tags)
API-->>FM : Success/Failure
FM->>Store : push(success|error, message)
FM-->>User : Close modal
```

**Diagram sources**
- [MatchCard.tsx:226-232](file://frontend/src/components/MatchCard.tsx#L226-L232)
- [FeedbackModal.tsx:28-40](file://frontend/src/components/FeedbackModal.tsx#L28-L40)
- [match.ts:51-62](file://frontend/src/api/match.ts#L51-L62)
- [toast.ts:17-27](file://frontend/src/store/toast.ts#L17-L27)

**Section sources**
- [FeedbackModal.tsx:1-122](file://frontend/src/components/FeedbackModal.tsx#L1-L122)
- [match.ts:51-62](file://frontend/src/api/match.ts#L51-L62)
- [toast.ts:17-27](file://frontend/src/store/toast.ts#L17-L27)

## Design System and Theming
The component library follows a comprehensive design system defined in Tailwind configuration with the following key elements:

### Color Palette
- **Brand Colors**: Deep rose (#8B3A3A), soft rose (#C4786B), powder pink card background (#F9F0EF), muted background (#F2E8E8)
- **Surface Colors**: White cards (#FFFFFF), subtle backgrounds (#F4F6FA), page backgrounds (#F2F5F9)
- **Text Colors**: Dark slate (#1e293b), medium slate (#64748b), light slate (#94a3b8)

### Typography System
- **Primary Font**: SF Pro Text, PingFang SC, -apple-system, BlinkMacSystemFont, Helvetica Neue, sans-serif
- **Font Sizes**: Base 16px with proportional scaling for different component contexts
- **Line Heights**: Consistent spacing ratios for readability across components

### Spacing and Layout
- **Border Radius**: Standard 16px, XL 32px, XXL 40px for card corners
- **Shadow System**: Card shadows (0 2px 12px rgba), card-md (0 4px 24px rgba), phone shadows (0 24px 70px rgba)
- **Responsive Breakpoints**: Mobile-first design with tablet optimizations

### Component-Specific Tokens
- **ChatBubble**: Role-based color schemes with directional styling
- **MatchCard**: Gradient overlays, backdrop blur effects, and overlay text styling
- **ConsentModal**: Tiered consent styling with visual feedback states
- **FeedbackModal**: Bottom-sheet presentation with gradient accents

**Section sources**
- [tailwind.config.ts:7-39](file://frontend/tailwind.config.ts#L7-L39)

## Dependency Analysis
- **Internal dependencies**
  - MatchCard depends on AvatarPlaceholder and FeedbackModal.
  - ConsentModal manages state independently with Tailwind styling.
  - ToastHost depends on the Zustand toast store.
  - ChatBubble, TraitBadge, and Skeleton rely on Tailwind utility classes.
- **External dependencies**
  - MatchCard integrates with match API for feedback submission.
  - FeedbackModal uses react-query mutation hooks and toast store.
  - ConsentModal uses react-query for consent persistence.
  - All components use Tailwind CSS for styling and responsive behavior.

```mermaid
graph LR
CB["ChatBubble.tsx"] --> TW["tailwind.config.ts"]
MC["MatchCard.tsx"] --> AP["AvatarPlaceholder.tsx"]
MC --> FM["FeedbackModal.tsx"]
MC --> MA["match.ts"]
CM["ConsentModal.tsx"] --> TW
FM["FeedbackModal.tsx"] --> TW
FM --> TS["toast.ts"]
TH["ToastHost.tsx"] --> TS["toast.ts"]
TB["TraitBadge.tsx"] --> TW
SK["Skeleton.tsx"] --> TW
```

**Diagram sources**
- [ChatBubble.tsx:1-48](file://frontend/src/components/ChatBubble.tsx#L1-L48)
- [MatchCard.tsx:1-3](file://frontend/src/components/MatchCard.tsx#L1-L3)
- [AvatarPlaceholder.tsx:1-44](file://frontend/src/components/AvatarPlaceholder.tsx#L1-L44)
- [FeedbackModal.tsx:1-4](file://frontend/src/components/FeedbackModal.tsx#L1-L4)
- [ConsentModal.tsx:1-138](file://frontend/src/components/ConsentModal.tsx#L1-L138)
- [ToastHost.tsx:1-24](file://frontend/src/components/ToastHost.tsx#L1-L24)
- [TraitBadge.tsx:1-20](file://frontend/src/components/TraitBadge.tsx#L1-L20)
- [Skeleton.tsx:1-8](file://frontend/src/components/Skeleton.tsx#L1-L8)
- [match.ts:1-64](file://frontend/src/api/match.ts#L1-L64)
- [toast.ts:1-28](file://frontend/src/store/toast.ts#L1-L28)
- [tailwind.config.ts:1-43](file://frontend/tailwind.config.ts#L1-L43)

**Section sources**
- [MatchCard.tsx:1-3](file://frontend/src/components/MatchCard.tsx#L1-L3)
- [ConsentModal.tsx:1-138](file://frontend/src/components/ConsentModal.tsx#L1-L138)
- [ToastHost.tsx:1-24](file://frontend/src/components/ToastHost.tsx#L1-L24)
- [toast.ts:1-28](file://frontend/src/store/toast.ts#L1-L28)
- [tailwind.config.ts:1-43](file://frontend/tailwind.config.ts#L1-L43)

## Performance Considerations
- **ChatBubble**
  - Inline styles computed per render; keep text short to minimize reflow.
- **MatchCard**
  - Uses CSS-in-JS for dynamic sizing; cache derived values (e.g., name/age/location) when rendering lists.
  - AvatarPlaceholder computes gradients from name hash; ensure stable inputs.
- **TraitBadge**
  - Stateless and lightweight; safe for repeated renders.
- **Skeleton**
  - Minimal DOM nodes; animation is GPU-accelerated via Tailwind.
- **ToastHost**
  - Map over items; memoize items via selector to prevent unnecessary re-renders.
- **AvatarPlaceholder**
  - Efficient hash calculation with O(n) complexity; initials extraction optimized.
- **ConsentModal**
  - State management with controlled components; minimal re-renders through proper state updates.
- **FeedbackModal**
  - React Query handles caching and optimistic updates; mutation state prevents double submissions.

## Accessibility Guidelines
- **ChatBubble**
  - Ensure surrounding context communicates speaker identity.
  - Maintain sufficient color contrast between text and backgrounds.
- **MatchCard**
  - Buttons have visible focus states; ensure tap targets are at least 44px.
  - Screen reader friendly labels for action buttons.
- **TraitBadge**
  - Maintain readable contrast; avoid relying solely on color to convey meaning.
- **Skeleton**
  - Animated elements are presentational; avoid motion-sensitive designs for sensitive users.
- **ToastHost**
  - Non-interactive; auto-dismiss after a timeout; consider ARIA live regions for critical alerts.
- **AvatarPlaceholder**
  - Provides fallback "?" when no initials available; ensures sufficient contrast.
- **ConsentModal**
  - Required fields are non-interactive; toggle states clearly indicated.
  - Touch-friendly target areas with sufficient spacing.
- **FeedbackModal**
  - Disabled states handled appropriately; form controls accessible.
  - Clear visual feedback for selection states.

**Section sources**
- [ChatBubble.tsx:8-47](file://frontend/src/components/ChatBubble.tsx#L8-L47)
- [MatchCard.tsx:61-62](file://frontend/src/components/MatchCard.tsx#L61-L62)
- [MatchCard.tsx:160-214](file://frontend/src/components/MatchCard.tsx#L160-L214)
- [ConsentModal.tsx:44-137](file://frontend/src/components/ConsentModal.tsx#L44-L137)
- [FeedbackModal.tsx:28-40](file://frontend/src/components/FeedbackModal.tsx#L28-L40)
- [toast.ts:17-27](file://frontend/src/store/toast.ts#L17-L27)
- [tailwind.config.ts:7-18](file://frontend/tailwind.config.ts#L7-L18)

## Troubleshooting Guide
- **ChatBubble**
  - If avatar initials do not appear, verify avatarName or role.
  - If bubble direction is incorrect, check role prop.
- **MatchCard**
  - If image fails to load, fallback to AvatarPlaceholder; handle imageError state.
  - If action handlers are not triggered, ensure event.stopPropagation is not preventing parent clicks.
  - If AI insight text is truncated, verify text length limits.
- **TraitBadge**
  - If label/value are unreadable, adjust contrast or use Tailwind variants.
- **Skeleton**
  - If animation is janky, reduce nested animations or disable pulse on heavy containers.
- **ToastHost**
  - If toasts disappear immediately, verify push/remove timing and id generation.
  - If colors are unexpected, ensure Tailwind brand colors are correctly configured.
- **AvatarPlaceholder**
  - If gradients are inconsistent, verify name hashing algorithm.
  - If initials are incorrect, check name parsing logic.
- **ConsentModal**
  - If consent choices are not saved, verify onConfirm callback implementation.
  - If modal doesn't close, check event propagation and state management.
- **FeedbackModal**
  - If feedback submission fails, verify network connectivity and API endpoints.
  - If preset tags don't toggle, check state management and click handlers.

**Section sources**
- [ChatBubble.tsx:8-47](file://frontend/src/components/ChatBubble.tsx#L8-L47)
- [MatchCard.tsx:61-62](file://frontend/src/components/MatchCard.tsx#L61-L62)
- [MatchCard.tsx:160-214](file://frontend/src/components/MatchCard.tsx#L160-L214)
- [ConsentModal.tsx:44-137](file://frontend/src/components/ConsentModal.tsx#L44-L137)
- [FeedbackModal.tsx:28-40](file://frontend/src/components/FeedbackModal.tsx#L28-L40)
- [toast.ts:17-27](file://frontend/src/store/toast.ts#L17-L27)
- [tailwind.config.ts:7-18](file://frontend/tailwind.config.ts#L7-L18)

## Conclusion
The component library provides comprehensive, reusable UI elements with clear props contracts and Tailwind-driven styling. The addition of ConsentModal enhances privacy management capabilities, while ChatBubble, MatchCard, TraitBadge, Skeleton, and ToastHost offer focused solutions for messaging, discovery, labeling, loading states, and notifications respectively. AvatarPlaceholder provides consistent fallback imagery, and FeedbackModal improves user experience through structured feedback collection. The design system and theme tokens enable consistent visuals and responsive layouts across all components, supporting both mobile-first development and accessibility requirements.