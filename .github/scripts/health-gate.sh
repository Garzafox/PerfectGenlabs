#!/usr/bin/env bash
set -euo pipefail

: "${HEALTH_BASE_URL:?HEALTH_BASE_URL is required. Set the repository variable for the staging URL.}"
: "${EXPECTED_SHA:?EXPECTED_SHA is required}"

APP_NAME="${APP_NAME:-app}"
BASE_URL="${HEALTH_BASE_URL%/}"
HEALTH_URL="$BASE_URL/healthz"
SMOKE_PATHS="${SMOKE_PATHS:-/}"
TIMEOUT_SECONDS="${TIMEOUT_SECONDS:-600}"
INTERVAL_SECONDS="${INTERVAL_SECONDS:-10}"
DEADLINE=$((SECONDS + TIMEOUT_SECONDS))

attempt=0
last_failure="unreachable"
last_sha=""
last_status=""
last_checks=""
passed=false

echo "Polling $HEALTH_URL for $APP_NAME at $EXPECTED_SHA (timeout ${TIMEOUT_SECONDS}s, interval ${INTERVAL_SECONDS}s)"

while [ "$SECONDS" -lt "$DEADLINE" ]; do
	attempt=$((attempt + 1))
	body="$(mktemp)"
	status="$(curl -sS --max-time 10 -o "$body" -w '%{http_code}' "$HEALTH_URL")" || status="000"
	observed="$(jq -r '.sha // empty' <"$body" 2>/dev/null || true)"
	healthy="$(jq -r '.ok // empty' <"$body" 2>/dev/null || true)"
	checks="$(jq -c '.checks // empty' <"$body" 2>/dev/null || true)"
	rm -f "$body"

	if [ "$status" = "000" ]; then
		last_failure="unreachable"
		echo "Attempt $attempt: no response from $HEALTH_URL"
	elif [ "$status" = "404" ]; then
		last_failure="route-missing"
		echo "Attempt $attempt: HTTP 404, the running build has no /healthz"
	elif [ -z "$observed" ]; then
		last_failure="malformed"
		last_status="$status"
		echo "Attempt $attempt: HTTP $status with no sha in the body"
	elif [ "$observed" = "unknown" ]; then
		last_failure="unknown-sha"
		echo "Attempt $attempt: the build reports no commit"
	elif [ "$observed" != "$EXPECTED_SHA" ]; then
		last_failure="stale"
		last_sha="$observed"
		echo "Attempt $attempt: serving sha '$observed', expected '$EXPECTED_SHA'"
	elif [ "$status" = "200" ] && [ "$healthy" = "true" ]; then
		echo "Health gate passed on attempt $attempt: $HEALTH_URL reports sha $observed"
		passed=true
		break
	else
		last_failure="unhealthy"
		last_status="$status"
		last_checks="$checks"
		echo "Attempt $attempt: right commit, HTTP $status, checks $checks"
	fi

	sleep "$INTERVAL_SECONDS"
done

if [ "$passed" = true ]; then
	smoke_failed=false
	for path in $SMOKE_PATHS; do
		code="$(curl -sS --max-time 20 -o /dev/null -w '%{http_code}' "$BASE_URL$path")" || code="000"
		if [ "$code" = "200" ]; then
			echo "Smoke: $path answered 200"
		else
			echo "::error title=Smoke test::$BASE_URL$path answered $code, expected 200. The new commit is live, but this page fails."
			smoke_failed=true
		fi
	done
	[ "$smoke_failed" = false ] || exit 1
	exit 0
fi

echo "::group::Deploy diagnosis"
case "$last_failure" in
stale)
	cat <<DIAGNOSIS
$BASE_URL is up, but it serves a different commit.

  expected  $EXPECTED_SHA
  serving   $last_sha

Check these items in order:

  1. Dokploy, app $APP_NAME, Deployments: is there a deployment for the staging branch at the expected commit?
  2. If a deployment failed, read its log. The build or the image pull may have failed.
  3. If a deployment is marked done, the new container may have failed its HEALTHCHECK. Docker then rolls back to the old container.
DIAGNOSIS
	;;
route-missing)
	cat <<DIAGNOSIS
$HEALTH_URL answers 404. The running container is from before /healthz existed.
Treat this as a stale deploy. Check Dokploy, app $APP_NAME, Deployments.
DIAGNOSIS
	;;
unreachable)
	cat <<DIAGNOSIS
$HEALTH_URL never answered. Nothing healthy is behind the proxy.
Check that the container started: Dokploy, app $APP_NAME, Logs.
Check that the variable for the staging URL is correct.
DIAGNOSIS
	;;
malformed)
	cat <<DIAGNOSIS
$HEALTH_URL answered HTTP $last_status without a sha in the body.
Something other than the app may answer on this domain.
DIAGNOSIS
	;;
unknown-sha)
	cat <<DIAGNOSIS
$HEALTH_URL reports the sha 'unknown'. The build could not find its commit.
The Docker build context has no .git folder. Set the build argument GIT_SHA in Dokploy, or fix the build context.
DIAGNOSIS
	;;
unhealthy)
	cat <<DIAGNOSIS
$BASE_URL serves the expected commit, but its health checks fail (HTTP $last_status).

  checks  $last_checks

For the social-media app, the check "convex" fails when the Convex site URL does not answer.
Check the build argument VITE_CONVEX_SITE_URL and the Convex deployment.
DIAGNOSIS
	;;
esac
echo "::endgroup::"

echo "::error title=Health gate::$HEALTH_URL never reported $APP_NAME healthy at $EXPECTED_SHA (failure: $last_failure). Read the Deploy diagnosis group."
exit 1
