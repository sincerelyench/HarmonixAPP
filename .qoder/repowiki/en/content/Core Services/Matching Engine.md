# Matching Engine

<cite>
**Referenced Files in This Document**
- [match.py](file://backend/app/api/match.py)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [match_preferences_service.py](file://backend/app/services/match_preferences_service.py)
- [match.py](file://backend/app/models/match.py)
- [match.py](file://backend/app/schemas/match.py)
- [test_match_card_profile.py](file://backend/tests/test_match_card_profile.py)
- [test_match_preferences_api.py](file://backend/tests/test_match_preferences_api.py)
- [match.ts](file://frontend/src/api/match.ts)
- [Matches.tsx](file://frontend/src/pages/Matches.tsx)
- [Discover.tsx](file://frontend/src/pages/Discover.tsx)
- [MatchCard.tsx](file://frontend/src/components/MatchCard.tsx)
- [scoring.py](file://backend/utils/scoring.py)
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
This document describes the matching engine service that powers compatibility algorithms, preference-based matching, compatibility scoring, and match discovery. It explains how user preferences, personality traits, and relationship profiles integrate with the engine to produce match cards, filter candidates, and support exclusive mode and notifications. It also covers API usage patterns, scoring calculations, and troubleshooting match-related issues.

## Project Structure
The matching engine spans backend API handlers, services, models, schemas, and frontend UI components. The backend exposes a REST endpoint to fetch matches and compute scores, while the frontend renders match cards and supports discovery and exclusive modes.

```mermaid
graph TB
subgraph "Backend"
API["API: match.py"]
Engine["Service: match_engine.py"]
PrefSvc["Service: match_preferences_service.py"]
Model["Model: match.py"]
Schema["Schema: match.py"]
Utils["Utils: scoring.py"]
end
subgraph "Frontend"
FE_MatchAPI["FE API: match.ts"]
FE_Matches["Page: Matches.tsx"]
FE_Discover["Page: Discover.tsx"]
FE_Card["Component: MatchCard.tsx"]
end
API --> Engine
Engine --> PrefSvc
Engine --> Model
Engine --> Schema
Engine --> Utils
FE_MatchAPI --> FE_Matches
FE_MatchAPI --> FE_Discover
FE_Matches --> FE_Card
FE_Discover --> FE_Card
```

**Diagram sources**
- [match.py](file://backend/app/api/match.py)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [match_preferences_service.py](file://backend/app/services/match_preferences_service.py)
- [match.py](file://backend/app/models/match.py)
- [match.py](file://backend/app/schemas/match.py)
- [scoring.py](file://backend/utils/scoring.py)
- [match.ts](file://frontend/src/api/match.ts)
- [Matches.tsx](file://frontend/src/pages/Matches.tsx)
- [Discover.tsx](file://frontend/src/pages/Discover.tsx)
- [MatchCard.tsx](file://frontend/src/components/MatchCard.tsx)

**Section sources**
- [match.py](file://backend/app/api/match.py)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [match_preferences_service.py](file://backend/app/services/match_preferences_service.py)
- [match.py](file://backend/app/models/match.py)
- [match.py](file://backend/app/schemas/match.py)
- [scoring.py](file://backend/utils/scoring.py)
- [match.ts](file://frontend/src/api/match.ts)
- [Matches.tsx](file://frontend/src/pages/Matches.tsx)
- [Discover.tsx](file://frontend/src/pages/Discover.tsx)
- [MatchCard.tsx](file://frontend/src/components/MatchCard.tsx)

## Core Components
- API Layer: Exposes endpoints to fetch matches and manage match preferences.
- Services:
  - Match Engine: Implements compatibility algorithms, scoring, and match discovery.
  - Match Preferences Service: Manages user-defined match filters and exclusives.
- Models and Schemas: Define match records, scoring metadata, and request/response contracts.
- Frontend Integration: Renders match cards, supports discovery and exclusive modes, and triggers match refresh.

Key responsibilities:
- Compatibility scoring based on preferences and traits.
- Preference filtering and exclusive candidate management.
- Match card generation and presentation.
- Notification readiness for new matches.

**Section sources**
- [match.py](file://backend/app/api/match.py)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [match_preferences_service.py](file://backend/app/services/match_preferences_service.py)
- [match.py](file://backend/app/models/match.py)
- [match.py](file://backend/app/schemas/match.py)

## Architecture Overview
The matching engine follows a layered architecture:
- API routes requests to the match engine.
- The engine retrieves user preferences via the preferences service and applies compatibility scoring.
- Results are serialized using schemas and returned to the frontend.
- Frontend pages consume the API to render match cards and support user actions.

```mermaid
sequenceDiagram
participant FE as "Frontend"
participant API as "API : match.py"
participant Engine as "Service : match_engine.py"
participant Pref as "Service : match_preferences_service.py"
participant DB as "Models/Schemas"
FE->>API : GET /api/match
API->>Engine : build_matches(user_id)
Engine->>Pref : load_preferences(user_id)
Pref-->>Engine : preferences
Engine->>Engine : compute_scores(candidates, preferences)
Engine->>DB : serialize match records
DB-->>Engine : match data
Engine-->>API : matches
API-->>FE : JSON response
```

**Diagram sources**
- [match.py](file://backend/app/api/match.py)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [match_preferences_service.py](file://backend/app/services/match_preferences_service.py)
- [match.py](file://backend/app/models/match.py)
- [match.py](file://backend/app/schemas/match.py)

## Detailed Component Analysis

### API: Match Endpoint
- Purpose: Provides match discovery and match list retrieval.
- Typical operations:
  - Fetch recommended matches for a user.
  - Apply preference filters and exclusives during discovery.
- Request/Response:
  - Uses match schemas for typed requests and responses.
  - Returns paginated match cards with computed scores.

**Section sources**
- [match.py](file://backend/app/api/match.py)
- [match.py](file://backend/app/schemas/match.py)

### Service: Match Engine
Responsibilities:
- Candidate selection and filtering.
- Compatibility scoring computation.
- Match card assembly and serialization.
- Integration with preferences and traits.

Scoring pipeline overview:
- Input: Target user profile, preferences, and candidate pool.
- Steps:
  - Filter candidates by preference boundaries.
  - Compute trait-based compatibility scores.
  - Apply preference weights and thresholds.
  - Rank and cap results.

```mermaid
flowchart TD
Start(["Start"]) --> LoadPrefs["Load user preferences"]
LoadPrefs --> BuildPool["Build candidate pool"]
BuildPool --> FilterByPrefs["Filter by preferences"]
FilterByPrefs --> ComputeTraits["Compute trait compatibilities"]
ComputeTraits --> WeightScores["Apply preference weights"]
WeightScores --> Threshold["Enforce thresholds"]
Threshold --> Rank["Rank candidates"]
Rank --> Cap["Cap top N"]
Cap --> Serialize["Serialize match cards"]
Serialize --> End(["End"])
```

**Diagram sources**
- [match_engine.py](file://backend/app/services/match_engine.py)
- [scoring.py](file://backend/utils/scoring.py)

**Section sources**
- [match_engine.py](file://backend/app/services/match_engine.py)
- [scoring.py](file://backend/utils/scoring.py)

### Service: Match Preferences Service
- Loads and normalizes user-defined match preferences.
- Supports:
  - Minimum/maximum age range.
  - Gender identity and attraction filters.
  - Personality trait thresholds.
  - Exclusive matches list.
- Integrates with the match engine to constrain candidate pools and scoring.

**Section sources**
- [match_preferences_service.py](file://backend/app/services/match_preferences_service.py)

### Models and Schemas: Match Data Contracts
- Defines match record structures, scoring metadata, and serialization formats.
- Ensures type safety between services and API.

**Section sources**
- [match.py](file://backend/app/models/match.py)
- [match.py](file://backend/app/schemas/match.py)

### Frontend: Match Card Generation and Discovery
- Pages:
  - Matches page displays curated matches.
  - Discover page allows manual refresh and exploration.
- Components:
  - MatchCard renders individual match profiles with traits and scores.
- API integration:
  - Calls backend match endpoint to populate lists.
  - Supports exclusive mode toggles and refresh actions.

**Section sources**
- [match.ts](file://frontend/src/api/match.ts)
- [Matches.tsx](file://frontend/src/pages/Matches.tsx)
- [Discover.tsx](file://frontend/src/pages/Discover.tsx)
- [MatchCard.tsx](file://frontend/src/components/MatchCard.tsx)

### Preference Filtering and Exclusive Mode
- Filtering:
  - Enforces preference boundaries on candidate attributes.
  - Reduces search space to improve performance.
- Exclusive Mode:
  - Maintains a curated list of preferred candidates.
  - Elevates or prioritizes these candidates during ranking.

**Section sources**
- [match_preferences_service.py](file://backend/app/services/match_preferences_service.py)
- [test_match_preferences_api.py](file://backend/tests/test_match_preferences_api.py)

### Match Notification Systems
- Notional integration points:
  - Backend can emit events upon new match eligibility.
  - Frontend subscribes to updates and refreshes match lists.
- Practical usage:
  - Polling or push-like mechanisms can trigger match refresh after preference changes.

[No sources needed since this section provides general guidance]

### Examples: Match API Usage
- Fetch matches:
  - Endpoint: GET /api/match
  - Response: List of match cards with scores and traits.
- Refresh matches after preference update:
  - Call the same endpoint after updating preferences.
- Toggle exclusive mode:
  - Update preferences and refetch matches.

**Section sources**
- [match.py](file://backend/app/api/match.py)
- [match.ts](file://frontend/src/api/match.ts)

### Scoring Calculations
- Inputs:
  - Candidate traits aligned to user preferences.
  - Preference weights and thresholds.
- Computation:
  - Trait similarity multiplied by preference weight.
  - Aggregated per-category and overall.
- Outputs:
  - Ranked match list capped to top-N.

**Section sources**
- [match_engine.py](file://backend/app/services/match_engine.py)
- [scoring.py](file://backend/utils/scoring.py)

## Dependency Analysis
The matching engine depends on:
- API layer for request routing.
- Preferences service for boundary constraints.
- Models/schemas for data contracts.
- Frontend for rendering and user interactions.

```mermaid
graph LR
API["API: match.py"] --> Engine["Service: match_engine.py"]
Engine --> PrefSvc["Service: match_preferences_service.py"]
Engine --> Model["Model: match.py"]
Engine --> Schema["Schema: match.py"]
Engine --> Utils["Utils: scoring.py"]
FE_API["FE API: match.ts"] --> FE_Pages["Pages: Matches.tsx, Discover.tsx"]
FE_Pages --> FE_Card["Component: MatchCard.tsx"]
FE_API --> API
```

**Diagram sources**
- [match.py](file://backend/app/api/match.py)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [match_preferences_service.py](file://backend/app/services/match_preferences_service.py)
- [match.py](file://backend/app/models/match.py)
- [match.py](file://backend/app/schemas/match.py)
- [scoring.py](file://backend/utils/scoring.py)
- [match.ts](file://frontend/src/api/match.ts)
- [Matches.tsx](file://frontend/src/pages/Matches.tsx)
- [Discover.tsx](file://frontend/src/pages/Discover.tsx)
- [MatchCard.tsx](file://frontend/src/components/MatchCard.tsx)

**Section sources**
- [match.py](file://backend/app/api/match.py)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [match_preferences_service.py](file://backend/app/services/match_preferences_service.py)
- [match.py](file://backend/app/models/match.py)
- [match.py](file://backend/app/schemas/match.py)
- [match.ts](file://frontend/src/api/match.ts)
- [Matches.tsx](file://frontend/src/pages/Matches.tsx)
- [Discover.tsx](file://frontend/src/pages/Discover.tsx)
- [MatchCard.tsx](file://frontend/src/components/MatchCard.tsx)

## Performance Considerations
- Candidate Pool Reduction:
  - Apply preference filters early to reduce downstream scoring cost.
- Scoring Optimization:
  - Vectorized trait comparisons and batched computations.
  - Caching repeated preference lookups.
- Ranking and Capping:
  - Use efficient ranking algorithms (heap-based) for top-N selection.
- Network Efficiency:
  - Paginate match lists and avoid over-fetching.
- Frontend Responsiveness:
  - Debounce refresh actions and show loading states.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- No matches returned:
  - Verify preferences are not overly restrictive.
  - Confirm candidate pool exists and is not empty.
- Low-scoring matches:
  - Adjust preference weights and thresholds.
  - Review trait distributions and overlaps.
- Stale matches after preference change:
  - Trigger a refresh of the match list.
  - Ensure frontend re-fetches data after updates.
- Exclusive mode not taking effect:
  - Validate exclusive list updates and re-ranking.
  - Confirm backend respects exclusive candidates during scoring.

Validation references:
- Preference API tests validate behavior around match preferences.
- Match card profile tests validate match card rendering and data shape.

**Section sources**
- [test_match_preferences_api.py](file://backend/tests/test_match_preferences_api.py)
- [test_match_card_profile.py](file://backend/tests/test_match_card_profile.py)

## Conclusion
The matching engine integrates user preferences, personality traits, and relationship profiles to deliver personalized match discovery. Its modular design separates concerns across API, services, models, and frontend, enabling maintainable and extensible matching capabilities. By applying preference filtering, weighted scoring, and exclusive mode controls, it balances relevance and performance while supporting responsive UI updates.

## Appendices
- Glossary:
  - Candidate: A user considered for a match.
  - Preference: User-defined filters and weights for matching.
  - Trait: Personality or characteristic dimension used in compatibility scoring.
  - Exclusive Mode: Prioritization of selected candidates in match ranking.

[No sources needed since this section provides general guidance]