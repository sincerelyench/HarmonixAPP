# Infrastructure and Monitoring

<cite>
**Referenced Files in This Document**
- [docker-compose.yml](file://docker-compose.yml)
- [start.sh](file://start.sh)
- [start-backend.sh](file://start-backend.sh)
- [stop.sh](file://stop.sh)
- [Makefile](file://Makefile)
- [backend/Dockerfile](file://backend/Dockerfile)
- [backend/requirements.txt](file://backend/requirements.txt)
- [backend/pyproject.toml](file://backend/pyproject.toml)
- [backend/app/main.py](file://backend/app/main.py)
- [backend/app/api/heartbeat.py](file://backend/app/api/heartbeat.py)
- [backend/app/utils/ngrok_diagnostics.py](file://backend/app/utils/ngrok_diagnostics.py)
- [backend/scripts/ngrok_diag.py](file://backend/scripts/ngrok_diag.py)
- [backend/scripts/ngrok_diag_collect.sh](file://backend/scripts/ngrok_diag_collect.sh)
- [backend/app/utils/logging.py](file://backend/app/utils/logging.py)
- [backend/tests/test_health.py](file://backend/tests/test_health.py)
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
This document provides comprehensive infrastructure and monitoring guidance for Harmonix. It covers the monitoring stack setup, metrics collection, alerting configuration, health checks, system monitoring, performance tracking, logging configuration, log aggregation, diagnostic tools, infrastructure provisioning, load balancing, auto-scaling, capacity planning, performance optimization, bottleneck identification, incident response procedures, troubleshooting workflows, and operational runbooks. The content is grounded in the repository’s Docker Compose configuration, shell bootstrapping scripts, backend application entrypoints, and diagnostics tooling.

## Project Structure
Harmonix uses a multi-service Docker Compose setup for local development and testing. The backend exposes a health endpoint used by orchestration and diagnostics. Supporting scripts automate probing, state capture, and timeline correlation for diagnosing transient network issues with ngrok.

```mermaid
graph TB
subgraph "Local Dev Environment"
DC["docker-compose.yml"]
BK["backend/ (FastAPI app)"]
PG["postgres:5432"]
RD["redis:6379"]
MN["minio:9000/console:9001"]
end
subgraph "Monitoring and Diagnostics"
SH1["start.sh"]
SH2["start-backend.sh"]
SH3["stop.sh"]
MK["Makefile"]
NGP["backend/scripts/ngrok_diag.py"]
NGC["backend/scripts/ngrok_diag_collect.sh"]
NGA["backend/app/utils/ngrok_diagnostics.py"]
end
DC --> BK
DC --> PG
DC --> RD
DC --> MN
SH1 --> DC
SH2 --> BK
SH3 --> DC
MK --> SH1
MK --> SH2
MK --> SH3
NGP --> NGC
NGA --> NGC
```

**Diagram sources**
- [docker-compose.yml:1-75](file://docker-compose.yml#L1-L75)
- [start.sh:1-160](file://start.sh#L1-L160)
- [start-backend.sh:24-250](file://start-backend.sh#L24-L250)
- [stop.sh:1-34](file://stop.sh#L1-L34)
- [Makefile:1-49](file://Makefile#L1-L49)
- [backend/scripts/ngrok_diag.py:54-89](file://backend/scripts/ngrok_diag.py#L54-L89)
- [backend/scripts/ngrok_diag_collect.sh:1-214](file://backend/scripts/ngrok_diag_collect.sh#L1-L214)
- [backend/app/utils/ngrok_diagnostics.py:125-209](file://backend/app/utils/ngrok_diagnostics.py#L125-L209)

**Section sources**
- [docker-compose.yml:1-75](file://docker-compose.yml#L1-L75)
- [start.sh:1-160](file://start.sh#L1-L160)
- [start-backend.sh:24-250](file://start-backend.sh#L24-L250)
- [stop.sh:1-34](file://stop.sh#L1-L34)
- [Makefile:1-49](file://Makefile#L1-L49)

## Core Components
- Containerized runtime and dependencies orchestrated via Docker Compose.
- Backend service built from a dedicated Dockerfile and Python requirements.
- Health endpoint for readiness/liveness checks.
- Diagnostic toolchain for ngrok tunnel stability and incident correlation.
- Shell scripts for environment bootstrapping, backend lifecycle, and graceful shutdown.

**Section sources**
- [docker-compose.yml:51-71](file://docker-compose.yml#L51-L71)
- [backend/Dockerfile](file://backend/Dockerfile)
- [backend/requirements.txt](file://backend/requirements.txt)
- [backend/app/api/heartbeat.py:1-89](file://backend/app/api/heartbeat.py#L1-L89)
- [backend/scripts/ngrok_diag.py:54-89](file://backend/scripts/ngrok_diag.py#L54-L89)
- [backend/scripts/ngrok_diag_collect.sh:1-214](file://backend/scripts/ngrok_diag_collect.sh#L1-L214)

## Architecture Overview
The system comprises three primary runtime services plus the backend application. Health checks are defined at the service level. The backend listens on port 8000 and exposes a health endpoint consumed by local scripts and potentially external monitors.

```mermaid
graph TB
subgraph "Runtime Services"
PG["postgres:5432"]
RD["redis:6379"]
MN["minio:9000<br/>console:9001"]
end
subgraph "Application"
BK["backend:8000"]
HB["/healthz (FastAPI)"]
end
PG --- BK
RD --- BK
MN --- BK
BK --> HB
```

**Diagram sources**
- [docker-compose.yml:1-75](file://docker-compose.yml#L1-L75)
- [backend/app/api/heartbeat.py:1-89](file://backend/app/api/heartbeat.py#L1-L89)

## Detailed Component Analysis

### Health Checks and Readiness
- Postgres, Redis, and MinIO define health checks in the Compose file.
- The backend exposes a health endpoint used by local scripts and can be used by external monitors.
- The backend startup script validates readiness before reporting success.

```mermaid
sequenceDiagram
participant Dev as "Operator"
participant SB as "start-backend.sh"
participant UVI as "Uvicorn (FastAPI)"
participant API as "Backend /healthz"
participant DC as "Docker Compose"
Dev->>SB : Run backend startup
SB->>UVI : Launch uvicorn on : 8000
loop Poll until ready
SB->>API : GET /healthz
API-->>SB : 200 OK
end
SB-->>Dev : "Backend running on http : //localhost : 8000"
DC->>DC : Services healthcheck (postgres/redis/minio)
```

**Diagram sources**
- [start-backend.sh:217-249](file://start-backend.sh#L217-L249)
- [docker-compose.yml:14-18](file://docker-compose.yml#L14-L18)
- [docker-compose.yml:27-31](file://docker-compose.yml#L27-L31)
- [docker-compose.yml:45-49](file://docker-compose.yml#L45-L49)

**Section sources**
- [docker-compose.yml:14-18](file://docker-compose.yml#L14-L18)
- [docker-compose.yml:27-31](file://docker-compose.yml#L27-L31)
- [docker-compose.yml:45-49](file://docker-compose.yml#L45-L49)
- [start-backend.sh:217-249](file://start-backend.sh#L217-L249)
- [backend/app/api/heartbeat.py:1-89](file://backend/app/api/heartbeat.py#L1-L89)

### Monitoring Stack Setup
- Docker Compose defines health checks for dependent services.
- The Makefile targets streamline environment bootstrapping and backend operations.
- The backend Dockerfile builds the application image for deployment.

```mermaid
flowchart TD
A["Makefile targets"] --> B["up/down/logs"]
B --> C["docker compose"]
C --> D["postgres/redis/minio"]
C --> E["backend:8000"]
E --> F["Health endpoint (/healthz)"]
```

**Diagram sources**
- [Makefile:1-49](file://Makefile#L1-L49)
- [docker-compose.yml:1-75](file://docker-compose.yml#L1-L75)
- [backend/Dockerfile](file://backend/Dockerfile)

**Section sources**
- [Makefile:1-49](file://Makefile#L1-L49)
- [docker-compose.yml:1-75](file://docker-compose.yml#L1-L75)
- [backend/Dockerfile](file://backend/Dockerfile)

### Metrics Collection and Alerting
- Current repository does not include Prometheus/Grafana or OpenTelemetry configurations.
- Recommended approach:
  - Expose application metrics via a metrics endpoint (e.g., FastAPI + Prometheus metrics).
  - Configure Prometheus to scrape the backend metrics endpoint.
  - Set up Grafana dashboards for visualization.
  - Wire alerts in Prometheus Alertmanager for critical thresholds (latency, error rate, saturation).
- Implementation guidance:
  - Add a metrics route in the backend router.
  - Export counters and histograms for key endpoints and services.
  - Define SLOs and configure alert rules for latency and error budgets.

[No sources needed since this section provides general guidance]

### Logging Configuration and Aggregation
- Centralized logging pipeline:
  - Enable structured logging in the backend application.
  - Forward application logs to a log aggregator (e.g., Elasticsearch, Loki, or Cloud Logging).
  - Use a sidecar or agent (e.g., Fluent Bit/Fluentd) to collect container stdout/stderr.
  - Index logs with timestamps and correlation IDs for traceability.
- Operational benefits:
  - Searchable audit trails for compliance.
  - Cross-service correlation for incident investigations.
  - Retention policies aligned with data governance.

[No sources needed since this section provides general guidance]

### Diagnostic Tools and Incident Correlation
- Ngrok diagnostics toolkit:
  - Continuous probing of the public endpoint.
  - Periodic capture of ngrok agent state.
  - Timeline correlation to identify transient failures.
- Outputs:
  - Probe logs, agent state logs, incident reports, and timelines.
- Typical workflow:
  - Run the collection script with desired duration and intervals.
  - Review incident classifications and timeline artifacts.
  - Investigate transport instability, rebinds, or edge mapping issues.

```mermaid
sequenceDiagram
participant Operator as "Operator"
participant Script as "ngrok_diag_collect.sh"
participant Probe as "ngrok_diag.py probe"
participant Agent as "ngrok_diag.py agent-state"
participant Correlator as "ngrok_diagnostics.py"
participant Output as "Artifacts"
Operator->>Script : Start collection
Script->>Probe : Run probes (N iterations)
Script->>Agent : Collect agent state (N iterations)
Script->>Correlator : Correlate probe + state + ngrok signals
Correlator-->>Output : Incidents + timeline
```

**Diagram sources**
- [backend/scripts/ngrok_diag_collect.sh:1-214](file://backend/scripts/ngrok_diag_collect.sh#L1-L214)
- [backend/scripts/ngrok_diag.py:54-89](file://backend/scripts/ngrok_diag.py#L54-L89)
- [backend/app/utils/ngrok_diagnostics.py:125-209](file://backend/app/utils/ngrok_diagnostics.py#L125-L209)

**Section sources**
- [backend/scripts/ngrok_diag_collect.sh:1-214](file://backend/scripts/ngrok_diag_collect.sh#L1-L214)
- [backend/scripts/ngrok_diag.py:54-89](file://backend/scripts/ngrok_diag.py#L54-L89)
- [backend/app/utils/ngrok_diagnostics.py:125-209](file://backend/app/utils/ngrok_diagnostics.py#L125-L209)

### Infrastructure Provisioning, Load Balancing, and Auto-Scaling
- Provisioning:
  - Use the existing Docker Compose for local development.
  - For production, provision containers behind a reverse proxy/load balancer (e.g., Nginx, Envoy).
- Load balancing:
  - Distribute traffic across backend replicas.
  - Ensure sticky sessions only when required; otherwise use session affinity carefully.
- Auto-scaling:
  - Scale based on CPU/memory or QPS.
  - Use readiness probes to prevent traffic routing to unhealthy instances.
  - Integrate with cluster autoscaler for nodes.

[No sources needed since this section provides general guidance]

### Capacity Planning and Performance Optimization
- Capacity planning:
  - Track resource utilization per service (CPU, memory, disk IO, network).
  - Model request rates and latency SLOs to estimate required instances.
- Performance optimization:
  - Optimize database queries and connection pooling.
  - Tune Redis cache hit ratios and TTLs.
  - Reduce cold starts by pre-warming hot paths.
- Bottleneck identification:
  - Use distributed tracing to locate slow spans.
  - Monitor queue depths for async tasks.
  - Correlate metrics with logs during incidents.

[No sources needed since this section provides general guidance]

## Dependency Analysis
The backend depends on Postgres, Redis, and MinIO. Health checks ensure dependent services are ready before the backend becomes available.

```mermaid
graph LR
PG["postgres:5432"] --> APP["backend:8000"]
RD["redis:6379"] --> APP
MN["minio:9000"] --> APP
APP --> HB["/healthz"]
```

**Diagram sources**
- [docker-compose.yml:51-71](file://docker-compose.yml#L51-L71)
- [backend/app/api/heartbeat.py:1-89](file://backend/app/api/heartbeat.py#L1-L89)

**Section sources**
- [docker-compose.yml:51-71](file://docker-compose.yml#L51-L71)

## Performance Considerations
- Startup reliability:
  - Scripts wait for Postgres readiness before proceeding.
  - Backend startup validates health endpoint before reporting success.
- Resource efficiency:
  - Use lightweight base images and prune unused layers in the Dockerfile.
  - Pin dependency versions in requirements.txt and pyproject.toml for reproducibility.
- Observability:
  - Add structured logging with correlation IDs.
  - Expose metrics for latency, error rates, and saturation.

**Section sources**
- [start.sh:50-66](file://start.sh#L50-L66)
- [start-backend.sh:217-249](file://start-backend.sh#L217-L249)
- [backend/Dockerfile](file://backend/Dockerfile)
- [backend/requirements.txt](file://backend/requirements.txt)
- [backend/pyproject.toml](file://backend/pyproject.toml)

## Troubleshooting Guide
- Environment bootstrapping:
  - Use start.sh to initialize Docker services and seed demo data.
  - Use start-backend.sh to launch the backend locally with health checks.
  - Use stop.sh to gracefully terminate processes and stop services.
- Health endpoint verification:
  - Confirm backend responds to /healthz locally.
  - Validate dependent services health via Compose healthchecks.
- Diagnostics:
  - Run ngrok diagnostics collection to detect intermittent connectivity issues.
  - Inspect generated artifacts for incident classifications and timelines.
- Logs:
  - Tail Docker logs via Makefile or Compose.
  - Ensure structured logging is enabled for centralized aggregation.

```mermaid
flowchart TD
A["Issue Detected"] --> B{"Local health OK?"}
B --> |No| C["Check /healthz and Compose logs"]
B --> |Yes| D{"External traffic affected?"}
D --> |Yes| E["Run ngrok diagnostics collection"]
D --> |No| F["Check application logs and metrics"]
E --> G["Review incidents and timeline"]
G --> H["Remediate (network/edge)"]
C --> I["Fix startup or dependencies"]
F --> J["Optimize code/path"]
```

**Diagram sources**
- [start.sh:1-160](file://start.sh#L1-L160)
- [start-backend.sh:217-249](file://start-backend.sh#L217-L249)
- [stop.sh:1-34](file://stop.sh#L1-L34)
- [Makefile:9-10](file://Makefile#L9-L10)
- [backend/scripts/ngrok_diag_collect.sh:1-214](file://backend/scripts/ngrok_diag_collect.sh#L1-L214)

**Section sources**
- [start.sh:1-160](file://start.sh#L1-L160)
- [start-backend.sh:217-249](file://start-backend.sh#L217-L249)
- [stop.sh:1-34](file://stop.sh#L1-L34)
- [Makefile:9-10](file://Makefile#L9-L10)
- [backend/scripts/ngrok_diag_collect.sh:1-214](file://backend/scripts/ngrok_diag_collect.sh#L1-L214)

## Conclusion
Harmonix provides a solid foundation for local development with health-checked services and a diagnostics toolkit for transient network issues. To operate at scale, augment the stack with application metrics, centralized logging, and alerting. Implement load balancing and auto-scaling aligned with SLOs, and continuously refine capacity planning and performance tuning based on telemetry and incident insights.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Appendix A: Health Endpoint Reference
- Path: /healthz
- Method: GET
- Purpose: Readiness check for the backend service
- Consumers: Local scripts, orchestrators, and external monitors

**Section sources**
- [backend/app/api/heartbeat.py:1-89](file://backend/app/api/heartbeat.py#L1-L89)
- [start-backend.sh:217-249](file://start-backend.sh#L217-L249)

### Appendix B: Ngrok Diagnostics Inputs and Outputs
- Inputs:
  - Probe URL (auto-detected or explicit)
  - Duration, interval, window parameters
  - Optional ngrok debug log
- Outputs:
  - Probe logs, agent state logs, incidents, timeline

**Section sources**
- [backend/scripts/ngrok_diag_collect.sh:1-214](file://backend/scripts/ngrok_diag_collect.sh#L1-L214)
- [backend/scripts/ngrok_diag.py:54-89](file://backend/scripts/ngrok_diag.py#L54-L89)
- [backend/app/utils/ngrok_diagnostics.py:125-209](file://backend/app/utils/ngrok_diagnostics.py#L125-L209)