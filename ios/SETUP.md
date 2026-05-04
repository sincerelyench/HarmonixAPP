# iOS Quick Setup (Xcode)

## 1) Create project

1. Open Xcode -> New Project -> iOS App.
2. Product Name: `Harmonix`.
3. Interface: SwiftUI, Language: Swift.
4. Deployment Target: iOS 17.0+.

## 2) Add source files

Drag all files in `ios/Harmonix/` into your Xcode app target.

Required files:

- `HarmonixApp.swift`
- `AppStore.swift`
- `Config.swift`
- `Models.swift`
- `Services.swift`
- `IntroView.swift`
- `OnboardingView.swift`
- `OnboardingReviewView.swift`
- `CompanionChatView.swift`
- `TraitHelpers.swift`
- `VoiceControlPlaneClient.swift`
- `DoubaoEngineController.swift`
- `VoiceTurnAggregator.swift`
- `VoiceChatView.swift`

## 3) Install CocoaPods dependencies

In `ios/harmonix/` run:

```bash
pod install
```

Then open `harmonix.xcworkspace` (not `harmonix.xcodeproj`).

Dependencies:

- `SpeechEngineToB` (`0.0.14.6`)
- `SocketRocket` (`0.6.1`)

## 4) Info.plist

Add key:

- `NSMicrophoneUsageDescription`: `需要麦克风权限用于语音输入并转写文字`

## 5) Environment variable (scheme)

In Scheme -> Run -> Arguments -> Environment Variables, add:

- `HARMONIX_API_BASE_URL` = `https://api.harmonix.app/api/v1` (recommended for iOS real device)

Notes:

- iOS real device cannot use `127.0.0.1` / `localhost` to reach your Mac backend.
- If you need local backend debugging on device, use a reachable host/domain (LAN IP tunnel/reverse proxy + HTTPS/domain config).
- `http://127.0.0.1:8000/api/v1` is only for iOS Simulator (non-voice flows).
- `SpeechEngineToB 0.0.14.6` voice runtime currently requires real iPhone device build; simulator link is unsupported in this pod package.

## 6) Backend prerequisites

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
