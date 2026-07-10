# Troubleshooting and FAQ

<cite>
**Referenced Files in This Document**
- [ngrok_diag.py](file://backend/scripts/ngrok_diag.py)
- [ngrok_diag_collect.sh](file://backend/scripts/ngrok_diag_collect.sh)
- [ngrok_diagnostics.py](file://backend/app/utils/ngrok_diagnostics.py)
- [test_ngrok_diagnostics.py](file://backend/tests/test_ngrok_diagnostics.py)
- [ngrok-diagnostics.md](file://docs/ngrok-diagnostics.md)
- [ngrok-agent-runbook.md](file://docs/ngrok-agent-runbook.md)
- [spec-ngrok-diagnostics-toolkit.md](file://docs/spec-ngrok-diagnostics-toolkit.md)
- [ios-current-completion-status.md](file://docs/ios-current-completion-status.md)
- [MatchesView.swift](file://ios/harmonix/harmonix/MatchesView.swift)
- [README.md](file://README.md)
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [start-backend.sh](file://start-backend.sh)
- [docker-compose.yml](file://docker-compose.yml)
- [requirements.txt](file://backend/requirements.txt)
- [pyproject.toml](file://backend/pyproject.toml)
- [Makefile](file://Makefile)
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
9. [Frequently Asked Questions](#frequently-asked-questions)
10. [Conclusion](#conclusion)
11. [Appendices](#appendices)

## Introduction
This document provides comprehensive troubleshooting guidance and FAQs for Harmonix across all platforms. It covers diagnostic procedures for ngrok connectivity issues, agent error prevention, iOS completion status tracking, and platform-specific steps. It also includes step-by-step resolution guides, performance tuning recommendations, and support resources.

## Project Structure
Harmonix comprises:
- Backend (Python/FastAPI) with diagnostics and orchestration scripts
- Frontend (React) and Mini Program clients
- iOS native client
- Documentation for diagnostics, agent runbooks, and iOS completion status
- Docker and shell scripts for local development and deployment

```mermaid
graph TB
subgraph "Backend"
A["FastAPI App<br/>backend/app/main.py"]
B["Diagnostics Scripts<br/>backend/scripts/ngrok_diag.py"]
C["Diagnostics Utils<br/>backend/app/utils/ngrok_diagnostics.py"]
D["Test Suite<br/>backend/tests/test_ngrok_diagnostics.py"]
end
subgraph "Docs"
E["Ngrok Diagnostics Guide<br/>docs/ngrok-diagnostics.md"]
F["Agent Runbook<br/>docs/ngrok-agent-runbook.md"]
G["Toolkit Spec<br/>docs/spec-ngrok-diagnostics-toolkit.md"]
H["iOS Completion Status<br/>docs/ios-current-completion-status.md"]
end
subgraph "Clients"
I["Frontend (React)<br/>frontend/src/"]
J["Mini Program<br/>miniprogram/pages/"]
K["iOS App<br/>ios/harmonix/harmonix/"]
end
L["Docker Compose<br/>docker-compose.yml"]
M["Shell Scripts<br/>start.sh / stop.sh / start-backend.sh"]
A --> B
B --> C
C --> D
E --> B
F --> B
G --> B
H --> K
L --> A
M --> A
```

**Diagram sources**
- [ngrok_diag.py:130-169](file://backend/scripts/ngrok_diag.py#L130-L169)
- [ngrok_diagnostics.py:186-209](file://backend/app/utils/ngrok_diagnostics.py#L186-L209)
- [test_ngrok_diagnostics.py](file://backend/tests/test_ngrok_diagnostics.py)
- [ngrok-diagnostics.md:1-95](file://docs/ngrok-diagnostics.md#L1-L95)
- [ngrok-agent-runbook.md:52-85](file://docs/ngrok-agent-runbook.md#L52-L85)
- [spec-ngrok-diagnostics-toolkit.md:1-68](file://docs/spec-ngrok-diagnostics-toolkit.md#L1-L68)
- [ios-current-completion-status.md:1-10](file://docs/ios-current-completion-status.md#L1-L10)
- [docker-compose.yml](file://docker-compose.yml)
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [start-backend.sh](file://start-backend.sh)

**Section sources**
- [README.md](file://README.md)
- [docker-compose.yml](file://docker-compose.yml)
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [start-backend.sh](file://start-backend.sh)

## Core Components
- Ngrok Diagnostics Toolkit: CLI and collection scripts to probe external connectivity, capture local agent state, and correlate incidents with ngrok signals.
- Diagnostics Utilities: Pure correlation logic for classifying incidents and generating time-aligned reports.
- Test Suite: Regression tests validating classification and parser robustness.
- iOS Completion Status: Tracking and build/run commands for iOS client parity with backend contracts.
- Platform Scripts: Shell scripts and Docker compose for local startup, shutdown, and environment orchestration.

**Section sources**
- [ngrok_diag.py:130-169](file://backend/scripts/ngrok_diag.py#L130-L169)
- [ngrok_diagnostics.py:186-209](file://backend/app/utils/ngrok_diagnostics.py#L186-L209)
- [test_ngrok_diagnostics.py](file://backend/tests/test_ngrok_diagnostics.py)
- [ngrok-diagnostics.md:1-95](file://docs/ngrok-diagnostics.md#L1-L95)
- [ngrok-agent-runbook.md:52-85](file://docs/ngrok-agent-runbook.md#L52-L85)
- [ios-current-completion-status.md:1-10](file://docs/ios-current-completion-status.md#L1-L10)

## Architecture Overview
The diagnostics workflow integrates three data streams:
- External probe events (HTTP status/error)
- Local agent state events (tunnel counts)
- Ngrok debug signals (rebind/disconnect/connect_error)

```mermaid
sequenceDiagram
participant Operator as "Operator"
participant Probe as "Probe Collector<br/>ngrok_diag.py probe"
participant AgentState as "Agent-State Collector<br/>ngrok_diag.py agent-state"
participant Timeline as "Timeline Reporter<br/>ngrok_diag.py timeline"
participant Utils as "Correlation Utils<br/>ngrok_diagnostics.py"
Operator->>Probe : Configure URL, interval, output
Operator->>AgentState : Configure endpoint, interval, output
Probe-->>Probe : Emit probe events (.jsonl)
AgentState-->>AgentState : Emit state events (.jsonl)
Operator->>Timeline : Provide probe/state logs (+ optional ngrok log)
Timeline->>Utils : correlate_incidents(probe_events, state_events, ngrok_signals)
Utils-->>Timeline : List of incidents with classifications
Timeline-->>Operator : Incident report (.jsonl) + summary
```

**Diagram sources**
- [ngrok_diag.py:130-169](file://backend/scripts/ngrok_diag.py#L130-L169)
- [ngrok_diagnostics.py:186-209](file://backend/app/utils/ngrok_diagnostics.py#L186-L209)
- [ngrok-diagnostics.md:49-66](file://docs/ngrok-diagnostics.md#L49-L66)

## Detailed Component Analysis

### Ngrok Diagnostics Toolkit
- Purpose: Capture intermittent ngrok hostname failures and generate actionable incident reports.
- Commands:
  - Probe collection: capture external probe outcomes
  - Agent-state collection: capture local tunnel state
  - Timeline generation: correlate probe and state with optional ngrok signals
- Outputs: JSONL logs for probe, agent-state, and incidents; human-readable timeline

```mermaid
flowchart TD
Start(["Start Collection"]) --> DetectURL["Detect Public URL (optional)"]
DetectURL --> Probe["Run Probe Collector"]
DetectURL --> State["Run Agent-State Collector"]
Probe --> Wait["Wait for collectors to finish"]
State --> Wait
Wait --> Timeline["Generate Timeline Report"]
Timeline --> Classify["Classify Incidents"]
Classify --> Output["Write JSONL + Summary"]
Output --> End(["Done"])
```

**Diagram sources**
- [ngrok_diag_collect.sh:1-214](file://backend/scripts/ngrok_diag_collect.sh#L1-L214)
- [ngrok_diag.py:130-169](file://backend/scripts/ngrok_diag.py#L130-L169)
- [ngrok_diagnostics.py:186-209](file://backend/app/utils/ngrok_diagnostics.py#L186-L209)

**Section sources**
- [ngrok-diagnostics.md:1-95](file://docs/ngrok-diagnostics.md#L1-L95)
- [ngrok-agent-runbook.md:52-85](file://docs/ngrok-agent-runbook.md#L52-L85)
- [spec-ngrok-diagnostics-toolkit.md:1-68](file://docs/spec-ngrok-diagnostics-toolkit.md#L1-L68)
- [ngrok_diag.py:130-169](file://backend/scripts/ngrok_diag.py#L130-L169)
- [ngrok_diag_collect.sh:1-214](file://backend/scripts/ngrok_diag_collect.sh#L1-L214)
- [ngrok_diagnostics.py:186-209](file://backend/app/utils/ngrok_diagnostics.py#L186-L209)

### Diagnostics Utilities and Classification
- Correlation engine: aligns probe failures with nearest agent state windows and attaches ngrok signal labels.
- Classification logic: maps status and tunnel state to root-cause categories (e.g., agent offline/unbound, hostname competition/rebind, transport instability).

```mermaid
flowchart TD
A["Probe Event"] --> B{"Failed?"}
B --> |No| Skip["Skip"]
B --> |Yes| Find["Find Nearest Agent-State Window"]
Find --> Labels["Attach Ngrok Signal Labels"]
Labels --> Class["Classify Incident"]
Class --> Write["Emit Incident Record"]
```

**Diagram sources**
- [ngrok_diagnostics.py:186-209](file://backend/app/utils/ngrok_diagnostics.py#L186-L209)

**Section sources**
- [ngrok_diagnostics.py:186-209](file://backend/app/utils/ngrok_diagnostics.py#L186-L209)
- [test_ngrok_diagnostics.py](file://backend/tests/test_ngrok_diagnostics.py)

### iOS Completion Status Tracking
- Objective: Maintain parity between iOS client capabilities and backend contracts.
- Build and test commands are documented for reproducible verification.

```mermaid
flowchart TD
Dev["Developer"] --> Build["Build iOS App"]
Dev --> Test["Run iOS Tests"]
Build --> Verify["Verify Contracts"]
Test --> Verify
Verify --> Done["Completion Status Updated"]
```

**Diagram sources**
- [ios-current-completion-status.md:1-10](file://docs/ios-current-completion-status.md#L1-L10)

**Section sources**
- [ios-current-completion-status.md:1-10](file://docs/ios-current-completion-status.md#L1-L10)
- [MatchesView.swift:803-836](file://ios/harmonix/harmonix/MatchesView.swift#L803-L836)

## Dependency Analysis
- Diagnostics CLI depends on diagnostics utilities for correlation.
- Collection script orchestrates concurrent probe and agent-state collectors.
- Tests validate classification correctness and parser resilience.

```mermaid
graph LR
CLI["CLI: ngrok_diag.py"] --> Utils["Utils: ngrok_diagnostics.py"]
Script["Script: ngrok_diag_collect.sh"] --> CLI
Tests["Tests: test_ngrok_diagnostics.py"] --> Utils
```

**Diagram sources**
- [ngrok_diag.py:130-169](file://backend/scripts/ngrok_diag.py#L130-L169)
- [ngrok_diagnostics.py:186-209](file://backend/app/utils/ngrok_diagnostics.py#L186-L209)
- [ngrok_diag_collect.sh:1-214](file://backend/scripts/ngrok_diag_collect.sh#L1-L214)
- [test_ngrok_diagnostics.py](file://backend/tests/test_ngrok_diagnostics.py)

**Section sources**
- [ngrok_diag.py:130-169](file://backend/scripts/ngrok_diag.py#L130-L169)
- [ngrok_diagnostics.py:186-209](file://backend/app/utils/ngrok_diagnostics.py#L186-L209)
- [ngrok_diag_collect.sh:1-214](file://backend/scripts/ngrok_diag_collect.sh#L1-L214)
- [test_ngrok_diagnostics.py](file://backend/tests/test_ngrok_diagnostics.py)

## Performance Considerations
- Reduce collection intervals during short-term investigations to increase temporal resolution.
- Limit collection duration to focused windows to minimize disk usage.
- Prefer JSONL outputs for efficient parsing and downstream automation.
- Ensure ngrok debug logs are captured with appropriate log level for signal visibility.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

### General Setup and Environment
- Verify backend dependencies and virtual environment:
  - Install Python dependencies and activate the virtual environment before running diagnostics.
  - Confirm backend requirements and project configuration files.
- Start/stop services locally using provided scripts and Docker compose.

**Section sources**
- [requirements.txt](file://backend/requirements.txt)
- [pyproject.toml](file://backend/pyproject.toml)
- [start.sh](file://start.sh)
- [stop.sh](file://stop.sh)
- [start-backend.sh](file://start-backend.sh)
- [docker-compose.yml](file://docker-compose.yml)

### Ngrok Connectivity Issues
- Symptom: Intermittent “A server with the specified hostname could not be found.”
- Steps:
  1. Start ngrok with debug logging and JSON output.
  2. Collect probe logs against the real ngrok URL.
  3. Collect agent-state logs from the local ngrok API endpoint.
  4. Optionally provide ngrok debug log for signal correlation.
  5. Generate timeline report and review classification labels.
- Actions based on classification:
  - Agent offline/unbound: Check device sleep/network, restart ngrok, use a daemon to keep it alive.
  - Hostname competition/rebind: Ensure exclusive domain usage; avoid shared domains across agents/machines.
  - Transport instability: Investigate VPN/proxy/network conditions; test on fixed network.

```mermaid
flowchart TD
S(["Symptom Detected"]) --> StartNgrok["Start ngrok with debug JSON log"]
StartNgrok --> Probe["Collect Probe Logs"]
StartNgrok --> Agent["Collect Agent-State Logs"]
Probe --> Timeline["Generate Timeline Report"]
Agent --> Timeline
Timeline --> Classify["Review Classifications"]
Classify --> Action1{"Agent offline/unbound?"}
Action1 --> |Yes| Fix1["Check device/network; restart ngrok; daemonize"]
Action1 --> |No| Action2{"Hostname competition/rebind?"}
Action2 --> |Yes| Fix2["Stop other agents; use unique domain"]
Action2 --> |No| Action3{"Transport instability?"}
Action3 --> |Yes| Fix3["Disable VPN/proxy; test fixed network"]
Action3 --> |No| Next["Investigate further"]
Fix1 --> End(["Resolved"])
Fix2 --> End
Fix3 --> End
Next --> End
```

**Diagram sources**
- [ngrok-diagnostics.md:1-95](file://docs/ngrok-diagnostics.md#L1-L95)
- [ngrok-agent-runbook.md:52-85](file://docs/ngrok-agent-runbook.md#L52-L85)

**Section sources**
- [ngrok-diagnostics.md:1-95](file://docs/ngrok-diagnostics.md#L1-L95)
- [ngrok-agent-runbook.md:52-85](file://docs/ngrok-agent-runbook.md#L52-L85)
- [spec-ngrok-diagnostics-toolkit.md:1-68](file://docs/spec-ngrok-diagnostics-toolkit.md#L1-L68)
- [ngrok_diag.py:130-169](file://backend/scripts/ngrok_diag.py#L130-L169)
- [ngrok_diag_collect.sh:1-214](file://backend/scripts/ngrok_diag_collect.sh#L1-L214)

### Agent Error Prevention Measures
- Keep diagnostics read-only and timestamped in UTC.
- Avoid embedding secrets or tokens in the repository.
- Prefer single, controlled startup of ngrok to prevent hostname conflicts.
- Use minimal reproducible collections to reduce noise.

**Section sources**
- [spec-ngrok-diagnostics-toolkit.md:48-65](file://docs/spec-ngrok-diagnostics-toolkit.md#L48-L65)

### iOS Completion Status Tracking
- Use documented build and test commands to verify client parity with backend contracts.
- Track completion status updates to identify gaps and regressions.

**Section sources**
- [ios-current-completion-status.md:1-10](file://docs/ios-current-completion-status.md#L1-L10)
- [MatchesView.swift:803-836](file://ios/harmonix/harmonix/MatchesView.swift#L803-L836)

### Platform-Specific Guides

#### Backend (Python/FastAPI)
- Ensure Python interpreter and virtual environment are configured.
- Use diagnostics scripts and tests to validate connectivity and state capture.
- Review Docker compose and shell scripts for environment orchestration.

**Section sources**
- [ngrok_diag.py:130-169](file://backend/scripts/ngrok_diag.py#L130-L169)
- [ngrok_diagnostics.py:186-209](file://backend/app/utils/ngrok_diagnostics.py#L186-L209)
- [test_ngrok_diagnostics.py](file://backend/tests/test_ngrok_diagnostics.py)
- [docker-compose.yml](file://docker-compose.yml)
- [Makefile](file://Makefile)

#### Frontend (React)
- Validate health endpoints and session behavior via API clients.
- Use console/network tabs to inspect request/response timing and errors.

[No sources needed since this section provides general guidance]

#### Mini Program
- Confirm API base URLs and authentication flows.
- Inspect network requests and response payloads for errors.

[No sources needed since this section provides general guidance]

#### iOS
- Build and test using Xcode project and scheme targets.
- Monitor completion status and UI state transitions for regressions.

**Section sources**
- [ios-current-completion-status.md:1-10](file://docs/ios-current-completion-status.md#L1-L10)
- [MatchesView.swift:803-836](file://ios/harmonix/harmonix/MatchesView.swift#L803-L836)

### Error Code References
- Classification labels produced by the diagnostics toolkit:
  - agent_offline_or_unbound: Indicates failure with zero tunnels observed locally.
  - possible_hostname_competition_or_rebind: Indicates presence of tunnels but rebind-like signals detected.
  - agent_transport_instability: Indicates disconnect/reconnect/connect_error signals.
  - edge_mapping_intermittent: Indicates transient edge mapping anomalies without strong signals.
- Interpretation guidance is provided in the diagnostics guide and runbook.

**Section sources**
- [ngrok-diagnostics.md:61-66](file://docs/ngrok-diagnostics.md#L61-L66)
- [ngrok_diagnostics.py:186-209](file://backend/app/utils/ngrok_diagnostics.py#L186-L209)

### Debugging Techniques
- Concurrent collection: Run probe and agent-state collectors in parallel for accurate correlation.
- Short-term sampling: Use shorter durations/intervals for rapid iteration during investigations.
- Signal correlation: Include ngrok debug logs to enrich classification accuracy.
- Output templates: Follow the agent runbook’s suggested output sections for consistent reporting.

**Section sources**
- [ngrok-agent-runbook.md:52-85](file://docs/ngrok-agent-runbook.md#L52-L85)
- [ngrok-diagnostics.md:49-66](file://docs/ngrok-diagnostics.md#L49-L66)

### Step-by-Step Resolution Guides
- Ngrok hostname failures:
  1. Start ngrok with debug JSON logging.
  2. Run probe collection against the real public URL.
  3. Run agent-state collection from the local API endpoint.
  4. Generate timeline report and interpret classifications.
  5. Apply corrective actions per classification.
- iOS completion gaps:
  1. Build and test iOS app using documented commands.
  2. Compare UI behavior and contract adherence.
  3. Update completion status after fixes.

**Section sources**
- [ngrok-diagnostics.md:1-95](file://docs/ngrok-diagnostics.md#L1-L95)
- [ngrok-agent-runbook.md:52-85](file://docs/ngrok-agent-runbook.md#L52-L85)
- [ios-current-completion-status.md:1-10](file://docs/ios-current-completion-status.md#L1-L10)

### Performance Tuning Recommendations
- Adjust collection intervals and durations to balance fidelity and overhead.
- Use JSONL outputs for efficient parsing and automated analysis.
- Limit concurrent collectors to avoid saturating local resources.

[No sources needed since this section provides general guidance]

### Support Resources
- Diagnostics guide and runbook documents
- Toolkit specification and tests
- iOS completion status documentation
- Backend requirements and project configuration

**Section sources**
- [ngrok-diagnostics.md:1-95](file://docs/ngrok-diagnostics.md#L1-L95)
- [ngrok-agent-runbook.md:52-85](file://docs/ngrok-agent-runbook.md#L52-L85)
- [spec-ngrok-diagnostics-toolkit.md:1-68](file://docs/spec-ngrok-diagnostics-toolkit.md#L1-L68)
- [ios-current-completion-status.md:1-10](file://docs/ios-current-completion-status.md#L1-L10)
- [requirements.txt](file://backend/requirements.txt)
- [pyproject.toml](file://backend/pyproject.toml)

## Frequently Asked Questions

### How do I reproduce intermittent ngrok hostname failures?
- Start ngrok with debug JSON logging and capture probe and agent-state logs concurrently. Use the collection script to automate this process.

**Section sources**
- [ngrok-diagnostics.md:14-18](file://docs/ngrok-diagnostics.md#L14-L18)
- [ngrok_diag_collect.sh:160-182](file://backend/scripts/ngrok_diag_collect.sh#L160-L182)

### What should I do if probe TLS verification fails?
- Temporarily disable TLS verification for the probe to continue collecting evidence; restore verification after investigation.

**Section sources**
- [ngrok-diagnostics.md:31-38](file://docs/ngrok-diagnostics.md#L31-L38)

### How do I interpret the timeline report?
- Review the classification labels and cross-reference with agent-state and ngrok signals to form an “evidence -> conclusion” chain.

**Section sources**
- [ngrok-diagnostics.md:49-66](file://docs/ngrok-diagnostics.md#L49-L66)

### How often should I run diagnostics?
- Use short-term sampling during active investigations; switch to continuous monitoring only when necessary.

**Section sources**
- [ngrok-agent-runbook.md:70-78](file://docs/ngrok-agent-runbook.md#L70-L78)

### How do I track iOS completion status?
- Build and test the iOS app using documented commands and update the completion status accordingly.

**Section sources**
- [ios-current-completion-status.md:1-10](file://docs/ios-current-completion-status.md#L1-L10)

### How do I ensure agent error prevention?
- Keep diagnostics read-only, avoid embedding secrets, and use single, controlled ngrok startup to prevent hostname conflicts.

**Section sources**
- [spec-ngrok-diagnostics-toolkit.md:48-65](file://docs/spec-ngrok-diagnostics-toolkit.md#L48-L65)

### What are the supported platforms?
- Backend (Python/FastAPI), Frontend (React), Mini Program, and iOS.

**Section sources**
- [README.md](file://README.md)
- [docker-compose.yml](file://docker-compose.yml)

## Conclusion
This guide consolidates troubleshooting practices for Harmonix across platforms, focusing on ngrok diagnostics, agent error prevention, and iOS completion tracking. By following the documented workflows and classification labels, teams can quickly isolate root causes and apply targeted fixes.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Quick Reference: Diagnostics Commands
- Probe collection: run the probe subcommand with URL and output path.
- Agent-state collection: run the agent-state subcommand with output path.
- Timeline report: run the timeline subcommand with probe/state logs and optional ngrok log.

**Section sources**
- [ngrok_diag.py:130-169](file://backend/scripts/ngrok_diag.py#L130-L169)
- [ngrok-diagnostics.md:14-59](file://docs/ngrok-diagnostics.md#L14-L59)