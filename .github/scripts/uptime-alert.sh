#!/usr/bin/env bash
set -euo pipefail

: "${SITE:?}" "${BASE_URL:?}" "${STATE:?}" "${DETAIL:?}" "${RUN_URL:?}"

TITLE="Site down: $SITE"
LABEL="uptime"

notify() {
	[ -n "${NTFY_TOPIC_URL:-}" ] || return 0
	curl -sS --max-time 10 -o /dev/null -H "Title: $1" -H "Priority: ${2:-default}" --data-binary "$3" "$NTFY_TOPIC_URL" ||
		echo "::warning title=ntfy::The push to the ntfy topic failed."
}

number="$(gh issue list --label "$LABEL" --state open --json number,title \
	--jq "map(select(.title == \"$TITLE\")) | .[0].number // empty")"

if [ "$STATE" = "down" ]; then
	if [ -n "$number" ]; then
		echo "Issue #$number is already open for $SITE. No new alert."
		exit 0
	fi
	body="$(printf '%s does not answer.\n\n- Check: %s\n- Result: %s\n\nThe uptime workflow closes this issue when the site answers again. Runbook: docs/uptime.md.' \
		"$BASE_URL" "$RUN_URL" "$DETAIL")"
	gh label create "$LABEL" --color B60205 --description "A site does not answer the uptime check" 2>/dev/null || true
	assignee=()
	[ -z "${ALERT_ASSIGNEE:-}" ] || assignee=(--assignee "$ALERT_ASSIGNEE")
	gh issue create --title "$TITLE" --label "$LABEL" ${assignee[@]+"${assignee[@]}"} --body "$body"
	notify "$TITLE" high "$BASE_URL: $DETAIL"
	exit 0
fi

if [ -n "$number" ]; then
	gh issue comment "$number" --body "$(printf 'The site answers again.\n\n- Check: %s\n- Result: %s' "$RUN_URL" "$DETAIL")"
	gh issue close "$number"
	notify "Site up: $SITE" default "$BASE_URL: $DETAIL"
	echo "Closed issue #$number for $SITE."
fi
