# Environment Management

<cite>
**Referenced Files in This Document**
- [docker-compose.yml](file://docker-compose.yml)
- [Dockerfile](file://backend/Dockerfile)
- [config.py](file://backend/app/config.py)
- [requirements.txt](file://backend/requirements.txt)
- [pyproject.toml](file://backend/pyproject.toml)
- [.env](file://.env)
- [schema.sql](file://backend/app/db/schema.sql)
- [Makefile](file://Makefile)
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [start-backend.sh](file://start-backend.sh)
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
This document provides comprehensive environment management guidance for Harmonix. It covers configuration management across development, staging, and production environments; environment variable setup and secrets management; environment provisioning via Docker Compose; database initialization and migrations; service dependencies; backup and restore procedures; data synchronization; environment isolation; environment switching; feature flag management; environment-specific configurations; maintenance windows; update procedures; and environment cleanup processes.

## Project Structure
Harmonix uses a multi-service architecture orchestrated by Docker Compose. The backend is a FastAPI application packaged in a Python slim image. Supporting services include PostgreSQL with pgvector, Redis, and MinIO. Configuration is centralized in a Pydantic-based settings class that reads from a repository-level .env file. The compose file defines environment-specific URLs and mounts initialization SQL for the database.

```mermaid
graph TB
subgraph "Local Dev Environment"
A["PostgreSQL<br/>pgvector:pg16"]
B["Redis:7-alpine"]
C["MinIO:latest"]
D["Backend<br/>FastAPI + Uvicorn"]
end
D --> |"Async SQL<br/>DATABASE_URL"| A
D --> |"Caching<br/>REDIS_URL"| B
D --> |"Object Storage<br/>MINIO_ENDPOINT"| C
D -.->|"Reads .env"| E[".env"]
```

**Diagram sources**
- [docker-compose.yml:1-76](file://docker-compose.yml#L1-L76)
- [config.py:12-91](file://backend/app/config.py#L12-L91)

**Section sources**
- [docker-compose.yml:1-76](file://docker-compose.yml#L1-L76)
- [config.py:12-91](file://backend/app/config.py#L12-L91)

## Core Components
- Backend service: FastAPI application built with Uvicorn, exposing port 8000. It loads environment variables from .env and uses Pydantic settings for validation.
- Database service: PostgreSQL with pgvector extension for vector operations, initialized with schema.sql.
- Cache service: Redis for session caching and real-time features.
- Object storage: MinIO for document and media assets.
- Configuration loader: Settings class with environment-aware defaults and security validations.

**Section sources**
- [Dockerfile:1-20](file://backend/Dockerfile#L1-L20)
- [config.py:12-91](file://backend/app/config.py#L12-L91)
- [docker-compose.yml:1-76](file://docker-compose.yml#L1-L76)
- [schema.sql](file://backend/app/db/schema.sql)

## Architecture Overview
The environment stack consists of four primary containers managed by Docker Compose. The backend depends on all three infrastructure services being healthy before starting. Environment variables define runtime behavior, including API prefix, CORS origins, database and cache connections, LLM provider endpoints, and MinIO configuration.

```mermaid
graph TB
subgraph "Compose Services"
P["postgres:5432"]
R["redis:6379"]
M["minio:9000/9001"]
B["backend:8000"]
end
B --> |"DATABASE_URL"| P
B --> |"REDIS_URL"| R
B --> |"MINIO_ENDPOINT"| M
B -.->|"env_file: .env"| E[".env"]
P --- S["schema.sql init"]
```

**Diagram sources**
- [docker-compose.yml:1-76](file://docker-compose.yml#L1-L76)
- [config.py:22-36](file://backend/app/config.py#L22-L36)

## Detailed Component Analysis

### Configuration Management and Environment Variables
- Centralized settings: The Settings class loads from a repository-level .env file and supports three environments: development, staging, and production. It enforces security baselines for non-development deployments.
- Environment-specific fields: app_env, log_level, api_prefix, cors_origins, database_url, redis_url, and cloud provider endpoints.
- Security validations: Non-development environments require changing default admin review key and JWT secret.

Recommended practice:
- Maintain separate .env files per environment (e.g., .env.development, .env.staging, .env.production) and symlink .env to the active environment during deployment.
- Store secrets in a secure secrets manager; mount or inject only non-sensitive configuration via .env.

**Section sources**
- [config.py:12-91](file://backend/app/config.py#L12-L91)
- [.env](file://.env)

### Secrets Management
- Current state: Secrets such as JWT secret, admin review key, and provider API keys are stored in .env and loaded by the Settings class.
- Security baseline: The validator raises errors if default values remain unchanged outside development.

Recommendations:
- Replace hardcoded secrets with a secrets manager (e.g., HashiCorp Vault, AWS Secrets Manager, Azure Key Vault).
- Use Kubernetes secrets or Docker secrets for containerized environments.
- Rotate secrets regularly and enforce least privilege access.

**Section sources**
- [config.py:75-85](file://backend/app/config.py#L75-L85)

### Environment Provisioning
- Local orchestration: docker-compose.yml defines services with health checks and volume mounts for persistent data.
- Backend build: The Dockerfile installs dependencies from requirements.txt and runs the FastAPI app with Uvicorn.
- Initialization: schema.sql is mounted into the Postgres container to initialize the database schema on first run.

Provisioning steps:
- Start services: Use docker-compose up to launch all containers.
- Initialize database: schema.sql is automatically executed by Postgres during container initialization.
- Verify health: Wait for all health checks to pass before accessing the backend.

**Section sources**
- [docker-compose.yml:1-76](file://docker-compose.yml#L1-L76)
- [Dockerfile:1-20](file://backend/Dockerfile#L1-L20)
- [schema.sql](file://backend/app/db/schema.sql)

### Database Migrations
- Current approach: The schema is initialized from schema.sql during first boot. There is no explicit migration framework configured in the backend.
- Recommended approach: Introduce a migration tool (e.g., Alembic) integrated with the backend to manage schema changes over time.

Migration workflow:
- Create migration scripts for schema changes.
- Apply migrations in CI/CD prior to deploying backend updates.
- Rollback strategy: Maintain backward-compatible changes and keep a recent backup.

**Section sources**
- [docker-compose.yml:13-13](file://docker-compose.yml#L13-L13)
- [schema.sql](file://backend/app/db/schema.sql)

### Service Dependencies
- Backend depends on:
  - PostgreSQL (health-checked)
  - Redis (health-checked)
  - MinIO (health-checked)
- Network exposure: Backend exposes port 8000; databases expose 5432 and 6379 respectively; MinIO console on 9001.

Dependency graph:
```mermaid
graph LR
Backend["Backend"] --> DB["PostgreSQL"]
Backend --> Cache["Redis"]
Backend --> Storage["MinIO"]
```

**Diagram sources**
- [docker-compose.yml:64-70](file://docker-compose.yml#L64-L70)

**Section sources**
- [docker-compose.yml:51-70](file://docker-compose.yml#L51-L70)

### Backup and Restore Procedures
Backup strategy:
- PostgreSQL: Use pg_dump to export schema and data; store in a secure, offsite location.
- Redis: Snapshot persistence is enabled via volumes; retain periodic snapshots.
- MinIO: Back up bucket data to external storage; maintain versioning and retention policies.

Restore procedure:
- Stop backend and dependent services.
- Restore MinIO buckets, then PostgreSQL, then Redis.
- Reinitialize backend after restoring data.
- Validate service health and run smoke tests.

Note: The compose file mounts persistent volumes for each service; leverage these for disaster recovery.

**Section sources**
- [docker-compose.yml:72-76](file://docker-compose.yml#L72-L76)

### Data Synchronization
- Real-time voice streaming and sessions are configurable via settings. Ensure consistent configuration across environments to avoid drift.
- For cross-environment synchronization of non-persistent data (e.g., temporary caches), coordinate TTL and eviction policies.

[No sources needed since this section provides general guidance]

### Environment Isolation
- Separate namespaces or networks per environment (development, staging, production) to prevent cross-contamination.
- Use distinct .env files and secrets per environment.
- Restrict access to staging and production resources.

[No sources needed since this section provides general guidance]

### Environment Switching Procedures
- Switching environments involves updating the symlink or copy of .env to point to the target environment’s configuration.
- For containerized deployments, set DOCKER_DEFAULT_PLATFORM or use environment-specific docker-compose override files.
- After switching, restart services to reload configuration.

[No sources needed since this section provides general guidance]

### Feature Flag Management
- Use environment variables to toggle features at runtime (e.g., realtime_enabled).
- For advanced scenarios, integrate a dedicated feature flag service (e.g., LaunchDarkly, Flagsmith).

**Section sources**
- [config.py:56-60](file://backend/app/config.py#L56-L60)

### Environment-Specific Configurations
- app_env controls environment type and influences security validations.
- log_level, api_prefix, and cors_origins enable per-environment tuning.
- Provider endpoints (e.g., Doubao) should be overridden per environment.

**Section sources**
- [config.py:17-20](file://backend/app/config.py#L17-L20)
- [config.py:25-31](file://backend/app/config.py#L25-L31)

### Maintenance Windows and Update Procedures
Maintenance window:
- Schedule maintenance during low-traffic periods.
- Communicate planned downtime to stakeholders.

Update procedure:
- Build new backend image.
- Run database migrations if applicable.
- Deploy services with zero-downtime strategy (rolling updates) where supported.
- Validate health checks and run smoke tests.

[No sources needed since this section provides general guidance]

### Environment Cleanup Processes
- Remove stopped containers and unused images periodically.
- Clean volumes only after confirming backups.
- Prune networks and dangling images to reclaim space.

[No sources needed since this section provides general guidance]

## Dependency Analysis
Runtime dependencies include FastAPI, Uvicorn, SQLAlchemy asyncio, asyncpg, Redis, MinIO SDK, OpenAI, PyJWT, httpx, and testing libraries. These are declared in requirements.txt and installed in the backend image.

```mermaid
graph TB
subgraph "Backend Image"
F["fastapi"]
U["uvicorn"]
S["sqlalchemy[asyncio]"]
A["asyncpg"]
Rd["redis"]
M["minio"]
O["openai"]
J["PyJWT"]
H["httpx"]
end
```

**Diagram sources**
- [requirements.txt:1-18](file://backend/requirements.txt#L1-L18)

**Section sources**
- [requirements.txt:1-18](file://backend/requirements.txt#L1-L18)
- [Dockerfile:12-13](file://backend/Dockerfile#L12-L13)

## Performance Considerations
- Use production-grade Redis and PostgreSQL configurations for staging/prod.
- Enable connection pooling for database and cache clients.
- Monitor logs and metrics; adjust log_level accordingly.
- Optimize vector indexing and embedding queries for performance.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Health check failures: Verify service readiness and network connectivity between backend and infrastructure services.
- Database initialization: Confirm schema.sql is mounted and accessible; check Postgres logs for errors.
- Secret validation errors: Ensure non-default admin_review_key and jwt_secret are set for non-development environments.
- Port conflicts: Change exposed ports in docker-compose.yml if 8000/5432/6379/9000 are in use.

Operational scripts:
- Use start.sh and stop.sh to manage services lifecycle.
- For backend-only startup, use start-backend.sh.

**Section sources**
- [docker-compose.yml:14-18](file://docker-compose.yml#L14-L18)
- [docker-compose.yml:27-31](file://docker-compose.yml#L27-L31)
- [docker-compose.yml:45-49](file://docker-compose.yml#L45-L49)
- [config.py:75-85](file://backend/app/config.py#L75-L85)
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [start-backend.sh](file://start-backend.sh)

## Conclusion
Harmonix provides a solid foundation for environment management using Docker Compose and Pydantic settings. To mature the setup, introduce a secrets manager, adopt a migration framework, and formalize maintenance windows. The current configuration supports development and can be extended to staging and production with proper isolation and governance.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Appendix A: Environment Variable Reference
- app_env: Environment type (development, staging, production)
- log_level: Logging verbosity
- api_prefix: API base path
- cors_origins: Allowed origins for cross-origin requests
- database_url: Async database connection string
- redis_url: Cache connection string
- minio_endpoint, minio_access_key, minio_secret_key, minio_bucket, minio_secure: Object storage configuration
- admin_review_key: Admin review key (must change outside development)
- jwt_secret, jwt_algorithm, jwt_expire_seconds: Session token configuration
- realtime_* and doubao_*: Real-time voice and provider endpoints

**Section sources**
- [config.py:17-68](file://backend/app/config.py#L17-L68)

### Appendix B: Orchestration Scripts
- start.sh: Starts all services defined in docker-compose.yml.
- stop.sh: Stops all services.
- start-backend.sh: Starts only the backend service.

**Section sources**
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [start-backend.sh](file://start-backend.sh)