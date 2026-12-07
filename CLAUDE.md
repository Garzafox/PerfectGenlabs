# Agent notes

- Issue tracker: GitHub Issues. See [`docs/agents/issue-tracker.md`](docs/agents/issue-tracker.md).

## Code: no comments

Do not write comments in code. This includes shell, Python and JSON files that you add.
Write each decision in an ADR or in `docs/`. See [`docs/no-code-comments.md`](docs/no-code-comments.md).
The comment ratchet enforces this rule. Run `pnpm lint:comments` before you push.

## Commands

Run each command at the repo root.

| Command              | Use                                   |
| -------------------- | ------------------------------------- |
| `pnpm lint`          | oxlint, type-aware, fails on warnings |
| `pnpm lint:comments` | the comment ratchet                   |
| `pnpm format:check`  | oxfmt check                           |
| `pnpm typecheck`     | `tsc` in each app                     |
| `pnpm test`          | vitest in each app                    |
| `pnpm build`         | production build of each app          |
| `pnpm web:dev`       | dev server for `apps/web`             |
| `pnpm studio:dev`    | dev server for `apps/social-media`    |

Run `pnpm lint`, `pnpm lint:comments`, `pnpm typecheck`, `pnpm test` and `pnpm build` before you push.

## Layers

| Path                                             | What it holds                                       |
| ------------------------------------------------ | --------------------------------------------------- |
| `apps/web/src/routes`                            | routes of the store (TanStack Start)                |
| `apps/web/src/sections`, `components`, `drawers` | UI. Sections own the page parts.                    |
| `apps/web/src/data`, `state`, `lib`              | product data, cart state, pure helpers              |
| `apps/web/src/server`                            | server functions (files, tracking)                  |
| `apps/social-media/src/routes`                   | routes of the Studio portal                         |
| `apps/social-media/src/features`                 | one folder for each feature                         |
| `apps/social-media/src/ui`                       | the only place that imports `react-aria-components` |
| `apps/social-media/convex`                       | backend: schema, functions, Better Auth             |

Read `CONTEXT.md` and `docs/` in each app before you change it.
The two apps share nothing. Do not import from one app into the other.

## Env

Read `process.env` and `import.meta.env` only in an env module. Import its typed object. The lint rule `genlabs-env/no-direct-env` bans other reads. See [`docs/typed-env.md`](docs/typed-env.md).

## Verify

Use the `verify` skill (`.claude/skills/verify/SKILL.md`) before you open a pull request.
It runs the checks for the changed app and drives a real flow in an isolated local copy.
It never uses staging or production. Add the proof to the pull request.

## Branches and the main guard

1. Work on a branch in a worktree under `.claude/worktrees/<name>`, cut from `origin/main`.
2. Never commit, push or edit files on `main`. The hook `.claude/hooks/guard-main.py` blocks it.
3. Never push to `staging` or `production`. Only CI/CD promotes code.
4. The hook has a test: `python3 .claude/hooks/guard-main.test.py`.

## Pull requests

1. Each pull request closes one issue. Write `Closes #<n>` in the description.
2. Use the sections of `.github/pull_request_template.md`.
3. Add test evidence: the output of the checks and a screenshot or clip from the `verify` skill.

## AI review

After each push, read the AI review comment and every other review comment on the pull request.
Fix each finding, or reply with the reason you do not fix it. Do not report the pull request as done while CI is red or running.

## Merge rule

An agent never merges a pull request in this repo. The owner merges.
Do not use `gh pr merge`. Do not use `--admin`. Do not enable auto-merge. Do not add the pull request to a merge queue.
When all checks are green and each finding has a fix or a reply, add the label `owner-merge`. Keep the checks green until the owner merges.
Issue #122 tracks the change that allows agent merges. Until it closes, this rule holds.

## Agent work rules

These rules apply to each agent. They hold even when your prompt does not repeat them.

1. Create a worktree only under `.claude/worktrees/<name>` in this checkout. Never create it next to the checkout, for example `git worktree add ../<name>`.
2. Put temporary files (PR bodies, comment bodies, notes) only in a folder that no other agent uses. Run `scripts/pr-body.sh dir` to get one. Never use a fixed shared path such as `/tmp/pr-body.md`. Other agents run at the same time and overwrite it.
3. Change a PR description with `scripts/pr-body.sh edit <PR> <file>`. The script refuses a file in a shared folder. It also refuses a PR number that is not the PR of your current branch.
4. After you open a PR, watch it until the owner merges it. Fix each failed check and each conflict. Read the `AI review` comment and each review comment after every push. Fix each finding, or reply on the PR with the reason. Do not report the PR as done while a check runs or fails.
5. Other agents work in this repo at the same time. If `main` changes, rebase your branch and fix the conflicts.
6. Do not push to `main`, `staging` or `production`. Do not use `--admin`.
7. Staging and production are read-only for an agent.
   - Do not write data to staging or production.
   - Do not read the Environment of a Dokploy application. Do not call the Dokploy MCP tool `application-one`.

## Convex plan

This project uses the Convex **Professional (Pro)** plan. Do not ask the owner which plan is in use.
Pro includes 250 GB-hours each month of Node action compute. Extra use costs $0.30 for each GB-hour (source: https://www.convex.dev/pricing).
Convex bills Node action compute at the memory size in `node.defaultMemoryMb`. The repo does not set this value, so the Convex default applies.

## CI/CD rule

CI/CD workflow changes wait for the owner. Do not edit `.github/workflows/` unless the owner asks for it in the issue.
These paths also wait for the owner: secrets (`*.sops.env`, `.sops.yaml`), `Dockerfile` files and the Convex schema.
