#!/usr/bin/env bash
set -euo pipefail

usage() {
  echo "usage: app.sh up|doctor|down web|social-media" >&2
  exit 2
}

[ $# -eq 2 ] || usage
action="$1"
app="$2"

root="$(git rev-parse --show-toplevel)"
state="$root/.verify/$app"
export CONVEX_AGENT_MODE=anonymous

case "$app" in
  web)
    dir="$root/apps/web"
    port="${VERIFY_PORT:-3107}"
    ready_path="/"
    ;;
  social-media)
    dir="$root/apps/social-media"
    port="${VERIFY_PORT:-3207}"
    ready_path="/sign-in"
    ;;
  *) usage ;;
esac

admin_email="verify-admin@example.test"
admin_password_file="$state/admin-password"

alive() { [ -f "$1" ] && kill -0 "$(cat "$1")" 2>/dev/null; }

cwd_of() { lsof -a -p "$1" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p'; }

owns_port() {
  local pid
  pid="$(lsof -nP -iTCP:"$1" -sTCP:LISTEN -t 2>/dev/null | head -1)"
  [ -n "$pid" ] && case "$(cwd_of "$pid")" in "$root"/*) true ;; *) false ;; esac
}

wait_for() {
  local seconds="$1" what="$2"
  shift 2
  for _ in $(seq 1 "$seconds"); do
    if "$@" >/dev/null 2>&1; then return 0; fi
    sleep 1
  done
  echo "FAIL: $what not ready after ${seconds}s. Logs: $state/*.log" >&2
  return 1
}

start_vite() {
  if curl -s -o /dev/null -m 2 "http://localhost:$port/"; then
    echo "FAIL: port $port answers and this run did not start it. Do not drive it. Set VERIFY_PORT." >&2
    exit 1
  fi
  (cd "$dir" && nohup pnpm exec vite dev --port "$port" --strictPort >"$state/vite.log" 2>&1 & echo $! >"$state/vite.pid")
  wait_for 120 "Vite" curl -sf -o /dev/null -m 3 "http://localhost:$port$ready_path"
}

start_convex() {
  local attempt
  for attempt in 1 2 3; do
    pnpm --silent exec convex dev --typecheck disable --codegen disable >"$state/convex.log" 2>&1 &
    echo $! >"$state/convex.pid"
    for _ in $(seq 1 40); do
      grep -q "functions ready" "$state/convex.log" && return 0
      alive "$state/convex.pid" || break
      sleep 1
    done
    kill_tree "$state/convex.pid"
  done
  echo "FAIL: Convex not ready after 3 attempts. Logs: $state/convex.log" >&2
  return 1
}

up() {
  mkdir -p "$state"
  if alive "$state/vite.pid" || alive "$state/convex.pid"; then
    echo "FAIL: this checkout already has a $app instance. Run doctor, or down first." >&2
    exit 1
  fi
  if [ "$app" = "web" ]; then
    start_vite
    echo "READY: http://localhost:$port"
    return
  fi

  if [ -f "$dir/.env.local" ] && ! grep -q '^CONVEX_DEPLOYMENT=anonymous:' "$dir/.env.local"; then
    echo "FAIL: $dir/.env.local points at a real Convex deployment. Remove it from this worktree." >&2
    exit 1
  fi
  cd "$dir"
  pnpm --silent exec convex dev --once --typecheck disable --codegen disable >"$state/bootstrap.log" 2>&1 || true
  grep -q '^CONVEX_DEPLOYMENT=anonymous:' .env.local || { echo "FAIL: no anonymous Convex deployment. See $state/bootstrap.log" >&2; exit 1; }
  pnpm --silent exec convex env set SITE_URL "http://localhost:$port" >/dev/null
  pnpm --silent exec convex env set BETTER_AUTH_SECRET "$(openssl rand -base64 32)" >/dev/null
  start_convex
  openssl rand -hex 12 >"$admin_password_file"
  pnpm --silent exec convex run users/bootstrap:createFirstAdmin \
    "{\"email\":\"$admin_email\",\"name\":\"Verify Admin\",\"password\":\"$(cat "$admin_password_file")\"}" >"$state/admin.log" 2>&1
  start_vite
  echo "READY: http://localhost:$port  admin: $admin_email  password file: $admin_password_file"
}

doctor() {
  local bad=0
  check() { if "${@:2}" >/dev/null 2>&1; then echo "ok   $1"; else echo "FAIL $1"; bad=1; fi; }
  check "vite process started by up" alive "$state/vite.pid"
  check "app answers on port $port" curl -sf -o /dev/null -m 3 "http://localhost:$port$ready_path"
  check "port $port is owned by this checkout" owns_port "$port"
  if [ "$app" = "social-media" ]; then
    check "convex process started by up" alive "$state/convex.pid"
    check "deployment is anonymous" grep -q '^CONVEX_DEPLOYMENT=anonymous:' "$dir/.env.local"
    check "admin password saved" test -s "$admin_password_file"
  fi
  echo "worktree: $root  commit: $(git rev-parse --short HEAD)"
  exit "$bad"
}

kill_tree() {
  alive "$1" || return 0
  local pid
  pid="$(cat "$1")"
  pkill -P "$pid" 2>/dev/null || true
  kill "$pid" 2>/dev/null || true
}

down() {
  kill_tree "$state/vite.pid"
  kill_tree "$state/convex.pid"
  if [ "$app" = "social-media" ] && [ -f "$dir/.convex/local/default/config.json" ]; then
    local backend owner
    backend="$(sed -n 's/.*"ports":{"cloud":\([0-9]*\).*/\1/p' "$dir/.convex/local/default/config.json")"
    owner="$([ -n "$backend" ] && lsof -nP -iTCP:"$backend" -sTCP:LISTEN -t 2>/dev/null | head -1 || true)"
    if [ -n "$owner" ] && case "$(cwd_of "$owner")" in "$root"/*) true ;; *) false ;; esac; then kill "$owner" 2>/dev/null || true; fi
  fi
  rm -f "$state"/*.pid
  if [ "$app" = "social-media" ]; then
    grep -q '^CONVEX_DEPLOYMENT=anonymous:' "$dir/.env.local" 2>/dev/null && rm -f "$dir/.env.local"
    git ls-files --error-unmatch "$dir/.gitignore" >/dev/null 2>&1 || rm -f "$dir/.gitignore"
  fi
  echo "stopped. Proof stays in $root/.verify/runs/"
}

case "$action" in
  up) up ;;
  doctor) doctor ;;
  down) down ;;
  *) usage ;;
esac
