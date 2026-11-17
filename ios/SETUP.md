# iOS Quick Setup (Xcode)

## 1) Open project

1. Open `ios/harmonix/harmonix.xcodeproj` in Xcode 15+.
2. Select your Team under **Signing & Capabilities**.
3. Confirm Deployment Target is **iOS 17.0+**.

> **No CocoaPods or Swift Package Manager dependencies.** All dependencies are Apple system frameworks — open the `.xcodeproj` directly and build.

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
- `IMESafeChatTextField.swift`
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

- `HARMONIX_API_BASE_URL` = `http://8.216.53.29/ha/api/v1` (default in `Config.swift`; `yqchen.blog` is rewritten to this)

Notes:

- iOS real device cannot use `127.0.0.1` / `localhost` to reach your Mac backend.
- Web browser recording needs HTTPS; open `https://yqchen.blog/ha/` (HTTP IP 会提示不支持录音).
- Local backend on Simulator: `http://127.0.0.1:8000/ha/api/v1`.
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

## 6) Simulator Chinese keyboard (chat input)

If Chinese cannot be typed in Simulator chat composers:

1. In the **Simulator** app: **Settings → General → Keyboard → Keyboards → Add New Keyboard… → Chinese (Pinyin - Simplified)** (or your preferred layout).
2. For soft-keyboard Pinyin: Simulator menu **I/O → Keyboard → uncheck “Connect Hardware Keyboard”** (⌘K toggles this). With hardware keyboard connected, IME candidate UI is easy to miss / hard to use.
3. Switch keyboard with the globe key on the soft keyboard.
4. App-side: chat composers use `IMESafeChatTextField` — Return only sends when IME composition is finished; use the send button anytime. Do not use SwiftUI `TextField.onSubmit` for chat send (it steals Return during Pinyin).

## 7) Smoke test flow

1. Launch app -> intro 4 steps.
2. Fill nickname -> consent confirm.
3. Onboarding chat receives streamed response.
4. Extract button appears after enough turns.
5. Review page allows add/edit/delete tags.
6. Enter companion chat, send message, open history.
7. Enter voice chat and verify:
   - no provider config -> explicit error state (no fake "正在聆听")
   - provider config ready -> can connect and reach listening state
