---
name: verify
description: Verify a change in Perfect Genlabs. Runs lint, typecheck, test and build for the app that changed, then starts an isolated local copy of apps/web (store) or apps/social-media (Studio portal with an anonymous local Convex backend) and drives a real flow in a browser to make proof (PNG, video). Use before you write the PR test evidence.
---

# Verify a change

Use this skill to prove a change before you open a pull request.
It has two parts: static checks, then a run of the real app.

The copy is isolated. `apps/web` runs as a Vite dev server in your worktree.
`apps/social-media` runs with an anonymous local Convex backend (`CONVEX_AGENT_MODE=anonymous`) and its own Vite dev server.
The scripts never use staging or production, and never use a real Convex deployment.
`app.sh` refuses to start when `apps/social-media/.env.local` points at a real deployment.

Run every command from the root of the worktree that holds your change.

## 1. Static checks

1. Run `.claude/skills/verify/scripts/checks.sh`.
2. The script finds the changed apps from `git diff origin/main`. It runs `pnpm lint`, `pnpm lint:comments`, then `typecheck`, `test` and `build` for each changed app.
3. To choose the apps, pass them: `checks.sh web social-media`.
4. The script exits 1 when a step fails. It prints the last lines of the failed step.

## 2. Launch

1. Run `.claude/skills/verify/scripts/app.sh up web` or `.claude/skills/verify/scripts/app.sh up social-media`.
2. Wait for the line `READY: http://localhost:<port>`. `web` takes about 10 seconds. `social-media` takes about 90 seconds on the first run.

| App | Default port | Variable |
| --- | --- | --- |
| `web` | 3107 | `VERIFY_PORT` |
| `social-media` | 3207 | `VERIFY_PORT` |

`up` for `social-media` does these steps: it creates the anonymous Convex deployment, sets `SITE_URL` and `BETTER_AUTH_SECRET`, pushes `convex/`, creates the admin `verify-admin@example.test` with a random password (saved in `.verify/social-media/admin-password`), and starts Vite.

`up` refuses to start when this checkout already has an instance, or when the port answers and `up` did not start it. Do not drive such an instance.

## 3. Doctor

Run `.claude/skills/verify/scripts/app.sh doctor web` (or `social-media`) first, and again when a page does not load.
It is read-only. It checks that `up` started the processes, the app answers, this checkout owns the port, the deployment is anonymous and the admin password exists.
Any `FAIL` line means: run `down`, then `up`.

## 4. Drive

1. Read the file of the feature you changed in `features/README.md`.
2. Run a flow: `node .claude/skills/verify/scripts/drive.mjs <flow>`.

| Flow | App | What it proves |
| --- | --- | --- |
| `web-cart` | `web` | Add a product, change the quantity, remove it. Header count follows. |
| `studio-connect` | `social-media` | Admin menu "Conectar Instagram", Meta sign-in URL with `state`, forged, denied, valid and reused `state` on the callback. |
| `studio-sign-in` | `social-media` | Route guard, wrong password refused, sign-in, users page lists the admin. |

A flow is a file in `scripts/flows/<name>.mjs` that exports `{ app, run }`. `run` receives `{ page, base, stateDir, shot, check }`. `shot(label)` saves a PNG. `check(label, ok, detail)` records a pass or a fail.
Use roles and labels as handles, not coordinates. The driver is patchright (a dependency of `apps/social-media`, so run `pnpm install` first).
To drive a new feature, add a flow file and add the feature to `features/`.

## 5. Evidence

The proof of a run is `.verify/runs/<flow>/` (gitignored): `step-NNN.png`, `video.webm` and `steps.json`.
Set `VERIFY_RUN=<name>` to use another folder.

1. Check that `drive.mjs` printed `PASSED`. It exits 1 when a check fails.
2. Copy the folder to a place that survives `down`, for example `~/Code/.code/reports/<name>/`.
3. Make a GIF for a flow: `ffmpeg -i video.webm -vf "fps=6,scale=640:-1" flow.gif`.
4. Add the PNG or GIF to the PR description, in "Test evidence".

Proof standards:

- Drive the real user path in the UI. Do not call Convex mutations, edit the database or use a test-only endpoint to reach the state.
- Record the action and the result. Add a `check` for each thing you verify.
- Check a side effect (a redirect URL, a table row, a count) next to what is visible.
- Use the test admin and local data only. Never type a real credential.
- If you cannot show the changed screen, say so in the PR. A sentence that you did not see it is not evidence.

## 6. Cleanup

1. Run `.claude/skills/verify/scripts/app.sh down web` and `app.sh down social-media`. It stops only the processes that `up` started in this checkout. It never kills by name.
2. `down` removes the anonymous `apps/social-media/.env.local` and the `.gitignore` that Convex creates there.
3. Proof stays in `.verify/runs/`. `down` does not remove it.
4. Run `down` after a failed `up` too.

## Limits

- The local copy has no Stripe key, no model key and no Instagram session. Flows that need them fail with that reason.
- The first `up` for `social-media` downloads the Convex backend binary. It needs network access.
- Logs: `.verify/<app>/*.log`.
- Do not use this skill on staging or production.
