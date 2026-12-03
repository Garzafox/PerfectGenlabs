# Post-deploy health gate for staging

Status: accepted. Issue: #96. Reference: `health-gate.sh` in the Xuntas and Tavli repositories.

## Context

`promote-staging.yml` pushes the `staging` branch. Dokploy then builds and rolls out the new image.
Nothing told the workflow if the rollout worked. A failed build or a rollback to the old container stayed silent.

## Decision

Each deployed app serves `GET /healthz`. A CI job polls it after the push. The job passes only when the app serves the new commit and its checks pass.

```mermaid
sequenceDiagram
  participant P as promote job
  participant D as Dokploy
  participant G as health-gate job
  participant A as staging app
  P->>D: push staging
  D->>A: build and roll out
  G->>A: GET /healthz, repeat
  A-->>G: sha and checks
  G->>A: GET smoke pages
  G-->>P: pass, or open an issue and fail
```

## Endpoint

`GET /healthz` returns JSON. The body has no secret and no personal data.

| Field    | Meaning                                                      |
| -------- | ------------------------------------------------------------ |
| `ok`     | `false` when a check has the status `fail`                   |
| `sha`    | Commit of the build. It is `unknown` when the build has none |
| `checks` | One status for each dependency                               |

The HTTP status is 200 when `ok` is true. It is 503 when `ok` is false. The response is never cached.

| App            | Check           | Meaning                                                                               |
| -------------- | --------------- | ------------------------------------------------------------------------------------- |
| `web`          | `server`        | The server answers                                                                    |
| `web`          | `assetsArchive` | `ok` or `degraded` when `ASSETS_ARCHIVE` is set. `off` when it is not. Never `fail`   |
| `social-media` | `server`        | The server answers                                                                    |
| `social-media` | `convex`        | `fail` when the Convex site URL does not answer in 3 seconds. Any HTTP answer is `ok` |

## Where the commit comes from

Vite replaces `__RELEASE_SHA__` when it builds. The value comes from the first source that has a commit:

1. The build argument or variable `GIT_SHA`, when it holds 40 hexadecimal characters.
2. The `.git` folder of the build context: `HEAD`, the loose ref, or `packed-refs`.
3. The text `unknown`.

The workflows build the `web` image with `GIT_SHA` (see `docs/deploy-images.md`). Before the switch to GHCR, Dokploy built from a clone of the branch, so source 2 held the pushed commit. Each `Dockerfile` copies only `.git/HEAD`, `.git/packed-refs` and `.git/refs`.
The copy does not fail when the build context has no `.git` folder. The code is in `src/server/release-sha.ts` (web) and `src/lib/release-sha.ts` (social-media).

## The gate

`.github/scripts/health-gate.sh` runs in the job `health-gate` of `promote-staging.yml`. One job runs for each app.

1. It polls `/healthz` every 10 seconds, for 900 seconds at most.
2. It stops with success when the status is 200, `ok` is true and `sha` equals the pushed commit.
3. After success it requests the smoke pages. Each page must answer 200.
4. On a timeout it prints the group `Deploy diagnosis`. The group names the failure and where to look.
5. On failure, `.github/scripts/deploy-alert.sh` opens an issue with the label `deploy-failure`, or adds a comment to the open issue of the same title.

| Failure         | Meaning                                                    |
| --------------- | ---------------------------------------------------------- |
| `stale`         | The app serves another commit                              |
| `route-missing` | `/healthz` answers 404. The container is from an old build |
| `unreachable`   | Nothing answers                                            |
| `malformed`     | The answer has no `sha`                                    |
| `unknown-sha`   | The build had no commit                                    |
| `unhealthy`     | Right commit, but a check fails                            |

`release.yml` runs the same script for both staging apps before it deploys Convex and moves `production`.
If staging does not serve the commit of the `staging` branch, the release stops.
After it deploys the web image to production, `release.yml` runs the script against production. A failure opens a `deploy-failure` issue.

The web URLs have defaults in the workflows: `https://staging.perfect-genlabs.com` and `https://perfect-genlabs.com`.
The Studio gate runs only when `STAGING_SOCIAL_URL` is set. Studio has no deployment yet (#144).

## Smoke checks

The gate requests pages with `GET`. It writes nothing to staging.

| App            | Pages                              |
| -------------- | ---------------------------------- |
| `web`          | `/`, `/sitemap.xml`, `/robots.txt` |
| `social-media` | `/sign-in`                         |

The Playwright smoke tests (`test:e2e`) start their own local server and fail on any request to another host. They do not run against staging.

## Owner steps

1. Optional: set the repository variable `STAGING_WEB_URL` or `PRODUCTION_WEB_URL` to change a default web URL. Use no trailing slash.
2. When Studio deploys, set the repository variable `STAGING_SOCIAL_URL`. Use the public base URL of the staging Studio app.
3. Check the first staging deploy after the merge. If the gate reports `unknown-sha`, set the Dokploy build argument `GIT_SHA` or fix the build context.

## Test

`pnpm test:gate` runs the script against a fake server. The CI job `lint` runs it.
