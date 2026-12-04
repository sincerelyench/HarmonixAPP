#!/bin/bash
set -Eeuo pipefail

cd "$(dirname "$0")/.."

export NEXT_PUBLIC_BASE_PATH="${NEXT_PUBLIC_BASE_PATH:-}"
export NEXT_PUBLIC_HARMONIX_API_BASE="${NEXT_PUBLIC_HARMONIX_API_BASE:-http://127.0.0.1:18000/ha/api/v1}"

PORT="${PORT:-5100}"
if command -v ss >/dev/null 2>&1; then
  if ss -ltn "( sport = :${PORT} )" 2>/dev/null | grep -q ":${PORT}"; then
    PORT=5101
  fi
fi

rm -f .next/dev/lock 2>/dev/null || true
echo "Someone SPA dev on :${PORT} (basePath empty locally; prod uses /spa)"
exec pnpm next dev -p "${PORT}"
