# Data Access Layer and Repository Pattern

<cite>
**Referenced Files in This Document**
- [database.py](file://backend/app/db/database.py)
- [redis.py](file://backend/app/db/redis.py)
- [schema.sql](file://backend/app/db/schema.sql)
- [deps.py](file://backend/app/api/deps.py)
- [embedding.py](file://backend/app/utils/embedding.py)
- [scoring.py](file://backend/app/utils/scoring.py)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [match_preferences_service.py](file://backend/app/services/match_preferences_service.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [memory_service.py](file://backend/app/services/memory_service.py)
- [user_modeling.py](file://backend/app/services/user_modeling.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [test_database_init.py](file://backend/tests/test_database_init.py)
- [test_embedding_service.py](file://backend/tests/test_embedding_service.py)
- [test_scoring.py](file://backend/tests/test_scoring.py)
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

## Introduction
This document explains the data access layer and repository pattern implementation in Harmonix. It covers database connection management, transaction handling, connection pooling, Redis integration for caching and session management, embedding service integration for vector similarity searches, scoring algorithms, and recommendation systems. It also documents abstraction layers between business logic and data persistence, error handling, retry mechanisms, and performance monitoring strategies.

## Project Structure
Harmonix organizes data access under a dedicated backend module with clear separation of concerns:
- Database connectivity and schema management
- Redis cache and session utilities
- Business services implementing domain logic
- Utility modules for embeddings and scoring
- API dependency injection for clean service wiring

```mermaid
graph TB
subgraph "API Layer"
API_Deps["API Dependencies<br/>deps.py"]
end
subgraph "Data Access"
DB["Database Manager<br/>database.py"]
REDIS["Redis Manager<br/>redis.py"]
SCHEMA["Schema Definition<br/>schema.sql"]
end
subgraph "Services"
MATCH["Match Engine<br/>match_engine.py"]
PREF["Preferences Service<br/>match_preferences_service.py"]
REL["Relationship Profile Service<br/>relationship_profile_service.py"]
CONV["Conversation Service<br/>conversation_service.py"]
MEM["Memory Service<br/>memory_service.py"]
USER["User Modeling<br/>user_modeling.py"]
EMB["Embedding Utils<br/>embedding.py"]
SCORE["Scoring Utils<br/>scoring.py"]
SESSION["Provider Session Broker<br/>provider_session_broker.py"]
end
API_Deps --> DB
API_Deps --> REDIS
DB --> SCHEMA
MATCH --> DB
PREF --> DB
REL --> DB
CONV --> DB
MEM --> DB
USER --> DB
MATCH --> EMB
MATCH --> SCORE
PREF --> SCORE
REL --> SCORE
CONV --> EMB
MEM --> EMB
USER --> EMB
SESSION --> REDIS
```

**Diagram sources**
- [database.py](file://backend/app/db/database.py)
- [redis.py](file://backend/app/db/redis.py)
- [schema.sql](file://backend/app/db/schema.sql)
- [deps.py](file://backend/app/api/deps.py)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [match_preferences_service.py](file://backend/app/services/match_preferences_service.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [memory_service.py](file://backend/app/services/memory_service.py)
- [user_modeling.py](file://backend/app/services/user_modeling.py)
- [embedding.py](file://backend/app/utils/embedding.py)
- [scoring.py](file://backend/app/utils/scoring.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)

**Section sources**
- [database.py](file://backend/app/db/database.py)
- [redis.py](file://backend/app/db/redis.py)
- [schema.sql](file://backend/app/db/schema.sql)
- [deps.py](file://backend/app/api/deps.py)

## Core Components
- Database manager encapsulates connection lifecycle, transaction control, and schema initialization.
- Redis manager handles caching, session storage, and preference persistence.
- Services implement domain logic and orchestrate data access via repositories or direct managers.
- Embedding and scoring utilities support vector similarity and recommendation scoring.
- API dependency injection wires services to managers and ensures consistent resource usage.

**Section sources**
- [database.py](file://backend/app/db/database.py)
- [redis.py](file://backend/app/db/redis.py)
- [embedding.py](file://backend/app/utils/embedding.py)
- [scoring.py](file://backend/app/utils/scoring.py)
- [deps.py](file://backend/app/api/deps.py)

## Architecture Overview
The system follows a layered architecture:
- API layer injects dependencies and routes requests to services.
- Services encapsulate business logic and coordinate data access.
- Data access layer manages database and Redis resources.
- Utilities provide specialized capabilities like embeddings and scoring.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "API Handler"
participant Deps as "Dependencies (deps.py)"
participant Svc as "Business Service"
participant DB as "Database Manager"
participant RDS as "Redis Manager"
Client->>API : Request
API->>Deps : Resolve dependencies
Deps-->>API : Managers and Repositories
API->>Svc : Invoke operation
Svc->>DB : Execute queries/transactions
Svc->>RDS : Cache/session operations
DB-->>Svc : Results
RDS-->>Svc : Cache hits/misses
Svc-->>API : Domain response
API-->>Client : HTTP response
```

**Diagram sources**
- [deps.py](file://backend/app/api/deps.py)
- [match_engine.py](file://backend/app/services/match_engine.py)
- [database.py](file://backend/app/db/database.py)
- [redis.py](file://backend/app/db/redis.py)

## Detailed Component Analysis

### Database Management
The database manager centralizes:
- Connection creation and pooling configuration
- Transaction boundaries and rollback semantics
- Schema initialization and migrations
- Query execution and result mapping

```mermaid
classDiagram
class DatabaseManager {
+connect()
+execute(query, params)
+execute_many(queries, params_list)
+fetch_one(query, params)
+fetch_all(query, params)
+transaction(callback)
+rollback()
+close()
}
class Schema {
+initialize()
+migrate()
}
DatabaseManager --> Schema : "initializes/migrates"
```

**Diagram sources**
- [database.py](file://backend/app/db/database.py)
- [schema.sql](file://backend/app/db/schema.sql)

**Section sources**
- [database.py](file://backend/app/db/database.py)
- [schema.sql](file://backend/app/db/schema.sql)

### Redis Integration
The Redis manager provides:
- Caching for frequently accessed data
- Session storage for user sessions
- Preference storage for match preferences
- Expiration policies and key normalization

```mermaid
flowchart TD
Start(["Redis Operation"]) --> KeyGen["Normalize Key"]
KeyGen --> OpType{"Operation Type"}
OpType --> |Get/Set| ClientOp["Execute Redis Command"]
OpType --> |Delete| DelOp["Execute Delete Command"]
OpType --> |Expire| ExpireOp["Set TTL"]
ClientOp --> Result["Return Value/Status"]
DelOp --> Result
ExpireOp --> Result
Result --> End(["Done"])
```

**Diagram sources**
- [redis.py](file://backend/app/db/redis.py)

**Section sources**
- [redis.py](file://backend/app/db/redis.py)

### API Dependency Injection
The dependency injection layer resolves managers and repositories for handlers, ensuring consistent resource usage and testability.

```mermaid
sequenceDiagram
participant Handler as "API Handler"
participant DI as "deps.py"
participant DBM as "Database Manager"
participant RDM as "Redis Manager"
Handler->>DI : require_db(), require_redis()
DI-->>Handler : DBM instance, RDM instance
Handler->>DBM : Use for queries
Handler->>RDM : Use for cache/session
```

**Diagram sources**
- [deps.py](file://backend/app/api/deps.py)
- [database.py](file://backend/app/db/database.py)
- [redis.py](file://backend/app/db/redis.py)

**Section sources**
- [deps.py](file://backend/app/api/deps.py)

### Embedding Service Integration
Embedding utilities enable vector similarity searches used by recommendation systems:
- Vector normalization and storage
- Similarity computation and ranking
- Integration with retrieval pipelines

```mermaid
flowchart TD
Input["Text/Content"] --> Normalize["Normalize Embedding"]
Normalize --> Store["Persist Vector"]
Store --> Query["Incoming Query Text"]
Query --> NormalizeQ["Normalize Query Embedding"]
NormalizeQ --> Similarity["Compute Cosine Similarity"]
Similarity --> Rank["Rank Candidates"]
Rank --> Output["Top-K Results"]
```

**Diagram sources**
- [embedding.py](file://backend/app/utils/embedding.py)

**Section sources**
- [embedding.py](file://backend/app/utils/embedding.py)

### Scoring and Recommendation Systems
Scoring utilities compute recommendation scores combining multiple signals:
- Preference alignment
- Interaction history
- Temporal decay
- Normalization and aggregation

```mermaid
flowchart TD
Start(["Compute Scores"]) --> Collect["Collect Signals"]
Collect --> Weight["Apply Weights"]
Weight --> Decay["Temporal Decay"]
Decay --> Aggregate["Aggregate Scores"]
Aggregate --> Normalize["Normalize to Probabilities"]
Normalize --> Threshold["Apply Threshold"]
Threshold --> Output["Ranked Recommendations"]
```

**Diagram sources**
- [scoring.py](file://backend/app/utils/scoring.py)

**Section sources**
- [scoring.py](file://backend/app/utils/scoring.py)

### Services and Repository Patterns
Services orchestrate domain operations and delegate persistence to managers or repositories:
- Match engine coordinates candidate selection and scoring
- Preferences service persists and retrieves user match preferences
- Relationship profile service manages profiles and interactions
- Conversation and memory services handle chat histories and recall
- User modeling integrates embeddings and behavioral signals
- Provider session broker manages external provider sessions

```mermaid
classDiagram
class MatchEngine {
+find_matches(userId)
+score_candidates(userId, candidates)
}
class MatchPreferencesService {
+save_preferences(userId, prefs)
+load_preferences(userId)
}
class RelationshipProfileService {
+update_profile(userId, data)
+get_profile(userId)
}
class ConversationService {
+create_message(msg)
+get_history(userId, limit)
}
class MemoryService {
+store_embedding(userId, text, vector)
+retrieve_similar(userId, query, k)
}
class UserModeling {
+compute_traits(userId)
+update_embeddings(userId, updates)
}
class ProviderSessionBroker {
+create_session(provider, payload)
+refresh_session(sessionId)
}
MatchEngine --> MatchPreferencesService : "reads preferences"
MatchEngine --> RelationshipProfileService : "reads profile"
MatchEngine --> MemoryService : "retrieval"
MatchEngine --> UserModeling : "traits/embeddings"
ConversationService --> MemoryService : "stores embeddings"
ProviderSessionBroker --> RedisManager : "session cache"
```

**Diagram sources**
- [match_engine.py](file://backend/app/services/match_engine.py)
- [match_preferences_service.py](file://backend/app/services/match_preferences_service.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [memory_service.py](file://backend/app/services/memory_service.py)
- [user_modeling.py](file://backend/app/services/user_modeling.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)
- [redis.py](file://backend/app/db/redis.py)

**Section sources**
- [match_engine.py](file://backend/app/services/match_engine.py)
- [match_preferences_service.py](file://backend/app/services/match_preferences_service.py)
- [relationship_profile_service.py](file://backend/app/services/relationship_profile_service.py)
- [conversation_service.py](file://backend/app/services/conversation_service.py)
- [memory_service.py](file://backend/app/services/memory_service.py)
- [user_modeling.py](file://backend/app/services/user_modeling.py)
- [provider_session_broker.py](file://backend/app/services/provider_session_broker.py)

## Dependency Analysis
The data access layer exhibits low coupling and high cohesion:
- Services depend on abstractions (managers/repositories) rather than concrete implementations
- API dependencies resolve shared managers, minimizing duplication
- Embedding and scoring utilities are reusable across services
- Redis is used consistently for caching and session management

```mermaid
graph LR
API["API Handlers"] --> DEPS["deps.py"]
DEPS --> DBM["Database Manager"]
DEPS --> RDM["Redis Manager"]
DBM --> SCHEMA["Schema"]
SERVICES["Business Services"] --> DBM
SERVICES --> RDM
EMB["Embedding Utils"] --> SERVICES
SCORE["Scoring Utils"] --> SERVICES
```

**Diagram sources**
- [deps.py](file://backend/app/api/deps.py)
- [database.py](file://backend/app/db/database.py)
- [redis.py](file://backend/app/db/redis.py)
- [schema.sql](file://backend/app/db/schema.sql)
- [embedding.py](file://backend/app/utils/embedding.py)
- [scoring.py](file://backend/app/utils/scoring.py)

**Section sources**
- [deps.py](file://backend/app/api/deps.py)
- [database.py](file://backend/app/db/database.py)
- [redis.py](file://backend/app/db/redis.py)
- [embedding.py](file://backend/app/utils/embedding.py)
- [scoring.py](file://backend/app/utils/scoring.py)

## Performance Considerations
- Database
  - Use transactions for write-heavy operations to maintain consistency and reduce overhead.
  - Prefer batch operations for bulk inserts/updates to minimize round trips.
  - Index high-frequency query columns to improve select performance.
  - Monitor slow queries and apply query plan analysis.
- Redis
  - Set appropriate TTLs for cached items to prevent memory bloat.
  - Use pipelining for multiple commands to reduce latency.
  - Separate hot/cold data into different keys or databases to optimize eviction.
- Embeddings and Scoring
  - Cache computed embeddings for static content.
  - Use approximate nearest neighbor libraries for large-scale similarity search.
  - Precompute and persist aggregated scores periodically to reduce real-time load.
- Observability
  - Instrument database and Redis operations with timing metrics.
  - Track cache hit rates and evictions to tune TTLs and sizes.
  - Log slow embedding computations and scoring invocations.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Database Initialization Failures
  - Verify schema initialization steps and migration order.
  - Confirm connection parameters and pool limits.
  - Check for missing indexes or constraint violations.
- Transaction Rollbacks
  - Ensure rollback is invoked on exceptions within transaction blocks.
  - Validate that nested transactions are handled correctly.
- Redis Connectivity Issues
  - Confirm host/port/password configuration.
  - Check network ACLs and firewall rules.
  - Monitor maxmemory and eviction policies.
- Embedding and Scoring Errors
  - Validate vector dimensions and normalization.
  - Inspect similarity thresholds and aggregation logic.
- Test Coverage
  - Use existing tests as references for expected behavior during debugging.

**Section sources**
- [test_database_init.py](file://backend/tests/test_database_init.py)
- [test_embedding_service.py](file://backend/tests/test_embedding_service.py)
- [test_scoring.py](file://backend/tests/test_scoring.py)

## Conclusion
Harmonix implements a clean separation between business logic and data persistence, with robust database and Redis management, reusable embedding and scoring utilities, and strong dependency injection. The architecture supports scalable performance through batching, indexing, caching, and observability while maintaining reliability via transactions and error handling.