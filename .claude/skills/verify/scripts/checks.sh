#!/usr/bin/env bash
set -uo pipefail

root="$(git rev-parse --show-toplevel)"
cd "$root"

if [ $# -gt 0 ]; then
  apps=("$@")
else
  base="$(git merge-base HEAD origin/main 2>/dev/null || echo HEAD)"
  changed="$( { git diff --name-only "$base"; git ls-files --others --exclude-standard; } | sort -u)"
  apps=()
  echo "$changed" | grep -q '^apps/web/' && apps+=(web)
  echo "$changed" | grep -q '^apps/social-media/' && apps+=(social-media)
  if echo "$changed" | grep -qvE '^apps/'; then
    [ ${#apps[@]} -eq 0 ] && apps=(web social-media)
  fi
  [ ${#apps[@]} -gt 0 ] || { echo "no changed files: nothing to check"; exit 0; }
fi

bad=0
run() {
  local label="$1"
  shift
  if "$@" >"$root/.verify/checks-$$.log" 2>&1; then
    echo "pass  $label"
  else
    echo "FAIL  $label"
    tail -25 "$root/.verify/checks-$$.log" | sed 's/^/      /'
    bad=1
  fi
}

mkdir -p "$root/.verify"
echo "apps: ${apps[*]}"
run "lint (root)" pnpm lint
run "lint:comments (root)" pnpm lint:comments
for app in "${apps[@]}"; do
  case "$app" in
    web | social-media) ;;
    *) echo "unknown app: $app (use web or social-media)" >&2; exit 2 ;;
  esac
  filter="@perfect-genlabs/$app"
  run "typecheck ($app)" pnpm --filter "$filter" run typecheck
  run "test ($app)" pnpm --filter "$filter" run test
  run "build ($app)" pnpm --filter "$filter" run build
done
rm -f "$root/.verify/checks-$$.log"
exit "$bad"
