# Web images from GHCR

Status: accepted. Issue: #146. Cause: #142. Reference: the image pipeline of Xuntas (#340) and Tavli.

## Context

Dokploy built the `web` image on the VPS from the git branch. The image existed only on the VPS disk, as `<appName>:latest`.
On 2026-12-03 the weekly `docker image prune` deleted the production image while no container used it. Swarm could not start the container again, and production answered 502 (#142).
A local image cannot be pulled again. An image in a registry can.

## Decision

GitHub Actions builds the `web` image once for each commit and pushes it to GHCR. Dokploy only pulls and runs it.

```mermaid
flowchart LR
  M[main, CI green] --> P[promote-staging.yml]
  P --> B[build once: perfect-genlabs-web:sha]
  B --> G[(GHCR)]
  P --> C[Convex staging] --> S[push staging] --> DS[Dokploy staging: image@digest]
  R[release.yml, by hand] --> F[find the digest of the staging commit]
  G --> F
  F --> CP[Convex production] --> PP[push production] --> DP[Dokploy production: same image@digest]
  DP --> H[production health gate]
```

| Item           | Value                                                                                            |
| -------------- | ------------------------------------------------------------------------------------------------ |
| Image          | `ghcr.io/garzafox/perfect-genlabs-web:<40-character sha>`                                        |
| Deploy         | Always by digest: `ghcr.io/garzafox/perfect-genlabs-web@sha256:<hex>`. A tag can move.           |
| Build          | Steps in `promote-staging.yml`. They skip the build when GHCR already has the tag (a re-run).    |
| Deploy call    | `.github/scripts/dokploy-deploy.sh`: Dokploy API `application.update`, then `application.deploy` |
| Build argument | `GIT_SHA` only. `/healthz` reports it.                                                           |

1. `promote-staging.yml` builds the image before the Convex deploy. A build that fails changes nothing.
2. After the push to `staging`, it deploys the digest to the staging app.
3. `release.yml` builds nothing. It finds the digest of the staging commit in GHCR and deploys that digest to production. If GHCR has no image for the commit, the release stops before anything changes.
4. After the deploy, `release.yml` runs the health gate against production. A failure opens a `deploy-failure` issue.

Before production changes, the release checks that staging serves the commit and that GHCR has its image. After the push, the gate can only report. The Swarm "Update Config" of owner step 5 keeps the old container when the new one fails its `HEALTHCHECK`. Xuntas uses the same order.

### The deploy call

`.github/scripts/dokploy-deploy.sh` follows the Xuntas action `deploy-image`. `scripts/dokploy-deploy.test.ts` tests it with a fake `curl`.

1. It sends `application.update` with `applicationId` and `dockerImage` only. The GHCR pull login stays as the owner set it in Dokploy. No registry credential passes through the job.
2. It sends `application.deploy` once. `update` is idempotent, so it retries. `deploy` is not, because a retry can queue a second deploy.
3. It refuses a tag and any other repository. A tag can move. A digest names one image.
4. The API key goes to `curl` in a header file with mode 600, not in the command line.
5. The deploy is queued when the call returns. The health gate waits for the new container.

### One image for both environments

The `web` image has no value for an environment. Vite writes no environment URL into the bundle, and the runtime reads only `ASSETS_ARCHIVE` and `PORT`. So the image that passed staging is the image that runs in production.

### No secret in the image

The build gets only `GIT_SHA`. `apps/web/Dockerfile.dockerignore` keeps `.env` files out of the build context. Runtime variables stay in Dokploy.

### Studio (`apps/social-media`)

Studio has no Dokploy app yet (#144), so this pipeline does not build it. When it deploys, it needs one image for each environment, because Vite writes `VITE_CONVEX_URL` and `VITE_CONVEX_SITE_URL` into the bundle. Use the tags `staging-<sha>` and `production-<sha>`, as Xuntas does.

### Until the owner switches Dokploy

The deploy steps run only when the GitHub Environment has the variable `DOKPLOY_WEB_APP_ID`. Without it, the workflows build and push the image, and Dokploy still builds the branch itself. So the merge of #146 changes no deploy.

## Owner steps

Do these steps once. Agents do not do them, because they need tokens and Dokploy writes. Do staging first. Do production only after a staging deploy from GHCR is green.

### 1. GHCR pull token

1. Open GitHub, then Settings, then Developer settings, then Personal access tokens, then Tokens (classic).
2. Click "Generate new token (classic)".
3. In "Note", write `dokploy-ghcr-pull-perfect-genlabs`.
4. Select only the scope `read:packages`. Dokploy only pulls.
5. Click "Generate token". Put the token in your password manager.

If Xuntas already has a pull token with `read:packages` for the same GitHub account, you can use it again.

### 2. First image and package access

1. Merge #146. The next "Promote main to staging" run pushes the first image.
2. Open GitHub, then Garzafox, then Packages, then `perfect-genlabs-web`.
3. Open "Package settings". In "Manage Actions access", make sure that `PerfectGenlabs` has the role "Write".
4. Keep the visibility "Private".

### 3. Dokploy API key

1. Open Dokploy (https://dokploy.gggfox.com), then Settings, then Profile.
2. In the "API/CLI" section, click "Generate". Put the key in your password manager.

### 4. GitHub Environments

The first run of #146 makes the Environments `staging` and `production`. Do these steps for each Environment.

1. Open the repository Settings, then Environments, then the Environment.
2. Add the secret `DOKPLOY_API_KEY` with the key of step 3.
3. Do not add the variable `DOKPLOY_WEB_APP_ID` yet. Step 5 tells you when.

| Environment  | Dokploy app         | `DOKPLOY_WEB_APP_ID`    |
| ------------ | ------------------- | ----------------------- |
| `staging`    | `web` in staging    | `IsqyrfK6P5vlCREEyWeBX` |
| `production` | `web` in production | `sVsGyEintbHTiVrbkw1qg` |

### 5. Switch the Dokploy app to the Docker provider

Do staging first.

1. Open Dokploy, then the project "Perfect Genlabs", then the environment, then the app `web`.
2. Open the tab "General". In the "Provider" card, click "Docker".
3. In "Docker Image", write the digest reference from the "Image" line of the last promote run summary: `ghcr.io/garzafox/perfect-genlabs-web@sha256:<hex>`. For production, use the digest of the commit that production runs.
4. In "Registry URL", write `ghcr.io`.
5. In "Username", write your GitHub username.
6. In "Password", paste the token of step 1.
7. Click "Save".
8. In the "Deploy Settings" card, turn "Autodeploy" off. A push to the branch must not deploy.
9. Open the tab "Deployments". Make sure that rollbacks are off ("Configure Rollbacks"). GHCR already keeps each image.
10. Open the tab "Advanced", then "Swarm Settings", then "Update Config". Set `Order: start-first`, `FailureAction: rollback`, `Monitor: 60s`, `Parallelism: 1`, `Delay: 10s`. Click "Save". The old container then serves until the new one passes its `HEALTHCHECK`, and a new container that fails rolls back. Xuntas uses the same values.
11. Click "Deploy". Wait until the deploy is "Done".
12. Open `https://staging.perfect-genlabs.com/healthz` (or `https://perfect-genlabs.com/healthz`). Make sure that `sha` is the commit of the image.
13. Add the variable `DOKPLOY_WEB_APP_ID` to the matching GitHub Environment (step 4 table).

### 6. Check

1. Open Actions, then "Promote main to staging", then "Run workflow". Make sure that the step "Deploy the web image to Dokploy staging" ran and the health gate is green.
2. Do step 5 for production.
3. Open Actions, then "Release staging to production", then "Run workflow". Make sure that the production health gate is green.

## Rollback

1. Open an earlier green release run. Copy the digest from its summary.
2. In Dokploy, open the production app `web`, then "General", then "Provider", then "Docker".
3. Paste the digest reference in "Docker Image". Click "Save", then "Deploy".
4. The `production` branch does not move, and Convex does not roll back. Write the rollback in the incident issue.

## After a reboot or a prune

Swarm pulls the image again from GHCR with the login of step 5. Nothing must be built.
