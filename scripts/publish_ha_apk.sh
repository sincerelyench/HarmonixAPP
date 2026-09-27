#!/usr/bin/env bash
# Copy the debug APK to the Tokyo host as /opt/harmonix-ha/public/ha.apk
# so nginx can serve https://yqchen.blog/ha.apk
# Requires SSH key access: ubuntu@8.216.53.29
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APK="${1:-$ROOT/android/app/build/outputs/apk/debug/app-debug.apk}"
HOST="${HARMONIX_SSH:-ubuntu@8.216.53.29}"
REMOTE_DIR="/opt/harmonix-ha/public"
REMOTE_FILE="$REMOTE_DIR/ha.apk"

if [[ ! -f "$APK" ]]; then
  echo "找不到安装包：$APK" >&2
  echo "先在 android/ 执行 ./gradlew :app:assembleDebug" >&2
  exit 1
fi

scp "$APK" "$HOST:/tmp/ha.apk"
ssh "$HOST" "sudo mkdir -p '$REMOTE_DIR' && sudo mv /tmp/ha.apk '$REMOTE_FILE' && sudo chmod 644 '$REMOTE_FILE'"
echo "已上传到 $HOST:$REMOTE_FILE"
echo "nginx 需要在 location / 之前有：location = /ha.apk { alias $REMOTE_FILE; }"
echo "公网地址：https://yqchen.blog/ha.apk"
