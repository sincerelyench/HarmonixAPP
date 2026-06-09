# Backend + iOS Completion Spec

## Objective

Complete the missing backend contracts required for the native iOS app to move from UI-only placeholders to real product flows:

- Structured onboarding archive: self profile, ideal partner profile, relationship priorities, growth plan.
- Matching preferences: persisted user-editable matching constraints and priorities.
- Heartbeat real bilateral chat: messages between matched users after `status = heartbeat`.
- Heartbeat AI sidecar: optional LLM-generated suggestions only; never scoring, ranking, or state transitions.

## Commands

- Backend tests: `PYTHONPATH=backend .venv/bin/pytest backend/tests`
- iOS build: `xcodebuild build -project "ios/harmonix/harmonix.xcodeproj" -scheme "harmonix" -destination "platform=iOS Simulator,name=iPhone 17,OS=26.5"`
- iOS tests: `xcodebuild test -project "ios/harmonix/harmonix.xcodeproj" -scheme "harmonixTests" -destination "platform=iOS Simulator,name=iPhone 17,OS=26.5"`

## API Contracts

### Structured Relationship Profile

- `GET /api/v1/user/relationship-profile`
  - Returns the current user's structured profile derived from traits and user edits.
- `PATCH /api/v1/user/relationship-profile`
  - Persists user-edited structured fields.
  - Does not change scoring directly.

### Matching Preferences

- `GET /api/v1/match/preferences`
  - Returns persisted current-user matching preferences.
- `PATCH /api/v1/match/preferences`
  - Persists editable constraints such as age range, location preference, and priority tags.
  - Matching engine may later consume these deterministically; this work only stores and returns them.

### Heartbeat Chat

- `GET /api/v1/heartbeat/matches`
  - Lists current user's heartbeat matches.
- `GET /api/v1/heartbeat/{match_id}/messages`
  - Lists bilateral messages for an authorized heartbeat match.
- `POST /api/v1/heartbeat/{match_id}/messages`
  - Sends one user-authored message.
  - Rejects if match is not `heartbeat` or current user is not in the match.
- `POST /api/v1/heartbeat/{match_id}/ai-suggestions`
  - Returns suggested reply/opening text.
  - LLM boundary: suggestion only. User chooses whether to send.

## Data Model

- Add `user_relationship_profiles` for structured archive.
- Add `match_preferences` for persisted user constraints.
- Add `heartbeat_messages` for bilateral chat messages.
- Keep existing `ai_sessions` / `ai_turns` for AI conversations; do not store bilateral user-user messages there.

## Boundaries

- Always:
  - authorize every heartbeat message by current user and match membership
  - require `matches.status = heartbeat` before bilateral chat
  - keep deterministic scoring and state transitions untouched
  - return explicit UI-friendly errors
- Never:
  - use LLM for ranking, scoring, or heartbeat transition decisions
  - fake bilateral chat with AI responses
  - log raw private message content

## Success Criteria

- Backend has typed schemas, routes, services, and tests for the new contracts.
- iOS reads/writes structured profile and preferences through backend APIs.
- iOS Heartbeat tab uses real heartbeat message APIs for user-user messages.
- AI suggestions remain opt-in sidecar suggestions, not sent automatically.
- Backend tests pass, iOS builds successfully.

## Current Implementation Status

- Backend contracts implemented and covered by API/service tests.
- iOS `OnboardingReviewView` writes structured relationship profile.
- iOS `ProfileView` reads structured relationship profile.
- iOS `MatchesView` exposes a compact matching preferences editor backed by `GET/PATCH /api/v1/match/preferences`.
- iOS `RelationshipChatView` uses real heartbeat messages and keeps AI suggestions as draft-only sidecar text.

## Latest Verification

- Backend: `PYTHONPATH=backend .venv/bin/pytest backend/tests` -> `2646 passed`
- iOS build: `xcodebuild build -project "ios/harmonix/harmonix.xcodeproj" -scheme "harmonix" -destination "platform=iOS Simulator,name=iPhone 17,OS=26.5"` -> succeeded
- iOS tests: `xcodebuild test -project "ios/harmonix/harmonix.xcodeproj" -scheme "harmonixTests" -destination "platform=iOS Simulator,name=iPhone 17,OS=26.5"` -> `35 tests, 0 failures`
