#!/usr/bin/env bash
# stop.sh — gracefully stop Harmonix dev processes
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

GREEN='\033[0;32m'; YELLOW='\033[1;33m'; CYAN='\033[0;36m'; NC='\033[0m'
ok()   { echo -e "${GREEN}[✓]${NC} $*"; }
info() { echo -e "${CYAN}[*]${NC} $*"; }

stop_pid() {
  local label="$1" pidfile="$2"
  if [[ -f "$pidfile" ]]; then
    local pid
    pid=$(cat "$pidfile")
    if kill -0 "$pid" 2>/dev/null; then
      kill "$pid" && ok "$label stopped (pid $pid)"
    else
      echo -e "${YELLOW}[-]${NC} $label was not running"
    fi
    rm -f "$pidfile"
  else
    echo -e "${YELLOW}[-]${NC} $label: no pid file found"
  fi
}

stop_pid "Backend"  /tmp/harmonix-backend.pid
stop_pid "Frontend" /tmp/harmonix-frontend.pid
stop_pid "ngrok"   /tmp/harmonix-ngrok.pid

info "Stopping Docker services..."
docker compose stop postgres redis minio
ok "Docker services stopped"
