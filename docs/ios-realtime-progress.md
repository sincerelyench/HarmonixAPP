# iOS Realtime Migration Progress

## What Was Completed

### 1) iOS app scaffold and core flow

- Created a new `ios/` workspace with SwiftUI source files and setup docs.
- Implemented Intro flow (4 steps + consent + profile patch):
  - `ios/Harmonix/IntroView.swift`
- Implemented Onboarding chat flow:
  - session load (`GET /user/onboard-session`)
  - SSE chat stream (`POST /user/onboard-chat`)
  - extract trigger (`POST /user/onboard`)
  - nudge chips + voice transcription draft fill
  - recording-state waveform card driven by microphone metering
  - bottom composer height reservation to keep chat content clear of the input/status stack
  - `ios/Harmonix/OnboardingView.swift`
- Implemented Onboarding Review flow (4 panels + local add/edit/delete tags):
  - `ios/Harmonix/OnboardingReviewView.swift`
- Implemented Companion chat flow:
  - SSE stream + history list + session open + new chat
  - `ios/Harmonix/CompanionChatView.swift`

### 2) iOS networking and services

- Added typed models for auth/user/onboarding/companion/stream/realtime events:
  - `ios/Harmonix/Models.swift`
- Added API client with auth header, JSON requests, SSE parser, multipart upload:
  - `ios/Harmonix/Services.swift`
- Added auth/keychain/app-state wiring:
  - `ios/Harmonix/AppStore.swift`
  - `ios/Harmonix/HarmonixApp.swift`
- Added speech recording service:
  - record/stop/cancel
  - transcribe via `/ai/speech-to-text`
  - average power meter helper for VAD-like behavior

### 3) Backend voice control plane (new)

- Added canonical control-plane endpoints:
  - `POST /api/v1/voice/session/bootstrap`
  - `POST /api/v1/voice/turns`
  - `POST /api/v1/voice/session/finalize`
  - `GET /api/v1/voice/session/{session_id}`
- Added provider session broker config knobs:
  - `realtime_provider_ws_url`
  - `realtime_provider_ws_uri`
  - `doubao_app_id`
  - `doubao_app_key`
  - `doubao_access_token`
  - `doubao_resource_id`
  - file: `backend/app/config.py`

### 4) Provider direct-connect auth contract

- Bootstrap now returns provider-session metadata required by iOS direct connect:
  - `ws_url`, `ws_uri`
  - `app_id`, `app_key`, `access_token`, `resource_id`
- Missing required provider fields now triggers explicit `503 PROVIDER_NOT_CONFIGURED`.
- iOS side error rule: bootstrap failure must block listening state (no fake "正在聆听").

### 5) iOS voice screen (`/api/v1/voice/*` control plane)

- Added voice control-plane client:
  - `ios/harmonix/harmonix/VoiceControlPlaneClient.swift`
- Added provider engine controller abstraction:
  - `ios/harmonix/harmonix/DoubaoEngineController.swift`
- Added committed-turn aggregator:
  - `ios/harmonix/harmonix/VoiceTurnAggregator.swift`
- Refactored voice screen to control-plane-first lifecycle:
  - `ios/harmonix/harmonix/VoiceChatView.swift`
  - flow: mic permission -> bootstrap -> provider connect -> commit turn -> finalize
  - explicit error UI for `PROVIDER_NOT_CONFIGURED` and provider connect failures
  - removed dependency on backend `/realtime/ws` in voice screen path
  - removed iOS legacy websocket transport client (`RealtimeVoiceService.swift`)
  - reduced page scope so it no longer renders a history timeline or summary card
  - live UI now keeps only current realtime subtitles plus the most recent committed turn as fallback context

### 5.1) Unified iOS chat surface

- Added a unified history page:
  - `ios/harmonix/harmonix/UnifiedChatView.swift`
- Current responsibilities:
  - loads canonical conversation sessions from `/api/v1/conversation/sessions`
  - shows one primary history surface for onboarding/companion/listening-record sessions
  - supports session list expansion, session switching, and starting a new companion conversation
  - continues sending text through existing companion SSE flow, then refreshes canonical session detail
  - links into `VoiceChatView` for realtime voice, keeping history responsibility in the unified chat page

### 6) Tests and docs

- Updated voice API tests:
  - `backend/tests/test_voice_api.py`
  - bootstrap contract now asserts provider auth payload fields
- Updated system context doc with unified voice control-plane details:
  - `docs/system-context-l2.md`
- Added iOS setup/readme docs:
  - `ios/SETUP.md`
  - `ios/README.md`
- Added auth research decision record:
  - `docs/doubao-voice-auth-research.md`

## TODO

### High Priority

1. Run full backend tests in project venv.
2. Verify iOS runtime on real device via `harmonix.xcworkspace`.
3. Resolve `main actor-isolated conformance` warning in `DoubaoEngineController.swift` before Swift 6 strict mode.

### Voice Control Plane Improvements

1. Complete provider event mapping with official SDK event enums and payload contracts.
2. Add stronger telemetry/logging for provider connect failures and turn commit latency.
3. Add reconnect UX and explicit session resume control.

### Build Constraints (Current)

1. CocoaPods install is now complete (`SocketRocket 0.6.1`, `SpeechEngineToB 0.0.14.6`).
2. `SpeechEngineToB` currently links only with iPhone device binaries in this pod version; Simulator builds fail during link.
3. Device build links successfully through compile/link stages; local CI sandbox still fails at `[CP] Embed Pods Frameworks` rsync step.

### Product Integration

1. Improve unified chat session UX with clearer ordering/labels and real-device validation.
2. Decide and implement persistence strategy linking voice `session_id` with companion chat sessions.
3. Define whether voice flow should pass `match_id` context and how that maps to memory injection rules.
4. Align iOS navigation shell with final app IA (current implementation is functional slice-first).

### Hardening

1. Add websocket auth/abuse limits beyond current per-turn interval (IP/user/session quotas).
2. Add structured error mapping in iOS UI for voice control-plane-specific codes.
3. Add contract tests for resume with Redis TTL expiration paths.
