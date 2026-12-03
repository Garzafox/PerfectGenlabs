#!/usr/bin/env bash
set -euo pipefail

: "${BASE_URL:?BASE_URL is required}"

BASE="${BASE_URL%/}"
ATTEMPTS="${ATTEMPTS:-3}"
RETRY_SECONDS="${RETRY_SECONDS:-20}"
MAX_TIME="${MAX_TIME:-15}"

probe() {
	local body status ok sha root
	body="$(mktemp)"
	status="$(curl -sS --max-time "$MAX_TIME" -o "$body" -w '%{http_code}' "$BASE/healthz" 2>/dev/null)" || status="000"
	ok="$(jq -r '.ok | tostring' <"$body" 2>/dev/null || true)"
	sha="$(jq -r '.sha // empty' <"$body" 2>/dev/null || true)"
	rm -f "$body"

	if [ "$status" = "200" ] && [ "$ok" = "true" ]; then
		echo "up: /healthz answered 200, sha ${sha:-unknown}"
		return 0
	fi
	if [ "$status" = "404" ]; then
		root="$(curl -sS --max-time "$MAX_TIME" -o /dev/null -w '%{http_code}' "$BASE/" 2>/dev/null)" || root="000"
		if [ "$root" = "200" ]; then
			echo "up: / answered 200. The build has no /healthz"
			return 0
		fi
		echo "down: /healthz answered 404 and / answered $root"
		return 1
	fi
	if [ "$status" = "000" ]; then
		echo "down: no answer from $BASE/healthz in ${MAX_TIME}s"
	else
		echo "down: /healthz answered HTTP $status, ok '${ok:-none}'"
	fi
	return 1
}

attempt=1
while :; do
	if result="$(probe)"; then
		echo "$result"
		exit 0
	fi
	echo "Attempt $attempt of $ATTEMPTS: $result" >&2
	[ "$attempt" -lt "$ATTEMPTS" ] || break
	attempt=$((attempt + 1))
	sleep "$RETRY_SECONDS"
done
echo "$result"
exit 1
