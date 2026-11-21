# iOS Current Completion Status

## Objective

把当前 iOS 客户端与后端真实契约闭环，避免用占位或假数据掩盖核心能力缺口。

## Commands

- Build: `xcodebuild build -project "ios/harmonix/harmonix.xcodeproj" -scheme "harmonix" -destination "platform=iOS Simulator,name=iPhone 17,OS=26.5"`
- Full iOS tests: `xcodebuild test -project "ios/harmonix/harmonix.xcodeproj" -scheme "harmonixTests" -destination "platform=iOS Simulator,name=iPhone 17,OS=26.5"`

## Implemented iOS Scope

- Intro flow:
  - privacy / consent copy upgraded
  - local intro completion sync kept
- Onboarding flow:
  - voice-first entry
  - fake fallback assistant message removed
  - onboarding voice screen restyled as AI listening mode
  - listening modes hide composer mic; 「我说完了」 triggers EndASR and keeps AI coaching until user closes
- Onboarding review:
   - upgraded from flat tag wall to 4 structured review panels
   - saves structured relationship profile through `PATCH /api/v1/user/relationship-profile`
- AI tab:
   - unified chat positioned as canonical long-term AI conversation surface
   - modes: 完善档案 / 陪伴 / 理想对象 always; 提升计划 (`AITabMode` + `PlanOfferStore`) only after the user names a personal shortcoming in archive, companion, ideal-partner, or onboarding chat, or a rejection reason names a practiceable habit. Plan page 吸引力和关系提升计划；ideal page title by gender: 虚拟理想女友/男友/对象. Draft sends `user_focus`.
   - default mode follows archive completeness (`onboarding_stage` complete stages → 陪伴, else 完善档案)
   - 完善档案 uses onboard text/voice steering (6 facets)；AI Tab「完善档案」只显示进度条和已覆盖切面计数，不列出切面名称，也不介绍三支柱；陪伴 uses companion; 提升计划 embeds `ImprovementPlanView`（含任务进度）；理想对象 embeds `IdealGirlfriendView`（文案随 `currentUserGender`）
   - AI Tab composer: no header「通话」overlay; 输入 + 麦 + 发送; no 陪聊/倾听 switch; SAUC streaming partials into user bubble (file ASR fallback); a finished voice take replies immediately on the same page (Doubao realtime remains for Onboarding「进入语音」)
   - sent bubbles + send action restyled with brand gradient + depth
- Matches / Decision:
   - candidate explanation and ranking expression strengthened
   - mutual banner and heartbeat entry copy aligned
   - matching preferences editor calls `GET/PATCH /api/v1/match/preferences`
   - feedback reasons now load from server `GET /api/v1/match/feedback-tags`
     (built-in list kept only as offline fallback)
   - candidate / received / empty states moved to elevated cards + on-brand empty states
- Profile / Verify:
   - reframed as long-term relationship archive + trust management
   - profile reads structured relationship archive from `GET /api/v1/user/relationship-profile`
   - visual overhaul: hero header with avatar, elevated cards, refined typography/spacing
   - avatar upload via `POST /api/v1/user/avatar` (MinIO storage, image-type + 5MB guard)
   - editable basic info (nickname/age/gender/city/occupation) via `PATCH /api/v1/user/me`
     (now also carries `occupation`; response exposes `occupation`/`avatar_url`/`verification_status`)
   - editable 4 relationship blocks via `PATCH /api/v1/user/relationship-profile`
   - `结构化板块` count is now computed from filled blocks (was hardcoded `4`)

## Design System

- `DesignTokens.swift` extended with: brand gradient (`accentGradient`), hero wash
  (`heroGradient`), ambient shadow token, elevated card modifier (`hxElevatedCard`),
  typography helpers, and reusable components `HXAvatar` / `HXEmptyState` /
  `HXMetricTile` / `HXChip` / `HXSectionHeader`.
- Cross-screen consistency pass applied the shared visual language to:
   - `VerifyView` (hero header, elevated doc cards, glass stat pills)
   - `ChatHistoryView` (on-brand `HXEmptyState`)
   - `DecisionView` (elevated header / score / reason / rule-check cards)
   - `MainTabShellView` (brand accent tint on the tab bar)


## Current Heartbeat Truth

- Product target remains: `心动页 = 用户与匹配对象的真实双边聊天，AI 只做辅助`
- Backend exposes real bilateral heartbeat chat endpoints:
   - `GET /api/v1/heartbeat/matches`
   - `GET /api/v1/heartbeat/{match_id}/messages`
   - `POST /api/v1/heartbeat/{match_id}/messages`
   - `POST /api/v1/heartbeat/{match_id}/ai-suggestions`
- Current iOS `RelationshipChatView` uses real user-user messages for the main thread.
- AI remains a sidecar only: it can draft suggestion text, but it never auto-sends and never impersonates the matched user.

## Remaining Non-Blocking Follow-Ups

- Richer read-state / delivery-state semantics for heartbeat messages.
- Matching engine consumption of stored preferences, if product decides to make preferences affect deterministic recall/scoring.
- More polished preferences UX beyond the current compact sheet.

## Boundaries

- Always:
   - keep deterministic matching and state transitions untouched
   - keep UI copy honest about backend capability
   - update docs when user-visible behavior changes
   - keep heartbeat AI suggestions visibly separate from real bilateral messages
- Ask first:
  - changing product definition of heartbeat
  - adding mock bilateral chat behavior
- Never:
  - present AI-generated assistant replies as if they are the real matched user
  - add fake critical-path fallbacks for onboarding or heartbeat state

## Success Criteria

- iOS builds successfully
- iOS only exposes capabilities that current backend truly supports
- full iOS tests pass
- remaining incomplete work is documented as follow-up scope rather than hidden behind fake UX

## Latest Verification

- Backend: `PYTHONPATH=backend .venv/bin/pytest backend/tests` -> `2661 passed`
- iOS build: `xcodebuild build -project "ios/harmonix/harmonix.xcodeproj" -scheme "harmonix" -destination "platform=iOS Simulator,name=iPhone 17,OS=26.5"` -> succeeded
- iOS tests: `xcodebuild test -project "ios/harmonix/harmonix.xcodeproj" -scheme "harmonixTests" -destination "platform=iOS Simulator,name=iPhone 17,OS=26.5"` -> `42 tests, 0 failures`
