# AI Conversation Verification Matrix

## Purpose

Track what has been verified for the unified AI conversation convergence effort, and keep the remaining real-device gaps explicit.

This document implements the verification intent described in `docs/ai-conversation-convergence-task-list.md` Phase 7.

## Verification Scope

The architecture should only be considered converged when these user-visible paths are checked:

- text-first conversation continuity
- voice-first conversation continuity
- onboarding conversation continuing after onboarding
- listening-record mode writing canonical turns
- returning from voice to unified chat without losing canonical continuity

## Automated Verification

### Backend

Verified commands run in this repo:

```bash
PYTHONPATH=backend .venv/bin/pytest backend/tests/test_user_api.py backend/tests/test_companion_api.py backend/tests/test_companion_service.py backend/tests/test_onboard_chat_service.py backend/tests/test_conversation_service.py backend/tests/test_conversation_api.py backend/tests/test_voice_api.py
```

Status: passed previously during the convergence workstream.

What this covers:

- canonical conversation service behavior
- canonical conversation API behavior
- voice API mirror/finalize regression paths
- onboarding canonical restore/finalize behavior
- companion canonical-first read behavior

### iOS Build

Verified command run in this repo:

```bash
xcodebuild -workspace "ios/harmonix/harmonix.xcworkspace" -scheme "harmonix" -sdk iphonesimulator -configuration Debug build
```

Current result:

- Swift compilation for `UnifiedChatView.swift` and `VoiceChatView.swift` passes
- build still fails at simulator link stage because `SpeechEngineToB` ships iPhone device binaries, not simulator-compatible binaries

Known constraint:

- simulator link failure does not invalidate the iOS convergence changes themselves
- simulator build result does not replace real-device verification

## Manual Verification Matrix

| Scenario | Expected result | Status | Notes |
|---|---|---|---|
| Text-first conversation from `UnifiedChatView` | new companion session is created; session appears in canonical session list; turns remain visible in unified chat | Partial | text send path implemented; requires real-device/manual runtime confirmation |
| Resume existing companion session from session list | selecting a companion session loads canonical turns; new text continues same session | Partial | UI and session switching implemented; requires manual runtime confirmation |
| Open voice from selected companion session | `VoiceChatView` opens as live surface only; no history list shown; companion continuity preserved on return | Partial | page responsibilities implemented; requires manual voice flow confirmation |
| Voice-first conversation | committed voice turns land in canonical history and appear in `UnifiedChatView` after return | Not yet verified | backend mirror path exists; needs end-to-end real-device run |
| Onboarding -> Unified chat | onboarding history remains visible in unified chat; page no longer implies a separate product | Partial | navigation changed to `UnifiedChatView`; needs manual flow check |
| Onboarding history selected, then send new text | onboarding history stays view-only; sending starts a new companion session with explicit UI hint | Partial | semantic hint implemented; needs runtime confirmation |
| Listening-record mode turn continuity | listening-record turns write canonically and remain visible from unified chat history surface | Not yet verified | backend path exists; iOS manual check still pending |
| Error path in voice page | error states remain explicit; normal state remains visually quiet | Partial | UI implemented; needs real-device/provider error-path confirmation |

## What Is Verified vs. What Is Assumed

Verified now:

- backend canonical conversation APIs and services exist
- backend regression tests for canonical write/read adapters have passed
- iOS unified chat page exists and compiles
- iOS voice page no longer renders a second history timeline and compiles

Not yet verified manually:

- real-device voice-first continuity
- real-device onboarding -> unified chat -> voice -> back loop
- real-device listening-record continuity
- provider/runtime behavior under actual connection failure and interruption scenarios

## Required Remaining Checks

1. Run the iOS app on a real device using `harmonix.xcworkspace`.
2. Verify text-first continuity in `UnifiedChatView`.
3. Verify voice-first continuity from `UnifiedChatView` into `VoiceChatView` and back.
4. Verify onboarding history remains visible but new text starts a companion session.
5. Verify listening-record mode writes appear in canonical history.

## Completion Rule

This matrix can be considered complete only when every scenario above is either:

- marked verified by an actually executed check, or
- marked blocked with a concrete environmental reason.
