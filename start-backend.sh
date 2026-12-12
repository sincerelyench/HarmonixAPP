#!/usr/bin/env bash
# start-backend.sh — start only the backend (for WeChat Mini Program dev)
# Skips React frontend entirely.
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

# ── 5. Purge leftover demo users (HX-19; no re-seed) ─────────────────────────
DEMO_LEFT=$(docker compose exec -T postgres psql -U harmonix -d harmonix -tAc \
  "SELECT COUNT(*) FROM users WHERE id BETWEEN 101 AND 115;" 2>/dev/null || echo "0")
DEMO_LEFT=$(echo "$DEMO_LEFT" | tr -d '[:space:]')

if [[ "$DEMO_LEFT" == "0" || -z "$DEMO_LEFT" ]]; then
  skip "No leftover demo users 101-115"
else
  info "Purging leftover demo users ($DEMO_LEFT)..."
  python backend/scripts/seed_demo.py
  ok "Demo users purged"
fi

# ── 5c. Clear shell-level Doubao overrides ───────────────────────────────────
# Pydantic settings let process env override `.env`, which can leave uvicorn
# stuck on stale provider credentials across restarts. Clear the known voice
# provider keys here so local backend runs always follow the repo `.env`.
DOUBAO_ENV_OVERRIDES=(
  DOUBAO_REALTIME_WS_URL
  DOUBAO_REALTIME_WS_URI
  DOUBAO_REALTIME_APP_ID
  DOUBAO_REALTIME_APP_KEY
  DOUBAO_REALTIME_ACCESS_TOKEN
  DOUBAO_REALTIME_RESOURCE_ID
  DOUBAO_SPEECH_API_KEY
  DOUBAO_SPEECH_RESOURCE_ID
)

HAD_DOUBAO_OVERRIDE=false
for key in "${DOUBAO_ENV_OVERRIDES[@]}"; do
  if [[ -n "${!key:-}" ]]; then
    HAD_DOUBAO_OVERRIDE=true
  fi
  unset "$key"
done

if $HAD_DOUBAO_OVERRIDE; then
  info "Cleared shell-level Doubao overrides so backend uses repo .env"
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

# ── 6. Backend (uvicorn with --reload) ───────────────────────────────────────
# We always want the local uvicorn process (--reload picks up code changes
# instantly). If the Docker backend container is running on :8000 we stop it
# first — a stale Docker image is the #1 cause of "route not found" bugs.

DOCKER_BACKEND_RUNNING=false
if docker compose ps --format json 2>/dev/null \
    | python3 -c "
import sys, json
for line in sys.stdin:
    line = line.strip()
    if not line: continue
    try:
        o = json.loads(line)
    except Exception:
        continue
    if o.get('Service') == 'backend' and o.get('State') == 'running':
        print('yes'); sys.exit(0)
print('no')
" 2>/dev/null | grep -q yes; then
  DOCKER_BACKEND_RUNNING=true
fi

if $DOCKER_BACKEND_RUNNING; then
  info "Stopping Docker backend container (switching to local uvicorn with --reload)..."
  docker compose stop backend
  ok "Docker backend stopped"
fi

# Check if our own local uvicorn is already running (pid file + healthz)
LOCAL_UVICORN_RUNNING=false
if [[ -f /tmp/harmonix-backend.pid ]]; then
  SAVED_PID=$(cat /tmp/harmonix-backend.pid)
  if kill -0 "$SAVED_PID" 2>/dev/null && curl -sf http://localhost:8000/healthz &>/dev/null; then
    LOCAL_UVICORN_RUNNING=true
  fi
fi

if $LOCAL_UVICORN_RUNNING; then
  skip "Local uvicorn already running on :8000 (--reload is active, code changes apply instantly)"
else
  info "Starting backend (uvicorn --reload)..."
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

# ── 7. ngrok tunnel (optional) ─────────────────────────────────────────────────
# START_NGROK=1 ./start-backend.sh   to also start ngrok http 8000 in background
NGROK_URL=""

if [[ "${START_NGROK:-0}" == "1" ]]; then
  info "START_NGROK=1 — starting ngrok tunnel..."

  if ! command -v ngrok &>/dev/null; then
    echo -e "${YELLOW}[!]${NC} ngrok is not installed. Install from https://ngrok.com/download and retry."
  else
    NGROK_RUNNING=false
    if [[ -f /tmp/harmonix-ngrok.pid ]]; then
      NGROK_SAVED_PID=$(cat /tmp/harmonix-ngrok.pid)
      if kill -0 "$NGROK_SAVED_PID" 2>/dev/null && curl -sf http://localhost:4040/api/tunnels &>/dev/null; then
        NGROK_RUNNING=true
      fi
    fi

    if $NGROK_RUNNING; then
      skip "ngrok tunnel already running (pid $NGROK_SAVED_PID)"
    else
      nohup ngrok http 8000 --log=stdout > /tmp/harmonix-ngrok.log 2>&1 &
      NGROK_PID=$!
      echo $NGROK_PID > /tmp/harmonix-ngrok.pid

      for i in $(seq 1 10); do
        sleep 1
        if curl -sf http://localhost:4040/api/tunnels &>/dev/null; then
          break
        fi
        if [[ $i -eq 10 ]]; then
          echo -e "${YELLOW}[!]${NC} ngrok did not start in time. Check /tmp/harmonix-ngrok.log"
        fi
      done
    fi
  fi

  if curl -sf http://localhost:4040/api/tunnels &>/dev/null; then
    NGROK_URL=$(curl -s http://localhost:4040/api/tunnels 2>/dev/null | python3 -c "
import sys, json
try:
    data = json.load(sys.stdin)
    for t in data.get('tunnels', []):
        addr = t.get('config', {}).get('addr', '')
        if ':8000' in addr:
            print(t.get('public_url', ''))
            break
except Exception:
    pass
" 2>/dev/null || echo "")
    if [[ -n "$NGROK_URL" ]]; then
      ok "ngrok tunnel → $NGROK_URL"
    fi
  fi
fi

# ── Done ──────────────────────────────────────────────────────────────────────
echo ""
echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}  Harmonix backend is ready${NC}"
echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "  Backend   →  ${CYAN}http://localhost:8000/healthz${NC}"
echo -e "  API docs  →  ${CYAN}http://localhost:8000/docs${NC}"
if [[ -n "${NGROK_URL:-}" ]]; then
  echo -e "  Public    →  ${CYAN}${NGROK_URL}${NC}"
fi
echo ""
echo -e "  Log:"
echo -e "    backend  →  tail -f /tmp/harmonix-backend.log"
if [[ -n "${NGROK_URL:-}" ]]; then
  echo -e "    ngrok    →  tail -f /tmp/harmonix-ngrok.log"
fi
echo ""
if [[ -n "${NGROK_URL:-}" ]]; then
  echo -e "  Mini Program: set backend URL to ${CYAN}${NGROK_URL}${NC}"
else
  echo -e "  Mini Program: open WeChat DevTools, check"
  echo -e "  ${YELLOW}「详情 → 本地设置 → 不校验合法域名」${NC}"
  echo -e "  so that ${CYAN}http://127.0.0.1:8000${NC} is reachable."
  echo ""
  echo -e "  Or use   ${YELLOW}START_NGROK=1 ./start-backend.sh${NC}  to auto-start ngrok"
fi
echo ""
echo -e "  To stop:   ${YELLOW}./stop.sh${NC}"
