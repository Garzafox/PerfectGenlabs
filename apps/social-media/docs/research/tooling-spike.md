# Tooling spike: TypeScript 7 and strict oxlint

Issue: Garzafox/PerfectGenlabs#63. Branch: `spike/tooling-ts7-oxlint`. The branch is a throwaway. Do not merge it.

## Summary

1. TypeScript 7.0.2 typechecks `apps/web` with 0 errors. `vite build`, `vitest` and `tsr generate` still work.
2. Convex 1.49.0 typechecks with TypeScript 7.0.2. `npx convex codegen` needs a deployment, so it did not run. See step 2.
3. oxlint runs all seven rules. The `jsPlugins` entry for `eslint-plugin-sonarjs` runs. `--type-aware` works.
4. At the thresholds you gave, `apps/web` has 28 errors in 20 files. `apps/social-media` has 0.
5. oxfmt needs a config (`printWidth` 140, no semicolons, single quotes) to come close to the current style. It still changes 38 files.

## Versions

| Tool | Version |
| --- | --- |
| Node.js | 26.12.1 |
| pnpm | 10.25.0 |
| TypeScript | 7.0.2 (npm `latest`; TypeScript 6.0.3 was the baseline) |
| oxlint | 1.92.0 |
| oxlint-tsgolint | 7.0.2006 |
| oxfmt | 0.77.0 |
| eslint-plugin-sonarjs | 4.2.2 |
| convex | 1.49.0 |
| vite | 8.3.2 |
| vitest | 5.0.3 |
| @tanstack/react-start | 1.168.60 |

## Step 1: TypeScript 7 on apps/web

Commands:

```sh
pnpm install
pnpm add -w -D typescript@7.0.2
node_modules/.bin/tsc -v                       # Version 7.0.2
node_modules/.bin/tsc --noEmit -p apps/web     # root tsc 7 on the web tsconfig
```

Then the `typescript` dev dependency of `apps/web` moved from `^6.0.2` to `7.0.2`:

```sh
cd apps/web
pnpm typecheck && pnpm build && pnpm test && pnpm generate-routes
```

Results:

- Baseline with TypeScript 6.0.3: 0 errors.
- TypeScript 7.0.2: 0 errors. The `tsconfig.json` did not change.
- A probe file with `const x: number = "a"` gave `TS2322`. This proves that the check is real.
- Run time of `tsc --noEmit`: about 0.3 s with TypeScript 7. It was about 1.9 s with TypeScript 6.
- `vite build` finished ("built in 127ms", Nitro output written). It only printed the existing `"use client"` directive warnings from `@tanstack/react-router`. Vite does not use `tsc`, so this result does not depend on TypeScript 7.
- `vitest run`: 15 files and 136 tests passed.
- `tsr generate` ran and left `routeTree.gen.ts` unchanged. It printed one Node warning about a circular dependency inside the tool.

Note: `eslint-plugin-sonarjs` has a normal dependency on `typescript@6.0.3`. The workspace has two TypeScript versions on disk. Only the plugin uses the old one.

## Step 2: Minimal Convex project with TypeScript 7

Files: `spike/convex-min/` (one table `notes`, one query `notes:list`). The project has its own lockfile. It uses `convex@1.49.0` and `typescript@7.0.2`.

Commands:

```sh
cd spike/convex-min
pnpm add --ignore-workspace convex typescript@7.0.2
CI=1 npx convex codegen
```

Result of `npx convex codegen`: it stops with `No CONVEX_DEPLOYMENT set, run npx convex dev to configure a Convex project`. Codegen needs a deployment for the schema. I did not log in. I did not create a deployment.

Workaround to test the types without a deployment:

1. Call the code generators that ship inside `convex` (`dist/esm/cli/codegen_templates/server.js` and `api.js`) from a small Node script. They wrote `server.d.ts`, `server.js`, `api.d.ts` and `api.js`.
2. Write `dataModel.d.ts` by hand with `DataModelFromSchemaDefinition<typeof schema>`. The real generator for this file needs the deployment (it imports `chalk` and reads the pushed schema).
3. Run `node_modules/.bin/tsc -p convex --noEmit`.

Results:

- TypeScript 7.0.2: 0 errors.
- Negative probe: `ctx.db.query("nope")` gave `TS2345: Argument of type '"nope"' is not assignable to parameter of type '"notes"'`. So the types flow from `schema.ts` through the generated files.
- What this does not prove: the real output of `convex codegen`, and `convex dev` or `convex deploy` with TypeScript 7. Convex runs its own `tsc --noEmit` step (`--typecheck`). That step was not tested.
- Open check: run `npx convex dev` once with TypeScript 7 in a real project. Do it when the Convex project exists.

## Step 3: oxlint

Config: `.oxlintrc.json` at the repo root. Plugins: `import` and `typescript`. `jsPlugins`: `["eslint-plugin-sonarjs"]`. Rules (all "error"): `complexity` 10, `max-depth` 4, `max-params` 4, `max-lines-per-function` 80 (skipBlankLines, skipComments), `max-nested-callbacks` 3, `import/no-cycle`, `sonarjs/cognitive-complexity` 15.

Ignored paths: `node_modules`, `.output`, `dist`, `routeTree.gen.ts`, `_generated`, `apps/web/prototype`, `spike`.

Commands:

```sh
pnpm add -w -D oxlint oxlint-tsgolint oxfmt eslint-plugin-sonarjs
node_modules/.bin/oxlint apps/web apps/social-media
node_modules/.bin/oxlint apps/web apps/social-media --type-aware
```

Results:

- The JS plugin runs. It reports `sonarjs(cognitive-complexity)` errors. No crash. No extra ESLint install was needed.
- `--type-aware` works with `oxlint-tsgolint` and TypeScript 7.0.2 installed. It finds `typescript(...)` rule warnings (see below). The error count is the same as without it.
- `import/no-cycle` works. A probe with two files that import each other gave two errors. The real code has 0 cycles.
- Run time of `oxlint apps/web --type-aware`: about 0.9 s.
- `apps/social-media` has 0 errors. It has 1 `.mjs` script.
- Not tested: `--type-aware` with TypeScript 6 installed.
- Side effect: oxlint also runs its default `correctness` category. That gave 7 warnings without `--type-aware` and 25 with it (`no-unused-expressions` 6, `no-unused-vars` 1, `unbound-method` 9, `restrict-template-expressions` 4, `no-floating-promises` 3, `no-misused-spread` 1, `no-implied-eval` 1). None of them is an error. The tooling PR must decide if it keeps this category.

## Step 4: oxfmt

Commands:

```sh
node_modules/.bin/oxfmt --check apps/web      # first with no config
node_modules/.bin/oxfmt apps/web              # write
git diff --stat -- apps/web
```

Results:

| Config | Files that fail the check |
| --- | --- |
| No config (defaults: width 100, semicolons, double quotes) | 194 of 211 (includes the `prototype/` folder) |
| `.oxfmtrc.json` with width 120, no semicolons, single quotes, `prototype` ignored | 59 of 135 |
| Same, width 140 | 38 |
| Same, width 160 | 42 |

The final config is `printWidth` 140, `semi` false, `singleQuote` true. It ignores `prototype`, `.output`, `routeTree.gen.ts`, `_generated`, `spike` and `pnpm-lock.yaml`. The code was written by hand with lines up to about 140 characters. No setting matches it exactly.

Diff after the write (38 files, without the TypeScript bump in `package.json`): 812 insertions and 492 deletions.

| Type | Files | Insertions | Deletions |
| --- | --- | --- | --- |
| `.ts` | 14 | 221 | 74 |
| `.tsx` | 13 | 128 | 133 |
| `.css` | 4 | 131 | 43 |
| `.md` | 7 | 332 | 242 |

Notes:

- Without the `prototype` ignore, the diff is 136 files with +84718 and -28446 lines. Most of it is in the HTML files of the prototype. Ignore that folder.
- The `.css` changes wrap long `unicode-range` lists. The `.md` changes re-flow tables and lists.
- After the write, `tsc --noEmit`, `vitest run` (136 tests) and `oxfmt --check` all pass. The oxlint error count stays at 28.
- `apps/social-media`: oxfmt would change 1 of 3 files (`scripts/open-instagram.mjs`). I did not write that change.
- The format change is in a separate commit on the branch.

## Step 5: Violations

Counts at the given thresholds (`apps/web`; `--type-aware` gives the same errors):

| Rule | Errors | Files |
| --- | --- | --- |
| `max-lines-per-function` (80) | 17 | 16 |
| `complexity` (10) | 5 | 5 |
| `sonarjs/cognitive-complexity` (15) | 2 | 2 |
| `max-params` (4) | 2 | 2 |
| `max-nested-callbacks` (3) | 2 | 2 |
| `max-depth` (4) | 0 | 0 |
| `import/no-cycle` | 0 | 0 |
| Total | 28 | 20 |

Sensitivity: errors (files) when the threshold changes. Only one rule changes in each row.

| Rule | Counts |
| --- | --- |
| `complexity` | 8: 13 (10). 10: 5 (5). 12: 4. 15: 1. 20: 1 |
| `max-lines-per-function` | 60: 24. 80: 17. 100: 9. 120: 9. 150: 6. 200: 3 |
| `max-params` | 3: 8. 4: 2. 5: 1. 6: 0 |
| `max-depth` | 2: 6. 3: 1. 4: 0 |
| `max-nested-callbacks` | 2: 47. 3: 2. 4: 0 |
| `sonarjs/cognitive-complexity` | 10: 6. 15: 2. 20: 0 |

Violations per file (the value is the measured size or score):

| File (under `apps/web/`) | Rule | Function | Value |
| --- | --- | --- | --- |
| `src/data/pedido.ts` | complexity | `fraseEnvio` | 15 |
| `src/data/pedido.ts` | cognitive-complexity | `fraseEnvio` | 18 |
| `src/data/reglas-copy.test.ts` | max-nested-callbacks | test callback | 4 |
| `src/data/tablero.test.ts` | max-nested-callbacks | test callback | 4 |
| `src/drawers/CartDrawer.tsx` | max-lines-per-function | `CartDrawer` | 142 |
| `src/drawers/foco.test.ts` | max-lines-per-function | test callback | 86 |
| `src/drawers/lector/LabelReader.tsx` | complexity | `LabelReader` | 21 |
| `src/drawers/lector/LabelReader.tsx` | cognitive-complexity | `LabelReader` | 20 |
| `src/drawers/lector/LabelReader.tsx` | max-lines-per-function | `LabelReader` | 100 |
| `src/drawers/lector/camara.test.ts` | max-lines-per-function | test callback | 195 |
| `src/drawers/lector/camara.ts` | complexity | `tecla` | 15 |
| `src/drawers/lector/camara.ts` | max-lines-per-function | `crearCamara` | 259 |
| `src/drawers/lector/lector.ts` | complexity | `tick` | 14 |
| `src/drawers/lector/lector.ts` | max-lines-per-function | `mount` | 360 |
| `src/drawers/lector/lector.ts` | max-lines-per-function | `wrinkleNormals` | 82 |
| `src/drawers/lector/lector.ts` | max-params | arrow function | 5 |
| `src/drawers/lector/visor.ts` | max-lines-per-function | `crearVisor` | 83 |
| `src/routes/aviso-privacidad.tsx` | max-lines-per-function | `AvisoPrivacidad` | 279 |
| `src/sections/etiqueta/Etiqueta.tsx` | max-lines-per-function | `Etiqueta` | 125 |
| `src/sections/ingredientes/Ingredientes.tsx` | max-lines-per-function | `Ingredientes` | 176 |
| `src/sections/ingredientes/Ingredientes.tsx` | max-params | arrow function | 6 |
| `src/sections/preparar/Preparar.tsx` | max-lines-per-function | `Preparar` | 146 |
| `src/sections/producto/PaginaProducto.tsx` | max-lines-per-function | `PaginaProducto` | 85 |
| `src/sections/tablero/Board.tsx` | max-lines-per-function | `Board` | 170 |
| `src/sections/tienda/ProductCard.tsx` | max-lines-per-function | `ProductCard` | 90 |
| `src/sections/tienda/Tienda.tsx` | max-lines-per-function | `Tienda` | 87 |
| `src/sections/tienda/giro.ts` | complexity | `mostrar` | 12 |
| `src/state/almacen.test.ts` | max-lines-per-function | test callback | 90 |

### Files that need a time-limited exception at these thresholds

All 20 files in the table need an exception, or a fix, at the given thresholds. Group them by effort:

- Hard (big refactor): `src/drawers/lector/lector.ts` (`mount` has 360 lines), `src/drawers/lector/camara.ts` (259 lines), `src/drawers/lector/LabelReader.tsx` (three rules), `src/routes/aviso-privacidad.tsx` (279 lines of JSX text).
- Medium (React components of 120 to 180 lines): `Ingredientes.tsx`, `Board.tsx`, `Preparar.tsx`, `CartDrawer.tsx`, `Etiqueta.tsx`.
- Small (a few lines over, or one branch too many): `pedido.ts`, `giro.ts`, `visor.ts`, `PaginaProducto.tsx`, `ProductCard.tsx`, `Tienda.tsx`, `wrinkleNormals` and `max-params` in `lector.ts`.
- Test files (5 errors in 5 files): `camara.test.ts`, `foco.test.ts`, `almacen.test.ts`, `reglas-copy.test.ts`, `tablero.test.ts`. These are large `describe` blocks. Do not fix them. Turn two rules off for `**/*.test.ts` with an oxlint `overrides` entry.

## Recommendation

1. **TypeScript 7: yes for `apps/web`.** The typecheck, the build, the tests and the route generator all work. The typecheck is about six times faster. Type-aware linting needs it.
2. **Convex: not fully verified.** The Convex types typecheck with TypeScript 7. The real `convex codegen` and `convex dev` need a deployment. Make one check in the first real Convex PR. If it fails, all apps go back to TypeScript 6 together, as issue 54 says.
3. **Thresholds that look realistic:**
   - `complexity` 10: keep. Only 5 functions fail.
   - `max-depth` 4: keep. 0 failures.
   - `max-params` 4: keep. 2 failures.
   - `sonarjs/cognitive-complexity` 15: keep. 2 failures.
   - `import/no-cycle`: keep. 0 failures.
   - `max-nested-callbacks` 3: keep for source files. Turn it off for `*.test.ts`.
   - `max-lines-per-function` 80: too strict for React components. It causes 17 of the 28 errors. Use 120 for `*.tsx` (and also count only code). Use 80 for `*.ts`. Turn it off for `*.test.ts`. The aim is to keep the exception list short.
4. **Rules that need care:**
   - `max-lines-per-function` is the main cost. Do not pick one number for JSX and plain code.
   - `sonarjs/cognitive-complexity` runs as a JS plugin (alpha). It works today. Keep the ESLint fallback from issue 54 in the plan. Pin the oxlint version.
   - `eslint-plugin-sonarjs` brings its own TypeScript 6.0.3. This is harmless but confusing.
   - oxlint turns on its `correctness` category by default. Decide if the new warnings (25 with `--type-aware`) are wanted. Some, like `no-floating-promises`, may find real bugs.
   - oxfmt cannot match the hand-made style. Plan one formatting commit (about 38 files, 800 lines) and add it to `.git-blame-ignore-revs`.
5. **Size of the tooling PR:** root config files, TypeScript 7 bump, one format commit, and an exception list for the files above (or fixes for the small ones first).

## What I could not verify

- The real `npx convex codegen` output and `npx convex dev` with TypeScript 7. Both need a Convex deployment.
- `oxlint --type-aware` with TypeScript 6 installed.
- Behavior of the CI cache and install time with the extra `typescript@6.0.3` of the sonarjs plugin.
- Rule behavior on code that does not exist yet (Convex functions, Better Auth).
