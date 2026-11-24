#!/bin/bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
state="$root/.verify"

SIM_NAME="TierNerd Verify"
SIM_TYPE="iPhone 17"
BUNDLE_ID="com.maxwellward.tiernerd"
BACKEND_PORT="${VERIFY_BACKEND_PORT:-8099}"
METRO_PORT="${VERIFY_METRO_PORT:-8082}"
SECRET="verify-local-only"
WEB_CLIENT_ID="${EXPO_PUBLIC_GOOGLE_CLIENT_ID:-1015723670625-c2nlt7fbkh28odv6557bvfhgrfjnd1k2.apps.googleusercontent.com}"
IOS_CLIENT_ID="${EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID:-1015723670625-v0h15l5cj1eotf9h4u539q878e2mclm6.apps.googleusercontent.com}"
AI_CFG="$HOME/.config/gcloud-tiernerd"
API_URL="http://127.0.0.1:$BACKEND_PORT"
METRO_URL="http://127.0.0.1:$METRO_PORT"
DEV_CLIENT_URL="exp+tiernerd://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A$METRO_PORT&__expo_disable_onboarding=1&__expo_disable_auto_launch=1&__expo_disable_fab=1"

UDID="" BOOTED_BY_US=0 BACKEND_PID="" METRO_PID=""

die() {
  echo "$*" >&2
  exit 1
}

sim_info() {
  xcrun simctl list devices -j | SIM_NAME="$SIM_NAME" python3 -c '
import json, os, sys
for devices in json.load(sys.stdin)["devices"].values():
    for d in devices:
        if d["name"] == os.environ["SIM_NAME"] and d.get("isAvailable", True):
            print(d["udid"], d["state"])
            sys.exit(0)
sys.exit(1)'
}

write_state() {
  {
    printf 'UDID=%q\n' "$UDID"
    printf 'API_URL=%q\n' "$API_URL"
    printf 'METRO_URL=%q\n' "$METRO_URL"
    printf 'BACKEND_PID=%q\n' "$BACKEND_PID"
    printf 'METRO_PID=%q\n' "$METRO_PID"
    printf 'BOOTED_BY_US=%q\n' "$BOOTED_BY_US"
  } >"$state/state.env"
}

wait_for_ui() {
  local end=$((SECONDS + $1)) pattern=$2
  while ((SECONDS < end)); do
    grep -Eq "$pattern" <<<"$(axe describe-ui --udid "$UDID" 2>/dev/null)" && return 0
    sleep 2
  done
  return 1
}

launch_app() {
  xcrun simctl openurl "$UDID" "$DEV_CLIENT_URL"
}

cmd_build() {
  local info
  if ! info=$(sim_info); then
    xcrun simctl create "$SIM_NAME" "$SIM_TYPE" >/dev/null
    info=$(sim_info)
  fi
  cd "$root/frontend"
  EXPO_NO_DOTENV=1 EXPO_PUBLIC_GOOGLE_CLIENT_ID="$WEB_CLIENT_ID" EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID="$IOS_CLIENT_ID" \
    npx expo run:ios --device "${info%% *}" --no-bundler
}

cmd_ai_login() {
  echo 'Choose maxward4@gmail.com in the browser.'
  CLOUDSDK_CONFIG="$AI_CFG" gcloud auth application-default login
}

on_up_exit() {
  local status=$?
  if [[ "$status" != 0 ]]; then
    cmd_down || true
  fi
  exit "$status"
}

cmd_up() {
  command -v axe >/dev/null || die 'axe not found: brew install cameroncooke/axe/axe'
  local info
  info=$(sim_info) || die "No simulator named $SIM_NAME: run make verify-build in your own terminal"
  [[ ! -f "$state/state.env" ]] || die 'Already up; run make verify-down'
  local port
  for port in "$BACKEND_PORT" "$METRO_PORT"; do
    if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null; then
      die "Port $port is in use: stop that process or set VERIFY_BACKEND_PORT/VERIFY_METRO_PORT"
    fi
  done

  UDID=${info%% *}
  [[ "${info#* }" == Shutdown ]] && BOOTED_BY_US=1
  mkdir -p "$state/evidence"
  write_state
  trap on_up_exit EXIT
  xcrun simctl bootstatus "$UDID" -b >/dev/null
  local container
  container=$(xcrun simctl get_app_container "$UDID" "$BUNDLE_ID" data 2>/dev/null) ||
    die 'TierNerd is not installed on the simulator: run make verify-build in your own terminal'

  if [[ -z "${AI_PROJECT:-}" && -f "$AI_CFG/application_default_credentials.json" ]]; then
    export AI_PROJECT=tiernerd-dev GOOGLE_CLOUD_QUOTA_PROJECT=tiernerd-dev
    export GOOGLE_APPLICATION_CREDENTIALS="$AI_CFG/application_default_credentials.json"
  elif [[ -z "${AI_PROJECT:-}" ]]; then
    echo 'AI off: run make verify-ai-login once to enable suggestions'
  fi

  rm -f "$state"/db.sqlite*
  local backend_env=(DATABASE_URL="sqlite+aiosqlite:///$state/db.sqlite" APP_ENV=development
    SECRET_KEY="$SECRET" GOOGLE_CLIENT_ID="$WEB_CLIENT_ID")
  (cd "$root/fastapi" && exec env "${backend_env[@]}" nohup uv run uvicorn app.main:app \
    --host 127.0.0.1 --port "$BACKEND_PORT" --log-level warning </dev/null >"$state/backend.log" 2>&1) &
  BACKEND_PID=$!
  write_state
  local end=$((SECONDS + 60))
  until curl -sf "$API_URL/health" >/dev/null; do
    kill -0 "$BACKEND_PID" 2>/dev/null || die 'Backend exited; see .verify/backend.log'
    ((SECONDS < end)) || die 'Backend not healthy after 60s; see .verify/backend.log'
    sleep 1
  done

  local session
  session=$(cd "$root/fastapi" && env "${backend_env[@]}" uv run python - "$state/db.sqlite" <<'PY'
import json
import sqlite3
import sys
from pathlib import Path
from uuid import UUID

from app.services.auth import create_access_token

with sqlite3.connect(f"{Path(sys.argv[1]).as_uri()}?mode=ro", uri=True) as db:
    row = db.execute(
        "SELECT user_id, email, username FROM users WHERE email = ?",
        ("dev@tiernerd.com",),
    ).fetchone()
if row is None:
    raise SystemExit("Seeded user dev@tiernerd.com not found")
user_id = UUID(row[0])
user = {
    "id": str(user_id),
    "email": row[1],
    "displayName": row[2] or row[1].split("@")[0],
    "backgroundPhotoId": None,
}
print(json.dumps({"authToken": create_access_token(user_id), "userData": json.dumps(user)}))
PY
  )
  (umask 077 && python3 -c 'import json, sys; print(json.load(sys.stdin)["authToken"], end="")' \
    <<<"$session" >"$state/token")

  xcrun simctl terminate "$UDID" "$BUNDLE_ID" 2>/dev/null || true
  local store="$container/Library/Application Support/$BUNDLE_ID/RCTAsyncLocalStorage_V1"
  rm -rf "$store"
  mkdir -p "$store"
  printf '%s' "$session" >"$store/manifest.json"

  (cd "$root/frontend" && exec env -u CI EXPO_NO_DOTENV=1 EXPO_PUBLIC_API_URL="$API_URL" \
    EXPO_PUBLIC_GOOGLE_CLIENT_ID="$WEB_CLIENT_ID" EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID="$IOS_CLIENT_ID" \
    nohup node node_modules/expo/bin/cli start --dev-client --localhost --port "$METRO_PORT" \
    </dev/null >"$state/metro.log" 2>&1) &
  METRO_PID=$!
  write_state
  end=$((SECONDS + 60))
  until curl -sf "$METRO_URL/status" 2>/dev/null | grep -q 'packager-status:running'; do
    kill -0 "$METRO_PID" 2>/dev/null || die 'Metro exited; see .verify/metro.log'
    ((SECONDS < end)) || die 'Metro not running after 60s; see .verify/metro.log'
    sleep 1
  done

  launch_app
  if ! wait_for_ui 120 'My lists'; then
    axe screenshot --udid "$UDID" --output "$state/evidence/up-failed.png" >/dev/null 2>&1 || true
    tail -n 30 "$state/metro.log" "$state/backend.log" >&2
    die 'App did not reach Home within 120s; screenshot: .verify/evidence/up-failed.png'
  fi
  trap - EXIT
  echo "UDID=$UDID"
  echo "API_URL=$API_URL"
  echo "Evidence: $state/evidence"
}

cmd_doctor() {
  local failed=0
  ok() { echo "ok   $*"; }
  fail() {
    echo "FAIL $*"
    failed=1
  }
  if command -v axe >/dev/null; then ok axe; else fail 'axe: not on PATH (brew install cameroncooke/axe/axe)'; fi
  if [[ ! -f "$state/state.env" ]]; then
    fail 'state: .verify/state.env missing (make verify-up)'
    return 1
  fi
  ok state
  # shellcheck source=/dev/null
  source "$state/state.env"
  local info
  if info=$(sim_info) && [[ "$info" == "$UDID Booted" ]]; then ok simulator; else fail "simulator: $UDID is not booted"; fi
  if kill -0 "$BACKEND_PID" 2>/dev/null && curl -sf "$API_URL/health" | grep -q '"status":"healthy"'; then
    ok backend
  else
    fail 'backend: not healthy (see .verify/backend.log)'
  fi
  if kill -0 "$METRO_PID" 2>/dev/null && curl -sf "$METRO_URL/status" | grep -q 'packager-status:running'; then
    ok metro
  else
    fail 'metro: not running (see .verify/metro.log)'
  fi
  local token
  token=$(cat "$state/token" 2>/dev/null || true)
  if curl -sf -H "Authorization: Bearer $token" "$API_URL/api/users/me" >/dev/null; then ok session; else fail 'session: token rejected by /api/users/me'; fi
  local ui
  ui=$(axe describe-ui --udid "$UDID" 2>/dev/null || true)
  if [[ -z "$ui" ]]; then
    fail 'ui: axe describe-ui returned nothing'
  elif grep -q 'Sign in with Google' <<<"$ui"; then
    fail 'ui: Login screen showing; the seeded session was rejected (make verify-down && make verify-up)'
  else
    ok ui
  fi
  local code
  code=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H "Authorization: Bearer $token" \
    -H 'Content-Type: application/json' -d '{"name":"pizza","kind":"item"}' "$API_URL/api/ai/emoji" || true)
  if [[ "$code" == 200 ]]; then ok ai; else echo "warn ai: HTTP $code (make verify-ai-login, then see .verify/backend.log)"; fi
  return "$failed"
}

cmd_reload() {
  [[ -f "$state/state.env" ]] || die 'Not up; run make verify-up'
  # shellcheck source=/dev/null
  source "$state/state.env"
  xcrun simctl terminate "$UDID" "$BUNDLE_ID" 2>/dev/null || true
  launch_app
  wait_for_ui 120 'My lists|Back' || die 'App did not come back within 120s; run make verify-doctor'
}

cmd_down() {
  if [[ -f "$state/state.env" ]]; then
    # shellcheck source=/dev/null
    source "$state/state.env"
  fi
  local pid
  for pid in "$METRO_PID" "$BACKEND_PID"; do
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      pkill -TERM -P "$pid" 2>/dev/null || true
      kill "$pid" 2>/dev/null || true
    fi
  done
  local end=$((SECONDS + 10))
  while ((SECONDS < end)); do
    { [[ -n "$METRO_PID" ]] && kill -0 "$METRO_PID" 2>/dev/null; } ||
      { [[ -n "$BACKEND_PID" ]] && kill -0 "$BACKEND_PID" 2>/dev/null; } || break
    sleep 1
  done
  if [[ -n "$UDID" ]]; then
    xcrun simctl terminate "$UDID" "$BUNDLE_ID" 2>/dev/null || true
    [[ "$BOOTED_BY_US" == 1 ]] && xcrun simctl shutdown "$UDID" 2>/dev/null || true
  fi
  rm -f "$state/state.env" "$state/token" "$state"/db.sqlite* "$state"/*.log
  local port holder
  for port in "$BACKEND_PORT" "$METRO_PORT"; do
    holder=$(lsof -nP -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)
    [[ -z "$holder" ]] || echo "warning: port $port still held by pid $holder" >&2
  done
}

cmd="cmd_${1:-}"
cmd="${cmd//-/_}"
declare -F "$cmd" >/dev/null || die 'Usage: scripts/verify.sh build|ai-login|up|doctor|reload|down'
"$cmd"
