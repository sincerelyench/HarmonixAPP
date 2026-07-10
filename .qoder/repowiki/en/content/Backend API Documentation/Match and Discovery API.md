# Match and Discovery API

<cite>
**Referenced Files in This Document**
- [match.py](file://backend/app/api/match.py)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [match_preferences_service.py](file://backend/app/services/match_preferences_service.py)
- [match.py](file://backend/app/models/match.py)
- [match.py](file://backend/app/schemas/match.py)
- [schema.sql](file://backend/app/db/schema.sql)
- [match.ts](file://frontend/src/api/match.ts)
- [Discover.tsx](file://frontend/src/pages/Discover.tsx)
- [Matches.tsx](file://frontend/src/pages/Matches.tsx)
- [MatchCard.tsx](file://frontend/src/components/MatchCard.tsx)
- [ReceivedInterests.tsx](file://frontend/src/pages/ReceivedInterests.tsx)
- [match.ts](file://miniprogram/api/match.ts)
- [discover.ts](file://miniprogram/pages/discover/discover.ts)
- [matches.ts](file://miniprogram/pages/matches/matches.ts)
- [match-card.ts](file://miniprogram/components/match-card/match-card.ts)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)
</cite>

## Update Summary
**Changes Made**
- Added new Express Interest Tracking System with GET /api/v1/match/expressed-interests endpoint
- Implemented POST /api/v1/match/{match_id}/decline endpoint for declining incoming interests
- Added new database columns (declined_by_low, declined_by_high, seen_by_low_at, seen_by_high_at)
- Introduced new data models (ExpressedInterestItem, ExpressedInterestsResponse)
- Enhanced candidate filtering logic with decline status tracking
- Updated frontend and iOS implementations to support new endpoints

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [API Reference](#api-reference)
7. [Express Interest Tracking System](#express-interest-tracking-system)
8. [Match Card Generation](#match-card-generation)
9. [Preference Matching](#preference-matching)
10. [Compatibility Scoring](#compatibility-scoring)
11. [Exclusive Mode Operations](#exclusive-mode-operations)
12. [Match Filtering](#match-filtering)
13. [User Preference Management](#user-preference-management)
14. [Match Notification Systems](#match-notification-systems)
15. [UI Integration Examples](#ui-integration-examples)
16. [Performance Considerations](#performance-considerations)
17. [Troubleshooting Guide](#troubleshooting-guide)
18. [Conclusion](#conclusion)

## Introduction

The Match and Discovery API provides comprehensive functionality for user matching and discovery within the Harmonix platform. This system enables users to discover compatible matches based on various criteria, manage their preferences, and engage in meaningful connections through intelligent matching algorithms.

The API encompasses several key capabilities including match card generation, preference-based matching, compatibility scoring, exclusive mode operations, match filtering, user preference management, and match notification systems. These features work together to create a seamless matching experience that balances algorithmic intelligence with user control.

**Updated** The system now includes an advanced Express Interest Tracking System that allows users to monitor both incoming and outgoing interests with detailed response tracking and read receipts.

## Project Structure

The matching system is organized across multiple layers within the backend architecture:

```mermaid
graph TB
subgraph "Frontend Layer"
FE_API[Frontend API Clients]
FE_PAGES[React Pages]
FE_COMPONENTS[React Components]
MINI_API[Mini Program API]
MINI_PAGES[Mini Program Pages]
MINI_COMPONENTS[Mini Program Components]
IOS_SERVICE[iOS Services]
end
subgraph "Backend Layer"
API_ROUTER[Match API Router]
SERVICES[Match Services]
MODELS[Database Models]
SCHEMAS[Pydantic Schemas]
end
subgraph "Data Layer"
DATABASE[(PostgreSQL Database)]
REDIS[(Redis Cache)]
end
FE_API --> API_ROUTER
FE_PAGES --> FE_API
FE_COMPONENTS --> FE_PAGES
MINI_API --> API_ROUTER
MINI_PAGES --> MINI_API
MINI_COMPONENTS --> MINI_PAGES
IOS_SERVICE --> API_ROUTER
API_ROUTER --> SERVICES
SERVICES --> MODELS
MODELS --> DATABASE
SERVICES --> REDIS
```

**Diagram sources**
- [match.py:1-25](file://backend/app/api/match.py#L1-L25)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [match.py:1-61](file://backend/app/models/match.py#L1-L61)

**Section sources**
- [match.py:1-25](file://backend/app/api/match.py#L1-L25)
- [match.py:1-61](file://backend/app/models/match.py#L1-L61)

## Core Components

The matching system consists of several interconnected components that work together to provide comprehensive match functionality:

### API Router
The main API router handles all match-related endpoints, providing a centralized interface for client applications to interact with the matching system.

### Match Engine Service
The core service responsible for match generation, scoring, and management operations. It orchestrates the complex algorithms that determine compatibility between users and manages the express interest tracking system.

### Match Preferences Service
Manages user preferences and settings that influence match generation and filtering criteria.

### Database Models
Defines the data structures for matches, user profiles, and related entities stored in the PostgreSQL database, including new fields for interest tracking.

### Pydantic Schemas
Provides structured data validation and serialization for all API requests and responses, including new schemas for express interest tracking.

**Section sources**
- [match.py:1-25](file://backend/app/api/match.py#L1-L25)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [match_preferences_service.py](file://backend/app/services/match_preferences_service.py)
- [match.py:1-61](file://backend/app/models/match.py#L1-L61)
- [match.py:1-149](file://backend/app/schemas/match.py#L1-L149)

## Architecture Overview

The match and discovery system follows a layered architecture pattern that separates concerns between presentation, business logic, and data persistence:

```mermaid
sequenceDiagram
participant Client as "Client Application"
participant API as "Match API Router"
participant Engine as "Match Engine Service"
participant PrefSvc as "Match Preferences Service"
participant DB as "Database Layer"
participant Redis as "Redis Cache"
Client->>API : GET /match/expressed-interests
API->>Engine : get_expressed_interests()
Engine->>DB : Query matches where user expressed interest
DB-->>Engine : Match records with response status
Engine->>Engine : Build ExpressedInterestItem objects
Engine-->>API : List of expressed interests
API-->>Client : ExpressedInterestsResponse
Client->>API : POST /match/{match_id}/decline
API->>Engine : decline_interest()
Engine->>DB : Update decline flags
DB-->>Engine : Confirmation
Engine-->>API : Updated status
API-->>Client : MatchDeclineResponse
```

**Diagram sources**
- [match.py:69-86](file://backend/app/api/match.py#L69-L86)
- [match.py:160-178](file://backend/app/api/match.py#L160-L178)
- [match_engine.py:794-861](file://backend/app/services/match_engine.py#L794-L861)
- [match_engine.py:863-893](file://backend/app/services/match_engine.py#L863-L893)

## Detailed Component Analysis

### Match API Endpoints

The API provides comprehensive endpoints for match management and discovery, including the new express interest tracking system:

```mermaid
classDiagram
class MatchAPI {
+GET /match/feedback-tags
+GET /match/received-interests
+GET /match/expressed-interests
+GET /match/
+GET /match/preferences
+PATCH /match/preferences
+POST /match/{match_id}/confirm
+POST /match/{match_id}/decline
+PATCH /match/{match_id}/priority
+POST /match/{match_id}/feedback
}
class MatchEngineService {
+get_matches() List[MatchItem]
+get_received_interests() List[ReceivedInterestItem]
+get_expressed_interests() List[ExpressedInterestItem]
+confirm_interest() str
+decline_interest() str
+update_priority() int
+save_feedback() void
}
class MatchPreferencesService {
+get_preferences() MatchPreferencesResponse
+patch_preferences() MatchPreferencesResponse
}
MatchAPI --> MatchEngineService : "delegates to"
MatchAPI --> MatchPreferencesService : "delegates to"
```

**Diagram sources**
- [match.py:42-224](file://backend/app/api/match.py#L42-L224)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [match_preferences_service.py](file://backend/app/services/match_preferences_service.py)

**Section sources**
- [match.py:42-224](file://backend/app/api/match.py#L42-L224)

### Database Schema Design

The matching system utilizes a sophisticated database schema optimized for performance and scalability, enhanced with new columns for express interest tracking:

```mermaid
erDiagram
MATCHES {
bigint id PK
bigint user_low FK
bigint user_high FK
float score
string status
jsonb score_breakdown
string ai_reason_text
boolean confirmed_by_low
boolean confirmed_by_high
boolean declined_by_low
boolean declined_by_high
timestamp seen_by_low_at
timestamp seen_by_high_at
integer interest_priority
timestamp wait_deadline
text feedback_text
text[] feedback_tags
timestamp created_at
timestamp updated_at
}
USERS {
bigint id PK
string email UK
string nickname
timestamp created_at
timestamp updated_at
}
HEARTBEAT_MESSAGES {
bigint id PK
bigint match_id FK
bigint sender_user_id FK
text content
timestamp created_at
}
MATCHES }o--|| USERS : "user_low"
MATCHES }o--|| USERS : "user_high"
HEARTBEAT_MESSAGES }o--|| MATCHES : "match_id"
HEARTBEAT_MESSAGES }o--|| USERS : "sender_user_id"
```

**Diagram sources**
- [match.py:10-61](file://backend/app/models/match.py#L10-L61)
- [match.py:64-77](file://backend/app/models/match.py#L64-L77)

**Section sources**
- [match.py:1-77](file://backend/app/models/match.py#L1-L77)

## API Reference

### Core Match Endpoints

#### Get Feedback Tags
Retrieves the canonical list of feedback reasons available to users when passing on candidates.

**Endpoint:** `GET /match/feedback-tags`

**Response:** `FeedbackTagsResponse`
- `tags`: Array of predefined feedback reason strings

#### Get Received Interests
Returns matches where other users have expressed interest in the current user.

**Endpoint:** `GET /match/received-interests`

**Response:** `ReceivedInterestsResponse`
- `user_id`: Current user identifier
- `received`: Array of `ReceivedInterestItem` objects

#### **New** Get Expressed Interests
Returns matches where the current user has expressed interest, with the other side's response state and seen status.

**Endpoint:** `GET /match/expressed-interests`

**Response:** `ExpressedInterestsResponse`
- `user_id`: Current user identifier
- `expressed`: Array of `ExpressedInterestItem` objects containing:
  - `match_id`: Identifier of the match
  - `target_user_id`: The user the current user expressed interest in
  - `score`: Compatibility score
  - `ai_reason_text`: AI-generated explanation
  - `status`: Current match status
  - `wait_deadline`: Deadline for response
  - `other_confirmed`: Whether the other party has confirmed
  - `other_declined`: Whether the other party has declined
  - `seen_by_other`: Whether the other party has viewed this interest
  - `profile`: Candidate profile information

#### Get Matches
Generates and returns potential matches for the current user.

**Endpoint:** `GET /match/`

**Response:** `MatchListResponse`
- `user_id`: Current user identifier
- `matches`: Array of `MatchItem` objects containing candidate profiles and match metadata

#### Get Match Preferences
Retrieves the current user's matching preferences and settings.

**Endpoint:** `GET /match/preferences`

**Response:** `MatchPreferencesResponse`
- `user_id`: User identifier
- `min_age`: Minimum age preference
- `max_age`: Maximum age preference
- `preferred_locations`: Array of preferred locations
- `dealbreakers`: Array of dealbreaker criteria
- `priority_tags`: Array of priority tags
- `updated_at`: Timestamp of last preferences update

#### Patch Match Preferences
Updates user matching preferences and settings.

**Endpoint:** `PATCH /match/preferences`

**Request Body:** `MatchPreferencesPatch`
- `min_age`: New minimum age preference
- `max_age`: New maximum age preference
- `preferred_locations`: New array of preferred locations
- `dealbreakers`: New array of dealbreaker criteria
- `priority_tags`: New array of priority tags

**Response:** `MatchPreferencesResponse` (same as GET)

#### Confirm Match Interest
Records a user's confirmation of interest in a specific match.

**Endpoint:** `POST /match/{match_id}/confirm`

**Path Parameters:**
- `match_id`: Identifier of the match to confirm

**Response:** `MatchConfirmResponse`
- `match_id`: Confirmed match identifier
- `status`: Updated match status

#### **New** Decline Match Interest
Records a user's decline (pass) on a match. Used from the received-interests feed so the other party sees '已婉拒' in their expressed-interest list.

**Endpoint:** `POST /match/{match_id}/decline`

**Path Parameters:**
- `match_id`: Identifier of the match to decline

**Response:** `MatchDeclineResponse`
- `match_id`: Declined match identifier
- `status`: Updated match status

#### Update Match Priority
Sets or updates the user's priority level for a specific match.

**Endpoint:** `PATCH /match/{match_id}/priority`

**Path Parameters:**
- `match_id`: Identifier of the match to modify

**Request Body:** `MatchPriorityRequest`
- `priority`: New priority level (integer)

**Response:** `MatchPriorityResponse`
- `match_id`: Modified match identifier
- `interest_priority`: Updated priority level

#### Submit Match Feedback
Stores user feedback about a match, including both free text and predefined tags.

**Endpoint:** `POST /match/{match_id}/feedback`

**Path Parameters:**
- `match_id`: Identifier of the match to provide feedback for

**Request Body:** `MatchFeedbackRequest`
- `feedback_text`: Free-form feedback text
- `feedback_tags`: Array of predefined feedback tags

**Response:** `MatchFeedbackResponse`
- `match_id`: Match identifier
- `feedback_saved`: Boolean indicating successful save

**Section sources**
- [match.py:42-224](file://backend/app/api/match.py#L42-L224)
- [match.py:7-149](file://backend/app/schemas/match.py#L7-L149)

## Express Interest Tracking System

The Express Interest Tracking System provides comprehensive monitoring of both incoming and outgoing interests with detailed response tracking and read receipts.

### System Architecture

The express interest system operates through three main feeds:

```mermaid
flowchart TD
A["User Expresses Interest"] --> B["Update confirmed_by_{low/high} flag"]
B --> C["Other User Receives Interest"]
C --> D["Mark as seen_by_{low/high} timestamp"]
D --> E["Track Response Status"]
E --> F{"Other User Action?"}
F --> |Confirms| G["Status = mutual"]
F --> |Declines| H["Set declined_by_{low/high} flag"]
F --> |No Action| I["Status = waiting"]
J["Get Expressed Interests"] --> K["Query matches where user expressed interest"]
K --> L["Build ExpressedInterestItem objects"]
L --> M["Include response status & seen indicators"]
N["Get Received Interests"] --> O["Query matches where other confirmed interest"]
O --> P["Exclude declined matches"]
P --> Q["Mark as seen by viewer"]
```

**Diagram sources**
- [match_engine.py:794-861](file://backend/app/services/match_engine.py#L794-L861)
- [match_engine.py:714-792](file://backend/app/services/match_engine.py#L714-L792)
- [match_engine.py:863-893](file://backend/app/services/match_engine.py#L863-L893)

### Data Model Enhancements

The system introduces new database columns to track interest lifecycle:

- **declined_by_low / declined_by_high**: Boolean flags indicating if each user has declined the match
- **seen_by_low_at / seen_by_high_at**: Timestamps showing when each user last viewed the other's expressed interest

### Express Interest Item Structure

The `ExpressedInterestItem` model provides comprehensive information about outgoing interests:

```mermaid
classDiagram
class ExpressedInterestItem {
+int match_id
+int target_user_id
+float score
+string ai_reason_text
+string status
+datetime wait_deadline
+bool other_confirmed
+bool other_declined
+bool seen_by_other
+CandidateProfile profile
}
class CandidateProfile {
+string nickname
+int age
+string occupation
+string location
+string photo_url
+string distance_label
+string verification_status
+string[] matched_preferences
+string[] risk_flags
}
ExpressedInterestItem --> CandidateProfile : "contains"
```

**Diagram sources**
- [match.py:90-108](file://backend/app/schemas/match.py#L90-L108)
- [match.py:7-25](file://backend/app/schemas/match.py#L7-L25)

### Read Receipt System

The system implements read receipts to show whether the other party has viewed an expressed interest:

- When viewing received interests, the system automatically marks them as seen
- The `seen_by_other` field indicates whether the target user has viewed the expressed interest
- Timestamps are recorded in `seen_by_low_at` and `seen_by_high_at` columns

### Decline Functionality

Users can decline incoming interests through the dedicated endpoint:

- Sets the appropriate `declined_by_{low/high}` flag
- Updates the match status accordingly
- Prevents the match from appearing in future received interest lists
- Logs the action for analytics and audit purposes

**Section sources**
- [match.py:69-86](file://backend/app/api/match.py#L69-L86)
- [match.py:160-178](file://backend/app/api/match.py#L160-L178)
- [match.py:90-108](file://backend/app/schemas/match.py#L90-L108)
- [match.py:32-46](file://backend/app/models/match.py#L32-L46)
- [schema.sql:310-338](file://backend/app/db/schema.sql#L310-L338)

## Match Card Generation

Match cards represent individual candidate profiles within the matching interface. They contain essential information that helps users quickly assess compatibility and make informed decisions.

### Candidate Profile Structure

Match cards are built around a standardized `CandidateProfile` structure that ensures consistency across all user interfaces:

```mermaid
classDiagram
class CandidateProfile {
+string nickname
+int age
+string occupation
+string location
+string photo_url
+string distance_label
+string verification_status
+string[] matched_preferences
+string[] risk_flags
}
class MatchItem {
+int id
+int candidate_user_id
+float score
+string status
+dict score_breakdown
+string ai_reason_text
+int interest_priority
+datetime wait_deadline
+bool confirmed_by_me
+bool declined_by_me
+CandidateProfile profile
}
MatchItem --> CandidateProfile : "contains"
```

**Diagram sources**
- [match.py:7-25](file://backend/app/schemas/match.py#L7-L25)
- [match.py:27-43](file://backend/app/schemas/match.py#L27-L43)

### Deterministic Profile Fields

The system emphasizes deterministic profile fields that are calculated from verified data sources rather than AI-generated content. This approach ensures transparency and maintains consistent decision boundaries for matching algorithms.

**Updated** Match items now include `confirmed_by_me` and `declined_by_me` flags to help clients filter out already-acted-on matches from fresh candidate lists.

**Section sources**
- [match.py:7-43](file://backend/app/schemas/match.py#L7-L43)

## Preference Matching

The preference matching system allows users to define specific criteria that influence match generation and filtering. Users can set age ranges, preferred locations, dealbreakers, and priority tags to refine their matching experience.

### Preference Validation

The system includes robust validation mechanisms to ensure preference consistency and prevent invalid configurations:

```mermaid
flowchart TD
Start([Preference Update Request]) --> ValidateAge["Validate Age Range"]
ValidateAge --> AgeValid{"min_age ≤ max_age?"}
AgeValid --> |No| Error["Return Validation Error"]
AgeValid --> |Yes| ValidateLength["Validate Array Lengths"]
ValidateLength --> LengthValid{"Array lengths ≤ 20?"}
LengthValid --> |No| Error
LengthValid --> |Yes| UpdatePrefs["Update Preferences"]
UpdatePrefs --> Success["Return Updated Preferences"]
Error --> End([End])
Success --> End
```

**Diagram sources**
- [match.py:133-137](file://backend/app/schemas/match.py#L133-L137)

### Preference Categories

The preference system organizes matching criteria into logical categories:

- **Age Preferences**: Minimum and maximum age ranges
- **Location Preferences**: Preferred geographic areas
- **Dealbreakers**: Non-negotiable criteria
- **Priority Tags**: Important but negotiable characteristics

**Section sources**
- [match.py:125-149](file://backend/app/schemas/match.py#L125-L149)

## Compatibility Scoring

The compatibility scoring system evaluates potential matches using a multi-factor algorithm that considers user preferences, profile data, and behavioral indicators.

### Score Breakdown Structure

Scores are calculated with detailed breakdowns that provide transparency into the matching process:

```mermaid
classDiagram
class ScoreBreakdown {
+float preference_match
+float profile_similarity
+float behavioral_alignment
+float verification_boost
+float location_factor
+float age_compatibility
}
class MatchItem {
+float score
+dict score_breakdown
+string ai_reason_text
}
MatchItem --> ScoreBreakdown : "includes detailed breakdown"
```

**Diagram sources**
- [match.py:27-37](file://backend/app/schemas/match.py#L27-L37)

### Scoring Factors

The system considers multiple factors when calculating compatibility scores:

- **Preference Alignment**: How well candidate preferences match user criteria
- **Profile Completeness**: Verification status and profile completeness
- **Behavioral Patterns**: Historical engagement and interaction patterns
- **Geographic Proximity**: Distance and location compatibility
- **Demographic Factors**: Age range and other demographic considerations

**Section sources**
- [match.py:27-37](file://backend/app/schemas/match.py#L27-L37)

## Exclusive Mode Operations

The exclusive mode feature allows users to temporarily limit their matching activity, enabling focused engagement during specific periods or circumstances.

### Priority System

Users can assign priority levels to matches they're considering, helping them focus their attention on the most promising candidates:

```mermaid
stateDiagram-v2
[*] --> Pending
Pending --> Active : Set Priority
Active --> Completed : Confirm Interest
Active --> Expired : Wait Deadline
Pending --> Expired : No Response
Completed --> [*]
Expired --> [*]
```

**Diagram sources**
- [match.py:33-37](file://backend/app/schemas/match.py#L33-L37)

### Wait Deadlines

The system supports configurable wait deadlines that create urgency and encourage timely responses from users.

**Section sources**
- [match.py:33-37](file://backend/app/schemas/match.py#L33-L37)

## Match Filtering

The filtering system provides powerful tools for refining match results based on various criteria and user-defined preferences.

### Filter Categories

Filters operate across multiple dimensions to help users narrow down potential matches:

- **Demographic Filters**: Age, location, occupation
- **Preference Filters**: Dealbreakers, priority tags
- **Status Filters**: Match status, confirmation status, decline status
- **Temporal Filters**: Recency, creation date

### Enhanced Candidate Filtering

**Updated** The filtering system now incorporates decline status tracking to exclude matches where either party has declined interest, improving the relevance of displayed candidates.

### Dynamic Filtering

The filtering system adapts to user preferences and behavior patterns, learning from user interactions to improve match quality over time.

## User Preference Management

User preference management encompasses the complete lifecycle of preference configuration, validation, storage, and retrieval.

### Preference Persistence

Preferences are stored in a normalized format that supports efficient querying and updating while maintaining data integrity.

### Real-time Updates

The system supports real-time preference updates that immediately affect match generation and filtering results.

### Preference Analytics

The platform tracks preference usage patterns to help users understand their matching behavior and optimize their criteria for better results.

## Match Notification Systems

The notification system keeps users informed about match activities, status changes, and important updates in their matching journey.

### Notification Types

- **New Match Alerts**: When potential matches are discovered
- **Interest Confirmation**: When another user expresses interest
- **Interest Decline**: When another user declines interest
- **Priority Reminders**: About upcoming deadlines or priority changes
- **Read Receipt Notifications**: When someone views your expressed interest
- **Feedback Responses**: When matches respond to user feedback

### Delivery Mechanisms

Notifications are delivered through multiple channels including push notifications, in-app messages, and email alerts based on user preferences.

## UI Integration Examples

### React Frontend Integration

The frontend components demonstrate practical integration patterns for displaying match cards and managing user interactions:

```mermaid
sequenceDiagram
participant User as "User"
participant Discover as "Discover Page"
participant API as "Match API"
participant Card as "MatchCard Component"
participant Express as "Expressed Interests Feed"
User->>Discover : Load Discover Page
Discover->>API : GET /match/
API-->>Discover : MatchListResponse
Discover->>Card : Render Match Card
Card->>User : Display Candidate Profile
User->>Card : Tap "Like" Button
Card->>API : POST /match/{id}/confirm
API-->>Card : MatchConfirmResponse
Card->>User : Show Confirmation
User->>Express : View Expressed Interests
Express->>API : GET /match/expressed-interests
API-->>Express : ExpressedInterestsResponse
Express->>User : Show Interest Status & Read Receipts
```

**Diagram sources**
- [Discover.tsx](file://frontend/src/pages/Discover.tsx)
- [Matches.tsx](file://frontend/src/pages/Matches.tsx)
- [MatchCard.tsx](file://frontend/src/components/MatchCard.tsx)
- [ReceivedInterests.tsx](file://frontend/src/pages/ReceivedInterests.tsx)
- [match.ts](file://frontend/src/api/match.ts)

### Mini Program Integration

The mini program implementation provides mobile-optimized interfaces for match discovery and management:

```mermaid
flowchart TD
DiscoverPage["Discover Page"] --> MatchCard["Match Card Component"]
MatchCard --> LikeButton["Like Button"]
MatchCard --> PassButton["Pass Button"]
LikeButton --> ConfirmAPI["Confirm Match API"]
PassButton --> FeedbackAPI["Submit Feedback API"]
ConfirmAPI --> UpdateUI["Update UI State"]
FeedbackAPI --> UpdateUI
UpdateUI --> NextCard["Show Next Match"]
```

**Diagram sources**
- [discover.ts](file://miniprogram/pages/discover/discover.ts)
- [matches.ts](file://miniprogram/pages/matches/matches.ts)
- [match-card.ts](file://miniprogram/components/match-card/match-card.ts)

### iOS Integration

The iOS implementation includes comprehensive support for the new express interest tracking system:

```mermaid
sequenceDiagram
participant iOS as "iOS App"
participant Service as "MatchService"
participant API as "Backend API"
iOS->>Service : getExpressedInterests()
Service->>API : GET /match/expressed-interests
API-->>Service : ExpressedInterestsResponse
Service-->>iOS : Decoded ExpressInterestsResponse
iOS->>Service : declineMatch(matchID : )
Service->>API : POST /match/{matchID}/decline
API-->>Service : MatchDeclineResponse
Service-->>iOS : Updated Match Status
```

**Diagram sources**
- [Services.swift:811-814](file://ios/harmonix/harmonix/Services.swift#L811-L814)
- [Services.swift:826-829](file://ios/harmonix/harmonix/Services.swift#L826-L829)

**Section sources**
- [match.ts](file://frontend/src/api/match.ts)
- [Discover.tsx](file://frontend/src/pages/Discover.tsx)
- [Matches.tsx](file://frontend/src/pages/Matches.tsx)
- [MatchCard.tsx](file://frontend/src/components/MatchCard.tsx)
- [ReceivedInterests.tsx](file://frontend/src/pages/ReceivedInterests.tsx)
- [match.ts](file://miniprogram/api/match.ts)
- [discover.ts](file://miniprogram/pages/discover/discover.ts)
- [matches.ts](file://miniprogram/pages/matches/matches.ts)
- [match-card.ts](file://miniprogram/components/match-card/match-card.ts)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)

## Performance Considerations

### Database Optimization

The matching system employs several database optimization strategies:

- **Indexing Strategy**: Strategic indexing on frequently queried fields like user IDs and match status
- **Connection Pooling**: Efficient connection management for concurrent API requests
- **Query Optimization**: Optimized queries that minimize database load and response times
- **New Indexes**: Additional indexes on decline and seen timestamps for improved query performance

### Caching Strategy

Redis caching is utilized for frequently accessed data including user preferences, recent matches, and common lookup values to reduce database load and improve response times.

### Scalability Features

- **Asynchronous Processing**: Background tasks for heavy computations like scoring and analytics
- **Pagination Support**: Efficient pagination for large match lists
- **Lazy Loading**: Progressive loading of match details to improve initial page load times
- **Batch Operations**: Batch loading of user profiles and traits to avoid N+1 query problems

## Troubleshooting Guide

### Common Issues and Solutions

**Match Not Found Errors**: Occur when no suitable matches are available based on current preferences. Solution: Adjust preferences or wait for new users to join.

**Preference Validation Errors**: Generated when preference values are outside acceptable ranges. Solution: Ensure min_age ≤ max_age and array lengths ≤ 20.

**Database Connection Issues**: Temporary failures in database connectivity. Solution: Implement retry logic and graceful degradation.

**Performance Degradation**: Slow response times during peak usage. Solution: Monitor cache hit rates and optimize slow queries.

**Express Interest Tracking Issues**: Problems with interest status synchronization. Solution: Verify database column existence and check decline/read receipt logic.

### Error Handling Patterns

The system implements comprehensive error handling with specific error codes and messages that help both developers and users understand and resolve issues effectively.

**Updated** New error codes include `MATCH_DECLINE_FAILED` for decline operation failures and enhanced error handling for express interest tracking operations.

**Section sources**
- [match.py:54-64](file://backend/app/api/match.py#L54-L64)
- [match.py:72-81](file://backend/app/api/match.py#L72-L81)
- [match.py:89-97](file://backend/app/api/match.py#L89-L97)
- [match.py:172-177](file://backend/app/api/match.py#L172-L177)

## Conclusion

The Match and Discovery API provides a comprehensive, scalable solution for user matching and discovery within the Harmonix platform. Through its layered architecture, robust validation systems, and flexible preference management, it delivers a superior matching experience that balances algorithmic intelligence with user control.

**Updated** The introduction of the Express Interest Tracking System significantly enhances the platform's ability to provide transparent, real-time feedback on interest status and response tracking. This system enables users to maintain clear visibility into both incoming and outgoing interests, with detailed read receipts and response status indicators.

The system's emphasis on transparency, performance, and user experience positions it as a foundation for continued innovation in digital dating and social discovery platforms. Its modular design enables future enhancements while maintaining backward compatibility and system stability.

The enhanced filtering logic and comprehensive interest tracking capabilities ensure that users receive relevant, actionable match suggestions while maintaining full control over their matching experience.