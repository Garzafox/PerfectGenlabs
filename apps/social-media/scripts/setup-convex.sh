#!/usr/bin/env bash
# One-time setup of the Convex project for the social-media portal (issue #74). A person runs it, because it signs in
# to Convex and writes secrets. Run it from apps/social-media:
#
#   bash scripts/setup-convex.sh       # all steps
#   bash scripts/setup-convex.sh 3     # start at step 3, for example after a failed step
#
# It makes these, and prints no secret:
#   1. The link from this folder to the Convex project perfect-genlabs, with your cloud dev deployment (.env.local).
#   2. The "staging" deployment, next to the default production deployment.
#   3. SITE_URL and BETTER_AUTH_SECRET on dev, staging and production.
#   4. Deploy keys for staging and production in secrets.sops.env and in the GitHub Actions secrets.
#   5. The first admin on each deployment, from the password that you type.
set -euo pipefail

cd "$(dirname "$0")/.."

START=${1:-1}
run_step() { [ "$START" -le "$1" ]; }

step() { printf '\n\033[1;33m== %s\033[0m\n' "$1"; }
need() { command -v "$1" > /dev/null || { echo "Install $1 first." >&2; exit 1; }; }
need npx
need sops
need gh
need openssl
need python3

STAGING_URL=https://studio-staging.perfect-genlabs.com
PRODUCTION_URL=https://studio.perfect-genlabs.com
DEV_URL=http://localhost:3200

# The JSON form of stdin, for `sops set --value-stdin`. The value never goes on the command line.
json_stdin() { python3 -c 'import json, sys; print(json.dumps(sys.stdin.read().strip()))'; }

if run_step 1; then
  step "1. Sign in to Convex and link this folder to the project perfect-genlabs (choose the team)"
  # A local anonymous backend in .env.local makes Convex ask to link it to the account. Put it aside instead.
  if grep -q '^CONVEX_DEPLOYMENT=anonymous' .env.local 2> /dev/null; then
    mv .env.local .env.local.anonymous
    echo "Moved the local anonymous backend settings to .env.local.anonymous."
  fi
  npx convex login
  # Use "existing", not "new". "--configure new" makes one more project each time it runs.
  npx convex dev --once --configure existing --project perfect-genlabs --dev-deployment cloud
fi

if run_step 2; then
  step "2. Make the staging deployment"
  npx convex deployment create staging --type prod
fi

# A new random secret, piped in, so that it never shows. "$@" is the deployment flag; it is empty for dev.
set_secret() { openssl rand -base64 32 | npx convex env set BETTER_AUTH_SECRET "$@"; }

if run_step 3; then
  step "3. Set SITE_URL and BETTER_AUTH_SECRET on each deployment"
  npx convex env set SITE_URL "$DEV_URL"
  set_secret
  npx convex env set SITE_URL "$STAGING_URL" --deployment staging
  set_secret --deployment staging
  npx convex env set SITE_URL "$PRODUCTION_URL" --prod
  set_secret --prod
fi

if run_step 4; then
  step "4. Make deploy keys for CI and keep them in sops and in GitHub"
  for target in staging prod; do
    name=$([ "$target" = prod ] && echo PRODUCTION || echo STAGING)
    key=$(npx convex deployment token create "github-actions-$target" --deployment "$target")
    printf '%s' "$key" | json_stdin | sops set --value-stdin secrets.sops.env "[\"CONVEX_DEPLOY_KEY_$name\"]"
    printf '%s' "$key" | gh secret set "CONVEX_DEPLOY_KEY_$name"
    unset key
  done
fi

if run_step 5; then
  step "5. Push the functions to staging and production, then make the first admin on each"
  for target in staging prod; do
    name=$([ "$target" = prod ] && echo PRODUCTION || echo STAGING)
    key=$(sops decrypt --extract "[\"CONVEX_DEPLOY_KEY_$name\"]" secrets.sops.env)
    CONVEX_DEPLOY_KEY="$key" npx convex deploy
    read -r -p "First admin email for $target: " email
    read -r -p "First admin name for $target: " admin_name
    read -r -s -p "First admin password for $target (12 characters or more): " password
    echo
    args=$(EMAIL="$email" NAME="$admin_name" PASSWORD="$password" python3 -c 'import json, os; print(json.dumps({"email": os.environ["EMAIL"], "name": os.environ["NAME"], "password": os.environ["PASSWORD"]}))')
    CONVEX_DEPLOY_KEY="$key" npx convex run users/bootstrap:createFirstAdmin "$args"
    unset key password args
  done
fi

step "Done"
echo "Commit secrets.sops.env. The URLs for the Dokploy build arguments are in the Convex dashboard (Settings → URL and deploy key)."
