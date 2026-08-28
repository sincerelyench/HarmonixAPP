# Spec: Mini Program to iOS Native Migration (Phase 1)

## Objective
Migrate existing WeChat Mini Program core product capabilities to the native iOS app with iOS-native interaction patterns, while preserving backend contracts and core product semantics.

This phase delivers the shell and first relationship slice for the iOS information architecture:
- **Temporary 4-tab IA** (all clients): `专属AI | 合拍 | 心动 | 我的` — both middle tabs always visible (not rename-flip); 心动 empty-state OK when no heartbeat
- Service/model contracts for matches/decision/verify
- Post-onboarding route flow that lands into the main iOS app shell
- Initial native Matches + Decision views wired to existing backend contracts
- Initial Profile + Verify views wired for status read and file upload
- 心动 tab is chat-first relationship surface (`RelationshipChatView`)
- Heartbeat chat includes quick prompt chips, direct entry to relationship board, companion session continuity, and multi-session switcher

## Tech Stack
- iOS: SwiftUI + Observation (`@Observable`)
- Networking: existing `APIClient` in `ios/harmonix/harmonix/Services.swift`
- Backend: existing FastAPI endpoints under `/api/v1`

## Commands
- iOS build (simulator):
  - `xcodebuild -workspace "ios/harmonix/harmonix.xcworkspace" -scheme "harmonix" -sdk iphonesimulator -configuration Debug build`
- Backend tests:
  - `make backend-test`

## Project Structure
- `ios/harmonix/harmonix/HarmonixApp.swift`: root route gating
- `ios/harmonix/harmonix/AppStore.swift`: global app state and services
- `ios/harmonix/harmonix/Models.swift`: API DTOs
- `ios/harmonix/harmonix/Services.swift`: API service wrappers
- `ios/harmonix/harmonix/MainTabShellView.swift`: temporary 4-tab shell（专属AI | 合拍 | 心动 | 我的）
- `ios/harmonix/harmonix/OnboardingReviewView.swift`: onboarding review completion handoff
- `ios/harmonix/harmonix/MatchesView.swift`: candidate/received-interest relationship surface
- `ios/harmonix/harmonix/DecisionView.swift`: match decision and heartbeat action
- `ios/harmonix/harmonix/ProfileView.swift`: profile and verify summary surface
- `ios/harmonix/harmonix/VerifyView.swift`: document upload and status screen
- `ios/harmonix/harmonix/RelationshipChatView.swift`: heartbeat relationship chat surface
- `ios/harmonix/harmonix/DecisionView.swift`: provides direct entry to heartbeat chat when status is `heartbeat`

## Code Style
- Keep changes small and additive
- Reuse existing color tokens and interaction style already used in iOS views
- Keep API DTO naming aligned with existing `snake_case` coding keys

## Testing Strategy
- Compile verification for iOS target
- Manual route verification:
  - Intro -> Onboarding -> OnboardingReview -> MainTabShell
  - Always 4 tabs: `专属AI | 合拍 | 心动 | 我的`
  - `hasHeartbeat=false`: 心动 tab still visible with empty state
  - `hasHeartbeat=true` (or after both-side confirm): land on 心动 tab chat surface

## Boundaries
- Always:
  - Preserve deterministic matching state semantics
  - Keep `received-interests` and main match list as separate endpoints/data sources
  - Keep error messaging explicit in UI-facing state
- Ask first:
  - Any backend contract changes
  - Reverting temporary dual middle tabs back to rename-flip / 3-tab
- Never:
  - Add fake scoring or LLM-driven matching logic
  - Introduce hidden fallback that changes critical state transitions

## Success Criteria
- iOS TabBar always shows 4 items (`专属AI | 合拍 | 心动 | 我的`); `hasHeartbeat` drives empty-state / navigation, not tab visibility
- iOS app no longer gets stuck on OnboardingReview after restart
- iOS has typed service/model contracts for match/decision/verify endpoints
- Existing onboarding flow still works and can enter main app shell
- Relationship tab shows candidates + received-interests as separate data sources
- Profile tab can read verify status and upload verification documents
- 心动 tab uses chat-first experience (empty state when no active heartbeat)

## Recent Decisions
- Heartbeat chat hides non-latest sessions by default and provides on-demand history session switching.
- Decision page now auto-navigates to heartbeat chat after successful heartbeat transition.
- Heartbeat chat supports manually starting a new companion session for the selected match.
