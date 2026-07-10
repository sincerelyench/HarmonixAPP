# Getting Started

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [docker-compose.yml](file://docker-compose.yml)
- [start.sh](file://start.sh)
- [Makefile](file://Makefile)
- [backend/pyproject.toml](file://backend/pyproject.toml)
- [backend/requirements.txt](file://backend/requirements.txt)
- [frontend/package.json](file://frontend/package.json)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [frontend/tailwind.config.ts](file://frontend/tailwind.config.ts)
- [backend/app/config.py](file://backend/app/config.py)
- [backend/app/main.py](file://backend/app/main.py)
- [ios/SETUP.md](file://ios/SETUP.md)
</cite>

## Update Summary
**Changes Made**
- Updated prerequisites section to reflect Python 3.12+ requirement instead of 3.9+
- Enhanced frontend setup documentation with React + TypeScript + Vite configuration
- Expanded backend setup documentation with FastAPI + Docker orchestration details
- Added comprehensive iOS development setup with Xcode requirements
- Updated database setup to include Docker Compose orchestration
- Revised development workflow to cover all three platform implementations
- Enhanced verification steps with platform-specific checks
- Updated troubleshooting guide with new setup scenarios

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Prerequisites](#prerequisites)
4. [Local Development Environment](#local-development-environment)
5. [Database Setup](#database-setup)
6. [Step-by-Step Installation](#step-by-step-installation)
7. [Development Workflow](#development-workflow)
8. [Verification Steps](#verification-steps)
9. [Troubleshooting Guide](#troubleshooting-guide)
10. [Conclusion](#conclusion)

## Introduction
Harmonix is an AI-native dating matching and relationship coaching MVP focused on building a transparent, explainable, and demonstrable pipeline around serious relationships. It includes a FastAPI backend, React frontend, iOS native app, and WeChat Mini Program. This guide walks you through setting up the development environment locally, configuring prerequisites, launching services, and verifying the installation across all platform implementations.

## Project Structure
The repository is organized into platform implementations and shared assets:
- backend: FastAPI application with async database layer, services, and scripts
- frontend: React + TypeScript + Vite application with Tailwind CSS styling
- ios: Xcode project with SwiftUI views and voice chat features
- miniprogram: WeChat Mini Program implementation
- docker-compose.yml: Orchestration for Postgres, Redis, and MinIO services
- start.sh and Makefile: Automation helpers for local bootstrapping and commands

```mermaid
graph TB
subgraph "Local Machine"
FE["Frontend (Vite Dev Server)"]
BE["Backend (Uvicorn)"]
IOS["iOS App (Xcode)"]
DOCK["Docker Compose Services"]
end
subgraph "Containerized Services"
PG["Postgres (pgvector)"]
RD["Redis"]
S3["MinIO (S3-compatible)"]
end
FE --> |"HTTP 127.0.0.1:5173"| BE
BE --> PG
BE --> RD
BE --> S3
IOS --> |"HTTPS 127.0.0.1:8000"| BE
DOCK --> PG
DOCK --> RD
DOCK --> S3
```

**Diagram sources**
- [docker-compose.yml:1-76](file://docker-compose.yml#L1-L76)
- [start.sh:1-246](file://start.sh#L1-L246)
- [frontend/vite.config.ts:1-22](file://frontend/vite.config.ts#L1-L22)

**Section sources**
- [README.md:44-59](file://README.md#L44-L59)
- [docker-compose.yml:1-76](file://docker-compose.yml#L1-L76)

## Prerequisites
Before starting, ensure your environment meets the following requirements:
- Docker and Docker Compose for local service orchestration
- Python 3.12+ for backend development
- Node.js 18+ for frontend development
- Xcode 15+ for iOS development
- Optional: ngrok for public HTTPS tunneling during mobile testing

These prerequisites are validated and used by the provided automation scripts and compose configuration.

**Section sources**
- [README.md:188-193](file://README.md#L188-L193)
- [ios/SETUP.md:1-10](file://ios/SETUP.md#L1-L10)
- [docker-compose.yml:1-76](file://docker-compose.yml#L1-L76)

## Local Development Environment
Harmonix provides two primary ways to launch the environment:
- One-shot script: start.sh automates Docker services, Python and Node dependencies, demo seeding, and starts backend and frontend
- Make targets: granular commands for up/down, install, run, seed, smoke tests, lint, typecheck, and tests

Recommended first-time setup:
- Use the one-shot script to bootstrap everything automatically
- For platform-specific work (e.g., iOS or Mini Program), use the backend-only mode

Environment variables:
- Copy the example environment template to .env and configure keys as needed
- For iOS and Mini Program testing, consider enabling ngrok for public HTTPS access

**Section sources**
- [README.md:194-256](file://README.md#L194-L256)
- [start.sh:1-246](file://start.sh#L1-L246)
- [Makefile:1-61](file://Makefile#L1-L61)

## Database Setup
Harmonix uses PostgreSQL with pgvector for embeddings, Redis for caching, and MinIO for storage. The compose file defines three services with health checks and persistent volumes.

Key points:
- Postgres runs on port 5432 and initializes schema via schema.sql mounted into the container
- Redis runs on port 6379
- MinIO runs on ports 9000 (API) and 9001 (Console), with admin credentials configured
- Backend connects using DATABASE_URL, REDIS_URL, and MINIO_ENDPOINT environment variables

To initialize the database:
- Start services with Docker Compose
- Seed demo data to populate users and baseline records

**Section sources**
- [docker-compose.yml:1-76](file://docker-compose.yml#L1-L76)
- [README.md:186-193](file://README.md#L186-L193)

## Step-by-Step Installation
Follow these steps to prepare your local environment:

1) Install prerequisites
- Docker Desktop and Docker Compose
- Python 3.12+ and Node.js 18+

2) Clone and prepare the repository
- Copy the environment template to .env and adjust as needed

3) Launch services
- Option A (recommended): run the one-shot script to start Docker services, install dependencies, seed data, and launch backend and frontend
- Option B: use Make targets to control each step independently

4) Platform-specific notes
- iOS: open the Xcode project, select your team, set deployment target, and configure microphone usage description
- Mini Program: update appid in project configuration before opening in the developer tool

5) Optional: enable ngrok for public HTTPS tunneling
- Set START_NGROK=1 when starting the backend to expose a secure public URL

**Section sources**
- [README.md:188-256](file://README.md#L188-L256)
- [start.sh:1-246](file://start.sh#L1-L246)
- [Makefile:1-61](file://Makefile#L1-L61)
- [ios/SETUP.md:1-121](file://ios/SETUP.md#L1-L121)

## Development Workflow
The typical development workflow spans multiple platforms and tasks:

- Full-stack iteration
  - Start all services with the one-shot script
  - Iterate on backend API changes and frontend UI updates
  - Use smoke tests to validate end-to-end flows

- Backend-only workflow
  - Use the backend-only script to run Docker services and Uvicorn
  - Ideal for iOS and Mini Program development where only the backend is needed

- Command-driven workflow
  - Use Make targets to manage lifecycle tasks (up/down, install, run, seed, smoke, lint, typecheck, tests)

- iOS development
  - Configure Xcode signing and capabilities
  - Set environment variables for the scheme pointing to the backend base URL
  - Test voice features and companion chat flows

- Frontend development
  - React + TypeScript + Vite development server with hot reloading
  - Tailwind CSS for styling with custom design tokens
  - Proxy configuration for API requests to backend

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant Script as "start.sh"
participant Docker as "Docker Compose"
participant Backend as "Backend (Uvicorn)"
participant Frontend as "Frontend (Vite)"
Dev->>Script : Run one-shot bootstrap
Script->>Docker : Start postgres, redis, minio
Docker-->>Script : Services healthy
Script->>Backend : Install Python venv and dependencies
Script->>Backend : Seed demo data
Script->>Backend : Start uvicorn
Script->>Frontend : Install Node dependencies
Script->>Frontend : Start Vite dev server
Frontend-->>Dev : UI available on localhost : 5173
Backend-->>Dev : Health check endpoint available
```

**Diagram sources**
- [start.sh:1-246](file://start.sh#L1-L246)
- [docker-compose.yml:1-76](file://docker-compose.yml#L1-L76)

**Section sources**
- [README.md:207-256](file://README.md#L207-L256)
- [Makefile:1-61](file://Makefile#L1-L61)
- [ios/SETUP.md:1-121](file://ios/SETUP.md#L1-L121)

## Verification Steps
After installation, verify the environment with these checks:

- Backend health
  - Call the health endpoint to confirm the backend is running
  - Expect a success response indicating the service is healthy

- Frontend availability
  - Open the frontend in a browser and confirm the UI loads
  - Switch between test users and navigate through onboarding, matches, chat, decision, and verification flows

- Demo data presence
  - Confirm demo personas and baseline records are seeded
  - Use the smoke test to exercise the end-to-end pipeline

- Platform-specific checks
  - iOS: ensure microphone permissions and backend connectivity are configured
  - Mini Program: verify appid and backend address settings

- Public tunnel (optional)
  - When using ngrok, confirm the public HTTPS URL resolves and is reachable

**Section sources**
- [README.md:281-317](file://README.md#L281-L317)
- [start.sh:148-160](file://start.sh#L148-L160)
- [ios/SETUP.md:110-121](file://ios/SETUP.md#L110-L121)

## Troubleshooting Guide
Common setup issues and remedies:

- Docker not running
  - Ensure Docker Desktop is started; the script checks Docker availability and exits with guidance if not detected

- Port conflicts
  - The script detects and kills processes occupying port 8000 before starting the backend
  - For frontend conflicts, adjust the Vite port or stop the conflicting process

- Dependency installation failures
  - The script attempts multiple package indexes and retries; set a custom index if needed
  - For Python, ensure the virtual environment is created and dependencies installed per requirements

- Service readiness
  - The script waits for Postgres to become healthy; if it fails, inspect container logs and network connectivity
  - MinIO startup is optional; the script continues without upload support if it fails

- iOS backend connectivity
  - Real devices cannot reach localhost; use a LAN IP, ngrok tunnel, or reverse proxy with HTTPS
  - Ensure required backend endpoints are available and provider configuration is set for voice features

- Frontend proxy issues
  - Verify Vite proxy configuration points to correct backend URL
  - Check CORS settings in backend configuration for frontend origin

- Environment variable configuration
  - Ensure .env file contains all required API keys and credentials
  - Validate database connection strings and service endpoints

- ngrok diagnostics
  - Use the provided Make targets to probe, collect agent state, and generate timelines for diagnosing intermittent issues

**Section sources**
- [start.sh:16-246](file://start.sh#L16-L246)
- [README.md:297-317](file://README.md#L297-L317)
- [ios/SETUP.md:77-121](file://ios/SETUP.md#L77-L121)
- [Makefile:48-58](file://Makefile#L48-L58)

## Conclusion
You now have the essentials to set up and iterate on Harmonix across platforms. Start with the one-shot script for a complete environment, then use Make targets for granular control. Validate your setup with health checks and smoke tests, and consult the troubleshooting section for platform-specific pitfalls. For production considerations, review the known constraints and extension suggestions documented in the repository.