#!/bin/bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
state="$root/.verify"

BACKEND_PORT="${VERIFY_BACKEND_PORT:-8099}"
PORT="${VERIFY_PORT:-8082}"
SECRET="verify-local-only"
AI_CFG="$HOME/.config/gcloud-tiernerd"
API_URL="http://127.0.0.1:$BACKEND_PORT"
URL="http://127.0.0.1:$PORT"

BACKEND_PID="" METRO_PID=""

die() {
  echo "$*" >&2
  exit 1
}

load_state() {
  [[ -f "$state/state.env" ]] || return 1
  # shellcheck source=/dev/null
  source "$state/state.env"
}

write_state() {
  printf 'URL=%q\nAPI_URL=%q\nBACKEND_PID=%q\nMETRO_PID=%q\n' \
    "$URL" "$API_URL" "$BACKEND_PID" "$METRO_PID" >"$state/state.env"
}

healthy() {
  [[ -n "$BACKEND_PID" && -n "$METRO_PID" ]] || return 1
  kill -0 "$BACKEND_PID" 2>/dev/null && kill -0 "$METRO_PID" 2>/dev/null || return 1
  curl -sf --max-time 5 "$API_URL/health" >/dev/null || return 1
  curl -sf --max-time 5 "$URL/status" | grep -q 'packager-status:running'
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
  if load_state; then
    healthy || die 'Verify servers are not healthy: run make verify-down, then make verify-up (logs: .verify/backend.log, .verify/metro.log)'
    echo "URL=$URL"
    echo "API_URL=$API_URL"
    return
  fi
  local port
  for port in "$BACKEND_PORT" "$PORT"; do
    if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null; then
      die "Port $port is in use: stop that process or set VERIFY_BACKEND_PORT/VERIFY_PORT"
    fi
  done
  mkdir -p "$state/evidence"
  trap on_up_exit EXIT

  if [[ -z "${AI_PROJECT:-}" && -f "$AI_CFG/application_default_credentials.json" ]]; then
    export AI_PROJECT=tiernerd-dev GOOGLE_CLOUD_QUOTA_PROJECT=tiernerd-dev
    export GOOGLE_APPLICATION_CREDENTIALS="$AI_CFG/application_default_credentials.json"
  elif [[ -z "${AI_PROJECT:-}" ]]; then
    echo 'AI off: run make verify-ai-login once to enable suggestions'
  fi

  rm -f "$state"/db.sqlite*
  local backend_env=(DATABASE_URL="sqlite+aiosqlite:///$state/db.sqlite" APP_ENV=development
    SECRET_KEY="$SECRET" VERIFY_ORIGIN="$URL" VERIFY_BACKEND_PORT="$BACKEND_PORT")
  (cd "$root/fastapi" && exec env "${backend_env[@]}" nohup uv run python -c '
import os

import uvicorn
from fastapi.middleware.cors import CORSMiddleware

from app.main import app

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.environ["VERIFY_ORIGIN"]],
    allow_methods=["*"],
    allow_headers=["*"],
)
uvicorn.run(app, host="127.0.0.1", port=int(os.environ["VERIFY_BACKEND_PORT"]), log_level="warning")
' </dev/null >"$state/backend.log" 2>&1) &
  BACKEND_PID=$!
  write_state
  local end=$((SECONDS + 60))
  until curl -sf "$API_URL/health" >/dev/null; do
    kill -0 "$BACKEND_PID" 2>/dev/null || die 'Backend exited; see .verify/backend.log'
    ((SECONDS < end)) || die 'Backend not healthy after 60s; see .verify/backend.log'
    sleep 1
  done
  BACKEND_PID=$(lsof -nP -tiTCP:"$BACKEND_PORT" -sTCP:LISTEN | head -n 1)
  write_state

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
  (umask 077 && printf '%s' "$session" >"$state/session.json" &&
    python3 -c 'import json, sys; print(json.load(sys.stdin)["authToken"], end="")' \
      <<<"$session" >"$state/token")

  (cd "$root/frontend" && exec env -u CI EXPO_NO_DOTENV=1 EXPO_PUBLIC_API_URL="$API_URL" \
    nohup node node_modules/expo/bin/cli start --localhost --port "$PORT" \
    </dev/null >"$state/metro.log" 2>&1) &
  METRO_PID=$!
  write_state
  end=$((SECONDS + 60))
  until curl -sf "$URL/status" 2>/dev/null | grep -q 'packager-status:running'; do
    kill -0 "$METRO_PID" 2>/dev/null || die 'Metro exited; see .verify/metro.log'
    ((SECONDS < end)) || die 'Metro not running after 60s; see .verify/metro.log'
    sleep 1
  done

  local bundle
  bundle=$(curl -sf "$URL/" | grep -o 'src="[^"]*\.bundle[^"]*"' | head -n 1 | cut -d'"' -f2 | sed 's/&amp;/\&/g')
  [[ -n "$bundle" ]] || die 'Metro served no web page at /; see .verify/metro.log'
  [[ "$bundle" == http* ]] || bundle="$URL$bundle"
  curl -sf --max-time 300 -o /dev/null "$bundle" || die 'Web bundle failed to build; see .verify/metro.log'

  trap - EXIT
  echo "URL=$URL"
  echo "API_URL=$API_URL"
  echo "Evidence: $state/evidence"
}

cmd_down() {
  load_state || true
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
  rm -f "$state/state.env" "$state/token" "$state/session.json" "$state"/db.sqlite*
  local port holder
  for port in "$BACKEND_PORT" "$PORT"; do
    holder=$(lsof -nP -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)
    [[ -z "$holder" ]] || echo "warning: port $port still held by pid $holder" >&2
  done
}

cmd="cmd_${1:-}"
cmd="${cmd//-/_}"
declare -F "$cmd" >/dev/null || die 'Usage: scripts/verify.sh up|down|ai-login'
"$cmd"
