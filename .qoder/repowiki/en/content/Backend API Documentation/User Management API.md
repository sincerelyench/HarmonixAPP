# User Management API

<cite>
**Referenced Files in This Document**
- [backend/app/api/user.py](file://backend/app/api/user.py)
- [backend/app/schemas/user.py](file://backend/app/schemas/user.py)
- [backend/app/services/user_modeling.py](file://backend/app/services/user_modeling.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/models/user.py](file://backend/app/models/user.py)
- [backend/tests/test_profile_avatar_api.py](file://backend/tests/test_profile_avatar_api.py)
- [backend/tests/test_user_api.py](file://backend/tests/test_user_api.py)
- [frontend/src/api/user.ts](file://frontend/src/api/user.ts)
- [frontend/src/pages/Profile.tsx](file://frontend/src/pages/Profile.tsx)
- [miniprogram/api/user.ts](file://miniprogram/api/user.ts)
- [miniprogram/pages/profile/profile.ts](file://miniprogram/pages/profile/profile.ts)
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
This document provides comprehensive API documentation for user profile and account management endpoints. It covers user registration, profile updates, personality trait management, avatar upload, profile completion tracking, and user data validation. It also includes practical examples for integrating with the profile UI and synchronizing user data across platforms.

## Project Structure
The user management system spans backend APIs, schemas, services, and models, along with frontend and mini-program integrations:
- Backend API routes define endpoints for user profiles and avatar uploads
- Schemas validate request/response payloads
- Services encapsulate business logic for user modeling and verification
- Frontend and mini-program clients consume these endpoints for UI integration

```mermaid
graph TB
subgraph "Backend"
API["API Routes<br/>user.py"]
Schema["Schemas<br/>user.py"]
Service["Services<br/>user_modeling.py<br/>verification_service.py"]
Model["Models<br/>user.py"]
end
subgraph "Frontend"
FE_API["FE API Client<br/>frontend/src/api/user.ts"]
FE_Profile["Profile Page<br/>frontend/src/pages/Profile.tsx"]
end
subgraph "Mini Program"
MP_API["MP API Client<br/>miniprogram/api/user.ts"]
MP_Profile["Profile Page<br/>miniprogram/pages/profile/profile.ts"]
end
API --> Service
API --> Schema
Service --> Model
FE_API --> API
FE_Profile --> FE_API
MP_API --> API
MP_Profile --> MP_API
```

**Diagram sources**
- [backend/app/api/user.py](file://backend/app/api/user.py)
- [backend/app/schemas/user.py](file://backend/app/schemas/user.py)
- [backend/app/services/user_modeling.py](file://backend/app/services/user_modeling.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/models/user.py](file://backend/app/models/user.py)
- [frontend/src/api/user.ts](file://frontend/src/api/user.ts)
- [frontend/src/pages/Profile.tsx](file://frontend/src/pages/Profile.tsx)
- [miniprogram/api/user.ts](file://miniprogram/api/user.ts)
- [miniprogram/pages/profile/profile.ts](file://miniprogram/pages/profile/profile.ts)

**Section sources**
- [backend/app/api/user.py](file://backend/app/api/user.py)
- [backend/app/schemas/user.py](file://backend/app/schemas/user.py)
- [backend/app/services/user_modeling.py](file://backend/app/services/user_modeling.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/models/user.py](file://backend/app/models/user.py)
- [frontend/src/api/user.ts](file://frontend/src/api/user.ts)
- [frontend/src/pages/Profile.tsx](file://frontend/src/pages/Profile.tsx)
- [miniprogram/api/user.ts](file://miniprogram/api/user.ts)
- [miniprogram/pages/profile/profile.ts](file://miniprogram/pages/profile/profile.ts)

## Core Components
- User Profile API: Provides retrieval and patching of user profiles, including nickname, gender, age, location, occupation, and avatar URL
- Relationship Profile API: Manages relationship-specific profile attributes
- Avatar Upload API: Handles secure avatar uploads to object storage and returns a public URL
- User Modeling Service: Central service for fetching and updating user profiles and associated personality traits
- Verification Service: Handles avatar storage and URL persistence
- Schemas: Define request/response models and validation rules

Key endpoints:
- GET /api/v1/user/{user_id} → Retrieve a user's profile
- PATCH /api/v1/user/me → Update the authenticated user's profile
- PATCH /api/v1/user/{user_id} → Update a specific user's profile (self-only)
- PATCH /api/v1/user/relationship-profile → Update relationship profile
- POST /api/v1/user/avatar → Upload avatar image

Validation highlights:
- UserProfilePatch enforces field constraints
- Avatar uploads are validated and stored securely
- Access control ensures users can only update their own profiles

**Section sources**
- [backend/app/api/user.py](file://backend/app/api/user.py)
- [backend/app/schemas/user.py](file://backend/app/schemas/user.py)
- [backend/app/services/user_modeling.py](file://backend/app/services/user_modeling.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)

## Architecture Overview
The user management flow integrates frontend clients with backend APIs and services. Clients send requests to the User API, which delegates to the User Modeling Service for profile operations and the Verification Service for avatar uploads. Responses are returned as structured models.

```mermaid
sequenceDiagram
participant Client as "Client App"
participant API as "User API"
participant UM as "User Modeling Service"
participant VS as "Verification Service"
participant Storage as "Object Storage"
Client->>API : "PATCH /user/me"
API->>UM : "patch_user_profile(payload)"
UM-->>API : "Updated User"
API-->>Client : "UserProfileResponse"
Client->>API : "POST /user/avatar"
API->>VS : "upload_avatar(file)"
VS->>Storage : "Store avatar"
Storage-->>VS : "File URL"
VS-->>API : "avatar_url"
API-->>Client : "AvatarUploadResponse"
```

**Diagram sources**
- [backend/app/api/user.py](file://backend/app/api/user.py)
- [backend/app/services/user_modeling.py](file://backend/app/services/user_modeling.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)

## Detailed Component Analysis

### User Profile Endpoints
Endpoints for retrieving and updating user profiles:
- GET /api/v1/user/{user_id}: Returns a user's profile including basic info and personality traits
- PATCH /api/v1/user/me: Updates the authenticated user's profile
- PATCH /api/v1/user/{user_id}: Updates a specific user's profile (self-only)
- PATCH /api/v1/user/relationship-profile: Updates relationship-specific profile attributes

Processing logic:
- Profile retrieval fetches user data and associated traits via the User Modeling Service
- Profile updates validate payload against UserProfilePatch and apply changes atomically
- Access control prevents modifying another user's profile

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "User API"
participant UM as "User Modeling Service"
Client->>API : "GET /user/{id}"
API->>UM : "get_user_profile(user_id)"
UM-->>API : "User + Traits"
API-->>Client : "UserProfileResponse"
Client->>API : "PATCH /user/me"
API->>UM : "patch_user_profile(user_id, payload)"
UM-->>API : "Updated User + Traits"
API-->>Client : "UserProfileResponse"
```

**Diagram sources**
- [backend/app/api/user.py](file://backend/app/api/user.py)
- [backend/app/services/user_modeling.py](file://backend/app/services/user_modeling.py)

**Section sources**
- [backend/app/api/user.py](file://backend/app/api/user.py)
- [backend/app/schemas/user.py](file://backend/app/schemas/user.py)
- [backend/app/services/user_modeling.py](file://backend/app/services/user_modeling.py)

### Avatar Upload Endpoint
Endpoint for uploading user avatars:
- POST /api/v1/user/avatar: Accepts multipart/form-data, validates file, stores in object storage, and persists the URL

Processing logic:
- Generates a unique object name under user_id/avatar/
- Stores file in object storage and returns a public URL
- Persists avatar_url on the user record

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "User API"
participant VS as "Verification Service"
participant Storage as "Object Storage"
Client->>API : "POST /user/avatar"
API->>VS : "upload_avatar(file)"
VS->>Storage : "Save file"
Storage-->>VS : "File URL"
VS-->>API : "avatar_url"
API-->>Client : "AvatarUploadResponse"
```

**Diagram sources**
- [backend/app/api/user.py](file://backend/app/api/user.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)

**Section sources**
- [backend/app/api/user.py](file://backend/app/api/user.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/models/user.py](file://backend/app/models/user.py)

### Personality Trait Management
Personality traits are managed alongside user profiles:
- Traits are fetched and returned with user profiles
- Updates to personality traits occur during profile patch operations
- Trait refresh mechanisms exist for dynamic updates

Integration points:
- UserProfileResponse includes trait data
- RelationshipProfilePatch supports relationship-specific trait adjustments

**Section sources**
- [backend/app/api/user.py](file://backend/app/api/user.py)
- [backend/app/schemas/user.py](file://backend/app/schemas/user.py)
- [backend/app/services/user_modeling.py](file://backend/app/services/user_modeling.py)

### Account Settings and Validation
Account settings include:
- Basic profile fields: nickname, gender, age, location, occupation
- Avatar URL management
- Verification status tracking

Validation and constraints:
- UserProfilePatch defines allowed fields and constraints
- Access control ensures self-only profile modifications
- Tests validate successful avatar retrieval and patching behavior

**Section sources**
- [backend/app/schemas/user.py](file://backend/app/schemas/user.py)
- [backend/tests/test_profile_avatar_api.py](file://backend/tests/test_profile_avatar_api.py)
- [backend/tests/test_user_api.py](file://backend/tests/test_user_api.py)

### Frontend Integration Examples
Frontend clients integrate with user management endpoints:
- Profile page fetches and displays user data
- Avatar upload triggers the avatar endpoint and updates UI state
- Error handling displays meaningful messages to users

Example integration points:
- Fetch user profile and render fields
- Handle avatar upload progress and error states
- Persist avatar URL after successful upload

**Section sources**
- [frontend/src/api/user.ts](file://frontend/src/api/user.ts)
- [frontend/src/pages/Profile.tsx](file://frontend/src/pages/Profile.tsx)

### Mini Program Integration Examples
Mini program clients mirror frontend behavior:
- Profile page renders user data and avatar
- Avatar upload uses platform-appropriate file picker and upload flow
- Synchronization ensures consistent state across platforms

**Section sources**
- [miniprogram/api/user.ts](file://miniprogram/api/user.ts)
- [miniprogram/pages/profile/profile.ts](file://miniprogram/pages/profile/profile.ts)

## Dependency Analysis
The user management system exhibits clean separation of concerns:
- API routes depend on services for business logic
- Services depend on models for persistence
- Schemas validate inputs and outputs
- Frontend and mini-program clients depend on API routes

```mermaid
graph LR
API["API Routes"] --> UM["User Modeling Service"]
API --> VS["Verification Service"]
UM --> Model["User Model"]
VS --> Storage["Object Storage"]
FE["Frontend Client"] --> API
MP["Mini Program Client"] --> API
```

**Diagram sources**
- [backend/app/api/user.py](file://backend/app/api/user.py)
- [backend/app/services/user_modeling.py](file://backend/app/services/user_modeling.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/models/user.py](file://backend/app/models/user.py)
- [frontend/src/api/user.ts](file://frontend/src/api/user.ts)
- [miniprogram/api/user.ts](file://miniprogram/api/user.ts)

**Section sources**
- [backend/app/api/user.py](file://backend/app/api/user.py)
- [backend/app/services/user_modeling.py](file://backend/app/services/user_modeling.py)
- [backend/app/services/verification_service.py](file://backend/app/services/verification_service.py)
- [backend/app/models/user.py](file://backend/app/models/user.py)
- [frontend/src/api/user.ts](file://frontend/src/api/user.ts)
- [miniprogram/api/user.ts](file://miniprogram/api/user.ts)

## Performance Considerations
- Minimize redundant profile queries by caching recent responses
- Batch avatar uploads where appropriate to reduce network overhead
- Use pagination for large datasets (traits, conversations) when extending endpoints
- Optimize object storage URLs for CDN delivery

## Troubleshooting Guide
Common issues and resolutions:
- Authentication failures: Ensure access tokens are present and valid for protected endpoints
- Avatar upload errors: Verify file type and size limits; confirm object storage connectivity
- Profile update conflicts: Handle concurrent updates with optimistic locking or retry logic
- CORS issues: Configure cross-origin policies for frontend and mini-program clients

Validation references:
- UserProfilePatch constraints and allowed fields
- Avatar upload success and failure scenarios
- Profile retrieval and patching behavior

**Section sources**
- [backend/app/schemas/user.py](file://backend/app/schemas/user.py)
- [backend/tests/test_profile_avatar_api.py](file://backend/tests/test_profile_avatar_api.py)
- [backend/tests/test_user_api.py](file://backend/tests/test_user_api.py)

## Conclusion
The user management API provides a robust foundation for profile and account operations, including avatar handling and personality trait integration. Its modular design enables seamless frontend and mini-program integrations while maintaining strong validation and access controls.

## Appendices
- API endpoint summary and request/response models
- Client integration patterns for React and Mini Program environments
- Testing strategies and coverage for critical flows