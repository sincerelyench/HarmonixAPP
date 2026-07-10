# CI/CD Pipeline and Automation

<cite>
**Referenced Files in This Document**
- [ci.yml](file://.github/workflows/ci.yml)
- [Dockerfile](file://backend/Dockerfile)
- [docker-compose.yml](file://docker-compose.yml)
- [Makefile](file://Makefile)
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [start-backend.sh](file://start-backend.sh)
- [.gitignore](file://.gitignore)
- [verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)
- [test_verify_doubao_stack.py](file://backend/tests/test_verify_doubao_stack.py)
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
This document describes the CI/CD pipeline and automation for Harmonix. It explains the GitHub Actions workflow configuration, automated testing procedures, and deployment automation. It also covers continuous integration, code quality checks, automated security scanning, release pipeline, version management, deployment strategies across environments, rollback procedures, deployment validation, automated monitoring setup, manual intervention points, approval workflows, and emergency deployment procedures.

Harmonix integrates a CI pipeline that validates frontend and backend codebases on every push and pull request. The backend is containerized for repeatable deployments, while the frontend and backend share a local development orchestration via Docker Compose and Make targets. The repository includes diagnostics and smoke testing scripts to support operational readiness.

## Project Structure
Harmonix organizes CI/CD around three primary areas:
- CI pipeline: GitHub Actions workflow orchestrating frontend and backend jobs
- Containerization: Backend Dockerfile and Docker Compose services for local and deployment environments
- Local automation: Makefile and shell scripts for developer-friendly setup, testing, and diagnostics

```mermaid
graph TB
GH[".github/workflows/ci.yml<br/>GitHub Actions workflow"] --> FE["frontend<br/>Node.js app"]
GH --> BE["backend<br/>Python app"]
DC["docker-compose.yml<br/>Services: postgres, redis, minio, backend"] --> BE
DF["backend/Dockerfile<br/>Container image build"] --> BE
MK["Makefile<br/>Dev tasks: up, down, logs,<br/>backend-{install,run,test,lint,typecheck},<br/>frontend-{install,dev,build,lint,test}"] --> DC
SH1["start.sh<br/>Bootstrap dev environment"] --> DC
SH2["stop.sh<br/>Stop dev processes"] --> DC
SB["start-backend.sh<br/>Backend-specific bootstrap"] --> BE
```

**Diagram sources**
- [ci.yml](file://.github/workflows/ci.yml)
- [docker-compose.yml](file://docker-compose.yml)
- [Dockerfile](file://backend/Dockerfile)
- [Makefile](file://Makefile)
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [start-backend.sh](file://start-backend.sh)

**Section sources**
- [ci.yml](file://.github/workflows/ci.yml)
- [docker-compose.yml](file://docker-compose.yml)
- [Dockerfile](file://backend/Dockerfile)
- [Makefile](file://Makefile)
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [start-backend.sh](file://start-backend.sh)

## Core Components
- CI workflow: Runs on pushes and pull requests, executing frontend and backend jobs in parallel. The frontend job installs dependencies, lints, tests, and builds. The backend job installs Python dependencies, runs static checks (Ruff, Mypy), and executes tests.
- Containerization: The backend Dockerfile defines a minimal Python image exposing port 8000 and launching Uvicorn. Docker Compose provisions Postgres, Redis, MinIO, and the backend service with health checks and inter-service networking.
- Local automation: Makefile centralizes developer tasks such as bringing up/down services, running tests/linters/type checks, building frontend, and collecting diagnostics. Shell scripts automate environment bootstrapping and graceful shutdown.

**Section sources**
- [ci.yml](file://.github/workflows/ci.yml)
- [Dockerfile](file://backend/Dockerfile)
- [docker-compose.yml](file://docker-compose.yml)
- [Makefile](file://Makefile)

## Architecture Overview
The CI/CD architecture combines GitHub Actions for continuous integration with local orchestration for development and deployment preparation. The backend is containerized and orchestrated by Docker Compose, enabling repeatable deployments across environments.

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant GH as "GitHub Actions"
participant FE as "Frontend Job"
participant BE as "Backend Job"
Dev->>GH : Push/PR
GH->>FE : Run checkout, setup Node, install, lint, test, build
GH->>BE : Run checkout, setup Python, install deps, ruff, mypy, pytest
FE-->>GH : Results
BE-->>GH : Results
GH-->>Dev : Status checks
```

**Diagram sources**
- [ci.yml](file://.github/workflows/ci.yml)

**Section sources**
- [ci.yml](file://.github/workflows/ci.yml)

## Detailed Component Analysis

### GitHub Actions CI Workflow
- Triggers: Runs on push to any branch and on pull requests.
- Jobs:
  - Frontend job:
    - Checks out code
    - Sets up Node.js with npm caching
    - Installs dependencies
    - Lints
    - Tests
    - Builds
  - Backend job:
    - Checks out code
    - Sets up Python 3.12
    - Installs dependencies from requirements.txt
    - Runs Ruff for linting
    - Runs Mypy for type checking
    - Executes pytest for tests

```mermaid
flowchart TD
Start(["Workflow Trigger"]) --> BranchCheck{"Branch or PR?"}
BranchCheck --> |Yes| FEJob["Frontend Job"]
BranchCheck --> |Yes| BEJob["Backend Job"]
FEJob --> FESteps["Checkout → Setup Node → Install → Lint → Test → Build"]
BEJob --> BESteps["Checkout → Setup Python → Install → Ruff → Mypy → Test"]
FESteps --> FEComplete["Frontend Results"]
BESteps --> BEComplete["Backend Results"]
FEComplete --> Merge["Merge Status"]
BEComplete --> Merge
```

**Diagram sources**
- [ci.yml](file://.github/workflows/ci.yml)

**Section sources**
- [ci.yml](file://.github/workflows/ci.yml)

### Backend Containerization and Orchestration
- Dockerfile:
  - Uses Python 3.12 slim base
  - Sets environment flags for bytecode and buffering
  - Installs system dependencies (curl)
  - Copies and installs Python requirements
  - Copies application code
  - Exposes port 8000
  - Starts Uvicorn with host 0.0.0.0 and port 8000
- Docker Compose:
  - Services: postgres (pgvector), redis, minio, backend
  - Health checks for each service
  - Inter-service URLs configured for backend (DATABASE_URL, REDIS_URL, MINIO_ENDPOINT)
  - Port mappings for local development
  - Persistent volumes for data

```mermaid
graph TB
subgraph "Compose Services"
PG["postgres:5432"]
RD["redis:6379"]
MN["minio:9000/9001"]
BE["backend:8000"]
end
BE --> PG
BE --> RD
BE --> MN
```

**Diagram sources**
- [Dockerfile](file://backend/Dockerfile)
- [docker-compose.yml](file://docker-compose.yml)

**Section sources**
- [Dockerfile](file://backend/Dockerfile)
- [docker-compose.yml](file://docker-compose.yml)

### Local Development Automation
- Makefile:
  - Up/Down/Logs: docker compose lifecycle
  - Backend tasks: install, run (with reload), smoke tests, seed demo, test, lint, typecheck
  - Frontend tasks: install, dev, build, lint, test
  - Diagnostics: ngrok probe/state/timeline/collect
  - Combined check target for frontend and backend quality gates
- Shell scripts:
  - start.sh: idempotent bootstrap for Docker services, Python/Node dependencies, demo seeding, backend/frontend startup with health checks
  - stop.sh: graceful termination of backend, frontend, ngrok, and Docker services
  - start-backend.sh: focused backend bootstrap with port cleanup and Docker backend lifecycle management

```mermaid
flowchart TD
A["make up"] --> B["docker compose up -d --build"]
C["make backend-test"] --> D["pytest backend/tests"]
E["make backend-lint"] --> F["ruff check backend/app backend/tests"]
G["make backend-typecheck"] --> H["mypy backend/app"]
I["make frontend-test"] --> J["npm test (frontend)"]
K["make frontend-lint"] --> L["npm lint (frontend)"]
M["make frontend-build"] --> N["npm run build (frontend)"]
```

**Diagram sources**
- [Makefile](file://Makefile)

**Section sources**
- [Makefile](file://Makefile)
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [start-backend.sh](file://start-backend.sh)

### Automated Security Scanning and Provider Validation
- Provider preflight validation:
  - Script verifies required Doubao credentials and resource identifiers are present and not placeholders
  - Returns fatal check results when missing or placeholder values are detected
  - Tests assert placeholder detection and pass conditions
- Integration:
  - These validations help prevent runtime failures due to misconfigured providers during development and CI

```mermaid
flowchart TD
S["Load settings"] --> C["Collect required Doubao keys"]
C --> P{"Any placeholders?"}
P --> |Yes| F["Return fatal check failure"]
P --> |No| T["Return success check"]
```

**Diagram sources**
- [verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)
- [test_verify_doubao_stack.py](file://backend/tests/test_verify_doubao_stack.py)

**Section sources**
- [verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)
- [test_verify_doubao_stack.py](file://backend/tests/test_verify_doubao_stack.py)

## Dependency Analysis
- CI workflow depends on:
  - Frontend toolchain (Node.js, npm) and backend toolchain (Python, pip, pytest, ruff, mypy)
  - Working directories configured per job
- Containerization depends on:
  - Dockerfile for backend image build
  - docker-compose.yml for service orchestration and health checks
- Local automation depends on:
  - Makefile targets invoking docker compose and shell commands
  - start.sh and stop.sh for environment lifecycle
  - start-backend.sh for backend-specific bootstrap

```mermaid
graph LR
WF[".github/workflows/ci.yml"] --> FE["frontend"]
WF --> BE["backend"]
DF["backend/Dockerfile"] --> BE
DC["docker-compose.yml"] --> BE
MK["Makefile"] --> DC
SH1["start.sh"] --> DC
SH2["stop.sh"] --> DC
SB["start-backend.sh"] --> BE
```

**Diagram sources**
- [ci.yml](file://.github/workflows/ci.yml)
- [Dockerfile](file://backend/Dockerfile)
- [docker-compose.yml](file://docker-compose.yml)
- [Makefile](file://Makefile)
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [start-backend.sh](file://start-backend.sh)

**Section sources**
- [ci.yml](file://.github/workflows/ci.yml)
- [Dockerfile](file://backend/Dockerfile)
- [docker-compose.yml](file://docker-compose.yml)
- [Makefile](file://Makefile)
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [start-backend.sh](file://start-backend.sh)

## Performance Considerations
- CI performance:
  - Parallelize frontend and backend jobs to reduce total runtime
  - Enable npm caching in CI to speed up dependency installation
  - Use matrix builds for multiple Node.js or Python versions if needed
- Containerization:
  - Multi-stage builds can reduce final image size (optional enhancement)
  - Pin dependency versions to improve reproducibility
- Local automation:
  - Reuse cached dependencies and avoid redundant installations
  - Use Makefile targets to batch operations and minimize repeated work

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- CI failures:
  - Review frontend lint/test/build logs and backend Ruff/Mypy/pytest outcomes
  - Confirm working-directory settings align with job expectations
- Containerization issues:
  - Verify service health checks pass before dependent services start
  - Check environment variable values for DATABASE_URL, REDIS_URL, MINIO_ENDPOINT
- Local environment:
  - Use start.sh to bootstrap services and applications; it performs idempotent setup and health checks
  - Use stop.sh to cleanly terminate processes and services
  - start-backend.sh ensures port 8000 availability and manages Docker backend lifecycle
- Provider configuration:
  - Run provider preflight checks to detect missing or placeholder values
  - Address fatal check results before proceeding with development or CI

**Section sources**
- [ci.yml](file://.github/workflows/ci.yml)
- [docker-compose.yml](file://docker-compose.yml)
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [start-backend.sh](file://start-backend.sh)
- [verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)

## Conclusion
Harmonix employs a straightforward yet effective CI/CD approach: GitHub Actions validates frontend and backend code on every push and pull request, while Docker Compose and a Makefile streamline local development and deployment preparation. The backend is containerized for consistent runtime behavior, and diagnostics/testing scripts support operational readiness. Extending this foundation with release automation, environment-specific deployments, and automated monitoring would further strengthen the pipeline.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Continuous Integration Process
- Trigger: push to any branch and pull requests
- Frontend: checkout → setup Node → install → lint → test → build
- Backend: checkout → setup Python → install → ruff → mypy → pytest
- Status: posted as checks for visibility

**Section sources**
- [ci.yml](file://.github/workflows/ci.yml)

### Code Quality Checks
- Frontend: lint and test
- Backend: Ruff (lint), Mypy (type check), pytest (unit/integration tests)

**Section sources**
- [ci.yml](file://.github/workflows/ci.yml)

### Automated Security Scanning
- Provider preflight validation detects missing or placeholder Doubao credentials
- Fatal check results block continued execution until corrected

**Section sources**
- [verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)
- [test_verify_doubao_stack.py](file://backend/tests/test_verify_doubao_stack.py)

### Release Pipeline and Version Management
- Current repository state: No explicit release workflow or version tagging configuration is present
- Recommended enhancements:
  - Introduce semantic versioning and tag releases on merge to main
  - Add a release job to build and publish container images with versioned tags
  - Automate changelog generation and artifact publication

[No sources needed since this section provides general guidance]

### Deployment Strategies Across Environments
- Local development: docker compose up with health checks and Makefile targets
- Staging/Production: container images built from backend/Dockerfile deployed behind load balancers
- Recommendations:
  - Use environment-specific docker-compose overrides
  - Implement blue/green or rolling updates for zero-downtime deployments
  - Store secrets via environment files or secret managers

**Section sources**
- [docker-compose.yml](file://docker-compose.yml)
- [Dockerfile](file://backend/Dockerfile)
- [Makefile](file://Makefile)

### Rollback Procedures
- Immediate rollback: redeploy previous known-good container image tag
- Canary rollback: revert to prior version gradually across a subset of instances
- Data safety: ensure persistent volumes and migrations are compatible

[No sources needed since this section provides general guidance]

### Deployment Validation
- Health checks: postgres, redis, minio, backend expose health endpoints
- Smoke tests: Makefile backend-smoke invokes end-to-end smoke script
- CI gating: status checks must pass before merging

**Section sources**
- [docker-compose.yml](file://docker-compose.yml)
- [Makefile](file://Makefile)

### Automated Monitoring Setup
- Health endpoints: backend exposes a health endpoint for readiness probes
- Logging: Makefile logs target tails container logs
- Recommendations:
  - Add Prometheus metrics endpoints
  - Configure log aggregation and alerting
  - Set up synthetic monitoring for critical paths

**Section sources**
- [docker-compose.yml](file://docker-compose.yml)
- [Makefile](file://Makefile)

### Manual Intervention Points and Approval Workflows
- Current state: CI workflow runs automatically on pushes and pull requests
- Recommendations:
  - Gate production deployments behind pull request approvals
  - Require signed commits or SSO enforcement for releases
  - Introduce environment-specific approval gates

[No sources needed since this section provides general guidance]

### Emergency Deployment Procedures
- Steps:
  - Tag emergency fix release
  - Build and push emergency image
  - Deploy to staging for validation
  - Promote to production after health checks pass
- Communication:
  - Notify stakeholders via incident channels
  - Document rollback plan and remediation steps

[No sources needed since this section provides general guidance]