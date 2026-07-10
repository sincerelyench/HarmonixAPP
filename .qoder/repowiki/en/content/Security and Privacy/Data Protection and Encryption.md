# Data Protection and Encryption

<cite>
**Referenced Files in This Document**
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/schema.sql](file://backend/app/db/schema.sql)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/api/voice.py](file://backend/app/api/voice.py)
- [backend/app/api/conversation.py](file://backend/app/api/conversation.py)
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/api/auth.py](file://backend/app/api/auth.py)
- [backend/app/services/memory_service.py](file://backend/app/services/memory_service.py)
- [backend/app/services/voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [backend/app/services/voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)
- [backend/app/services/conversation_service.py](file://backend/app/services/conversation_service.py)
- [backend/app/utils/embedding.py](file://backend/app/utils/embedding.py)
- [backend/scripts/verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)
- [docs/doubao-voice-auth-research.md](file://docs/doubao-voice-auth-research.md)
- [docs/voice-control-plane.md](file://docs/voice-control-plane.md)
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [ios/harmonix/harmonix/VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [ios/harmonix/harmonix/RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [ios/harmonix/harmonix/GzipCodec.swift](file://ios/harmonix/harmonix/GzipCodec.swift)
- [ios/harmonix/harmonix/UnifiedChatView.swift](file://ios/harmonix/harmonix/UnifiedChatView.swift)
- [ios/harmonix/harmonix/Models.swift](file://ios/harmonix/harmonix/Models.swift)
- [ios/harmonix/harmonix/SyncedMemoryStore.swift](file://ios/harmonix/harmonix/SyncedMemoryStore.swift)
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
This document describes how Harmonix protects data at rest and in transit, secures storage, and handles sensitive information across the backend, iOS client, and voice/data services. It covers TLS configuration, database and Redis connectivity, encryption of voice data and embeddings, conversation history security, anonymization and retention policies, and secure deletion procedures. Guidance is grounded in the repository’s configuration, APIs, services, and design documents.

## Project Structure
Harmonix comprises:
- Backend (Python/FastAPI): API endpoints, services, database and Redis clients, embedding utilities, and configuration.
- iOS client (Swift): Secure local storage via Keychain, voice control plane integration, real-time engine, and memory synchronization.
- Voice and conversation services: ingestion, redaction, and ledger management.
- Documentation: voice control plane and authentication research.

```mermaid
graph TB
subgraph "Backend"
CFG["Config<br/>TLS/DB/Redis settings"]
API_VOICE["Voice API"]
API_CONV["Conversation API"]
API_CHAT["Chat API"]
SVC_MEM["Memory Service"]
SVC_VOICE_MEM["Voice Memory Service"]
SVC_VOICE_LEDGER["Voice Ledger Service"]
SVC_CONV["Conversation Service"]
UTIL_EMB["Embedding Utils"]
DB["PostgreSQL"]
REDIS["Redis"]
end
subgraph "iOS"
KEYCHAIN["KeychainStore"]
VCPC["VoiceControlPlaneClient"]
RTC["RealtimeEngineController"]
SYNC["SyncedMemoryStore"]
end
CLIENT["Client Apps"] --> API_VOICE
CLIENT --> API_CONV
CLIENT --> API_CHAT
API_VOICE --> SVC_VOICE_LEDGER
API_VOICE --> SVC_VOICE_MEM
API_CONV --> SVC_CONV
API_CHAT --> SVC_MEM
SVC_VOICE_LEDGER --> DB
SVC_VOICE_MEM --> DB
SVC_CONV --> DB
SVC_MEM --> DB
SVC_MEM --> REDIS
KEYCHAIN --> VCPC
VCPC --> RTC
SYNC --> DB
```

**Diagram sources**
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/api/voice.py](file://backend/app/api/voice.py)
- [backend/app/api/conversation.py](file://backend/app/api/conversation.py)
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/services/memory_service.py](file://backend/app/services/memory_service.py)
- [backend/app/services/voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [backend/app/services/voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)
- [backend/app/services/conversation_service.py](file://backend/app/services/conversation_service.py)
- [backend/app/utils/embedding.py](file://backend/app/utils/embedding.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [ios/harmonix/harmonix/VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [ios/harmonix/harmonix/RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [ios/harmonix/harmonix/SyncedMemoryStore.swift](file://ios/harmonix/harmonix/SyncedMemoryStore.swift)

**Section sources**
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/api/voice.py](file://backend/app/api/voice.py)
- [backend/app/api/conversation.py](file://backend/app/api/conversation.py)
- [backend/app/api/chat.py](file://backend/app/api/chat.py)
- [backend/app/services/memory_service.py](file://backend/app/services/memory_service.py)
- [backend/app/services/voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [backend/app/services/voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)
- [backend/app/services/conversation_service.py](file://backend/app/services/conversation_service.py)
- [backend/app/utils/embedding.py](file://backend/app/utils/embedding.py)
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [ios/harmonix/harmonix/VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [ios/harmonix/harmonix/RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [ios/harmonix/harmonix/SyncedMemoryStore.swift](file://ios/harmonix/harmonix/SyncedMemoryStore.swift)

## Core Components
- TLS and transport security: backend enforces HTTPS/TLS for external endpoints and validates WebSocket handshakes; iOS uses secure connections and avoids persisting provider credentials.
- Database and cache: PostgreSQL for structured data; Redis for ephemeral caching; both configured via environment-driven settings.
- Sensitive data handling: automatic redaction of PII/partial secrets; strict ingestion rules for voice sessions; deterministic embedding generation.
- Conversation and memory security: canonical history only from finalized turns; soft-deletion of stale memories; anonymization of stored content.
- Voice data protection: provider credentials returned via backend bootstrap, kept in-memory, and not persisted; audio chunks are not ingested into canonical history.

**Section sources**
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [backend/app/services/memory_service.py](file://backend/app/services/memory_service.py)
- [docs/voice-control-plane.md](file://docs/voice-control-plane.md)
- [docs/doubao-voice-auth-research.md](file://docs/doubao-voice-auth-research.md)
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)

## Architecture Overview
The system separates concerns across backend APIs, services, and clients:
- Backend exposes endpoints for voice, conversation, and chat, backed by PostgreSQL and Redis.
- iOS integrates with the voice control plane, storing minimal secrets in Keychain and keeping provider credentials in-memory.
- Voice ingestion adheres to strict data policy: only finalized turns and metadata are persisted; audio chunks and partial transcripts are excluded from canonical history.

```mermaid
sequenceDiagram
participant Client as "Client App"
participant VoiceAPI as "Voice API"
participant VoiceLedger as "Voice Ledger Service"
participant VoiceMem as "Voice Memory Service"
participant DB as "PostgreSQL"
Client->>VoiceAPI : "POST /voice/session/bootstrap"
VoiceAPI->>VoiceLedger : "Create/validate session"
VoiceAPI-->>Client : "Provider metadata (in-memory)"
Client->>VoiceAPI : "POST /voice/session/ : id/finalize"
VoiceAPI->>VoiceMem : "Write committed turns"
VoiceMem->>DB : "Persist canonical history"
VoiceAPI-->>Client : "Finalized session"
```

**Diagram sources**
- [backend/app/api/voice.py](file://backend/app/api/voice.py)
- [backend/app/services/voice_ledger_service.py](file://backend/app/services/voice_ledger_service.py)
- [backend/app/services/voice_memory_service.py](file://backend/app/services/voice_memory_service.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)

## Detailed Component Analysis

### TLS and Transport Security
- Backend TLS: The backend enforces HTTPS/TLS for API exposure and validates WebSocket handshakes. A diagnostic script demonstrates disabling certificate checks for testing; production should enforce certificate validation.
- iOS voice transport: The voice control plane design emphasizes a direct provider path and explicit provider configuration failure semantics, reducing reliance on backend audio proxies.

```mermaid
flowchart TD
Start(["Outbound Request"]) --> BuildCtx["Build SSL context"]
BuildCtx --> SetVerify["Set verify_mode and hostname check"]
SetVerify --> ConnectWS["Connect to WebSocket endpoint"]
ConnectWS --> HandshakeOK{"Handshake OK?"}
HandshakeOK --> |Yes| Proceed["Proceed with secure session"]
HandshakeOK --> |No| Fail["Fail with error details"]
```

**Diagram sources**
- [backend/scripts/verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)

**Section sources**
- [backend/scripts/verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)
- [docs/voice-control-plane.md](file://docs/voice-control-plane.md)

### Database Encryption and Access Control
- PostgreSQL: Structured data is stored in PostgreSQL tables managed by SQLAlchemy models. Environment-driven configuration controls connection parameters and TLS behavior.
- Redis: Used for ephemeral caching; configured via environment settings.
- Access control: Services operate within transactions and leverage ORM abstractions; no direct SQL injection vectors observed in reviewed files.

```mermaid
graph LR
CFG["Config Settings"] --> DB["PostgreSQL"]
CFG --> RDS["Redis"]
SVC["Services"] --> DB
SVC --> RDS
```

**Diagram sources**
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)

**Section sources**
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)

### Voice Data Protection
- Credential distribution: Provider credentials are returned by the backend during voice session bootstrap and must be kept in-memory only; they are not persisted to disk.
- Authentication method: Token-based provider authentication is preferred over signature-based approaches to reduce secret exposure on the client.
- Data policy: Canonical history is derived from committed voice turns; audio chunks and partial transcripts are not ingested into canonical history.

```mermaid
sequenceDiagram
participant IOS as "iOS Client"
participant Backend as "Backend"
participant Provider as "Voice Provider"
IOS->>Backend : "GET /voice/session/bootstrap"
Backend-->>IOS : "Provider metadata (token-based)"
IOS->>Provider : "Direct connect with in-memory credentials"
IOS->>Backend : "Commit finalized turns"
Backend-->>IOS : "Acknowledge and finalize"
```

**Diagram sources**
- [docs/doubao-voice-auth-research.md](file://docs/doubao-voice-auth-research.md)
- [docs/voice-control-plane.md](file://docs/voice-control-plane.md)

**Section sources**
- [docs/doubao-voice-auth-research.md](file://docs/doubao-voice-auth-research.md)
- [docs/voice-control-plane.md](file://docs/voice-control-plane.md)

### Embedding Data Protection
- Deterministic embeddings: Embeddings are generated deterministically from text using hashing and normalization. This ensures reproducibility without leaking secrets.
- Vector storage: Embeddings are stored with timestamps and updated on conflict to prevent duplication anomalies.

```mermaid
flowchart TD
Input["Text Input"] --> Hash["Hash text"]
Hash --> Seed["Seed PRNG"]
Seed --> Sample["Sample random vector"]
Sample --> Normalize["L2 normalize"]
Normalize --> Store["Store embedding with timestamp"]
```

**Diagram sources**
- [backend/app/utils/embedding.py](file://backend/app/utils/embedding.py)
- [backend/app/services/user_modeling.py](file://backend/app/services/user_modeling.py)

**Section sources**
- [backend/app/utils/embedding.py](file://backend/app/utils/embedding.py)
- [backend/app/services/user_modeling.py](file://backend/app/services/user_modeling.py)

### Conversation History Security
- Canonical history: Only committed voice turns are written into the unified AI conversation ledger; partial or interrupted content is excluded.
- Memory lifecycle: Stale memories are soft-deleted by confidence and creation time to manage capacity and reduce retention of outdated data.

```mermaid
flowchart TD
Start(["Memory Write"]) --> Validate["Validate confidence threshold"]
Validate --> Redact["Redact sensitive content"]
Redact --> Persist["Persist to DB"]
Persist --> Evict{"Exceeds cap?"}
Evict --> |Yes| SoftDelete["Soft-delete oldest-lowest-confidence"]
Evict --> |No| Done["Done"]
SoftDelete --> Done
```

**Diagram sources**
- [backend/app/services/memory_service.py](file://backend/app/services/memory_service.py)

**Section sources**
- [docs/voice-control-plane.md](file://docs/voice-control-plane.md)
- [backend/app/services/memory_service.py](file://backend/app/services/memory_service.py)

### Secure Storage Mechanisms
- iOS Keychain: Secrets are stored securely using the iOS Keychain service with generic password items keyed by service and account identifiers.
- In-memory provider credentials: iOS retains provider credentials only for the active voice session and avoids persistent storage unless absolutely necessary.

```mermaid
classDiagram
class KeychainStore {
+shared : KeychainStore
+set(value, key) void
+get(key) String?
}
```

**Diagram sources**
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)

**Section sources**
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [docs/doubao-voice-auth-research.md](file://docs/doubao-voice-auth-research.md)

### Sensitive Data Handling Practices
- Automatic redaction: Sensitive patterns (phone numbers, IDs, emails, passwords) are redacted before persistence.
- Minimal ingestion: Voice ingestion excludes audio chunks, partial transcripts, and token deltas from canonical history.
- Anonymization: Content and descriptions are sanitized prior to storage.

```mermaid
flowchart TD
Ingest["Ingest content"] --> Detect["Detect sensitive patterns"]
Detect --> Replace["Replace with redaction marker"]
Replace --> Store["Store sanitized content"]
```

**Diagram sources**
- [backend/app/services/memory_service.py](file://backend/app/services/memory_service.py)

**Section sources**
- [backend/app/services/memory_service.py](file://backend/app/services/memory_service.py)
- [docs/voice-control-plane.md](file://docs/voice-control-plane.md)

### Data Retention Policies and Secure Deletion
- Retention boundaries: Canonical history is restricted to finalized turns; partial or interrupted content is not retained.
- Capacity management: Soft-deletion of stale memories reduces long-term footprint.
- Secure deletion: Soft-delete flagging prevents immediate physical erasure; combined with retention boundaries, minimizes data exposure.

```mermaid
stateDiagram-v2
[*] --> Active
Active --> Committed : "finalize turn"
Active --> Interrupted : "cancel/expired"
Committed --> Canonical : "persist to ledger"
Interrupted --> Deleted : "soft-delete stale"
Canonical --> [*]
Deleted --> [*]
```

**Diagram sources**
- [docs/voice-control-plane.md](file://docs/voice-control-plane.md)
- [backend/app/services/memory_service.py](file://backend/app/services/memory_service.py)

**Section sources**
- [docs/voice-control-plane.md](file://docs/voice-control-plane.md)
- [backend/app/services/memory_service.py](file://backend/app/services/memory_service.py)

### Compliance and Privacy Controls
- Principle-based design: Provider credentials are distributed at bootstrap time and kept in-memory; backend-owned control plane governs session lifecycle.
- Operational hygiene: Credentials are not hardcoded in the app bundle; rotation and environment separation are supported by backend-mediated distribution.
- Auditability: Explicit provider configuration failure semantics improve observability and incident response.

**Section sources**
- [docs/doubao-voice-auth-research.md](file://docs/doubao-voice-auth-research.md)
- [docs/voice-control-plane.md](file://docs/voice-control-plane.md)

## Dependency Analysis
The backend’s data protection relies on:
- Configuration-driven transport and storage settings.
- Services enforcing ingestion and retention policies.
- iOS client enforcing in-memory secrets and secure transport.

```mermaid
graph LR
CFG["Config"] --> TLS["TLS Settings"]
CFG --> DB["DB Settings"]
CFG --> RDS["Redis Settings"]
API["API Layer"] --> SVC["Services"]
SVC --> DB
SVC --> RDS
IOS["iOS Client"] --> VCPC["Voice Control Plane"]
VCPC --> TLS
VCPC --> KEYCHAIN["Keychain"]
```

**Diagram sources**
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [ios/harmonix/harmonix/VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)

**Section sources**
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/db/database.py](file://backend/app/db/database.py)
- [backend/app/db/redis.py](file://backend/app/db/redis.py)
- [ios/harmonix/harmonix/VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [ios/harmonix/harmonix/Services.swift](file://ios/harmonix/harmonix/Services.swift)

## Performance Considerations
- Deterministic embeddings: Hash-based seeding and normalization enable fast, reproducible vector generation suitable for indexing and similarity search.
- Soft-deletion pattern: Batched soft-deletion of stale memories reduces write amplification while maintaining capacity bounds.
- Ephemeral caching: Redis usage for transient data minimizes database load and improves responsiveness.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- TLS handshake failures: Diagnostic script surfaces status, headers, and body for inspection; ensure certificate verification is enabled in production.
- Voice session errors: Review provider configuration and session state; adhere to canonical history rules to avoid conflicts.
- Memory retention anomalies: Confirm ingestion thresholds and eviction logic; verify soft-deletion behavior under capacity pressure.

**Section sources**
- [backend/scripts/verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)
- [docs/voice-control-plane.md](file://docs/voice-control-plane.md)
- [backend/app/services/memory_service.py](file://backend/app/services/memory_service.py)

## Conclusion
Harmonix employs a layered approach to data protection: secure transport via TLS, strict ingestion and retention policies, deterministic embedding generation, and secure client-side storage. Voice credentials are distributed at runtime and kept in-memory, while canonical history is constrained to finalized turns. These practices align with privacy-preserving engineering and support operational controls for rotation, auditing, and incident response.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices
- Additional iOS components relevant to data protection:
  - Voice control plane client and real-time engine controller coordinate secure voice sessions.
  - Unified chat view and synced memory store integrate with backend APIs and local storage.
  - Gzip codec supports efficient transport compression without compromising confidentiality.

**Section sources**
- [ios/harmonix/harmonix/VoiceControlPlaneClient.swift](file://ios/harmonix/harmonix/VoiceControlPlaneClient.swift)
- [ios/harmonix/harmonix/RealtimeEngineController.swift](file://ios/harmonix/harmonix/RealtimeEngineController.swift)
- [ios/harmonix/harmonix/UnifiedChatView.swift](file://ios/harmonix/harmonix/UnifiedChatView.swift)
- [ios/harmonix/harmonix/SyncedMemoryStore.swift](file://ios/harmonix/harmonix/SyncedMemoryStore.swift)
- [ios/harmonix/harmonix/GzipCodec.swift](file://ios/harmonix/harmonix/GzipCodec.swift)