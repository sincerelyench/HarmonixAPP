# Styling and Theming

<cite>
**Referenced Files in This Document**
- [tailwind.config.ts](file://frontend/tailwind.config.ts)
- [styles.css](file://frontend/src/styles.css)
- [postcss.config.js](file://frontend/postcss.config.js)
- [DesignTokens.swift](file://ios/harmonix/harmonix/DesignTokens.swift)
- [app.wxss](file://miniprogram/app.wxss)
- [ChatBubble.tsx](file://frontend/src/components/ChatBubble.tsx)
- [MatchCard.tsx](file://frontend/src/components/MatchCard.tsx)
- [chat-bubble.wxss](file://miniprogram/components/chat-bubble/chat-bubble.wxss)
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
This document describes the styling and theming system across the Harmonix project’s web, iOS, and mini-program frontends. It covers Tailwind CSS configuration, custom CSS tokens, platform-specific design systems, component styling patterns, dark mode support, responsive design, and cross-platform consistency strategies. The goal is to help contributors apply and extend the design system consistently while maintaining a unified look and feel.

## Project Structure
The styling system is implemented across three major platforms:
- Web (React + Vite): Tailwind CSS with PostCSS, plus global CSS variables for design tokens.
- iOS (SwiftUI): Strongly typed design tokens and reusable modifiers for colors, typography, and components.
- Mini Program (WeChat): Global CSS variables and component-scoped styles for consistent UI.

```mermaid
graph TB
subgraph "Web Frontend"
TW["Tailwind Config<br/>tailwind.config.ts"]
PC["PostCSS Config<br/>postcss.config.js"]
GCSS["Global CSS Variables<br/>styles.css"]
CB["ChatBubble Component<br/>ChatBubble.tsx"]
MC["MatchCard Component<br/>MatchCard.tsx"]
end
subgraph "iOS Frontend"
DT["Design Tokens<br/>DesignTokens.swift"]
end
subgraph "Mini Program"
MWX["Mini Program Styles<br/>app.wxss"]
CWX["Chat Bubble Styles<br/>chat-bubble.wxss"]
end
TW --> GCSS
PC --> TW
GCSS --> CB
GCSS --> MC
DT --> CB
DT --> MC
MWX --> CB
MWX --> MC
CWX --> CB
```

**Diagram sources**
- [tailwind.config.ts:1-43](file://frontend/tailwind.config.ts#L1-L43)
- [postcss.config.js:1-7](file://frontend/postcss.config.js#L1-L7)
- [styles.css:1-54](file://frontend/src/styles.css#L1-L54)
- [DesignTokens.swift:1-553](file://ios/harmonix/harmonix/DesignTokens.swift#L1-L553)
- [app.wxss:1-160](file://miniprogram/app.wxss#L1-L160)
- [ChatBubble.tsx:1-48](file://frontend/src/components/ChatBubble.tsx#L1-L48)
- [MatchCard.tsx:1-235](file://frontend/src/components/MatchCard.tsx#L1-L235)
- [chat-bubble.wxss:1-66](file://miniprogram/components/chat-bubble/chat-bubble.wxss#L1-L66)

**Section sources**
- [tailwind.config.ts:1-43](file://frontend/tailwind.config.ts#L1-L43)
- [postcss.config.js:1-7](file://frontend/postcss.config.js#L1-L7)
- [styles.css:1-54](file://frontend/src/styles.css#L1-L54)
- [DesignTokens.swift:1-553](file://ios/harmonix/harmonix/DesignTokens.swift#L1-L553)
- [app.wxss:1-160](file://miniprogram/app.wxss#L1-L160)
- [ChatBubble.tsx:1-48](file://frontend/src/components/ChatBubble.tsx#L1-L48)
- [MatchCard.tsx:1-235](file://frontend/src/components/MatchCard.tsx#L1-L235)
- [chat-bubble.wxss:1-66](file://miniprogram/components/chat-bubble/chat-bubble.wxss#L1-L66)

## Core Components
- Tailwind CSS configuration extends colors, fonts, radii, and shadows to match the brand and product needs.
- Global CSS variables define a consistent color palette, typography scale, spacing, and shadows for the web.
- iOS design tokens encapsulate dynamic colors, gradients, radius tokens, and reusable SwiftUI modifiers and button styles.
- Mini Program styles centralize variables and component classes for consistent visuals across WeChat clients.

Key implementation highlights:
- Brand color system: A warm coral-to-rose palette with dynamic variants for light/dark modes.
- Typography: System font stack optimized for Apple devices with explicit sizes and weights.
- Spacing and radii: Consistent scale via CSS variables and Swift constants.
- Shadows: Subtle ambient shadows aligned with material-like depth cues.

**Section sources**
- [tailwind.config.ts:5-39](file://frontend/tailwind.config.ts#L5-L39)
- [styles.css:5-42](file://frontend/src/styles.css#L5-L42)
- [DesignTokens.swift:63-139](file://ios/harmonix/harmonix/DesignTokens.swift#L63-L139)
- [app.wxss:3-38](file://miniprogram/app.wxss#L3-L38)

## Architecture Overview
The styling architecture ensures a single source of truth for design tokens and consistent component styling across platforms.

```mermaid
graph TB
subgraph "Web"
WCFG["Tailwind Config"]
WCSS["Global CSS Variables"]
WCOMP["Components"]
end
subgraph "iOS"
ITOK["Design Tokens"]
IMOD["Modifiers & Styles"]
end
subgraph "Mini Program"
MTOK["CSS Variables"]
MCOMP["Component Styles"]
end
WCFG --> WCSS
WCSS --> WCOMP
ITOK --> IMOD
MTOK --> MCOMP
WCOMP -. "shared design specs" .- ITOK
WCOMP -. "shared design specs" .- MTOK
```

**Diagram sources**
- [tailwind.config.ts:1-43](file://frontend/tailwind.config.ts#L1-L43)
- [styles.css:1-54](file://frontend/src/styles.css#L1-L54)
- [DesignTokens.swift:1-553](file://ios/harmonix/harmonix/DesignTokens.swift#L1-L553)
- [app.wxss:1-160](file://miniprogram/app.wxss#L1-L160)

## Detailed Component Analysis

### Web: Tailwind and Global CSS
- Tailwind configuration:
  - Extends a brand color family with primary, light, background, and muted variants.
  - Adds surface tokens for cards, subtle backgrounds, and page backgrounds.
  - Defines a custom sans font stack optimized for Apple and Chinese systems.
  - Introduces large border radius values and layered shadow presets for cards and phones.
- Global CSS variables:
  - Establishes a Tinder-inspired palette with primary, accent, and semantic colors.
  - Provides background tokens for page, card, and elevated surfaces.
  - Defines text tokens for primary, secondary, tertiary, and inverse text.
  - Includes border tokens and semantic status colors.
  - Defines radius and shadow scales for consistent spacing and depth.
- PostCSS pipeline:
  - Enables Tailwind directives and autoprefixer for vendor prefixes.

```mermaid
flowchart TD
Start(["Build Pipeline"]) --> PostCSS["PostCSS Processes<br/>postcss.config.js"]
PostCSS --> Tailwind["Tailwind Extracts<br/>tailwind.config.ts"]
Tailwind --> CSSVars["Global CSS Variables<br/>styles.css"]
CSSVars --> Components["Components Apply Utilities"]
Components --> Output(["Final CSS"])
```

**Diagram sources**
- [postcss.config.js:1-7](file://frontend/postcss.config.js#L1-L7)
- [tailwind.config.ts:1-43](file://frontend/tailwind.config.ts#L1-L43)
- [styles.css:1-54](file://frontend/src/styles.css#L1-L54)

**Section sources**
- [tailwind.config.ts:3-42](file://frontend/tailwind.config.ts#L3-L42)
- [styles.css:5-42](file://frontend/src/styles.css#L5-L42)
- [postcss.config.js:1-7](file://frontend/postcss.config.js#L1-L7)

### Web: ChatBubble Component
- Uses Tailwind utilities for layout and spacing.
- Applies brand gradient and background tokens via inline styles to match the design system.
- Implements directional styling for user vs assistant bubbles with mirrored layouts.
- Uses semantic text colors and typography tokens for timestamps.

```mermaid
sequenceDiagram
participant U as "User"
participant C as "ChatBubble Component"
participant T as "Tailwind Classes"
participant G as "Global CSS Vars"
U->>C : Render bubble with role and text
C->>T : Apply layout and spacing classes
C->>G : Resolve brand colors and radii
C-->>U : Render styled bubble with timestamp
```

**Diagram sources**
- [ChatBubble.tsx:12-47](file://frontend/src/components/ChatBubble.tsx#L12-L47)
- [styles.css:10-32](file://frontend/src/styles.css#L10-L32)
- [tailwind.config.ts:7-38](file://frontend/tailwind.config.ts#L7-L38)

**Section sources**
- [ChatBubble.tsx:8-47](file://frontend/src/components/ChatBubble.tsx#L8-L47)
- [styles.css:10-32](file://frontend/src/styles.css#L10-L32)
- [tailwind.config.ts:7-38](file://frontend/tailwind.config.ts#L7-L38)

### Web: MatchCard Component
- Implements a Tinder-style card with gradient overlays, backdrop blur badges, and action buttons.
- Uses global CSS variables for background, border, and shadow tokens.
- Leverages brand gradients for visual emphasis and interactive states.
- Integrates feedback modal trigger and conditional rendering for AI insights.

```mermaid
flowchart TD
MC["MatchCard"] --> Img["Image Area with Gradient Overlay"]
MC --> Info["Name, Age, Location Overlay"]
MC --> Badge["Match Score Badge"]
MC --> Actions["Action Buttons (Pass/Super Like/Confirm)"]
MC --> Insight["AI Insight Badge"]
```

**Diagram sources**
- [MatchCard.tsx:64-156](file://frontend/src/components/MatchCard.tsx#L64-L156)
- [styles.css:16-31](file://frontend/src/styles.css#L16-L31)

**Section sources**
- [MatchCard.tsx:55-235](file://frontend/src/components/MatchCard.tsx#L55-L235)
- [styles.css:16-31](file://frontend/src/styles.css#L16-L31)

### iOS: Design Tokens and Component Styles
- Dynamic color tokens adapt to light/dark appearances with carefully tuned RGBA values.
- Gradient tokens define brand accents and hero backgrounds.
- Reusable SwiftUI modifiers and button styles enforce consistent visuals:
  - Card and elevated card modifiers with stroke and shadow.
  - Primary and secondary button styles with pressed-state animations.
  - Typography helpers for titles, section headings, body, and captions.
  - Status badges, trait tags, and metric tiles with color-coded semantics.

```mermaid
classDiagram
class HXColor {
+pageBackground
+elevatedBackground
+cardBackground
+textPrimary
+textSecondary
+accent
+accentStrong
+accentGradient
+heroGradient
+cardShadow
}
class HXRadius {
+card
+capsule
+button
}
class HXCard {
+hxCard()
}
class HXPrimaryButtonStyle {
+makeBody()
}
class HXSecondaryButtonStyle {
+makeBody()
}
HXCard --> HXColor : "uses"
HXPrimaryButtonStyle --> HXColor : "uses"
HXSecondaryButtonStyle --> HXColor : "uses"
HXCard --> HXRadius : "uses"
HXPrimaryButtonStyle --> HXRadius : "uses"
HXSecondaryButtonStyle --> HXRadius : "uses"
```

**Diagram sources**
- [DesignTokens.swift:6-139](file://ios/harmonix/harmonix/DesignTokens.swift#L6-L139)
- [DesignTokens.swift:151-171](file://ios/harmonix/harmonix/DesignTokens.swift#L151-L171)
- [DesignTokens.swift:175-238](file://ios/harmonix/harmonix/DesignTokens.swift#L175-L238)
- [DesignTokens.swift:279-303](file://ios/harmonix/harmonix/DesignTokens.swift#L279-L303)

**Section sources**
- [DesignTokens.swift:6-139](file://ios/harmonix/harmonix/DesignTokens.swift#L6-L139)
- [DesignTokens.swift:151-171](file://ios/harmonix/harmonix/DesignTokens.swift#L151-L171)
- [DesignTokens.swift:175-238](file://ios/harmonix/harmonix/DesignTokens.swift#L175-L238)
- [DesignTokens.swift:279-303](file://ios/harmonix/harmonix/DesignTokens.swift#L279-L303)

### Mini Program: Global and Component Styles
- Global variables define a compact color palette, background tokens, text tokens, borders, and semantic colors.
- Typography and spacing classes mirror web-scale sizes using rpx units.
- Component styles encapsulate chat bubble visuals, button variants, skeleton loaders, and animations.

```mermaid
sequenceDiagram
participant MP as "Mini Program Page"
participant GV as "Global Variables (app.wxss)"
participant CB as "Chat Bubble Component"
participant CS as "chat-bubble.wxss"
MP->>GV : Apply page-level tokens
MP->>CB : Render chat bubble
CB->>CS : Use bubble classes and colors
CS-->>MP : Render styled bubble
```

**Diagram sources**
- [app.wxss:3-38](file://miniprogram/app.wxss#L3-L38)
- [chat-bubble.wxss:1-66](file://miniprogram/components/chat-bubble/chat-bubble.wxss#L1-L66)

**Section sources**
- [app.wxss:3-38](file://miniprogram/app.wxss#L3-L38)
- [app.wxss:45-160](file://miniprogram/app.wxss#L45-L160)
- [chat-bubble.wxss:1-66](file://miniprogram/components/chat-bubble/chat-bubble.wxss#L1-L66)

## Dependency Analysis
- Web:
  - Tailwind relies on PostCSS to process directives and autoprefix vendor-specific properties.
  - Components depend on Tailwind utilities and global CSS variables for consistent visuals.
- iOS:
  - SwiftUI views consume design tokens and modifiers, ensuring uniformity across views.
- Mini Program:
  - Component styles rely on global variables for shared tokens and animations.

```mermaid
graph LR
PCFG["postcss.config.js"] --> TWCFG["tailwind.config.ts"]
TWCFG --> GCSS["styles.css"]
GCSS --> FCOMP["React Components"]
DTOK["DesignTokens.swift"] --> SVIEW["SwiftUI Views"]
GWX["app.wxss"] --> MCWX["Mini Program Components"]
```

**Diagram sources**
- [postcss.config.js:1-7](file://frontend/postcss.config.js#L1-L7)
- [tailwind.config.ts:1-43](file://frontend/tailwind.config.ts#L1-L43)
- [styles.css:1-54](file://frontend/src/styles.css#L1-L54)
- [DesignTokens.swift:1-553](file://ios/harmonix/harmonix/DesignTokens.swift#L1-L553)
- [app.wxss:1-160](file://miniprogram/app.wxss#L1-L160)

**Section sources**
- [postcss.config.js:1-7](file://frontend/postcss.config.js#L1-L7)
- [tailwind.config.ts:1-43](file://frontend/tailwind.config.ts#L1-L43)
- [styles.css:1-54](file://frontend/src/styles.css#L1-L54)
- [DesignTokens.swift:1-553](file://ios/harmonix/harmonix/DesignTokens.swift#L1-L553)
- [app.wxss:1-160](file://miniprogram/app.wxss#L1-L160)

## Performance Considerations
- Prefer Tailwind utilities for common patterns to reduce CSS bundle size and avoid duplication.
- Consolidate frequently used tokens into CSS variables to minimize repeated calculations.
- Use gradients and backdrop filters judiciously; test on low-power devices for smoothness.
- In iOS, leverage SwiftUI’s implicit animations and avoid heavy custom drawing in hot paths.
- In Mini Program, keep component styles scoped and avoid deep selectors to improve render performance.

## Troubleshooting Guide
- Tailwind utilities not applying:
  - Ensure content paths in the Tailwind config include all source files.
  - Verify PostCSS is configured and running during build.
- Dark mode inconsistencies:
  - Confirm dynamic color tokens are used in iOS and CSS variables are applied in web.
  - Test on device simulators and real devices for accurate appearance.
- Mini Program layout shifts:
  - Validate rpx conversions and ensure container widths are set appropriately.
  - Avoid fixed pixel sizes; prefer percentages or flex properties.

**Section sources**
- [tailwind.config.ts:4](file://frontend/tailwind.config.ts#L4)
- [postcss.config.js:1-7](file://frontend/postcss.config.js#L1-L7)
- [DesignTokens.swift:6-139](file://ios/harmonix/harmonix/DesignTokens.swift#L6-L139)
- [app.wxss:33-38](file://miniprogram/app.wxss#L33-L38)

## Conclusion
Harmonix employs a cohesive design system across web, iOS, and mini program frontends. The web uses Tailwind with global CSS variables for tokens, iOS defines strong design tokens and reusable SwiftUI styles, and the mini program centralizes variables and component styles. By adhering to these patterns and leveraging the provided tokens and components, teams can maintain visual consistency and scalability across platforms.