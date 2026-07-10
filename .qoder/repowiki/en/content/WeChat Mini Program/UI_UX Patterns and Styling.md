# UI/UX Patterns and Styling

<cite>
**Referenced Files in This Document**
- [app.json](file://miniprogram/app.json)
- [app.wxss](file://miniprogram/app.wxss)
- [custom-tab-bar/index.wxss](file://miniprogram/custom-tab-bar/index.wxss)
- [chat-bubble/chat-bubble.wxss](file://miniprogram/components/chat-bubble/chat-bubble.wxss)
- [match-card/match-card.wxss](file://miniprogram/components/match-card/match-card.wxss)
- [skeleton-block/skeleton-block.wxss](file://miniprogram/components/skeleton-block/skeleton-block.wxss)
- [streaming-text/streaming-text.wxss](file://miniprogram/components/streaming-text/streaming-text.wxss)
- [chat/chat.wxss](file://miniprogram/pages/chat/chat.wxss)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Dependency Analysis](#dependency-analysis)
7. [Performance Considerations](#performance-considerations)
8. [Accessibility Considerations](#accessibility-considerations)
9. [Troubleshooting Guide](#troubleshooting-guide)
10. [Conclusion](#conclusion)

## Introduction
This document explains the WeChat Mini Program’s UI/UX patterns and styling approach. It covers the WXSS styling system, component styling, responsive design patterns, common UI patterns, animations, and accessibility considerations. It also documents WeChat-specific UI components, tab bar customization, and alignment with platform design guidelines.

## Project Structure
The mini program organizes styles by scope:
- Global styles: app-level variables, typography, spacing, and reusable base styles
- Component-level styles: encapsulated styles per custom component
- Page-level styles: layout and composition tailored to specific views
- Tab bar customization: a custom tab bar component with its own stylesheet

```mermaid
graph TB
A["app.json<br/>Global config and usingComponents"] --> B["app.wxss<br/>Global variables and base styles"]
A --> C["custom-tab-bar/index.wxss<br/>Custom tab bar styles"]
A --> D["components/*/*.wxss<br/>Component-scoped styles"]
A --> E["pages/*/*.wxss<br/>Page-specific styles"]
D --> D1["chat-bubble.wxss"]
D --> D2["match-card.wxss"]
D --> D3["skeleton-block.wxss"]
D --> D4["streaming-text.wxss"]
```

**Diagram sources**
- [app.json:1-56](file://miniprogram/app.json#L1-L56)
- [app.wxss:1-160](file://miniprogram/app.wxss#L1-L160)
- [custom-tab-bar/index.wxss:1-66](file://miniprogram/custom-tab-bar/index.wxss#L1-L66)
- [chat-bubble/chat-bubble.wxss:1-66](file://miniprogram/components/chat-bubble/chat-bubble.wxss#L1-L66)
- [match-card/match-card.wxss:1-167](file://miniprogram/components/match-card/match-card.wxss#L1-L167)
- [skeleton-block/skeleton-block.wxss:1-2](file://miniprogram/components/skeleton-block/skeleton-block.wxss#L1-L2)
- [streaming-text/streaming-text.wxss:1-31](file://miniprogram/components/streaming-text/streaming-text.wxss#L1-L31)

**Section sources**
- [app.json:1-56](file://miniprogram/app.json#L1-L56)

## Core Components
- Global design tokens and base styles are centralized in the app-level stylesheet. They define a cohesive color palette, typography scale, spacing units, border radii, and shadow levels.
- Reusable UI patterns include cards, buttons, skeletons, and animations, which are applied consistently across pages and components.
- The custom tab bar replaces the default tab bar, enabling brand-aligned visuals and interactions.

Key global assets:
- CSS variables for primary colors, backgrounds, borders, and shadows
- Typography utilities (.text-*, .font-*)
- Spacing utilities (.px-*, .py-*, .mt-*, .mb-*)
- Base component styles (.card, .btn-* variants)
- Animations (.skeleton shimmer, dot-bounce, float-up, heart-pulse)

**Section sources**
- [app.wxss:1-160](file://miniprogram/app.wxss#L1-L160)

## Architecture Overview
The styling architecture follows a layered approach:
- app.json registers global usingComponents and enables custom tab bar
- app.wxss defines shared design tokens and base styles
- Component styles encapsulate behavior-specific visuals
- Page styles orchestrate layouts and interactions

```mermaid
graph TB
subgraph "Runtime"
R1["app.json usingComponents"]
R2["custom-tab-bar"]
end
subgraph "Styles"
S1["app.wxss"]
S2["components/*.wxss"]
S3["pages/*.wxss"]
end
R1 --> S2
R2 --> S4["custom-tab-bar/index.wxss"]
S1 --> S2
S1 --> S3
S2 --> S3
```

**Diagram sources**
- [app.json:45-51](file://miniprogram/app.json#L45-L51)
- [app.wxss:1-160](file://miniprogram/app.wxss#L1-L160)
- [custom-tab-bar/index.wxss:1-66](file://miniprogram/custom-tab-bar/index.wxss#L1-L66)

## Detailed Component Analysis

### Global Styles and Design Tokens
- Design tokens: primary brand color, neutral backgrounds, text colors, borders, radii, and shadows
- Typography: scalable sizes and weights with utility classes
- Spacing: consistent padding/margin utilities
- Base components: card, button variants, and skeleton animation
- Animations: shimmer, bounce dots, floating hearts, and pulsing effects

Implementation highlights:
- CSS variables scoped to the page element enable theme-wide updates
- Utility-first classes promote reuse and consistency
- Animations are defined once and reused via class application

**Section sources**
- [app.wxss:1-160](file://miniprogram/app.wxss#L1-L160)

### Chat Bubble Pattern
- Flex-based layout for message rows with directional alignment for user vs assistant
- Distinct bubble styles with rounded corners and subtle shadows
- Text and time styling for readability and hierarchy
- Assistant bubbles use elevated background; user bubbles use gradient branding

```mermaid
classDiagram
class BubbleRow {
+flex-direction
+align-items
+gap
}
class AssistantBubble {
+background
+border-radius
+box-shadow
}
class UserBubble {
+gradient-background
+border-radius
}
BubbleRow <.. AssistantBubble : "applies to assistant"
BubbleRow <.. UserBubble : "applies to user"
```

**Diagram sources**
- [chat-bubble/chat-bubble.wxss:1-66](file://miniprogram/components/chat-bubble/chat-bubble.wxss#L1-L66)

**Section sources**
- [chat-bubble/chat-bubble.wxss:1-66](file://miniprogram/components/chat-bubble/chat-bubble.wxss#L1-L66)

### Match Card Pattern (Tinder-style)
- Hero image area with overlay and name/location badges
- Insight row with branded icon and concise text
- Action buttons styled as circular affordances with distinct prominence
- Feedback button for optional actions

```mermaid
flowchart TD
Start(["Render Match Card"]) --> Hero["Hero area with overlay"]
Hero --> Info["Name and location info"]
Info --> Insight["Insight row with icon"]
Insight --> Actions["Action buttons (pass/like/super)"]
Actions --> Feedback["Feedback button"]
Feedback --> End(["Complete"])
```

**Diagram sources**
- [match-card/match-card.wxss:1-167](file://miniprogram/components/match-card/match-card.wxss#L1-L167)

**Section sources**
- [match-card/match-card.wxss:1-167](file://miniprogram/components/match-card/match-card.wxss#L1-L167)

### Skeleton Loading Animation
- Shimmer effect built with a moving gradient and repeated animation
- Defined globally and reused via a single class
- Used in lists and placeholders to communicate loading states

```mermaid
flowchart TD
Entry(["Apply skeleton class"]) --> Gradient["Set gradient background"]
Gradient --> Animate["Animate background-position"]
Animate --> Repeat["Repeat indefinitely"]
Repeat --> Exit(["Visible shimmer effect"])
```

**Diagram sources**
- [app.wxss:125-136](file://miniprogram/app.wxss#L125-L136)

**Section sources**
- [app.wxss:125-136](file://miniprogram/app.wxss#L125-L136)
- [skeleton-block/skeleton-block.wxss:1-2](file://miniprogram/components/skeleton-block/skeleton-block.wxss#L1-L2)

### Streaming Text Animation
- Italicized text with a blinking cursor animation
- Container with soft background and rounded corners
- Suitable for simulating live text rendering

```mermaid
sequenceDiagram
participant U as "User"
participant C as "Container"
participant T as "Text"
U->>C : Render streaming container
C->>T : Apply text styles and cursor
T->>T : Blink cursor animation
Note over C,T : Smooth typing effect
```

**Diagram sources**
- [streaming-text/streaming-text.wxss:1-31](file://miniprogram/components/streaming-text/streaming-text.wxss#L1-L31)

**Section sources**
- [streaming-text/streaming-text.wxss:1-31](file://miniprogram/components/streaming-text/streaming-text.wxss#L1-L31)

### Custom Tab Bar
- Full-width bar with safe-area awareness and subtle shadow
- Pill-shaped active state with brand color tint
- Animated scaling on active icon for tactile feedback
- Label styling with active emphasis

```mermaid
classDiagram
class TabBar {
+display : flex
+height
+safe-area-padding
+shadow
}
class TabItem {
+flex-direction : column
+align-items : center
+active-state
}
class IconPill {
+border-radius
+transition
+active-tint
}
TabBar --> TabItem : "contains"
TabItem --> IconPill : "active state"
```

**Diagram sources**
- [custom-tab-bar/index.wxss:1-66](file://miniprogram/custom-tab-bar/index.wxss#L1-L66)

**Section sources**
- [custom-tab-bar/index.wxss:1-66](file://miniprogram/custom-tab-bar/index.wxss#L1-L66)

### Chat Page Layout and Composition
- Empty state and active chat modes coexist in a single page
- Hero card and tips card for guidance and conversion
- Conversation list with active indicators and progress bars
- Matchmaker banner and AI coaching chips for contextual suggestions
- Stream area and input bar with send button states
- Safe-area-aware margins and consistent spacing

```mermaid
flowchart TD
A["Chat Page Entry"] --> B{"Has matches?"}
B --> |No| C["Empty state: hero + tips + CTAs"]
B --> |Yes| D["Active chat: header + conv list + banner + stream + input"]
C --> E["Exit"]
D --> E
```

**Diagram sources**
- [chat/chat.wxss:1-336](file://miniprogram/pages/chat/chat.wxss#L1-L336)

**Section sources**
- [chat/chat.wxss:1-336](file://miniprogram/pages/chat/chat.wxss#L1-L336)

## Dependency Analysis
- app.json declares usingComponents and custom tab bar, binding components and the tab bar into the runtime
- Component styles depend on global variables and utilities from app.wxss
- Page styles compose component styles and introduce page-specific layouts

```mermaid
graph LR
AJ["app.json"] --> UC["Using Components"]
AJ --> CT["Custom Tab Bar"]
AW["app.wxss"] --> CB["chat-bubble.wxss"]
AW --> MC["match-card.wxss"]
AW --> ST["streaming-text.wxss"]
AW --> SB["skeleton-block.wxss"]
CB --> CP["chat page styles"]
MC --> CP
ST --> CP
SB --> CP
```

**Diagram sources**
- [app.json:45-51](file://miniprogram/app.json#L45-L51)
- [app.wxss:1-160](file://miniprogram/app.wxss#L1-L160)
- [chat-bubble/chat-bubble.wxss:1-66](file://miniprogram/components/chat-bubble/chat-bubble.wxss#L1-L66)
- [match-card/match-card.wxss:1-167](file://miniprogram/components/match-card/match-card.wxss#L1-L167)
- [streaming-text/streaming-text.wxss:1-31](file://miniprogram/components/streaming-text/streaming-text.wxss#L1-L31)
- [skeleton-block/skeleton-block.wxss:1-2](file://miniprogram/components/skeleton-block/skeleton-block.wxss#L1-L2)
- [chat/chat.wxss:1-336](file://miniprogram/pages/chat/chat.wxss#L1-L336)

**Section sources**
- [app.json:1-56](file://miniprogram/app.json#L1-L56)

## Performance Considerations
- Prefer CSS transforms and opacity for animations to leverage GPU acceleration
- Use efficient selectors and avoid deep nesting to reduce style recalculation
- Leverage global animations (shimmer, bounce) to minimize duplication
- Keep component styles scoped to reduce cascade and improve maintainability
- Use lazy loading patterns for heavy content and skeleton placeholders during load

## Accessibility Considerations
- Color contrast: Ensure sufficient contrast between foreground text and backgrounds, especially for brand gradients and overlays
- Touch targets: Maintain minimum interactive sizes for buttons and controls
- Focus and states: Provide visible focus indicators and state changes for interactive elements
- Motion preferences: Offer reduced motion alternatives where possible
- Content hierarchy: Use semantic markup and proper heading order within templates
- Text sizing: Maintain readable font sizes and avoid relying solely on color to convey meaning

## Troubleshooting Guide
- Styles not applying:
  - Verify component registration in usingComponents and correct path resolution
  - Confirm class names match those defined in component wxss
- Animation issues:
  - Check keyframe definitions and ensure animation-duration and timing-function are set appropriately
  - Validate that animated elements are not clipped by overflow:hidden
- Responsive layout problems:
  - Use viewport-relative units and safe-area insets for device compatibility
  - Test on various screen sizes and orientations
- Tab bar overlap:
  - Ensure page content accounts for tab bar height and safe-area insets

**Section sources**
- [app.json:20-44](file://miniprogram/app.json#L20-L44)
- [app.wxss:40-43](file://miniprogram/app.wxss#L40-L43)
- [chat/chat.wxss:20-23](file://miniprogram/pages/chat/chat.wxss#L20-L23)
- [custom-tab-bar/index.wxss:8-10](file://miniprogram/custom-tab-bar/index.wxss#L8-L10)

## Conclusion
The mini program employs a consistent, layered styling approach centered on global design tokens, reusable component patterns, and thoughtful animations. The custom tab bar and page compositions reflect platform-specific UX while maintaining a cohesive brand identity. By adhering to the established patterns and accessibility guidelines, developers can extend the UI system reliably and efficiently.