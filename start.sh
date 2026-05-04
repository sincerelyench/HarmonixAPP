#!/usr/bin/env bash
# start.sh — one-shot Harmonix dev environment bootstrap
# Idempotent: skips steps that are already done.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

# ── colours ───────────────────────────────────────────────────────────────────
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; CYAN='\033[0;36m'; NC='\033[0m'
info()    { echo -e "${CYAN}[*]${NC} $*"; }
ok()      { echo -e "${GREEN}[✓]${NC} $*"; }
skip()    { echo -e "${YELLOW}[-]${NC} $* (skipped)"; }
die()     { echo -e "${RED}[✗]${NC} $*" >&2; exit 1; }

# ── 1. Docker daemon ──────────────────────────────────────────────────────────
info "Checking Docker..."
if ! docker info &>/dev/null; then
  die "Docker is not running. Please start Docker Desktop and retry."
fi
ok "Docker is running"

# ── 2. Docker services (postgres / redis) ─────────────────────────────────────
# MinIO is optional for normal iOS / onboarding / chat development.
# Keep startup resilient when Docker Hub is flaky.
SERVICES_NEEDED=(postgres redis)
ALL_UP=true
for svc in "${SERVICES_NEEDED[@]}"; do
  state=$(docker compose ps --format json 2>/dev/null \
    | python3 -c "
import sys, json
for line in sys.stdin:
    line = line.strip()
    if not line: continue
    try:
        o = json.loads(line)
    except Exception:
        continue
    if o.get('Service') == '$svc':
        print(o.get('State',''))
        sys.exit(0)
print('')
" 2>/dev/null || true)
  if [[ "$state" != "running" ]]; then
    ALL_UP=false
    break
  fi
done

if $ALL_UP; then
  skip "Docker services already running (postgres / redis)"
else
  info "Starting Docker services..."
  docker compose up -d postgres redis
  info "Waiting for postgres to be healthy..."
  for i in $(seq 1 30); do
    if docker compose exec -T postgres pg_isready -U harmonix -d harmonix &>/dev/null 2>&1; then
      break
    fi
    sleep 2
    if [[ $i -eq 30 ]]; then
      die "Postgres did not become healthy in time."
    fi
  done
  ok "Docker services are up"
fi

if [[ "${START_MINIO:-0}" == "1" ]]; then
  info "Optional MinIO startup requested..."
  if docker compose up -d minio; then
    ok "MinIO is up"
  else
    skip "MinIO failed to start; continuing without verification upload support"
  fi
fi

# ── 3. Python venv ────────────────────────────────────────────────────────────
if [[ -f ".venv/bin/activate" ]]; then
  skip "Python venv already exists"
else
  info "Creating Python venv..."
  python3 -m venv .venv
  ok "Venv created"
fi

# shellcheck disable=SC1091
source .venv/bin/activate

# ── 4. Python dependencies ────────────────────────────────────────────────────
# Use a stamp file so we only reinstall when requirements.txt changes.
STAMP=".venv/.pip_installed"
REQ="backend/requirements.txt"
PIP_TIMEOUT="${PIP_TIMEOUT:-30}"
PIP_RETRIES="${PIP_RETRIES:-2}"
if [[ -f "$STAMP" ]] && [[ "$REQ" -ot "$STAMP" ]]; then
  skip "Python dependencies already installed"
else
  info "Installing Python dependencies (first run may take a few minutes)..."

  if [[ -n "${PIP_INDEX_URL:-}" ]]; then
    PIP_INDEX_CANDIDATES=("$PIP_INDEX_URL")
  else
    PIP_INDEX_CANDIDATES=(
      ""
      "https://pypi.tuna.tsinghua.edu.cn/simple"
      "https://mirrors.aliyun.com/pypi/simple"
    )
  fi

  PIP_DONE=false
  for idx in "${PIP_INDEX_CANDIDATES[@]}"; do
    if [[ -n "$idx" ]]; then
      info "Using pip mirror: $idx"
      if python -m pip install --disable-pip-version-check --timeout "$PIP_TIMEOUT" --retries "$PIP_RETRIES" --index-url "$idx" --upgrade pip \
        && python -m pip install --disable-pip-version-check --timeout "$PIP_TIMEOUT" --retries "$PIP_RETRIES" --index-url "$idx" -r "$REQ"; then
        PIP_DONE=true
        break
      fi
    else
      info "Using default PyPI index"
      if python -m pip install --disable-pip-version-check --timeout "$PIP_TIMEOUT" --retries "$PIP_RETRIES" --upgrade pip \
        && python -m pip install --disable-pip-version-check --timeout "$PIP_TIMEOUT" --retries "$PIP_RETRIES" -r "$REQ"; then
        PIP_DONE=true
        break
      fi
    fi

    info "Install attempt failed on this index, trying next..."
  done

  if ! $PIP_DONE; then
    die "Failed to install Python dependencies. You can set PIP_INDEX_URL manually and retry."
  fi

  touch "$STAMP"
  ok "Python dependencies installed"
fi

# ── 5. Node dependencies ──────────────────────────────────────────────────────
if [[ -d "frontend/node_modules" ]] && [[ "frontend/package.json" -ot "frontend/node_modules/.package-lock.json" ]]; then
  skip "Node dependencies already installed"
else
  info "Installing Node dependencies..."
  npm --prefix frontend install --silent
  ok "Node dependencies installed"
fi

# ── 6. Demo seed ──────────────────────────────────────────────────────────────
# Check if demo users 101-105 already exist in the DB.
SEEDED=$(docker compose exec -T postgres psql -U harmonix -d harmonix -tAc \
  "SELECT COUNT(*) FROM users WHERE id BETWEEN 101 AND 105;" 2>/dev/null || echo "0")
SEEDED=$(echo "$SEEDED" | tr -d '[:space:]')

if [[ "$SEEDED" == "5" ]]; then
  skip "Demo data already seeded (users 101-105 present)"
else
  info "Seeding demo data..."
  python backend/scripts/seed_demo.py
  ok "Demo data seeded"
fi

# ── 5b. Ensure port 8000 is free ────────────────────────────────────────────
# Kill any process using port 8000 (e.g., another repo's uvicorn on the same machine)
info "Checking port 8000..."
PORT_PID=$(lsof -nP -iTCP:8000 -sTCP:LISTEN -t 2>/dev/null || true)
if [[ -n "$PORT_PID" ]]; then
  info "Killing process $PORT_PID occupying port 8000..."
  kill "$PORT_PID" 2>/dev/null || true
  sleep 1
fi

# ── 7. Backend (uvicorn) ──────────────────────────────────────────────────────
BACKEND_UP=false
if curl -sf http://localhost:8000/healthz &>/dev/null; then
  BACKEND_UP=true
fi

if $BACKEND_UP; then
  skip "Backend already running on :8000"
else
  info "Starting backend (uvicorn)..."
  nohup .venv/bin/uvicorn app.main:app \
    --reload \
    --app-dir backend \
    --host 0.0.0.0 \
    --port 8000 \
    > /tmp/harmonix-backend.log 2>&1 &
  BACKEND_PID=$!
  echo $BACKEND_PID > /tmp/harmonix-backend.pid

  # Wait up to 15s for it to respond
  for i in $(seq 1 15); do
    sleep 1
    if curl -sf http://localhost:8000/healthz &>/dev/null; then
      break
    fi
    if [[ $i -eq 15 ]]; then
      die "Backend did not start. Check /tmp/harmonix-backend.log"
    fi
  done
  ok "Backend running on http://localhost:8000  (pid $BACKEND_PID)"
fi

# ── 8. Frontend (vite dev) ────────────────────────────────────────────────────
FRONTEND_UP=false
if curl -sf http://localhost:5173 &>/dev/null; then
  FRONTEND_UP=true
fi

if $FRONTEND_UP; then
  skip "Frontend already running on :5173"
else
  info "Starting frontend (vite dev)..."
  nohup npm --prefix frontend run dev \
    > /tmp/harmonix-frontend.log 2>&1 &
  FRONTEND_PID=$!
  echo $FRONTEND_PID > /tmp/harmonix-frontend.pid

  # Wait up to 20s for Vite to bind
  for i in $(seq 1 20); do
    sleep 1
    if curl -sf http://localhost:5173 &>/dev/null; then
      break
    fi
    if [[ $i -eq 20 ]]; then
      die "Frontend did not start. Check /tmp/harmonix-frontend.log"
    fi
  done
  ok "Frontend running on http://localhost:5173  (pid $FRONTEND_PID)"
fi

# ── Done ──────────────────────────────────────────────────────────────────────
echo ""
echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}  Harmonix is ready${NC}"
echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "  Frontend  →  ${CYAN}http://localhost:5173${NC}"
echo -e "  Backend   →  ${CYAN}http://localhost:8000/healthz${NC}"
echo -e "  API docs  →  ${CYAN}http://localhost:8000/docs${NC}"
echo ""
echo -e "  Logs:"
echo -e "    backend  →  tail -f /tmp/harmonix-backend.log"
echo -e "    frontend →  tail -f /tmp/harmonix-frontend.log"
echo ""
echo -e "  To stop:   ${YELLOW}./stop.sh${NC}"
