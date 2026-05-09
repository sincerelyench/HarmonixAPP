# iOS Quick Setup (Xcode)

## 1) Open project

1. Open `ios/harmonix/harmonix.xcodeproj` in Xcode 15+.
2. Select your Team under **Signing & Capabilities**.
3. Confirm Deployment Target is **iOS 17.0+**.

> **No CocoaPods or Swift Package Manager dependencies.** All dependencies are Apple system frameworks — open the `.xcodeproj` directly and build.

### Signing setup

The project has no hardcoded team. Xcode will show a signing error on first open — fix it in one step:

1. Click the `harmonix` project in the navigator.
2. Select the **harmonix** target → **Signing & Capabilities**.
3. Under **Team**, choose your personal Apple ID or developer account.
4. If the Bundle Identifier `deepraise.harmonix` conflicts, change it to something unique, e.g. `com.yourname.harmonix`.
5. Repeat for the **harmonixTests** target if you plan to run tests.

## 2) Source files (already in project)

All source files are under `ios/harmonix/harmonix/` and already added to the Xcode target:

- `HarmonixApp.swift`
- `AppStore.swift`
- `Config.swift`
- `Models.swift`
- `Services.swift`
- `DesignTokens.swift`
- `IntroView.swift`
- `OnboardingView.swift`
- `OnboardingReviewView.swift`
- `UnifiedChatView.swift`
- `ChatHistoryView.swift`
- `RelationshipChatView.swift`
- `TraitHelpers.swift`
- `VoiceControlPlaneClient.swift`
- `VoiceChatView.swift`
- `VoiceModePolicy.swift`
- `VoiceOrbModePolicy.swift`
- `VoiceToneOption.swift`
- `VoiceTurnAggregator.swift`
- `RealtimeEngineController.swift`
- `RealtimeEngineEvent.swift`
- `RealtimeWireProtocol.swift`
- `RealtimeAudioPlayer.swift`
- `StreamingASRClient.swift`
- `StreamingAudioCapture.swift`
- `SAUCWireProtocol.swift`
- `GzipCodec.swift`
- `MainTabShellView.swift`
- `ContentView.swift`
- `DecisionView.swift`
- `MatchesView.swift`
- `ProfileView.swift`
- `VerifyView.swift`
- `VoiceOrbMaterial.metal`

**System frameworks used** (no installation needed):

| Framework | Purpose |
|---|---|
| `SwiftUI` | UI |
| `Foundation` | Networking, JSON |
| `AVFoundation` | Microphone / audio capture & playback |
| `Combine` | Reactive bindings |
| `Observation` | `@Observable` macro |
| `Security` | Keychain |
| `OSLog` | Logging |
| `PhotosUI` | Photo picker |
| `UniformTypeIdentifiers` | File type detection |
| `zlib` | Gzip compression (system library) |

## 3) Info.plist

Add key:

- `NSMicrophoneUsageDescription`: `需要麦克风权限用于语音输入并转写文字`

## 4) Environment variable (scheme)

In Scheme -> Run -> Arguments -> Environment Variables, add:

- `HARMONIX_API_BASE_URL` = `https://api.harmonix.app/api/v1` (recommended for iOS real device)

Notes:

- iOS real device cannot use `127.0.0.1` / `localhost` to reach your Mac backend.
- If you need local backend debugging on device, use a reachable host/domain (LAN IP, ngrok tunnel, or reverse proxy with HTTPS).
- `http://127.0.0.1:8000/api/v1` is only for iOS Simulator.
- Voice uses native `URLSessionWebSocketTask` — works on both Simulator and device as long as the backend WebSocket endpoint is reachable.

## 5) Backend prerequisites

Ensure backend is running and reachable:

- `POST /api/v1/auth/wx_login`
- `GET /api/v1/user/onboard-session`
- `POST /api/v1/user/onboard-chat`
- `POST /api/v1/user/onboard`
- `POST /api/v1/companion/chat`
- `GET /api/v1/companion/sessions`
- `GET /api/v1/companion/sessions/{session_id}`
- `POST /api/v1/ai/speech-to-text`
- `POST /api/v1/voice/session/bootstrap`
- `POST /api/v1/voice/turns`
- `POST /api/v1/voice/session/finalize`
- `GET /api/v1/voice/session/{session_id}`

Backend provider config must be set, otherwise bootstrap returns explicit `PROVIDER_NOT_CONFIGURED`.

For iOS voice input transcription (`POST /api/v1/ai/speech-to-text`), backend must also configure:

- `DOUBAO_SPEECH_API_KEY`
- `DOUBAO_SPEECH_RESOURCE_ID`

Missing either value returns `503 ASR_UNAVAILABLE`.

## 6) Smoke test flow

1. Launch app -> intro 4 steps.
2. Fill nickname -> consent confirm.
3. Onboarding chat receives streamed response.
4. Extract button appears after enough turns.
5. Review page allows add/edit/delete tags.
6. Enter companion chat, send message, open history.
7. Enter voice chat and verify:
   - no provider config -> explicit error state (no fake "正在聆听")
   - provider config ready -> can connect and reach listening state
