#!/bin/bash
set -Eeuo pipefail

cd "$(dirname "$0")/.."

export NEXT_PUBLIC_BASE_PATH="${NEXT_PUBLIC_BASE_PATH:-/spa}"
export PORT="${DEPLOY_RUN_PORT:-${PORT:-15100}}"
export HOST="${HOST:-127.0.0.1}"
export COZE_PROJECT_ENV="${COZE_PROJECT_ENV:-PROD}"

echo "Starting Someone SPA on ${HOST}:${PORT} (basePath=${NEXT_PUBLIC_BASE_PATH})"
exec node dist/server.js
