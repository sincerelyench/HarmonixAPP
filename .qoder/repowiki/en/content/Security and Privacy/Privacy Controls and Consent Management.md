# Privacy Controls and Consent Management

<cite>
**Referenced Files in This Document**
- [ConsentModal.tsx](file://frontend/src/components/ConsentModal.tsx)
- [Intro.tsx](file://frontend/src/pages/Intro.tsx)
- [constants.ts](file://miniprogram/utils/constants.ts)
- [verification.py](file://backend/app/api/verification.py)
- [verification_service.py](file://backend/app/services/verification_service.py)
- [verification.py (model)](file://backend/app/models/verification.py)
- [verification.py (schema)](file://backend/app/schemas/verification.py)
- [verification.ts](file://frontend/src/api/verification.ts)
- [spec-voice-assistant-identity-tightening.md](file://docs/spec-voice-assistant-identity-tightening.md)
- [doubao-voice-auth-research.md](file://docs/doubao-voice-auth-research.md)
- [MatchesView.swift](file://ios/harmonix/harmonix/MatchesView.swift)
- [IntroView.swift](file://ios/harmonix/harmonix/IntroView.swift)
- [AppStore.swift](file://ios/harmonix/harmonix/AppStore.swift)
- [VoiceChatView.swift](file://ios/harmonix/harmonix/VoiceChatView.swift)
- [test_match_card_profile.py](file://backend/tests/test_match_card_profile.py)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Dependency Analysis](#dependency-analysis)
7. [Performance Considerations](#performance-considerations)
8. [Troubleshooting Guide](#troubleshooting-guide)
9. [Conclusion](#conclusion)
10. [Appendices](#appendices)

## Introduction
This document describes the privacy controls and consent management mechanisms in Harmonix. It covers user consent tiers, privacy policy implementation, data collection transparency, voice assistant identity tightening, opt-out procedures, preference management, verification and identity confirmation workflows, and compliance with privacy regulations. It also outlines consent withdrawal and data portability considerations derived from the codebase and supporting documentation.

## Project Structure
Harmonix implements privacy controls across three primary platforms:
- Frontend (React): Consent modal, onboarding, preferences, and verification UI.
- Backend (Python): Verification APIs, services, and models.
- iOS: Onboarding, preferences, voice assistant behavior, and privacy messaging.
- Mini Program: Intro gating and storage keys for consent persistence.

```mermaid
graph TB
subgraph "Frontend (React)"
CM["ConsentModal.tsx"]
Intro["Intro.tsx"]
FAPIV["verification.ts"]
end
subgraph "Backend (Python)"
APIV["verification.py"]
SvcV["verification_service.py"]
ModelV["verification.py (model)"]
SchemaV["verification.py (schema)"]
end
subgraph "iOS"
IV["IntroView.swift"]
MV["MatchesView.swift"]
AS["AppStore.swift"]
VC["VoiceChatView.swift"]
end
subgraph "Mini Program"
CTS["constants.ts"]
end
CM --> FAPIV
Intro --> CM
FAPIV --> APIV
APIV --> SvcV
SvcV --> ModelV
MV --> AS
IV --> AS
VC --> AS
Intro -.-> CTS
```

**Diagram sources**
- [ConsentModal.tsx:1-46](file://frontend/src/components/ConsentModal.tsx#L1-L46)
- [Intro.tsx:1-8](file://frontend/src/pages/Intro.tsx#L1-L8)
- [verification.ts](file://frontend/src/api/verification.ts)
- [verification.py:64-106](file://backend/app/api/verification.py#L64-L106)
- [verification_service.py](file://backend/app/services/verification_service.py)
- [verification.py (model)](file://backend/app/models/verification.py)
- [verification.py (schema)](file://backend/app/schemas/verification.py)
- [IntroView.swift:210-241](file://ios/harmonix/harmonix/IntroView.swift#L210-L241)
- [MatchesView.swift:621-637](file://ios/harmonix/harmonix/MatchesView.swift#L621-L637)
- [AppStore.swift:178-208](file://ios/harmonix/harmonix/AppStore.swift#L178-L208)
- [VoiceChatView.swift:2746-2773](file://ios/harmonix/harmonix/VoiceChatView.swift#L2746-L2773)
- [constants.ts:1-7](file://miniprogram/utils/constants.ts#L1-L7)

**Section sources**
- [ConsentModal.tsx:1-46](file://frontend/src/components/ConsentModal.tsx#L1-L46)
- [Intro.tsx:1-8](file://frontend/src/pages/Intro.tsx#L1-L8)
- [verification.py:64-106](file://backend/app/api/verification.py#L64-L106)
- [verification_service.py](file://backend/app/services/verification_service.py)
- [verification.py (model)](file://backend/app/models/verification.py)
- [verification.py (schema)](file://backend/app/schemas/verification.py)
- [IntroView.swift:210-241](file://ios/harmonix/harmonix/IntroView.swift#L210-L241)
- [MatchesView.swift:621-637](file://ios/harmonix/harmonix/MatchesView.swift#L621-L637)
- [AppStore.swift:178-208](file://ios/harmonix/harmonix/AppStore.swift#L178-L208)
- [VoiceChatView.swift:2746-2773](file://ios/harmonix/harmonix/VoiceChatView.swift#L2746-L2773)
- [constants.ts:1-7](file://miniprogram/utils/constants.ts#L1-L7)

## Core Components
- Consent tiers and UI:
  - Frontend consent modal defines three tiers: text archive (always required), photos (optional), and AI-generated avatar (optional).
  - The modal emits user choices to advance onboarding and gate further features.
- Verification and identity confirmation:
  - Backend verification endpoints expose status retrieval for a user or the current user.
  - Services encapsulate verification workflows; models and schemas define persisted state and responses.
- Preferences and risk transparency:
  - Users can manage match preferences (age range, locations, dealbreakers, priority tags).
  - Risk flags and distance labels surface potential risks and visibility conditions, including unverified status.
- Voice assistant identity tightening:
  - Research documents propose moving credential distribution to backend bootstrap and using token-based auth to reduce exposure.
- Privacy messaging and opt-out indicators:
  - iOS onboarding explicitly communicates data use, deletion rights, and non-disclosure of photos/avatars until enabled.
  - Mini Program constants track intro completion and consent persistence across sessions.

**Section sources**
- [ConsentModal.tsx:10-38](file://frontend/src/components/ConsentModal.tsx#L10-L38)
- [verification.py:73-106](file://backend/app/api/verification.py#L73-L106)
- [verification_service.py](file://backend/app/services/verification_service.py)
- [verification.py (model)](file://backend/app/models/verification.py)
- [verification.py (schema)](file://backend/app/schemas/verification.py)
- [MatchesView.swift:182-199](file://ios/harmonix/harmonix/MatchesView.swift#L182-L199)
- [test_match_card_profile.py:64-88](file://backend/tests/test_match_card_profile.py#L64-L88)
- [doubao-voice-auth-research.md:189-231](file://docs/doubao-voice-auth-research.md#L189-L231)
- [IntroView.swift:210-241](file://ios/harmonix/harmonix/IntroView.swift#L210-L241)
- [constants.ts:3-7](file://miniprogram/utils/constants.ts#L3-L7)

## Architecture Overview
The privacy control pipeline integrates frontend consent, backend verification, and platform-specific UX:

```mermaid
sequenceDiagram
participant User as "User"
participant Intro as "Intro.tsx"
participant Consent as "ConsentModal.tsx"
participant FEAPI as "verification.ts"
participant BEAPI as "verification.py"
participant Service as "verification_service.py"
participant Model as "verification.py (model)"
participant Store as "AppStore.swift"
User->>Intro : Open app
Intro->>Consent : Render consent modal
Consent-->>Intro : Emit choices (text required, optional photo/avatar)
Intro->>FEAPI : Persist consent and continue onboarding
User->>Store : Access preferences / verification UI
Store->>BEAPI : GET /verification/status
BEAPI->>Service : get_status(user_id)
Service->>Model : Query verification records
Model-->>Service : Documents
Service-->>BEAPI : Verification status
BEAPI-->>Store : Status response
Store-->>User : Display verification status and risk flags
```

**Diagram sources**
- [Intro.tsx:1-8](file://frontend/src/pages/Intro.tsx#L1-L8)
- [ConsentModal.tsx:44-46](file://frontend/src/components/ConsentModal.tsx#L44-L46)
- [verification.ts](file://frontend/src/api/verification.ts)
- [verification.py:73-106](file://backend/app/api/verification.py#L73-L106)
- [verification_service.py](file://backend/app/services/verification_service.py)
- [verification.py (model)](file://backend/app/models/verification.py)
- [AppStore.swift:178-208](file://ios/harmonix/harmonix/AppStore.swift#L178-L208)

## Detailed Component Analysis

### Consent Modal and Tiers
- Purpose: Collect granular consent for data use and presentation.
- Tiers:
  - Text archive: always required for matching computation.
  - Photos: optional upload for profile visibility.
  - Avatar: optional anonymized representation generated by AI.
- Behavior: The modal’s confirm handler passes a typed object of choices to the onboarding flow.

```mermaid
flowchart TD
Start(["Open Welcome"]) --> Show["Show Consent Modal"]
Show --> Choose["User selects tiers"]
Choose --> Validate{"Text tier selected?"}
Validate --> |No| Block["Block progression"]
Validate --> |Yes| Confirm["Confirm choices"]
Confirm --> Persist["Persist consent state"]
Persist --> Continue["Advance onboarding"]
```

**Diagram sources**
- [ConsentModal.tsx:10-38](file://frontend/src/components/ConsentModal.tsx#L10-L38)
- [ConsentModal.tsx:44-46](file://frontend/src/components/ConsentModal.tsx#L44-L46)

**Section sources**
- [ConsentModal.tsx:1-46](file://frontend/src/components/ConsentModal.tsx#L1-L46)

### Verification and Identity Confirmation
- API endpoints:
  - Retrieve verification status for the current user.
  - Retrieve verification status for a specific user ID (admin or own profile).
- Service and model:
  - Service orchestrates status retrieval; model persists verification documents.
- Frontend integration:
  - The store invokes verification status via the frontend API, which calls backend routes.

```mermaid
sequenceDiagram
participant Store as "AppStore.swift"
participant FE as "verification.ts"
participant API as "verification.py"
participant SVC as "verification_service.py"
participant M as "verification.py (model)"
Store->>FE : fetchVerificationStatus()
FE->>API : GET /verification/status
API->>SVC : get_status(current_user_id)
SVC->>M : query documents
M-->>SVC : documents
SVC-->>API : status
API-->>FE : response
FE-->>Store : status payload
```

**Diagram sources**
- [verification.py:73-106](file://backend/app/api/verification.py#L73-L106)
- [verification_service.py](file://backend/app/services/verification_service.py)
- [verification.py (model)](file://backend/app/models/verification.py)
- [verification.ts](file://frontend/src/api/verification.ts)

**Section sources**
- [verification.py:73-106](file://backend/app/api/verification.py#L73-L106)
- [verification_service.py](file://backend/app/services/verification_service.py)
- [verification.py (model)](file://backend/app/models/verification.py)
- [verification.py (schema)](file://backend/app/schemas/verification.py)

### Preference Management and Risk Transparency
- Preferences:
  - Users can set minimum/maximum age, preferred locations, dealbreakers, and priority tags.
  - Validation ensures sensible inputs and prevents invalid configurations.
- Risk flags and distance:
  - Candidate profiles surface risk flags (e.g., unverified, dealbreakers, geographic distance) and distance labels to inform matching transparency.

```mermaid
flowchart TD
LoadPrefs["Load Preferences"] --> ValidateAge["Validate age range"]
ValidateAge --> RangeOK{"Range valid?"}
RangeOK --> |No| Error["Show validation error"]
RangeOK --> |Yes| Save["Save preferences"]
Save --> Apply["Apply to matching"]
Apply --> Flags["Compute risk flags and distance"]
Flags --> Display["Display on Matches UI"]
```

**Diagram sources**
- [MatchesView.swift:621-637](file://ios/harmonix/harmonix/MatchesView.swift#L621-L637)
- [MatchesView.swift:639-657](file://ios/harmonix/harmonix/MatchesView.swift#L639-L657)
- [test_match_card_profile.py:64-88](file://backend/tests/test_match_card_profile.py#L64-L88)

**Section sources**
- [MatchesView.swift:182-199](file://ios/harmonix/harmonix/MatchesView.swift#L182-L199)
- [MatchesView.swift:621-657](file://ios/harmonix/harmonix/MatchesView.swift#L621-L657)
- [test_match_card_profile.py:64-88](file://backend/tests/test_match_card_profile.py#L64-L88)

### Voice Assistant Identity Tightening Measures
- Credential distribution:
  - Prefer token-based auth over signature-based auth to avoid exposing secrets on clients.
  - Distribute provider credentials from backend bootstrap time rather than bundling at build time.
- Operational benefits:
  - Faster rotation, environment separation, per-user access control, auditability, and future migration to temporary credentials.

```mermaid
flowchart TD
Plan["Proposal: Backend-managed provider auth"] --> Token["Use token auth"]
Token --> MemoryOnly["Keep in-memory per session"]
MemoryOnly --> NoDisk["Avoid persisting to disk"]
NoDisk --> Benefits["Rotation, separation, control, audit"]
```

**Diagram sources**
- [doubao-voice-auth-research.md:189-231](file://docs/doubao-voice-auth-research.md#L189-L231)

**Section sources**
- [doubao-voice-auth-research.md:189-231](file://docs/doubao-voice-auth-research.md#L189-L231)

### Privacy Messaging and Consent Persistence
- iOS onboarding explicitly communicates:
  - Data used solely for matching, no advertising.
  - Right to delete all data.
  - Photos and avatars not shown until user enables them.
  - AI extracts traits without judgment.
- Mini Program:
  - A storage key tracks intro completion and consent persistence across app launches.

**Section sources**
- [IntroView.swift:210-241](file://ios/harmonix/harmonix/IntroView.swift#L210-L241)
- [constants.ts:3-7](file://miniprogram/utils/constants.ts#L3-L7)

### Consent Withdrawal and Data Portability
- Consent withdrawal:
  - The codebase does not expose explicit endpoints to withdraw consent or delete user data. Users rely on:
    - Platform-specific deletion capabilities (e.g., iOS onboarding messaging indicates right to delete).
    - Manual opt-out of optional features (photos, avatar).
- Data portability:
  - No explicit data export endpoints were identified in the backend. Users may need to rely on platform-provided data deletion or feature-level opt-outs.

**Section sources**
- [IntroView.swift:210-241](file://ios/harmonix/harmonix/IntroView.swift#L210-L241)
- [ConsentModal.tsx:10-38](file://frontend/src/components/ConsentModal.tsx#L10-L38)

## Dependency Analysis
- Frontend depends on backend verification endpoints for status retrieval.
- Backend verification service depends on models for persisted verification records.
- iOS integrates with backend via the store and exposes privacy messaging and preference UI.
- Mini Program constants coordinate intro gating and consent persistence.

```mermaid
graph LR
CM["ConsentModal.tsx"] --> Intro["Intro.tsx"]
Intro --> FAPIV["verification.ts"]
FAPIV --> APIV["verification.py"]
APIV --> SvcV["verification_service.py"]
SvcV --> ModelV["verification.py (model)"]
MV["MatchesView.swift"] --> AS["AppStore.swift"]
IV["IntroView.swift"] --> AS
VC["VoiceChatView.swift"] --> AS
Intro -.-> CTS["constants.ts"]
```

**Diagram sources**
- [ConsentModal.tsx:1-46](file://frontend/src/components/ConsentModal.tsx#L1-L46)
- [Intro.tsx:1-8](file://frontend/src/pages/Intro.tsx#L1-L8)
- [verification.ts](file://frontend/src/api/verification.ts)
- [verification.py:73-106](file://backend/app/api/verification.py#L73-L106)
- [verification_service.py](file://backend/app/services/verification_service.py)
- [verification.py (model)](file://backend/app/models/verification.py)
- [MatchesView.swift:621-637](file://ios/harmonix/harmonix/MatchesView.swift#L621-L637)
- [IntroView.swift:210-241](file://ios/harmonix/harmonix/IntroView.swift#L210-L241)
- [VoiceChatView.swift:2746-2773](file://ios/harmonix/harmonix/VoiceChatView.swift#L2746-L2773)
- [AppStore.swift:178-208](file://ios/harmonix/harmonix/AppStore.swift#L178-L208)
- [constants.ts:3-7](file://miniprogram/utils/constants.ts#L3-L7)

**Section sources**
- [verification.py:73-106](file://backend/app/api/verification.py#L73-L106)
- [verification_service.py](file://backend/app/services/verification_service.py)
- [verification.py (model)](file://backend/app/models/verification.py)
- [MatchesView.swift:621-637](file://ios/harmonix/harmonix/MatchesView.swift#L621-L637)
- [IntroView.swift:210-241](file://ios/harmonix/harmonix/IntroView.swift#L210-L241)
- [constants.ts:3-7](file://miniprogram/utils/constants.ts#L3-L7)

## Performance Considerations
- Minimize unnecessary verification queries by caching status responses in the store.
- Validate preferences early to avoid backend round trips for invalid inputs.
- Keep voice assistant credentials in-memory only during sessions to reduce attack surface and improve rotation cadence.

## Troubleshooting Guide
- Consent modal not appearing:
  - Verify intro gating logic and storage key synchronization across platforms.
- Verification status not loading:
  - Check backend route availability and service error handling.
- Preference validation errors:
  - Ensure age range and formatting meet UI expectations before saving.

**Section sources**
- [constants.ts:3-7](file://miniprogram/utils/constants.ts#L3-L7)
- [verification.py:73-106](file://backend/app/api/verification.py#L73-L106)
- [MatchesView.swift:639-657](file://ios/harmonix/harmonix/MatchesView.swift#L639-L657)

## Conclusion
Harmonix implements layered privacy controls: a consent modal with tiered permissions, robust verification and identity confirmation workflows, transparent preference management with risk flags, and platform-specific privacy messaging. While the backend currently focuses on verification status retrieval and the iOS UI emphasizes privacy communication, explicit consent withdrawal and data portability endpoints are not present in the codebase. Adopting backend-managed credential distribution and adding formal data deletion/export endpoints would strengthen compliance and user rights alignment.

## Appendices
- Compliance and data minimization:
  - Limit data collection to what is necessary for matching and onboarding.
  - Respect user selections for optional features (photos, avatar).
- Identity tightening:
  - Prefer token-based auth and backend bootstrap for provider credentials.
- User rights:
  - Continue to emphasize user deletion rights and non-disclosure of optional content until enabled.