# No code comments

Decisions go in ADRs and in `docs/`. They do not go in code comments.

## Why

A comment in code becomes wrong when the code changes. Nobody reviews a comment as a decision. An ADR has a date and a status, and a reader can find it.

## Rule

1. Do not add a new comment to a `.ts`, `.tsx`, `.js` or `.mjs` file.
2. Write the decision in an ADR (`apps/social-media/docs/adr/`) or in the docs of the app (`apps/web/docs/decisions.md`).
3. Use a clear name for the code, so the code needs no comment.

## Allowed

- License headers (`@license`).
- JSDoc on an exported declaration (public API docs).
- Tool directives: `oxlint-disable`, `eslint-disable`, `@ts-expect-error`, `@ts-ignore`, `biome-ignore`.
- JSDoc type tags in `.js` and `.mjs` files.

## The ratchet

`scripts/comment-ratchet.baseline.json` lists the number of comments in each file today. The number can only go down.

1. Run `pnpm lint:comments`. The command fails when a file has more comments than the baseline allows.
2. After you delete comments, run `node scripts/comment-ratchet.ts --update`. This command lowers the baseline. It never raises it.
3. CI runs the job `comment-ratchet` on each pull request.
