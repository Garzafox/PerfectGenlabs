#!/usr/bin/env bash
set -euo pipefail

: "${SITES:?SITES is required: one 'name|url' per line}"

here="$(dirname "$0")"
failed=()

while IFS='|' read -r site url; do
	[ -n "$site" ] || continue
	if detail="$(BASE_URL="$url" bash "$here/uptime-check.sh")"; then state=up; else state=down; fi
	echo "$site ($url): $detail"
	if ! SITE="$site" BASE_URL="$url" STATE="$state" DETAIL="$detail" bash "$here/uptime-alert.sh"; then
		echo "::error title=Uptime alert::The alert for $site failed. The check of the other sites goes on."
		failed+=("$site alert")
	fi
	if [ "$state" = down ]; then
		echo "::error title=Uptime::$site ($url): $detail"
		failed+=("$site")
	fi
done <<<"$SITES"

[ "${#failed[@]}" -eq 0 ]
