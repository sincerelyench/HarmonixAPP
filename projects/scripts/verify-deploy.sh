#!/usr/bin/env bash
# Read-only HTTP smoke for a deployed ha2 Next instance.
# Usage: bash projects/scripts/verify-deploy.sh [BASE_URL]
# Default: https://harmonix.8.216.32.52.sslip.io/ha2-next
# This script never calls /api/auth/guest or login/register, so it creates no data.
set -Eeuo pipefail

BASE="${1:-${HA2_BASE_URL:-https://harmonix.8.216.32.52.sslip.io/ha2-next}}"
BASE="${BASE%/}"
TIMEOUT="${HA2_SMOKE_TIMEOUT:-15}"
FAILED=0
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

check_page() {
  local path="$1"
  local allowed="$2"
  local body="$TMP_DIR/body"
  local code

  code="$(curl --silent --show-error --max-time "$TIMEOUT" \
    --output "$body" --write-out '%{http_code}' "${BASE}${path}" || true)"

  if [[ ! " ${allowed} " =~ " ${code} " ]]; then
    echo "FAIL ${path}: HTTP ${code:-<none>} (allowed: ${allowed})" >&2
    FAILED=1
    return
  fi

  if grep -qiE 'Internal Server Error|Application error: a server-side exception' "$body"; then
    echo "FAIL ${path}: HTTP ${code} but body contains a server error" >&2
    FAILED=1
    return
  fi

  echo "OK   ${path}: HTTP ${code}"
}

echo "==> ha2 deployed smoke: ${BASE}"

# Unauthenticated root redirects to onboarding, or renders if middleware changes.
check_page "/" "200 307 308"
check_page "/onboarding" "200"
check_page "/ai" "200"
check_page "/register" "200"
check_page "/login" "200"

session_body="$TMP_DIR/session"
session_code="$(curl --silent --show-error --max-time "$TIMEOUT" \
  --output "$session_body" --write-out '%{http_code}' \
  "${BASE}/api/auth/session" || true)"
if [[ "$session_code" != "200" ]] || ! grep -q '"session"' "$session_body"; then
  echo "FAIL /api/auth/session: HTTP ${session_code:-<none>} or missing session payload" >&2
  FAILED=1
else
  echo "OK   /api/auth/session: HTTP 200"
fi

if [[ "$FAILED" -ne 0 ]]; then
  echo "DEPLOY SMOKE FAILED" >&2
  exit 1
fi

echo "OK: deployed ha2 smoke passed (read-only)."
echo "    Next: verify the changed user flow with evidence before closing the task."
