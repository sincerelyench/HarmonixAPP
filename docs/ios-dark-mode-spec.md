# Spec: iOS Dark Mode Hardening

## Objective
Make the native iOS client render coherently in both light and dark mode. The app should no longer pin major surfaces to light colors when the system is dark, and high-traffic pages must keep readable Chinese typography and clear action hierarchy in both appearances.

## Commands
- Build: `xcodebuild -project ios/harmonix/harmonix.xcodeproj -scheme harmonix -destination 'platform=iOS Simulator,name=iPhone 17' build`
- Error scan: `xcodebuild -project ios/harmonix/harmonix.xcodeproj -scheme harmonix -destination 'platform=iOS Simulator,name=iPhone 17' build 2>&1 | grep -E "error:|warning:"`

## Project Structure
- `ios/harmonix/harmonix/DesignTokens.swift`: shared semantic colors and button/card styles
- `ios/harmonix/harmonix/HarmonixApp.swift`: global navigation and tab shell appearance
- `ios/harmonix/harmonix/UnifiedChatView.swift`: AI chat surface
- `ios/harmonix/harmonix/RelationshipChatView.swift`: heartbeat chat surface
- `ios/harmonix/harmonix/OnboardingView.swift`: onboarding chat surface
- `ios/harmonix/harmonix/VoiceChatView.swift`: live voice UI

## Code Style
- Prefer semantic colors from `HXColor` over raw `Color.white`, `Color.black`, or fixed RGB values for content surfaces.
- Keep decorative gradients/orbs only when they have a dark-mode counterpart.
- Keep changes surgical: theme migration first, layout changes only when needed for readability.

## Testing Strategy
- No dedicated UI snapshot tests exist in this target today.
- Verification for this task is:
  - Swift compile passes
  - no new Swift warnings/errors from touched files
  - manual dark/light inspection remains required on device/simulator

## Boundaries
- Always: use semantic theme tokens for content surfaces, text, borders, and controls
- Ask first: adding new dependencies, changing app navigation structure, forcing a single color scheme globally
- Never: revert unrelated user changes, fake dark mode by forcing `.preferredColorScheme(.light)`

## Success Criteria
- `HXColor` becomes dynamic across light/dark appearances
- NavBar and TabBar no longer stay light when system appearance is dark
- `UnifiedChatView`, `RelationshipChatView`, `OnboardingView`, and `VoiceChatView` stop relying on hardcoded light-only content colors for their primary UI surfaces
- Primary Chinese text remains readable in both light and dark mode

## Open Questions
- Whether the voice page should keep a luminous pastel identity in dark mode or move to a more subdued palette. Default for this task: preserve the identity, but deepen the base surfaces.
