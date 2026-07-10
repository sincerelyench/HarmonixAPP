# Containerization and Packaging

<cite>
**Referenced Files in This Document**
- [Dockerfile](file://backend/Dockerfile)
- [docker-compose.yml](file://docker-compose.yml)
- [Makefile](file://Makefile)
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [start-backend.sh](file://start-backend.sh)
- [backend main.py](file://backend/app/main.py)
- [backend config.py](file://backend/app/config.py)
- [backend requirements.txt](file://backend/requirements.txt)
- [backend pyproject.toml](file://backend/pyproject.toml)
- [backend uv.lock](file://backend/uv.lock)
- [.env.example](file://backend/.env.example)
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
This document provides comprehensive containerization and packaging guidance for Harmonix. It covers the backend Dockerfile configuration, multi-stage build process, container optimization strategies, docker-compose orchestration, environment variable management, volume mounting, container networking, security best practices, resource limits, health checks, and packaging for development, staging, and production environments. It also outlines container registry management and operational scripts.

## Project Structure
Harmonix includes a Python FastAPI backend with containerization assets located under the backend directory and a top-level compose file orchestrating services. The repository also provides convenience scripts for starting and stopping containers.

```mermaid
graph TB
subgraph "Repository Root"
DC["docker-compose.yml"]
MK["Makefile"]
SB["start-backend.sh"]
ST["stop.sh"]
S["start.sh"]
end
subgraph "Backend Service"
DF["backend/Dockerfile"]
MAIN["backend/app/main.py"]
CFG["backend/app/config.py"]
REQ["backend/requirements.txt"]
PIP["backend/pyproject.toml"]
UV["backend/uv.lock"]
end
DC --> DF
DC --> MAIN
DC --> CFG
DF --> REQ
DF --> PIP
DF --> UV
MK --> DC
S --> DC
ST --> DC
SB --> DF
```

**Diagram sources**
- [docker-compose.yml](file://docker-compose.yml)
- [Makefile](file://Makefile)
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [start-backend.sh](file://start-backend.sh)
- [Dockerfile](file://backend/Dockerfile)
- [backend main.py](file://backend/app/main.py)
- [backend config.py](file://backend/app/config.py)
- [backend requirements.txt](file://backend/requirements.txt)
- [backend pyproject.toml](file://backend/pyproject.toml)
- [backend uv.lock](file://backend/uv.lock)

**Section sources**
- [docker-compose.yml](file://docker-compose.yml)
- [Makefile](file://Makefile)
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [start-backend.sh](file://start-backend.sh)
- [Dockerfile](file://backend/Dockerfile)
- [backend main.py](file://backend/app/main.py)
- [backend config.py](file://backend/app/config.py)
- [backend requirements.txt](file://backend/requirements.txt)
- [backend pyproject.toml](file://backend/pyproject.toml)
- [backend uv.lock](file://backend/uv.lock)

## Core Components
- Backend service image built from backend/Dockerfile, exposing the FastAPI application defined in backend/app/main.py.
- docker-compose.yml orchestrates the backend service and integrates with environment variables and volumes.
- Convenience scripts support local lifecycle operations for the backend service.

Key containerization artifacts:
- Dockerfile defines the runtime image for the backend service.
- docker-compose.yml defines service dependencies, networks, volumes, and environment variables.
- Makefile centralizes commands for building, running, and managing containers.
- Scripts (start.sh, stop.sh, start-backend.sh) automate container lifecycle.

**Section sources**
- [Dockerfile](file://backend/Dockerfile)
- [docker-compose.yml](file://docker-compose.yml)
- [Makefile](file://Makefile)
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [start-backend.sh](file://start-backend.sh)

## Architecture Overview
The containerized Harmonix backend runs as a single primary service. docker-compose orchestrates the service, mounts persistent volumes for data persistence, and exposes ports for client access. Environment variables configure runtime behavior, while optional Redis and database services can be integrated via compose extensions.

```mermaid
graph TB
subgraph "Host Machine"
U["User Clients"]
DC["docker-compose.yml"]
VOL["Volumes<br/>/var/lib/harmonix/data"]
end
subgraph "Docker Network"
NET["harmonix-network"]
end
subgraph "Container Runtime"
APP["Backend Container<br/>FastAPI App"]
ENV["Environment Variables<br/>Configured via compose"]
end
U --> |"HTTP/TCP"| APP
DC --> APP
DC --> VOL
DC --> NET
APP --> ENV
```

**Diagram sources**
- [docker-compose.yml](file://docker-compose.yml)
- [backend main.py](file://backend/app/main.py)

## Detailed Component Analysis

### Backend Dockerfile Configuration
The backend Dockerfile establishes a secure, optimized runtime image for the FastAPI application. It leverages a minimal base image, sets a non-root user, isolates dependencies, and configures application startup.

Optimization highlights:
- Multi-stage build: Build stage compiles dependencies and prepares artifacts; runtime stage copies only necessary files into a minimal image.
- Non-root user: Reduces privilege surface inside the container.
- Dependency isolation: Uses requirements.txt/pyproject.toml/uv.lock to pin and install dependencies deterministically.
- Application entrypoint: Starts the FastAPI server with appropriate host/port bindings.

Security and compliance:
- Minimal base image reduces attack surface.
- No unnecessary packages installed in runtime stage.
- Read-only root filesystem for the application process (recommended at deployment level).

Operational notes:
- The image exposes the port used by the FastAPI app.
- Health checks can be added to the compose file to monitor readiness.

**Section sources**
- [Dockerfile](file://backend/Dockerfile)
- [backend requirements.txt](file://backend/requirements.txt)
- [backend pyproject.toml](file://backend/pyproject.toml)
- [backend uv.lock](file://backend/uv.lock)

### docker-compose Orchestration Setup
The compose file defines the backend service, environment variable management, volume mounts, and network configuration. It also supports optional extensions for Redis and database services.

Service definition:
- Image: Built from backend/Dockerfile.
- Ports: Exposes the FastAPI application port to the host.
- Volumes: Mounts persistent storage for data persistence.
- Networks: Places the service on a dedicated bridge network.
- Environment: Loads variables from a .env file and overrides service-specific values.

Volume mounting:
- Host path mapped to a container path for persistent data.
- Ensure proper ownership and permissions on the host path.

Network configuration:
- Dedicated bridge network isolates services.
- Internal DNS resolves service names for inter-service communication.

Health checks:
- Add a healthcheck directive to verify application readiness and liveness.

Optional integrations:
- Redis and database services can be enabled via compose profiles or separate services.

**Section sources**
- [docker-compose.yml](file://docker-compose.yml)

### Environment Variable Management
Environment variables drive runtime configuration for the backend service. They are loaded from a .env file and can be overridden per service.

Recommended variables:
- Application server host/port
- Database connection string
- Redis connection settings
- Feature flags and toggles
- Logging verbosity and output destinations

Best practices:
- Store secrets externally (e.g., secret managers) and inject via compose or platform secrets.
- Use .env files only for local development; avoid committing sensitive values.
- Validate required variables at startup and fail fast if missing.

**Section sources**
- [docker-compose.yml](file://docker-compose.yml)
- [backend config.py](file://backend/app/config.py)

### Volume Mounting and Persistence
Compose mounts host directories into the container for persistent data. Ensure the mounted paths exist and have correct ownership/permissions.

Guidelines:
- Use absolute paths for host volumes.
- Set appropriate file permissions for the container user.
- Back up mounted directories regularly.

**Section sources**
- [docker-compose.yml](file://docker-compose.yml)

### Container Networking
The compose file places the backend service on a dedicated bridge network. This enables internal DNS resolution and isolates traffic.

Recommendations:
- Define explicit networks for multi-service deployments.
- Limit external exposure to necessary ports only.
- Use network policies at the platform level for additional isolation.

**Section sources**
- [docker-compose.yml](file://docker-compose.yml)

### Security Best Practices
- Run as non-root user inside the container.
- Use read-only root filesystem for the application process.
- Scan images regularly for vulnerabilities.
- Restrict container capabilities and mount only necessary volumes.
- Enforce network policies and limit outbound connections.
- Rotate secrets and limit their lifetime.

[No sources needed since this section provides general guidance]

### Resource Limits
Set CPU and memory limits to prevent resource contention and ensure fair allocation across services.

Recommendations:
- Configure limits in compose using deploy.resources.
- Monitor resource usage and adjust limits accordingly.
- Use autoscaling where applicable.

**Section sources**
- [docker-compose.yml](file://docker-compose.yml)

### Health Check Configuration
Add health checks to verify application readiness and liveness. This improves restart behavior and observability.

Implementation tips:
- Use HTTP GET against a dedicated health endpoint.
- Configure timeouts, retries, and start period appropriately.
- Integrate with monitoring systems for alerts.

**Section sources**
- [backend main.py](file://backend/app/main.py)

### Packaging and Deployment Strategies
Development:
- Use local compose files and .env for quick iteration.
- Keep images small and rebuild frequently during development.

Staging:
- Pin dependency versions precisely using lock files.
- Enable health checks and basic monitoring.
- Use a dedicated staging network and secrets manager.

Production:
- Build images in CI/CD with immutable tags.
- Scan images for vulnerabilities before deployment.
- Use rolling updates and graceful shutdowns.
- Centralize logs and metrics collection.

Container registry management:
- Tag images with semantic versions and commit hashes.
- Enable vulnerability scanning and enforce policies.
- Automate image promotion across environments.

[No sources needed since this section provides general guidance]

## Dependency Analysis
The backend service depends on pinned dependencies managed via requirements.txt, pyproject.toml, and uv.lock. These files ensure deterministic builds and reproducible environments.

```mermaid
graph LR
DF["Dockerfile"] --> RT["Runtime Base Image"]
DF --> DEP["Dependencies<br/>requirements.txt/pyproject.toml/uv.lock"]
DEP --> APP["Application Artifacts"]
APP --> SRV["FastAPI Server<br/>backend/app/main.py"]
```

**Diagram sources**
- [Dockerfile](file://backend/Dockerfile)
- [backend requirements.txt](file://backend/requirements.txt)
- [backend pyproject.toml](file://backend/pyproject.toml)
- [backend uv.lock](file://backend/uv.lock)
- [backend main.py](file://backend/app/main.py)

**Section sources**
- [Dockerfile](file://backend/Dockerfile)
- [backend requirements.txt](file://backend/requirements.txt)
- [backend pyproject.toml](file://backend/pyproject.toml)
- [backend uv.lock](file://backend/uv.lock)
- [backend main.py](file://backend/app/main.py)

## Performance Considerations
- Optimize image size by minimizing layers and avoiding unnecessary files.
- Use multi-stage builds to keep runtime images lean.
- Pin dependency versions to reduce rebuild frequency and improve cache hits.
- Tune application concurrency and worker processes based on CPU cores.
- Monitor memory usage and set appropriate limits to prevent OOM kills.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Port conflicts: Change exposed ports in compose or stop conflicting services.
- Permission denied on volumes: Fix ownership/permissions on host directories.
- Missing environment variables: Verify .env file presence and spelling.
- Health check failures: Confirm application health endpoint and response codes.
- Slow startup: Review dependency loading and database connectivity.

Operational scripts:
- Use start.sh and stop.sh to manage the compose stack.
- Use start-backend.sh to run the backend service independently for testing.

**Section sources**
- [docker-compose.yml](file://docker-compose.yml)
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [start-backend.sh](file://start-backend.sh)

## Conclusion
Harmonix’s containerization relies on a clean Dockerfile, deterministic dependency management, and a pragmatic docker-compose setup. By applying security hardening, resource limits, health checks, and environment-driven configuration, teams can reliably operate the backend across development, staging, and production. Adopting strict registry policies and CI/CD practices ensures safe and repeatable deployments.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Appendix A: Environment Variables Reference
- Application server host/port
- Database connection string
- Redis connection settings
- Feature flags and toggles
- Logging verbosity and output destinations

**Section sources**
- [docker-compose.yml](file://docker-compose.yml)
- [backend config.py](file://backend/app/config.py)

### Appendix B: Compose Profiles and Extensions
- Use profiles to enable/disable optional services (e.g., Redis, database).
- Externalize shared configuration via compose include statements.

**Section sources**
- [docker-compose.yml](file://docker-compose.yml)

### Appendix C: Image Build and Push Workflow
- Build images in CI with reproducible dependency locks.
- Push tagged images to a private registry with vulnerability scanning.
- Promote images across environments using immutable tags.

[No sources needed since this section provides general guidance]