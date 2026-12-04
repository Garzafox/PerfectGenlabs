# Perfect Genlabs

Monorepo for Perfect Genlabs, a Mexican brand of _suplementos alimenticios_. A [pnpm workspace](https://pnpm.io/workspaces):
every app lives in `apps/`, code two apps share goes in `packages/`, and one lockfile at the root covers them all.

| Path                                                | What                                                                            |
| --------------------------------------------------- | ------------------------------------------------------------------------------- |
| [`apps/web/`](apps/web/README.md)                   | The website and store, perfect-genlabs.com                                      |
| [`apps/social-media/`](apps/social-media/README.md) | The portal for the AI-generated Personas, studio.perfect-genlabs.com (scaffold) |

```bash
pnpm install                                  # the whole workspace
pnpm web:dev                                  # the website, http://localhost:3000
pnpm studio:dev                               # the portal, http://localhost:3200
pnpm typecheck && pnpm test && pnpm build     # every app that has the script
pnpm --filter @perfect-genlabs/web <script>   # one app's script; or run it inside the app's folder
pnpm lint && pnpm format:check                # the whole repo, from the root
```

## Tooling

All apps use one standard. The config is at the repo root, and no app has its own copy.

| File                     | What                                                                                        |
| ------------------------ | ------------------------------------------------------------------------------------------- |
| `.oxlintrc.json`         | oxlint with type-aware rules. Complexity and size limits are errors.                        |
| `.oxfmtrc.json`          | oxfmt: width 140, no semicolons, single quotes. `pnpm format` writes the changes.           |
| `tsconfig.base.json`     | The shared TypeScript 7 checks. Each app's `tsconfig.json` extends it.                      |
| `.git-blame-ignore-revs` | Formatting-only commits. Run `git config blame.ignoreRevsFile .git-blame-ignore-revs` once. |

The end of `.oxlintrc.json` has a time-limited exception list for old `apps/web` files. Do not add new code to it. When
you fix a file, remove its entry. The list must be empty before the social-media portal goes to production.

## Secrets

[sops](https://github.com/getsops/sops) with one [age](https://age-encryption.org) key for every app, separate from other
clients' keys ([`.sops.yaml`](.sops.yaml)). Encrypted files are committed and named `*.sops.env`, `*.sops.yaml` or
`*.sops.json`; plain `.env` files stay gitignored.

```bash
sops apps/<name>/secrets.sops.env          # create or edit (opens $EDITOR, saves encrypted)
sops decrypt apps/<name>/secrets.sops.env  # print the plain values
```

The private key is in `~/.config/sops/age/keys.txt` (the `perfect-genlabs` entry; `SOPS_AGE_KEY_FILE` points there). Its
passphrase-encrypted backup, `perfect-genlabs-age-key.age`, is in Google Drive. To restore it on a new machine:

```bash
age -d perfect-genlabs-age-key.age >> ~/.config/sops/age/keys.txt
```

## Adding an app

1. `apps/<name>/` with a `package.json` named `@perfect-genlabs/<name>`, then `pnpm install` at the root.
2. If it has TypeScript: a `tsconfig.json` that extends `../../tsconfig.base.json`, and `typescript` at the root's exact
   version.
3. If it deploys: a `Dockerfile` built from the repo root (`docker build -f apps/<name>/Dockerfile .`) plus a
   `Dockerfile.dockerignore` that lets in only the root workspace files, `tsconfig.base.json` and its own folder.
   `apps/web` has both.
4. A job of its own in `.github/workflows/ci.yml`, with `working-directory: apps/<name>`. The `lint` job covers every app.
5. One Dokploy app per environment in project **Perfect Genlabs**, with the Docker provider and an image that GitHub
   Actions builds and pushes to GHCR. Follow [`docs/deploy-images.md`](docs/deploy-images.md).
6. If it has a Convex backend: one Convex project with a `staging` deployment next to `production`, and one dev
   deployment for each developer. Put each deploy key in the app's `secrets.sops.env` and in a GitHub Actions secret
   (`CONVEX_DEPLOY_KEY_STAGING`, `CONVEX_DEPLOY_KEY_PRODUCTION`). Add an `npx convex deploy` step to
   `promote-staging.yml` and `release.yml`, before the step that moves the branch. `apps/social-media` has all of this,
   and its `scripts/setup-convex.sh` does the setup.

## Deploy

GitHub Actions builds the `web` image once and pushes it to GHCR as `ghcr.io/garzafox/perfect-genlabs-web:<sha>`.
Dokploy pulls the image by digest. The promotions below deploy it. See [`docs/deploy-images.md`](docs/deploy-images.md)
(issue #146). Until the owner switches a Dokploy app to the Docker provider, that app still builds its branch:

| Branch       | How it moves                                                                                     |
| ------------ | ------------------------------------------------------------------------------------------------ |
| `main`       | PRs merge here; CI (`ci.yml`) typechecks, tests and builds each app and its image                |
| `staging`    | Fast-forwarded to `main` once CI passes (`promote-staging.yml`)                                  |
| `production` | Fast-forwarded to `staging` by hand: Actions → **Release staging to production** (`release.yml`) |

Before a promotion moves `staging` or `production`, it deploys the Convex backend of `apps/social-media` to that
environment. If the Convex deploy fails, the branch does not move, so Dokploy builds nothing. Each backend change must
work with the previous frontend: for example, add a field as optional first, and remove an old field only in a later
release.

The branches are the repo's, so a release ships every app that changed since the last one. Both promotions are
fast-forward only: a commit pushed straight to `staging` or `production` makes the next promotion fail instead of being
overwritten. To roll back the web app, deploy the previous digest (recorded in the release run's summary) in Dokploy.
See [`docs/deploy-images.md`](docs/deploy-images.md#rollback).
