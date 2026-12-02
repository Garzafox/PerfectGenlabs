# Typed env config

Status: accepted. Issue: #107. Reference design: ADR 0011 in `Garzafox/project-template`.

## Context

Code that reads `process.env` or `import.meta.env` in many files has three problems.
A missing variable fails late. A wrong name returns `undefined` with no error. A secret can reach the client bundle.

## Decision

Each runtime has one module that reads the environment. The module validates the values with `zod`.
It exports a frozen, typed object. All other code imports that object.

| Runtime | Module                                  | When it reads                |
| ------- | --------------------------------------- | ---------------------------- |
| Web SSR | `apps/web/src/server/env.ts`            | Once, when the module loads  |
| Client  | `apps/social-media/src/lib/env.ts`      | Once, when the module loads  |
| Convex  | `apps/social-media/convex/env.ts`       | At call time, in each call   |
| Scripts | `apps/social-media/scripts/env.ts`      | Once, when the script starts |
| Verify  | `.claude/skills/verify/scripts/env.mjs` | Once, when the script starts |

Each module has a pure `parse*` function. A test gives it a plain object.
A bad or missing variable throws one error. The error lists every problem. It has names and reasons, never values.

### Client module

The client schema lists only `VITE_*` names. A secret cannot reach the client bundle through this module.

### Convex module

Convex loads module code before the deployment variables are known. The Convex module does not validate when it loads.
A function calls `convexEnv()` when it runs. The accessor reads `process.env` and validates on each call.
Set Convex variables with `npx convex env set`. Keys of the deployment (`OPENROUTER_API_KEY` and others) stay in `config` in `convex/shared/builders.ts`.

### Lint ban

The oxlint rule `genlabs-env/no-direct-env` (`scripts/oxlint-plugin-env.js`) fails on `process.env` and `import.meta.env`.
The allow-list is in the `overrides` of `.oxlintrc.json`. It holds the env modules and `*.config.ts`.
The test `scripts/env-lint.test.ts` proves that the rule fires and that the allow-list passes. Run it with `pnpm test:lint`.

## Not moved

1. `.github/workflows/ci.yml` (`APP`) and the two `Dockerfile` health checks (`PORT`) read the variable in a shell or `node -e`. They are not TypeScript. They wait for the owner.
2. `apps/web/prototype/**` is outside lint. Its two tools read `CHROME` and `GL_ARGS` through `entorno.cjs`.

## Add a variable

1. Add the name to the schema of the module for the runtime.
2. Add the field to the exported object.
3. Add a test case for the new name.
4. Read the field from the object. Never read the environment.
