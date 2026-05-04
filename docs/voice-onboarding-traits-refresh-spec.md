# Spec: Voice Onboarding + Trait Refresh Candidates

## Objective

Enable Doubao realtime voice as a first-class onboarding channel while preserving Harmonix product boundaries:

- voice is an input/output channel, not a separate product flow
- onboarding guidance remains deterministic + backend-orchestrated
- non-onboarding chats can propose trait refresh candidates, but do not directly overwrite formal traits

## Tech Stack

- Backend: FastAPI async (`backend/app`)
- iOS: SwiftUI (`ios/harmonix/harmonix`)
- Voice control plane: `/api/v1/voice/*`
- Onboarding orchestration: `onboard_chat_service`

## Commands

- Run voice/provider backend tests:
  - `PYTHONPATH=backend .venv/bin/pytest backend/tests/test_voice_api.py backend/tests/test_provider_session_broker.py`
- Run all backend tests:
  - `make backend-test`

## Project Structure

- `backend/app/api/voice.py`: voice bootstrap/turn/finalize API
- `backend/app/services/onboard_chat_service.py`: onboarding topic coverage + steering
- `backend/app/services/provider_session_broker.py`: Doubao realtime bootstrap payload
- `ios/harmonix/harmonix/VoiceChatView.swift`: voice UI runtime mode
- `ios/harmonix/harmonix/OnboardingView.swift`: onboarding entry and progression

## Code Style

- Keep route handlers thin; mode-specific behavior delegated to services.
- Additive API changes only (optional fields on responses).
- Preserve explicit error codes for user-facing failures.

## Testing Strategy

- Unit/API tests for backend routing and branching behavior:
  - onboarding bootstrap includes conversation context
  - onboarding text-turn uses onboarding chat path (not companion path)
  - provider bootstrap payload changes by mode
- iOS behavior verified manually in simulator/device for mode entry and copy.

## Boundaries

- Always:
  - keep matching/scoring/state transitions deterministic
  - keep canonical history direction toward `ai_sessions` + `ai_turns`
- Ask first:
  - changing user-visible onboarding extraction criteria
  - changing provider request contract beyond additive fields
- Never:
  - use LLM to make scoring/ranking/state-transition decisions
  - directly overwrite user traits from non-onboarding chats without candidate gating

## Success Criteria

- `voice mode=onboarding` is accepted by backend + iOS models.
- Onboarding bootstrap returns reusable conversation context (opening + progress snapshot).
- Voice text-turn in onboarding mode routes through onboarding orchestrator.
- Onboarding extraction gate is aligned at `covered_topics >= 4 OR message_count >= 8`.
- Topic taxonomy aligns with backend canonical onboarding topics in iOS onboarding chips.
- Internal trait refresh candidate lifecycle supports list/confirm/reject/apply while keeping user-facing entry hidden.

## Open Questions

- Final Doubao realtime voice-id field mapping (if provider requires explicit speaker id beyond audio config).
- Internal validation UI location for hidden trait refresh candidate review.
