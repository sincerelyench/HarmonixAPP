#!/bin/bash
set -Eeuo pipefail


PORT=5000
COZE_WORKSPACE_PATH="${COZE_WORKSPACE_PATH:-$(pwd)}"
DEPLOY_RUN_PORT="${DEPLOY_RUN_PORT:-${PORT}}"
# macOS AirPlay Receiver / ControlCenter commonly binds :5000 and cannot be killed.
FALLBACK_PORT="${HA2_FALLBACK_PORT:-5001}"


cd "${COZE_WORKSPACE_PATH}"

listening_pids() {
    local port="$1"
    local pids=""
    if command -v ss >/dev/null 2>&1; then
      pids=$(ss -H -lntp 2>/dev/null | awk -v port="${port}" '$4 ~ ":"port"$"' | grep -o 'pid=[0-9]*' | cut -d= -f2 | paste -sd' ' - || true)
    fi
    if [[ -z "${pids}" ]] && command -v lsof >/dev/null 2>&1; then
      pids=$(lsof -nP -iTCP:"${port}" -sTCP:LISTEN -t 2>/dev/null | paste -sd' ' - || true)
    fi
    echo "${pids}"
}

port_owner_names() {
    local port="$1"
    if command -v lsof >/dev/null 2>&1; then
      lsof -nP -iTCP:"${port}" -sTCP:LISTEN 2>/dev/null | awk 'NR>1 {print $1}' | sort -u | paste -sd',' - || true
    fi
}

kill_port_if_listening() {
    local port="$1"
    local pids
    pids=$(listening_pids "${port}")
    if [[ -z "${pids}" ]]; then
      echo "Port ${port} is free." >&2
      return 0
    fi

    local owners
    owners=$(port_owner_names "${port}")
    # Never SIGKILL system daemons (e.g. ControlCenter on macOS :5000).
    if [[ "${owners}" == *"ControlCe"* || "${owners}" == *"ControlCenter"* || "${owners}" == *"AirPlay"* ]]; then
      echo "Port ${port} is held by system process (${owners}); will not kill." >&2
      return 1
    fi

    echo "Port ${port} in use by PIDs: ${pids} (owners=${owners:-unknown}) (SIGKILL)" >&2
    # shellcheck disable=SC2086
    kill -9 ${pids} 2>/dev/null || true
    sleep 1
    pids=$(listening_pids "${port}")
    if [[ -n "${pids}" ]]; then
      echo "Warning: port ${port} still busy after SIGKILL, PIDs: ${pids}" >&2
      return 1
    fi
    echo "Port ${port} cleared." >&2
    return 0
}

pick_dev_port() {
    local preferred="${DEPLOY_RUN_PORT}"
    if kill_port_if_listening "${preferred}"; then
      echo "${preferred}"
      return
    fi
    if [[ "${preferred}" != "${FALLBACK_PORT}" ]]; then
      echo "Falling back to port ${FALLBACK_PORT}." >&2
      if kill_port_if_listening "${FALLBACK_PORT}"; then
        echo "${FALLBACK_PORT}"
        return
      fi
    fi
    echo "Unable to free a listen port (tried ${preferred} and ${FALLBACK_PORT})." >&2
    exit 1
}

# Stale Next.js lock blocks a second `next dev` even after the old process died.
rm -f "${COZE_WORKSPACE_PATH}/.next/dev/lock"

echo "Selecting listen port (preferred ${DEPLOY_RUN_PORT})..."
DEPLOY_RUN_PORT="$(pick_dev_port)"
echo "Starting HTTP service on port ${DEPLOY_RUN_PORT} for dev..."

PORT=${DEPLOY_RUN_PORT} pnpm tsx watch src/server.ts
