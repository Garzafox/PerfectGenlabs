#!/usr/bin/env bash
set -euo pipefail

: "${ENV_NAME:?}" "${APP_NAME:?}" "${HEALTH_BASE_URL:?}" "${COMMIT_SHA:?}" "${RUN_URL:?}"

TITLE="Deploy failed: ${ENV_NAME} ${APP_NAME}"
LABEL="deploy-failure"
HEALTH_URL="${HEALTH_BASE_URL%/}/healthz"

body_file="$(mktemp)"
code="$(curl -sS --max-time 10 -o "$body_file" -w '%{http_code}' "$HEALTH_URL")" || code="000"
serving="$(jq -r '.sha // empty' <"$body_file" 2>/dev/null || true)"
rm -f "$body_file"

if [ "$code" = "000" ]; then
	state="nothing. $HEALTH_URL does not answer. Check that the container started."
elif [ "$serving" = "$COMMIT_SHA" ]; then
	state="the commit of this run. The deploy may have landed after the gate stopped, or a health check or smoke test failed. Read the run."
elif [ -n "$serving" ]; then
	state="\`$serving\`, not \`$COMMIT_SHA\`. The new version is not live."
else
	state="HTTP $code with no sha. The container may be from before /healthz, or another service answers."
fi

body="$(printf 'The post-deploy health gate failed for **%s** (%s).\n\n- Run: %s\n- Commit: %s\n\n**%s serves:** %s\n\nPromotion to production is blocked until staging serves this commit and the gate passes. Close this issue when the gate passes again.' \
	"$APP_NAME" "$ENV_NAME" "$RUN_URL" "$COMMIT_SHA" "$HEALTH_BASE_URL" "$state")"

gh label create "$LABEL" --color B60205 --description "A deploy or its health gate failed" 2>/dev/null || true
number="$(gh issue list --label "$LABEL" --state open --json number,title \
	--jq "map(select(.title == \"$TITLE\")) | .[0].number // empty")"
if [ -n "$number" ]; then
	gh issue comment "$number" --body "$body"
	echo "Commented on issue #$number"
else
	gh issue create --title "$TITLE" --label "$LABEL" --body "$body"
	echo "Opened an issue for $ENV_NAME $APP_NAME"
fi
