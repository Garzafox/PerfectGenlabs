# Uptime alert

Status: accepted. Issue: #147. Cause: #142 (production answered 502, and nobody knew).

## Context

The health gate (`docs/health-gate.md`) runs only after a promotion. Nothing checked the sites between deploys.
On 2026-12-03 production answered 502 for an unknown time. The VPS cannot report its own failure, so the check must run outside it.

## Decision

The workflow `.github/workflows/uptime.yml` runs on GitHub Actions every 10 minutes.

```mermaid
flowchart LR
  C[GitHub cron, every 10 min] --> H{GET /healthz}
  H -- 200 and ok true --> U[up]
  H -- 404 --> R{GET /}
  R -- 200 --> U
  R -- other --> T[try again, 3 tries]
  H -- other or no answer --> T
  T -- all fail --> D[down]
  D --> I[open issue 'Site down: SITE', label uptime, assign owner, ntfy]
  U --> X[close the open issue, ntfy]
```

| Site           | URL                                 |
| -------------- | ----------------------------------- |
| production web | https://perfect-genlabs.com         |
| staging web    | https://staging.perfect-genlabs.com |

1. `.github/scripts/uptime-check.sh` checks one site. It tries 3 times, 20 seconds apart, before it reports `down`.
2. A build without `/healthz` (404) passes when `/` answers 200. Production ran such a build on 2026-12-03.
3. `.github/scripts/uptime-alert.sh` opens one issue for each site that is down. While the issue is open, the next checks add nothing.
4. When the site answers again, the script adds a comment and closes the issue.
5. The run is red while a site is down.

## Why this option

| Option                       | Result                                                                                                                              |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Scheduled GitHub Actions     | Chosen. Outside the VPS. In the repo, reviewed and tested. The alert is an issue, which the repo already uses for `deploy-failure`. |
| UptimeRobot (Xuntas uses it) | Not chosen now. It is more punctual, but its config lives in an account outside the repo, and only the owner can set it.            |
| Cron on the VPS, or Dokploy  | Refused. When the VPS fails, the check fails with it.                                                                               |
| ntfy                         | Optional extra route. The workflow sends a push when the secret `NTFY_TOPIC_URL` is set.                                            |

Limits:

1. GitHub can start a scheduled run some minutes late, and it can skip a run when it has a high load. Expect an alert in 10 to 30 minutes.
2. GitHub stops the schedules of a repository with no activity for 60 days. The owner then turns the workflow on again in Actions.
3. Each run costs about 1 Actions minute, so about 4,400 minutes each month. One job checks all sites, because GitHub bills each job as at least one minute.

## Owner steps

1. Open GitHub, then your notification settings. Make sure that "Assigned" issues send an email or a mobile push.
2. Optional: make an ntfy topic with a long random name. Subscribe to it in the ntfy app.
3. Optional: add the repository secret `NTFY_TOPIC_URL` with the full topic URL, for example `https://ntfy.sh/<topic>`.
4. Open Actions, then "Uptime", then "Run workflow". Check that the run is green.

## When a site is down

1. Open the issue. It links the run and gives the result of the last try.
2. Read `docs/post-mortem/` and #142 for the last outage.
3. In Dokploy, open the app, then Deployments and Logs.
4. Do not close the issue by hand. The next good check closes it.

## Add a site

1. Add one line `name|url` to `SITES` in `.github/workflows/uptime.yml`.
2. Add a row to the table above.

## Test

`pnpm test:gate` runs `scripts/uptime-check.test.ts`. The test uses a fake server and a fake `gh`. The CI job `lint` runs it.
