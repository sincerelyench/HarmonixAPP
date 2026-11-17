# Harmonix iOS Bootstrap

This directory contains the first SwiftUI implementation slice for Harmonix iOS migration:

- Intro (4-step + consent + profile patch)
- Onboarding chat (SSE streaming + nudge chips + extract)
- Onboarding review (4 panels + local tag add/edit/delete)
- Companion chat (SSE streaming + history sessions)
- Voice input transcription (`/ai/speech-to-text`) for onboarding/companion draft
- Voice control-plane realtime flow (`/api/v1/voice/*`) for provider direct-connect bootstrap/turn/finalize

Source is now split by feature view files for easier maintenance.

For a concise Xcode integration checklist, see `ios/SETUP.md`.

## How to run

1. Open `ios/harmonix/harmonix.xcodeproj` (or `harmonix.xcworkspace`) in Xcode 15+.
2. Set deployment target to iOS 17.0+.
3. Select your team and bundle identifier under **Signing & Capabilities**.
4. Add `NSMicrophoneUsageDescription` in `Info.plist` if not already present.
5. For iOS real device, the default API is `http://8.216.53.29/ha/api/v1` (`Info.plist` allows this HTTP host). Localhost works only in Simulator.
6. Voice mode uses native `URLSessionWebSocketTask` and `AVFoundation` — no third-party pods or packages required.

> **No CocoaPods or Swift Package Manager dependencies.** The project is pure native Swift using only Apple system frameworks.

Default API base URL (in `Config.swift`):

- Device + Simulator fallback: `http://8.216.53.29/ha/api/v1`（`Info.plist` 已允许 HTTP；`yqchen.blog` 与真机上的 localhost 会改写成这个地址）
- Web：`http://8.216.53.29/ha/`（浏览器录音在纯 HTTP IP 上会被拦；HTTPS 域名另配）

You can override it with an environment variable in the Xcode scheme:

- Name: `HARMONIX_API_BASE_URL`
- Value (device): `http://8.216.53.29/ha/api/v1`
- Value (local backend / Simulator): `http://127.0.0.1:8000/ha/api/v1`

Provider direct-connect prerequisites:

- backend `DOUBAO_REALTIME_WS_URL`
- backend `DOUBAO_REALTIME_WS_URI`
- backend `DOUBAO_REALTIME_APP_ID`
- backend `DOUBAO_REALTIME_APP_KEY`
- backend `DOUBAO_REALTIME_ACCESS_TOKEN`
- backend `DOUBAO_REALTIME_RESOURCE_ID`

If any required provider field is missing, bootstrap should return `PROVIDER_NOT_CONFIGURED` and iOS enters explicit error state.

### Voice connect troubleshooting (「连接异常」)

Onboarding voice / AI Tab「通话」error UI (`中断` + `连接异常` + `连接异常，请重试`) means the Doubao realtime handshake failed after control-plane bootstrap.

Expected iOS handshake:

1. `POST /voice/session/open` + `POST /voice/session/bootstrap`
2. WebSocket to `ws_url + ws_uri` with Doubao auth headers
3. StartConnection (event-only frame) → wait `ConnectionStarted`
4. StartSession (prefer `start_engine_payload`) → wait `SessionStarted`

「重新连接」must tear down the previous socket and open a fresh session; if it still fails, check backend Doubao realtime env (`DOUBAO_REALTIME_*`) and device network reachability to `openspeech.bytedance.com`.

## Real Device Quick Start (ngrok)

If your backend domain is not ready yet, use ngrok for real-device testing.

1. Start backend locally on port `8000`.
2. In a new terminal, run:

```bash
ngrok http 8000
```

3. Copy the HTTPS URL from ngrok, for example `https://xxxx.ngrok-free.app`.
4. Verify on iPhone Safari:

```text
https://xxxx.ngrok-free.app/docs
```

5. In Xcode set Scheme env var:
   - `Product -> Scheme -> Edit Scheme... -> Run -> Arguments -> Environment Variables`
   - Add `HARMONIX_API_BASE_URL=https://xxxx.ngrok-free.app/api/v1`
6. Clean Build Folder and run on real iPhone (not simulator).

### Update `HARMONIX_API_BASE_URL` in Xcode

If the ngrok URL changes, update env var in Xcode:

1. Open `ios/harmonix/harmonix.xcworkspace`.
2. Click `Product -> Scheme -> Edit Scheme...`.
3. Select `Run` on the left, then `Arguments` tab.
4. In `Environment Variables`:
   - add `HARMONIX_API_BASE_URL` if missing, or edit existing value
   - set it to `https://<your-ngrok-domain>/api/v1`
5. Make sure the variable row is enabled (checked).
6. `Product -> Clean Build Folder`, then run again on real device.

Notes:

- ngrok URL may change after restart; update `HARMONIX_API_BASE_URL` accordingly.
- Voice uses native `URLSessionWebSocketTask`; real-device WebSocket to backend works on both device and Simulator as long as the backend is reachable.

## Where to Configure Doubao ENV

Doubao provider env is configured on backend, not in Xcode.

File location:

- Repo root: `.env`
- Template: `.env.example`

Setup steps:

1. From repo root, create local env file:

```bash
cp .env.example .env
```

2. Fill these keys in `.env`:

```bash
DOUBAO_SPEECH_API_KEY=<your-doubao-speech-api-key>
DOUBAO_SPEECH_RESOURCE_ID=<your-doubao-speech-resource-id>

DOUBAO_REALTIME_APP_ID=<your-doubao-app-id>
DOUBAO_REALTIME_APP_KEY=<your-doubao-app-key>
DOUBAO_REALTIME_ACCESS_TOKEN=<your-doubao-access-token>
DOUBAO_REALTIME_RESOURCE_ID=volc.speech.dialog
```

If `DOUBAO_SPEECH_API_KEY` or `DOUBAO_SPEECH_RESOURCE_ID` is missing,
`POST /api/v1/ai/speech-to-text` returns `503 ASR_UNAVAILABLE`.

Optional endpoint overrides (official defaults already in `.env.example`):

```bash
DOUBAO_REALTIME_WS_URL=wss://openspeech.bytedance.com
DOUBAO_REALTIME_WS_URI=/api/v3/realtime/dialogue
```

3. Restart backend after editing `.env`.
