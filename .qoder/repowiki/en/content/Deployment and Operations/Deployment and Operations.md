# Deployment and Operations

<cite>
**Referenced Files in This Document**
- [docker-compose.yml](file://docker-compose.yml)
- [backend/Dockerfile](file://backend/Dockerfile)
- [.github/workflows/ci.yml](file://.github/workflows/ci.yml)
- [Makefile](file://Makefile)
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/requirements.txt](file://backend/requirements.txt)
- [backend/pyproject.toml](file://backend/pyproject.toml)
- [backend/scripts/ngrok_diag.py](file://backend/scripts/ngrok_diag.py)
- [backend/scripts/ngrok_diag_collect.sh](file://backend/scripts/ngrok_diag_collect.sh)
- [backend/app/utils/ngrok_diagnostics.py](file://backend/app/utils/ngrok_diagnostics.py)
- [docs/ngrok-diagnostics.md](file://docs/ngrok-diagnostics.md)
- [docs/ngrok-agent-runbook.md](file://docs/ngrok-agent-runbook.md)
</cite>

## Update Summary
**Changes Made**
- Added comprehensive ngrok tunneling infrastructure with diagnostic tools and automation
- Enhanced Makefile with ngrok-specific targets and improved orchestration capabilities
- Expanded deployment documentation to cover external access patterns and troubleshooting
- Updated operational procedures to include ngrok-based development and testing workflows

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
This document provides comprehensive deployment and operations guidance for Harmonix. It covers containerization with Docker, orchestration via docker-compose, CI/CD pipelines, environment management, multi-platform deployment approaches, scaling considerations, infrastructure requirements, monitoring and logging, health checks, operational procedures, backup and disaster recovery, performance monitoring, capacity planning, and troubleshooting. The document now includes enhanced ngrok tunneling infrastructure for external access and comprehensive diagnostic tooling.

## Project Structure
Harmonix includes:
- A Python FastAPI backend with asynchronous database and Redis connectivity
- A Postgres database with pgvector extension for vector storage
- A Redis instance for caching and session state
- A MinIO S3-compatible object storage service
- A frontend built with Vite/React
- GitHub Actions CI workflow for frontend and backend quality gates
- Local developer bootstrapping scripts and Makefile targets
- **New**: ngrok tunneling infrastructure with diagnostic tools for external access

```mermaid
graph TB
subgraph "Local Dev Environment"
DC["docker-compose.yml"]
BK["backend/Dockerfile"]
ENV[".env"]
MK["Makefile"]
SH["start.sh/stop.sh"]
end
subgraph "Services"
PG["Postgres (pgvector)"]
RD["Redis"]
MC["MinIO"]
BE["Backend (FastAPI/Uvicorn)"]
end
subgraph "External Access"
NG["ngrok Tunnel"]
DG["Diagnostic Tools"]
end
FE["Frontend (Vite)"]
DC --> PG
DC --> RD
DC --> MC
DC --> BE
BE --> PG
BE --> RD
BE --> MC
FE --> BE
ENV --> BE
BK --> BE
MK --> DC
SH --> DC
NG --> BE
DG --> NG
```

**Diagram sources**
- [docker-compose.yml:1-76](file://docker-compose.yml#L1-L76)
- [backend/Dockerfile:1-20](file://backend/Dockerfile#L1-L20)
- [Makefile:1-61](file://Makefile#L1-L61)
- [start.sh:1-246](file://start.sh#L1-L246)
- [stop.sh:1-35](file://stop.sh#L1-L35)

**Section sources**
- [docker-compose.yml:1-76](file://docker-compose.yml#L1-L76)
- [backend/Dockerfile:1-20](file://backend/Dockerfile#L1-L20)
- [Makefile:1-61](file://Makefile#L1-L61)
- [start.sh:1-246](file://start.sh#L1-L246)
- [stop.sh:1-35](file://stop.sh#L1-L35)

## Core Components
- Backend service
  - Containerized with a slim Python base image, installs dependencies from requirements.txt, exposes port 8000, and runs Uvicorn.
  - Health endpoint: GET /healthz returns {"status":"ok"}.
  - Configuration loaded from .env via pydantic-settings.
- Databases and caches
  - Postgres with pgvector for vector similarity; health checked via pg_isready.
  - Redis for caching and sessions; health checked via redis-cli ping.
  - MinIO for object storage; health checked via live endpoint.
- Frontend
  - Vite dev server runs locally on port 5173 during development.
- CI/CD
  - GitHub Actions job for frontend (Node, lint, test, build).
  - GitHub Actions job for backend (Python, ruff, mypy, pytest).
- **New**: ngrok tunneling infrastructure
  - Diagnostic toolkit for external access troubleshooting
  - Automated collection and correlation of tunnel states
  - Integration with development workflow for external testing

**Section sources**
- [backend/Dockerfile:1-20](file://backend/Dockerfile#L1-L20)
- [backend/app/main.py:118-121](file://backend/app/main.py#L118-L121)
- [backend/app/config.py:12-91](file://backend/app/config.py#L12-L91)
- [docker-compose.yml:1-76](file://docker-compose.yml#L1-L76)
- [.github/workflows/ci.yml:1-64](file://.github/workflows/ci.yml#L1-L64)
- [Makefile:48-58](file://Makefile#L48-L58)

## Architecture Overview
Harmonix follows a polyglot microservice-like layout:
- Backend (Python/FastAPI) serves APIs and integrates with Postgres, Redis, and MinIO.
- Frontend (React/Vite) communicates with the backend over HTTP.
- docker-compose orchestrates local services and enables health checks and inter-service networking.
- **New**: ngrok tunneling provides external access for testing and demos while maintaining local development workflow.

```mermaid
graph TB
subgraph "External Clients"
Users["Browser/App"]
Testers["External Testers"]
end
subgraph "Networking"
LB["Reverse Proxy / Load Balancer"]
NG["ngrok Tunnel"]
end
subgraph "Application Layer"
API["Backend (FastAPI)"]
WS["Realtime Voice WebSocket (optional)"]
end
subgraph "Data & Caching"
DB["Postgres (pgvector)"]
KV["Redis"]
OBJ["MinIO"]
end
subgraph "Diagnostics"
PROBE["External Probe"]
AGENT["Local Agent State"]
SIG["ngrok Signals"]
END
Users --> NG --> API
Testers --> NG --> API
API --> DB
API --> KV
API --> OBJ
API --> WS
PROBE --> NG
AGENT --> NG
SIG --> NG
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

## Detailed Component Analysis

### Backend Containerization and Runtime
- Base image and runtime
  - Uses a slim Python 3.12 image, sets non-buffered IO, installs curl, copies requirements, installs dependencies, copies application code, exposes port 8000, and starts Uvicorn.
- Health endpoint
  - Provides a lightweight /healthz for readiness/liveness probes.
- Configuration
  - Loads environment variables from .env via pydantic-settings, supports development/staging/production modes, and enforces security baselines for non-development environments.

```mermaid
flowchart TD
Start(["Container Start"]) --> Setup["Install OS deps<br/>and curl"]
Setup --> CopyReq["Copy requirements.txt"]
CopyReq --> PipInstall["pip install -r requirements.txt"]
PipInstall --> CopyApp["Copy app code"]
CopyApp --> Expose["Expose port 8000"]
Expose --> Run["Start Uvicorn"]
Run --> Health["Respond to /healthz"]
```

**Diagram sources**
- [backend/Dockerfile:1-20](file://backend/Dockerfile#L1-L20)
- [backend/app/main.py:118-121](file://backend/app/main.py#L118-L121)

**Section sources**
- [backend/Dockerfile:1-20](file://backend/Dockerfile#L1-L20)
- [backend/app/main.py:118-121](file://backend/app/main.py#L118-L121)
- [backend/app/config.py:12-91](file://backend/app/config.py#L12-L91)

### Local Development Bootstrapping
- start.sh
  - Ensures Docker is running, starts Postgres and Redis, waits for Postgres readiness, optionally starts MinIO, creates/activates Python virtualenv, installs dependencies (with mirrors), seeds demo data, starts backend (uvicorn) and frontend (Vite), and prints status and logs.
- stop.sh
  - Stops backend, frontend, and ngrok processes by PID, and stops Docker services.
- Makefile
  - Provides convenient targets for docker compose up/down/logs, backend/frontend tasks, and ngrok diagnostics.

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant Script as "start.sh"
participant Compose as "docker-compose"
participant Postgres as "Postgres"
participant Redis as "Redis"
participant MinIO as "MinIO"
participant Backend as "Backend (uvicorn)"
participant Frontend as "Frontend (Vite)"
Dev->>Script : Run start.sh
Script->>Compose : up postgres redis
Compose->>Postgres : healthcheck
Compose->>Redis : healthcheck
Script->>Script : create venv, install deps
alt START_MINIO=1
Script->>Compose : up minio
end
Script->>Backend : start uvicorn
Script->>Frontend : start vite dev
Backend-->>Dev : /healthz OK
Frontend-->>Dev : http : //localhost : 5173
```

**Diagram sources**
- [start.sh:1-246](file://start.sh#L1-L246)
- [docker-compose.yml:1-76](file://docker-compose.yml#L1-L76)
- [backend/app/main.py:118-121](file://backend/app/main.py#L118-L121)

**Section sources**
- [start.sh:1-246](file://start.sh#L1-L246)
- [stop.sh:1-35](file://stop.sh#L1-L35)
- [Makefile:1-61](file://Makefile#L1-L61)

### CI/CD Pipeline Configuration
- Frontend job
  - Checks out code, sets up Node, installs dependencies, runs lint, tests, and build.
- Backend job
  - Checks out code, sets up Python, installs dependencies, runs ruff, mypy, and pytest.

```mermaid
sequenceDiagram
participant GH as "GitHub Actions"
participant FE as "Frontend Job"
participant BE as "Backend Job"
GH->>FE : Trigger on push/pull_request
FE->>FE : Setup Node, install, lint, test, build
GH->>BE : Setup Python, install deps, ruff, mypy, pytest
BE-->>GH : Results
FE-->>GH : Results
```

**Diagram sources**
- [.github/workflows/ci.yml:1-64](file://.github/workflows/ci.yml#L1-L64)

**Section sources**
- [.github/workflows/ci.yml:1-64](file://.github/workflows/ci.yml#L1-L64)

### Environment Management
- Configuration model
  - Centralized settings via pydantic-settings with environment file loading, explicit fields for database, Redis, MinIO, Doubao integrations, JWT, and realtime voice features.
  - Security baseline validations prevent default secrets outside development.
- .env usage
  - Loaded by the backend container via pydantic-settings; docker-compose injects environment variables for service URLs.

```mermaid
flowchart TD
EnvFile[".env"] --> Loader["pydantic-settings"]
Loader --> Settings["Settings()"]
Settings --> Backend["Backend App"]
Settings --> DB["DATABASE_URL"]
Settings --> Redis["REDIS_URL"]
Settings --> MinIO["MINIO_ENDPOINT"]
Settings --> JWT["JWT_SECRET"]
```

**Diagram sources**
- [backend/app/config.py:12-91](file://backend/app/config.py#L12-L91)
- [docker-compose.yml:56-62](file://docker-compose.yml#L56-L62)

**Section sources**
- [backend/app/config.py:12-91](file://backend/app/config.py#L12-L91)
- [docker-compose.yml:56-62](file://docker-compose.yml#L56-L62)

### ngrok Tunneling Infrastructure
**New** - Comprehensive external access solution for development and testing

- **Diagnostic Toolkit**
  - External probe collection for monitoring tunnel accessibility
  - Local agent state monitoring for tunnel status tracking
  - Signal correlation for root cause analysis
  - Automated incident detection and classification

- **Collection Scripts**
  - Concurrent probe and state collection with configurable intervals
  - Automatic URL discovery from ngrok API
  - Timeline correlation for incident analysis
  - Flexible output formats for reporting

- **Integration Targets**
  - Makefile integration for streamlined operations
  - Automated collection with customizable parameters
  - Support for insecure certificate scenarios
  - Structured output for analysis and debugging

```mermaid
flowchart TD
Start(["ngrok Collection Start"]) --> Detect["Detect Public URL"]
Detect --> Probe["Start External Probe"]
Detect --> Agent["Monitor Agent State"]
Probe --> Collect["Collect Probe Data"]
Agent --> Collect
Collect --> Correlate["Correlate Events"]
Correlate --> Classify["Classify Incidents"]
Classify --> Report["Generate Reports"]
Report --> End(["Collection Complete"])
```

**Diagram sources**
- [backend/scripts/ngrok_diag_collect.sh:1-215](file://backend/scripts/ngrok_diag_collect.sh#L1-L215)
- [backend/scripts/ngrok_diag.py:1-170](file://backend/scripts/ngrok_diag.py#L1-L170)
- [backend/app/utils/ngrok_diagnostics.py:1-210](file://backend/app/utils/ngrok_diagnostics.py#L1-L210)

**Section sources**
- [Makefile:48-58](file://Makefile#L48-L58)
- [backend/scripts/ngrok_diag.py:1-170](file://backend/scripts/ngrok_diag.py#L1-L170)
- [backend/scripts/ngrok_diag_collect.sh:1-215](file://backend/scripts/ngrok_diag_collect.sh#L1-L215)
- [backend/app/utils/ngrok_diagnostics.py:1-210](file://backend/app/utils/ngrok_diagnostics.py#L1-L210)
- [docs/ngrok-diagnostics.md:1-103](file://docs/ngrok-diagnostics.md#L1-L103)
- [docs/ngrok-agent-runbook.md:1-85](file://docs/ngrok-agent-runbook.md#L1-L85)

### Monitoring and Logging
- Health checks
  - Backend: GET /healthz for basic liveness/readiness.
  - docker-compose: healthcheck entries for Postgres, Redis, and MinIO.
- Logging
  - Application logging configured via backend utilities; production-grade logging stack can be integrated externally (e.g., structured logs to stdout/stderr for container log collection).
- Observability hooks
  - Add Prometheus metrics exporter and OpenTelemetry instrumentation in the backend for latency, throughput, and error rates.
- **New**: ngrok diagnostics
  - Structured logging for tunnel state and probe results
  - Incident classification with actionable insights
  - Timeline correlation for root cause analysis

**Section sources**
- [backend/app/main.py:118-121](file://backend/app/main.py#L118-L121)
- [docker-compose.yml:14-18](file://docker-compose.yml#L14-L18)
- [docker-compose.yml:27-31](file://docker-compose.yml#L27-L31)
- [docker-compose.yml:45-49](file://docker-compose.yml#L45-L49)
- [backend/scripts/ngrok_diag.py:92-128](file://backend/scripts/ngrok_diag.py#L92-L128)

### Backup and Disaster Recovery
- Database backups
  - Schedule periodic logical dumps of Postgres using pg_dump; retain backups per retention policy and encrypt offsite.
- Object storage backups
  - Enable versioning and lifecycle policies on MinIO buckets; snapshot to external object storage.
- Cache invalidation
  - Plan Redis persistence (AOF/RDB) and replication for HA; coordinate failover procedures.
- DR drills
  - Periodically restore from backups to a staging environment and validate end-to-end functionality.
- **New**: ngrok configuration backup
  - Document ngrok domain configurations and tunnel settings
  - Maintain records of custom domains and authentication methods

[No sources needed since this section provides general guidance]

### Operational Procedures
- Rolling updates
  - Use rolling restarts with zero-downtime deployments; leverage readiness probes to avoid traffic routing until /healthz responds.
- Secrets rotation
  - Rotate JWT secret and third-party API keys; propagate changes via environment variables and restart pods.
- Capacity planning
  - Monitor CPU/memory/disk usage; scale backend replicas based on concurrent requests and vector workload; provision Postgres/Redis resources accordingly.
- Maintenance windows
  - Perform schema migrations and dependency upgrades during scheduled maintenance; notify stakeholders.
- **New**: ngrok operations
  - Monitor tunnel stability and availability
  - Implement automated health checks for external access
  - Maintain documentation of ngrok configurations and troubleshooting procedures

[No sources needed since this section provides general guidance]

## Dependency Analysis
- Internal dependencies
  - Backend depends on Postgres (SQL), Redis (cache/session), MinIO (object storage), and external services (Doubao).
- External dependencies
  - Python packages pinned in requirements.txt; lint/type checking configured in pyproject.toml.
- Orchestration dependencies
  - docker-compose defines service dependencies and health checks; backend waits for dependent services to be healthy.
- **New**: ngrok dependencies
  - Python virtualenv for diagnostic tools
  - ngrok CLI for tunnel establishment
  - Shell scripting for automated collection

```mermaid
graph LR
BE["Backend"] --> PG["Postgres"]
BE --> RD["Redis"]
BE --> MC["MinIO"]
BE --> CFG["Settings (.env)"]
CI["CI Workflow"] --> BE
CI --> FE["Frontend"]
NG["ngrok Tools"] --> BE
DG["Diagnostic Scripts"] --> NG
MK["Makefile Targets"] --> DG
```

**Diagram sources**
- [docker-compose.yml:51-70](file://docker-compose.yml#L51-L70)
- [backend/requirements.txt:1-18](file://backend/requirements.txt#L1-L18)
- [.github/workflows/ci.yml:1-64](file://.github/workflows/ci.yml#L1-L64)
- [Makefile:48-58](file://Makefile#L48-L58)

**Section sources**
- [docker-compose.yml:51-70](file://docker-compose.yml#L51-L70)
- [backend/requirements.txt:1-18](file://backend/requirements.txt#L1-L18)
- [.github/workflows/ci.yml:1-64](file://.github/workflows/ci.yml#L1-L64)
- [Makefile:48-58](file://Makefile#L48-L58)

## Performance Considerations
- Container sizing
  - Assign CPU/memory requests/limits to backend pods; enable horizontal pod autoscaling based on CPU utilization and queue length.
- Database tuning
  - Tune Postgres connection pool, shared_buffers, and work_mem; use read replicas for heavy reads.
- Vector workload
  - Provision sufficient RAM for pgvector; monitor index size and query latency; consider partitioning or approximate nearest neighbor strategies.
- Caching
  - Use Redis for hot data; set TTLs and monitor hit ratios; shard if needed.
- Network and TLS
  - Terminate TLS at ingress; enable compression; configure keepalive and timeouts.
- **New**: ngrok performance
  - Monitor tunnel latency and availability metrics
  - Optimize probe intervals for minimal overhead
  - Implement circuit breaker patterns for external dependencies

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Backend not responding
  - Confirm /healthz returns success; check logs from docker-compose logs -f; verify port 8000 availability.
- Database connectivity
  - Ensure Postgres is healthy; confirm DATABASE_URL and credentials; validate schema initialization.
- Redis connectivity
  - Confirm Redis is healthy; verify REDIS_URL and network reachability.
- MinIO connectivity
  - Confirm MinIO is healthy; verify endpoint, credentials and bucket existence.
- CI failures
  - Review frontend/backend job logs; address lint/type/test failures; re-run jobs after fixes.
- **New**: ngrok troubleshooting
  - Use diagnostic toolkit to collect probe and state data
  - Analyze incident classifications for root cause identification
  - Monitor tunnel stability and reconnection patterns
  - Validate external access through structured logging and correlation

**Section sources**
- [backend/app/main.py:118-121](file://backend/app/main.py#L118-L121)
- [docker-compose.yml:14-18](file://docker-compose.yml#L14-L18)
- [docker-compose.yml:27-31](file://docker-compose.yml#L27-L31)
- [docker-compose.yml:45-49](file://docker-compose.yml#L45-L49)
- [.github/workflows/ci.yml:1-64](file://.github/workflows/ci.yml#L1-L64)
- [backend/scripts/ngrok_diag.py:92-128](file://backend/scripts/ngrok_diag.py#L92-L128)

## Conclusion
Harmonix provides a robust, container-first foundation for development and operations. The combination of docker-compose, a lean backend container, and CI/CD ensures reproducible builds and quality gates. The new ngrok tunneling infrastructure enhances external access capabilities with comprehensive diagnostic tools for troubleshooting intermittent connectivity issues. For production, augment with observability, autoscaling, persistent storage snapshots, and a secure ingress layer while following the operational procedures outlined above.

## Appendices

### Scaling Considerations
- Horizontal scaling
  - Scale backend replicas behind a load balancer; ensure stateless design and shared caches/storage.
- Vertical scaling
  - Increase CPU/memory limits for backend and database pods; provision dedicated nodes if necessary.
- Asynchronous workloads
  - Offload long-running tasks to queues/services; integrate with a message broker if needed.
- **New**: ngrok scaling
  - Monitor tunnel capacity and handle rate limiting
  - Implement fallback mechanisms for external access
  - Scale diagnostic collection based on tunnel complexity

[No sources needed since this section provides general guidance]

### Infrastructure Requirements
- Compute
  - Minimum: 2 vCPUs, 4 GB RAM per backend pod; adjust based on concurrency and vector workload.
  - Recommended: Separate nodes for Postgres, Redis, and MinIO for isolation.
- Storage
  - Postgres: SSD-backed PVC with adequate IOPS; WAL archiving enabled.
  - Redis: Persistent volume or managed service with replication.
  - MinIO: Erasure-coded drives or cloud object storage tier.
- Networking
  - Ingress controller with TLS termination; allowlist CORS origins; enforce mTLS between internal services if applicable.
- **New**: ngrok infrastructure
  - Dedicated ngrok CLI installation for tunnel management
  - Diagnostic script execution environment with Python virtualenv
  - Automated collection scheduling and monitoring

[No sources needed since this section provides general guidance]

### ngrok Operations Manual
**New** - Comprehensive guide for ngrok-based development and testing

#### Setup and Installation
- Install ngrok CLI globally or use the provided scripts
- Configure authentication with ngrok dashboard
- Set up custom domains for stable external access
- Enable debug logging for comprehensive diagnostics

#### Daily Operations
- Launch ngrok tunnel with appropriate domain configuration
- Monitor tunnel status and health indicators
- Use diagnostic scripts for automated monitoring
- Generate incident reports for troubleshooting
- Maintain logs for compliance and audit purposes

#### Advanced Features
- Multi-domain configurations for different environments
- Custom authentication and authorization for external access
- Rate limiting and traffic shaping for controlled testing
- Integration with CI/CD pipelines for automated testing
- Performance monitoring and alerting for tunnel reliability

[No sources needed since this section provides general guidance]