#!/usr/bin/env bash
set -euo pipefail
api=https://dokploy.gggfox.com/api
for name in API_KEY APP_ID IMAGE; do
	if [ -z "${!name}" ]; then
		echo "::error title=Dokploy::$name is empty. Set the secret DOKPLOY_API_KEY and the variable DOKPLOY_WEB_APP_ID in this GitHub Environment. Nothing was deployed."
		exit 1
	fi
done

if ! [[ "$IMAGE" =~ ^ghcr\.io/garzafox/perfect-genlabs-web@sha256:[0-9a-f]{64}$ ]]; then
	echo "::error title=Dokploy::The image must be ghcr.io/garzafox/perfect-genlabs-web@sha256:<64 hex>. Nothing was deployed."
	exit 1
fi

headers="$(umask 077 && mktemp "$RUNNER_TEMP/dokploy.XXXXXX")"
trap 'rm -f "$headers"' EXIT
printf 'x-api-key: %s\n' "$API_KEY" >"$headers"

fail() {
	echo "::error title=Dokploy::$1 failed. The image $IMAGE is in GHCR, but the Dokploy app was not deployed. Deploy it by hand in Dokploy, or run this job again."
	exit 1
}

jq -nc --arg id "$APP_ID" --arg image "$IMAGE" '{applicationId: $id, dockerImage: $image}' |
	curl -fsS --retry 3 -o /dev/null -H @"$headers" -H 'content-type: application/json' --data @- "$api/application.update" ||
	fail application.update

jq -nc --arg id "$APP_ID" '{applicationId: $id}' |
	curl -fsS -o /dev/null -H @"$headers" -H 'content-type: application/json' --data @- "$api/application.deploy" ||
	fail application.deploy

echo "The Dokploy app now runs $IMAGE. The deploy is queued."
