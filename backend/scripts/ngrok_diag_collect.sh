#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PYTHON_BIN="$ROOT/.venv/bin/python"
DIAG_PY="$ROOT/backend/scripts/ngrok_diag.py"

URL=""
PROBE_PATH="/healthz"
DURATION_SECONDS=600
INTERVAL_SECONDS=5
WINDOW_SECONDS=10
OUT_DIR="/tmp/ngrok-diag"
NGROK_LOG=""
INSECURE=0
NGROK_API_ENDPOINT="http://127.0.0.1:4040/api/tunnels"

usage() {
  cat <<'EOF'
Usage:
  backend/scripts/ngrok_diag_collect.sh [options]

Optional URL:
  --url URL                 Full probe URL. If omitted, auto-detect public_url from local ngrok API.
  --probe-path PATH         Probe path when auto-detecting URL (default: /healthz)

Options:
  --duration N              Total collection duration in seconds (default: 600)
  --interval N              Probe/state interval in seconds (default: 5)
  --window N                Correlation window seconds for timeline (default: 10)
  --out-dir DIR             Output directory (default: /tmp/ngrok-diag)
  --ngrok-log PATH          Existing ngrok debug JSON log file
  --ngrok-api-endpoint URL  Local ngrok API endpoint (default: http://127.0.0.1:4040/api/tunnels)
  --insecure                Disable TLS verification for probe URL
  --help                    Show this help

Outputs in --out-dir:
  ngrok-probe.jsonl
  ngrok-agent-state.jsonl
  ngrok-incidents.jsonl
  timeline.txt
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --url)
      URL="${2:-}"
      shift 2
      ;;
    --duration)
      DURATION_SECONDS="${2:-}"
      shift 2
      ;;
    --probe-path)
      PROBE_PATH="${2:-}"
      shift 2
      ;;
    --interval)
      INTERVAL_SECONDS="${2:-}"
      shift 2
      ;;
    --window)
      WINDOW_SECONDS="${2:-}"
      shift 2
      ;;
    --out-dir)
      OUT_DIR="${2:-}"
      shift 2
      ;;
    --ngrok-log)
      NGROK_LOG="${2:-}"
      shift 2
      ;;
    --ngrok-api-endpoint)
      NGROK_API_ENDPOINT="${2:-}"
      shift 2
      ;;
    --insecure)
      INSECURE=1
      shift
      ;;
    --help|-h)
      usage
      exit 0
      ;;
    *)
      echo "Unknown argument: $1" >&2
      usage
      exit 2
      ;;
  esac
done

if [[ ! -x "$PYTHON_BIN" ]]; then
  echo "Python virtualenv not found: $PYTHON_BIN" >&2
  echo "Run: make backend-install" >&2
  exit 2
fi

if [[ -z "$URL" ]]; then
  DETECTED_PUBLIC_URL="$($PYTHON_BIN - "$NGROK_API_ENDPOINT" "3" <<'PY'
import json
import sys
from urllib import request

endpoint = sys.argv[1]
timeout = float(sys.argv[2])
try:
    with request.urlopen(endpoint, timeout=timeout) as resp:
        payload = json.loads(resp.read().decode("utf-8"))
except Exception:
    print("")
    sys.exit(0)

tunnels = payload.get("tunnels", []) if isinstance(payload, dict) else []
for t in tunnels:
    if isinstance(t, dict) and isinstance(t.get("public_url"), str) and t.get("public_url"):
        print(t["public_url"])
        break
else:
    print("")
PY
)"

  if [[ -z "$DETECTED_PUBLIC_URL" ]]; then
    echo "Unable to auto-detect ngrok public_url from: $NGROK_API_ENDPOINT" >&2
    echo "Provide --url explicitly, or ensure ngrok is running with inspect API enabled." >&2
    exit 2
  fi

  if [[ "$PROBE_PATH" != /* ]]; then
    PROBE_PATH="/$PROBE_PATH"
  fi
  URL="${DETECTED_PUBLIC_URL}${PROBE_PATH}"
fi

mkdir -p "$OUT_DIR"

PROBE_LOG="$OUT_DIR/ngrok-probe.jsonl"
STATE_LOG="$OUT_DIR/ngrok-agent-state.jsonl"
INCIDENT_LOG="$OUT_DIR/ngrok-incidents.jsonl"
TIMELINE_TXT="$OUT_DIR/timeline.txt"

COUNT=$(( (DURATION_SECONDS + INTERVAL_SECONDS - 1) / INTERVAL_SECONDS ))

echo "[ngrok-diag] url=$URL"
echo "[ngrok-diag] duration=${DURATION_SECONDS}s interval=${INTERVAL_SECONDS}s count=$COUNT"
echo "[ngrok-diag] out_dir=$OUT_DIR"

cleanup() {
  if [[ -n "${PROBE_PID:-}" ]] && kill -0 "$PROBE_PID" 2>/dev/null; then
    kill "$PROBE_PID" 2>/dev/null || true
  fi
  if [[ -n "${STATE_PID:-}" ]] && kill -0 "$STATE_PID" 2>/dev/null; then
    kill "$STATE_PID" 2>/dev/null || true
  fi
}

trap cleanup EXIT INT TERM

if [[ "$INSECURE" == "1" ]]; then
  PYTHONPATH="$ROOT/backend" "$PYTHON_BIN" "$DIAG_PY" probe \
    --url "$URL" \
    --output "$PROBE_LOG" \
    --interval "$INTERVAL_SECONDS" \
    --count "$COUNT" \
    --insecure &
else
  PYTHONPATH="$ROOT/backend" "$PYTHON_BIN" "$DIAG_PY" probe \
    --url "$URL" \
    --output "$PROBE_LOG" \
    --interval "$INTERVAL_SECONDS" \
    --count "$COUNT" &
fi
PROBE_PID=$!

PYTHONPATH="$ROOT/backend" "$PYTHON_BIN" "$DIAG_PY" agent-state \
  --output "$STATE_LOG" \
  --interval "$INTERVAL_SECONDS" \
  --count "$COUNT" &
STATE_PID=$!

wait "$PROBE_PID"
wait "$STATE_PID"

if [[ ! -f "$PROBE_LOG" ]]; then
  echo "Probe log not found: $PROBE_LOG" >&2
  exit 2
fi
if [[ ! -f "$STATE_LOG" ]]; then
  echo "Agent state log not found: $STATE_LOG" >&2
  exit 2
fi

TIMELINE_CMD=(
  "$PYTHON_BIN" "$DIAG_PY" timeline
  --probe-log "$PROBE_LOG"
  --state-log "$STATE_LOG"
  --window-seconds "$WINDOW_SECONDS"
  --output-json "$INCIDENT_LOG"
)

if [[ -n "$NGROK_LOG" ]]; then
  TIMELINE_CMD+=(--ngrok-log "$NGROK_LOG")
fi

PYTHONPATH="$ROOT/backend" "${TIMELINE_CMD[@]}" | tee "$TIMELINE_TXT"

echo "[ngrok-diag] done"
echo "[ngrok-diag] probe_log=$PROBE_LOG"
echo "[ngrok-diag] state_log=$STATE_LOG"
echo "[ngrok-diag] incidents=$INCIDENT_LOG"
echo "[ngrok-diag] timeline=$TIMELINE_TXT"
