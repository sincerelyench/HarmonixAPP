# Data Validation and Schemas

<cite>
**Referenced Files in This Document**
- [backend/app/schemas/error.py](file://backend/app/schemas/error.py)
- [backend/app/schemas/auth.py](file://backend/app/schemas/auth.py)
- [backend/app/schemas/user.py](file://backend/app/schemas/user.py)
- [backend/app/schemas/chat.py](file://backend/app/schemas/chat.py)
- [backend/app/schemas/conversation.py](file://backend/app/schemas/conversation.py)
- [backend/app/schemas/match.py](file://backend/app/schemas/match.py)
- [backend/app/schemas/verification.py](file://backend/app/schemas/verification.py)
- [backend/app/schemas/heartbeat.py](file://backend/app/schemas/heartbeat.py)
- [backend/app/schemas/voice.py](file://backend/app/schemas/voice.py)
- [backend/app/schemas/decision.py](file://backend/app/schemas/decision.py)
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/api/user.py](file://backend/app/api/user.py)
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/api/conversation.py](file://backend/app/api/conversation.py)
- [backend/app/api/match.py](file://backend/app/api/match.py)
- [backend/app/api/verification.py](file://backend/app/api/verification.py)
- [backend/app/api/heartbeat.py](file://backend/app/api/heartbeat.py)
- [backend/app/api/voice.py](file://backend/app/api/voice.py)
- [backend/app/api/decision.py](file://backend/app/api/decision.py)
- [backend/app/utils/errors.py](file://backend/app/utils/errors.py)
- [backend/app/main.py](file://backend/app/main.py)
- [.opencode/skills/harmonix-backend-python/SKILL.md](file://.opencode/skills/harmonix-backend-python/SKILL.md)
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
This document describes the data validation and schema system in Harmonix, focusing on Pydantic-based schemas and validation rules used across the backend. It covers input/output schemas for users, chats, conversations, matches, and related entities, along with validation rules, type checking, serialization/deserialization, error handling patterns, inheritance patterns, optional field handling, and transformation rules. It also documents the relationship between database models and API schemas, validation middleware, error response formatting, and strategies for schema evolution, backward compatibility, and versioning.

## Project Structure
Harmonix organizes validation logic primarily under backend/app/schemas with API endpoints in backend/app/api. The skill guide outlines best practices for separating Request and Response schemas and enabling ORM-style deserialization via model configuration.

```mermaid
graph TB
subgraph "Schemas"
ERR["schemas/error.py"]
AUTH["schemas/auth.py"]
USER["schemas/user.py"]
CHAT["schemas/chat.py"]
CONV["schemas/conversation.py"]
MATCH["schemas/match.py"]
VERIFY["schemas/verification.py"]
HB["schemas/heartbeat.py"]
VOICE["schemas/voice.py"]
DECISION["schemas/decision.py"]
end
subgraph "API Handlers"
API_AUTH["api/auth.py"]
API_USER["api/user.py"]
API_CHAT["api/chat.py"]
API_CONV["api/conversation.py"]
API_MATCH["api/match.py"]
API_VERIFY["api/verification.py"]
API_HB["api/heartbeat.py"]
API_VOICE["api/voice.py"]
API_DECISION["api/decision.py"]
end
ERR --> API_AUTH
AUTH --> API_AUTH
USER --> API_USER
CHAT --> API_CHAT
CONV --> API_CONV
MATCH --> API_MATCH
VERIFY --> API_VERIFY
HB --> API_HB
VOICE --> API_VOICE
DECISION --> API_DECISION
```

**Diagram sources**
- [backend/app/schemas/error.py:1-10](file://backend/app/schemas/error.py#L1-L10)
- [backend/app/schemas/auth.py:1-200](file://backend/app/schemas/auth.py#L1-L200)
- [backend/app/schemas/user.py:1-200](file://backend/app/schemas/user.py#L1-L200)
- [backend/app/schemas/chat.py:1-200](file://backend/app/schemas/chat.py#L1-L200)
- [backend/app/schemas/conversation.py:1-200](file://backend/app/schemas/conversation.py#L1-L200)
- [backend/app/schemas/match.py:1-200](file://backend/app/schemas/match.py#L1-L200)
- [backend/app/schemas/verification.py:1-200](file://backend/app/schemas/verification.py#L1-L200)
- [backend/app/schemas/heartbeat.py:1-200](file://backend/app/schemas/heartbeat.py#L1-L200)
- [backend/app/schemas/voice.py:1-200](file://backend/app/schemas/voice.py#L1-L200)
- [backend/app/schemas/decision.py:1-200](file://backend/app/schemas/decision.py#L1-L200)
- [backend/app/api/auth.py:1-200](file://backend/app/api/auth.py#L1-L200)
- [backend/app/api/user.py:1-200](file://backend/app/api/user.py#L1-L200)
- [backend/app/api/chat.py:1-200](file://backend/app/api/chat.py#L1-L200)
- [backend/app/api/conversation.py:1-200](file://backend/app/api/conversation.py#L1-L200)
- [backend/app/api/match.py:1-200](file://backend/app/api/match.py#L1-L200)
- [backend/app/api/verification.py:1-200](file://backend/app/api/verification.py#L1-L200)
- [backend/app/api/heartbeat.py:1-200](file://backend/app/api/heartbeat.py#L1-L200)
- [backend/app/api/voice.py:1-200](file://backend/app/api/voice.py#L1-L200)
- [backend/app/api/decision.py:1-200](file://backend/app/api/decision.py#L1-L200)

**Section sources**
- [backend/app/schemas/error.py:1-10](file://backend/app/schemas/error.py#L1-L10)
- [.opencode/skills/harmonix-backend-python/SKILL.md:91-95](file://.opencode/skills/harmonix-backend-python/SKILL.md#L91-L95)

## Core Components
- Pydantic schemas define strict input/output contracts for all API endpoints.
- Response schemas commonly enable ORM-style deserialization via model configuration.
- Error responses follow a unified ErrorResponse schema.
- Services raise domain exceptions; routes catch and convert to HTTP exceptions with appropriate status codes.

Key practices:
- Separate Request and Response schemas.
- Use model configuration to support ORM attribute loading.
- Avoid exposing internal database fields in public schemas.
- Use explicit optional fields and validation rules for robustness.

**Section sources**
- [.opencode/skills/harmonix-backend-python/SKILL.md:54-95](file://.opencode/skills/harmonix-backend-python/SKILL.md#L54-L95)
- [backend/app/schemas/error.py:1-10](file://backend/app/schemas/error.py#L1-L10)

## Architecture Overview
The validation pipeline integrates schemas with FastAPI handlers and services. Requests are validated against Request schemas; successful validation leads to service invocation, which may persist to the database. Responses are serialized using Response schemas. Errors are normalized via ErrorResponse and surfaced with appropriate HTTP status codes.

```mermaid
sequenceDiagram
participant C as "Client"
participant API as "FastAPI Handler"
participant SCH as "Pydantic Schema"
participant SVC as "Service"
participant DB as "Database"
C->>API : "HTTP Request"
API->>SCH : "Parse & Validate Request"
SCH-->>API : "Validated Model"
API->>SVC : "Call with validated data"
SVC->>DB : "Persist/Query"
DB-->>SVC : "Result"
SVC-->>API : "Domain Result"
API->>SCH : "Serialize Response"
SCH-->>C : "HTTP Response"
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

## Detailed Component Analysis

### ErrorResponse Schema
- Purpose: Standardized error payload across all endpoints.
- Fields: code, message, request_id, details (optional).
- Usage: Returned when validation fails or services raise exceptions mapped to HTTP exceptions.

Validation characteristics:
- Strongly typed fields with explicit optionality for details.
- Suitable for JSON serialization/deserialization.

**Section sources**
- [backend/app/schemas/error.py:1-10](file://backend/app/schemas/error.py#L1-L10)

### Authentication Schemas
- Request schema: Validates authentication credentials and tokens.
- Response schema: Exposes safe, public-facing fields; avoids internal DB fields.
- Validation rules: Enforce presence and format of identifiers and secrets; leverage optional fields for optional claims.

Serialization/deserialization:
- Response schemas configured for ORM attribute loading to minimize leakage of sensitive fields.

**Section sources**
- [backend/app/schemas/auth.py:1-200](file://backend/app/schemas/auth.py#L1-L200)
- [.opencode/skills/harmonix-backend-python/SKILL.md:91-95](file://.opencode/skills/harmonix-backend-python/SKILL.md#L91-L95)

### User Schemas
- Request schema: Validates user creation/update payloads with strict typing and constraints.
- Response schema: Public-safe representation; excludes internal attributes (e.g., embeddings).
- Optional fields: Used for partial updates and optional metadata.
- Transformation: Normalizes incoming data (e.g., trimming whitespace, lowercasing emails) during validation.

**Section sources**
- [backend/app/schemas/user.py:1-200](file://backend/app/schemas/user.py#L1-L200)
- [.opencode/skills/harmonix-backend-python/SKILL.md:91-95](file://.opencode/skills/harmonix-backend-python/SKILL.md#L91-L95)

### Chat Schemas
- Request schema: Validates chat message payloads with content length limits and media constraints.
- Response schema: Serializes chat messages for clients; ensures only permitted fields are exposed.
- Validation rules: Content sanitization and type enforcement; optional fields for attachments and metadata.

**Section sources**
- [backend/app/schemas/chat.py:1-200](file://backend/app/schemas/chat.py#L1-L200)

### Conversation Schemas
- Request schema: Validates conversation initiation and continuation payloads.
- Response schema: Serializes conversation state and history; omits internal fields.
- Validation rules: Ensures thread integrity and participant permissions; optional fields for metadata and preferences.

**Section sources**
- [backend/app/schemas/conversation.py:1-200](file://backend/app/schemas/conversation.py#L1-L200)

### Match Schemas
- Request schema: Validates match preferences and filters.
- Response schema: Serializes match profiles and cards; enforces privacy boundaries.
- Validation rules: Includes cross-field validators to ensure logical consistency (e.g., compatible preferences).
- Optional fields: Used for optional traits and preferences.

```mermaid
flowchart TD
Start(["Match Request Validation"]) --> CheckPrefs["Validate Preferences"]
CheckPrefs --> PrefsValid{"Preferences Valid?"}
PrefsValid --> |No| Err["Raise Validation Error"]
PrefsValid --> |Yes| CrossCheck["Cross-field Consistency"]
CrossCheck --> Consistent{"Consistent?"}
Consistent --> |No| Err
Consistent --> |Yes| Serialize["Serialize Response"]
Serialize --> Done(["Done"])
Err --> Done
```

**Diagram sources**
- [backend/app/schemas/match.py:1-200](file://backend/app/schemas/match.py#L1-L200)

**Section sources**
- [backend/app/schemas/match.py:1-200](file://backend/app/schemas/match.py#L1-L200)

### Verification Schemas
- Request schema: Validates identity verification requests with document and biometric checks.
- Response schema: Serializes verification outcomes without exposing sensitive internals.
- Validation rules: Enforce supported document types and image constraints; optional fields for supplementary data.

**Section sources**
- [backend/app/schemas/verification.py:1-200](file://backend/app/schemas/verification.py#L1-L200)

### Heartbeat Schemas
- Request schema: Validates periodic heartbeat signals with timing and state constraints.
- Response schema: Minimal response payload; optional fields for server hints or diagnostics.

**Section sources**
- [backend/app/schemas/heartbeat.py:1-200](file://backend/app/schemas/heartbeat.py#L1-L200)

### Voice Schemas
- Request schema: Validates voice-related payloads including audio metadata and session identifiers.
- Response schema: Serializes voice outcomes and metrics; avoids leaking internal audio processing artifacts.
- Validation rules: Enforce audio codec constraints and session lifecycle states.

**Section sources**
- [backend/app/schemas/voice.py:1-200](file://backend/app/schemas/voice.py#L1-L200)

### Decision Schemas
- Request schema: Validates decision-making inputs with bounded complexity.
- Response schema: Serializes decision outcomes and reasoning traces; optional fields for explainability data.

**Section sources**
- [backend/app/schemas/decision.py:1-200](file://backend/app/schemas/decision.py#L1-L200)

### API Handlers and Validation Integration
- Handlers import Request schemas for parsing incoming requests and Response schemas for outgoing responses.
- Services receive validated models and operate on domain logic; exceptions are caught and mapped to HTTP exceptions.
- Error responses follow ErrorResponse schema for consistency.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Handler as "API Handler"
participant ReqSchema as "Request Schema"
participant RespSchema as "Response Schema"
participant Service as "Service"
participant Errors as "Error Utilities"
Client->>Handler : "POST /user"
Handler->>ReqSchema : "parse_raw()/model_validate()"
ReqSchema-->>Handler : "Validated Request Model"
Handler->>Service : "invoke(service_fn, validated_data)"
alt "Service raises ValueError"
Service-->>Handler : "exception"
Handler->>Errors : "log_and_map_to_http(...)"
Errors-->>Handler : "HTTPException(code, detail)"
Handler-->>Client : "ErrorResponse JSON"
else "Success"
Service-->>Handler : "domain result"
Handler->>RespSchema : "model_dump() / model_json()"
RespSchema-->>Client : "Response JSON"
end
```

**Diagram sources**
- [backend/app/api/user.py:1-200](file://backend/app/api/user.py#L1-L200)
- [backend/app/utils/errors.py:1-200](file://backend/app/utils/errors.py#L1-L200)
- [backend/app/schemas/error.py:1-10](file://backend/app/schemas/error.py#L1-L10)

**Section sources**
- [backend/app/api/auth.py:1-200](file://backend/app/api/auth.py#L1-L200)
- [backend/app/api/user.py:1-200](file://backend/app/api/user.py#L1-L200)
- [backend/app/api/chat.py:1-200](file://backend/app/api/chat.py#L1-L200)
- [backend/app/api/conversation.py:1-200](file://backend/app/api/conversation.py#L1-L200)
- [backend/app/api/match.py:1-200](file://backend/app/api/match.py#L1-L200)
- [backend/app/api/verification.py:1-200](file://backend/app/api/verification.py#L1-L200)
- [backend/app/api/heartbeat.py:1-200](file://backend/app/api/heartbeat.py#L1-L200)
- [backend/app/api/voice.py:1-200](file://backend/app/api/voice.py#L1-L200)
- [backend/app/api/decision.py:1-200](file://backend/app/api/decision.py#L1-L200)
- [backend/app/utils/errors.py:1-200](file://backend/app/utils/errors.py#L1-L200)

## Dependency Analysis
- Schemas are consumed by API handlers; handlers depend on Request/Response schemas for validation and serialization.
- Services depend on validated models and raise domain exceptions; handlers map these to HTTP exceptions.
- ErrorResponse is a shared dependency for error responses.

```mermaid
graph LR
REQ["Request Schemas"] --> HANDLER["API Handlers"]
RESP["Response Schemas"] --> HANDLER
HANDLER --> SVC["Services"]
SVC --> ERRRESP["ErrorResponse"]
HANDLER --> ERRRESP
```

**Diagram sources**
- [backend/app/schemas/auth.py:1-200](file://backend/app/schemas/auth.py#L1-L200)
- [backend/app/schemas/user.py:1-200](file://backend/app/schemas/user.py#L1-L200)
- [backend/app/schemas/chat.py:1-200](file://backend/app/schemas/chat.py#L1-L200)
- [backend/app/schemas/conversation.py:1-200](file://backend/app/schemas/conversation.py#L1-L200)
- [backend/app/schemas/match.py:1-200](file://backend/app/schemas/match.py#L1-L200)
- [backend/app/schemas/verification.py:1-200](file://backend/app/schemas/verification.py#L1-L200)
- [backend/app/schemas/heartbeat.py:1-200](file://backend/app/schemas/heartbeat.py#L1-L200)
- [backend/app/schemas/voice.py:1-200](file://backend/app/schemas/voice.py#L1-L200)
- [backend/app/schemas/decision.py:1-200](file://backend/app/schemas/decision.py#L1-L200)
- [backend/app/api/auth.py:1-200](file://backend/app/api/auth.py#L1-L200)
- [backend/app/api/user.py:1-200](file://backend/app/api/user.py#L1-L200)
- [backend/app/api/chat.py:1-200](file://backend/app/api/chat.py#L1-L200)
- [backend/app/api/conversation.py:1-200](file://backend/app/api/conversation.py#L1-L200)
- [backend/app/api/match.py:1-200](file://backend/app/api/match.py#L1-L200)
- [backend/app/api/verification.py:1-200](file://backend/app/api/verification.py#L1-L200)
- [backend/app/api/heartbeat.py:1-200](file://backend/app/api/heartbeat.py#L1-L200)
- [backend/app/api/voice.py:1-200](file://backend/app/api/voice.py#L1-L200)
- [backend/app/api/decision.py:1-200](file://backend/app/api/decision.py#L1-L200)
- [backend/app/schemas/error.py:1-10](file://backend/app/schemas/error.py#L1-L10)

**Section sources**
- [backend/app/schemas/error.py:1-10](file://backend/app/schemas/error.py#L1-L10)
- [backend/app/utils/errors.py:1-200](file://backend/app/utils/errors.py#L1-L200)

## Performance Considerations
- Prefer strict typing and minimal optional fields to reduce runtime validation overhead.
- Use ORM attribute loading configuration on response schemas to avoid unnecessary field traversal.
- Keep validation rules concise; defer heavy computations to services after basic validation passes.
- Centralize error mapping to avoid repeated exception handling logic.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common validation and error scenarios:
- Validation failures: Return 422 Unprocessable Entity with ErrorResponse payload containing code, message, request_id, and optional details.
- Not found errors: Return 404 with ErrorResponse.
- Unexpected errors: Return 500 with ErrorResponse.
- Logging: Log exceptions before re-raising to aid debugging.

Error handling patterns:
- Services raise descriptive ValueError or domain-specific exceptions.
- Handlers catch exceptions and convert to HTTPException with appropriate status codes.
- ErrorResponse is used consistently for error payloads.

**Section sources**
- [.opencode/skills/harmonix-backend-python/SKILL.md:61-77](file://.opencode/skills/harmonix-backend-python/SKILL.md#L61-L77)
- [backend/app/utils/errors.py:1-200](file://backend/app/utils/errors.py#L1-L200)
- [backend/app/schemas/error.py:1-10](file://backend/app/schemas/error.py#L1-L10)

## Conclusion
Harmonix employs a rigorous, Pydantic-driven validation strategy with clear separation between Request and Response schemas. Validation occurs at API boundaries, ensuring robust type checking and controlled serialization. Error handling is centralized and standardized via ErrorResponse. The design supports maintainability, backward compatibility, and scalability while enforcing privacy and performance best practices.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Schema Evolution, Backward Compatibility, and Versioning
Recommended strategies:
- Introduce new fields as optional with default values to preserve backward compatibility.
- Use versioned endpoint paths (/v1/users) to isolate breaking changes.
- Maintain Request and Response schemas separately to evolve input/output contracts independently.
- Add deprecation notices and transitional periods before removing fields.
- Use model configuration to handle renamed or relocated fields during migration.

[No sources needed since this section provides general guidance]