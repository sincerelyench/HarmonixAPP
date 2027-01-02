#!/usr/bin/env bash
# Foreground Vite dev server. Points the web client at the local API.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

export VITE_API_BASE_URL="${VITE_API_BASE_URL:-http://127.0.0.1:8000/ha/api/v1}"
exec npm --prefix frontend run dev -- --host 0.0.0.0 --port 5173
