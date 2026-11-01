# Perfect Genlabs

Monorepo for Perfect Genlabs, a Mexican brand of *suplementos alimenticios*. A [pnpm workspace](https://pnpm.io/workspaces):
every app lives in `apps/`, code two apps share goes in `packages/`, and one lockfile at the root covers them all.

| Path | What |
|---|---|
| [`apps/web/`](apps/web/README.md) | The website and store, perfect-genlabs.com |

```bash
pnpm install                                  # the whole workspace
pnpm dev                                      # the website
pnpm typecheck && pnpm test && pnpm build     # every app that has the script
pnpm --filter @perfect-genlabs/web <script>   # one app's script; or run it inside the app's folder
```

## Adding an app
1. `apps/<name>/` with a `package.json` named `@perfect-genlabs/<name>`, then `pnpm install` at the root.
2. If it deploys: a `Dockerfile` built from the repo root (`docker build -f apps/<name>/Dockerfile .`) plus a
   `Dockerfile.dockerignore` that lets in only the root workspace files and its own folder. `apps/web` has both.
3. A job of its own in `.github/workflows/ci.yml`, with `working-directory: apps/<name>`.
4. One Dokploy app per environment in project **Perfect Genlabs**, tracking the branches below, with watch paths
   `apps/<name>/**` and the root `package.json`, `pnpm-lock.yaml` and `pnpm-workspace.yaml`.

## Deploy
Dokploy builds each app's `Dockerfile`. Each environment's app tracks a branch and redeploys on every push to it that
touches its watch paths:

| Branch | How it moves |
|---|---|
| `main` | PRs merge here; CI (`ci.yml`) typechecks, tests and builds each app and its image |
| `staging` | Fast-forwarded to `main` once CI passes (`promote-staging.yml`) |
| `production` | Fast-forwarded to `staging` by hand: Actions → **Release staging to production** (`release.yml`) |

The branches are the repo's, so a release ships every app that changed since the last one. Both promotions are
fast-forward only: a commit pushed straight to `staging` or `production` makes the next promotion fail instead of being
overwritten. To roll back, push the previous commit (recorded in the release run's summary) to `production`.
