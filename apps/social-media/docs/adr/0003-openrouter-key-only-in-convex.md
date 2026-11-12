# The OpenRouter key is only in Convex

Status: accepted (2026-11-11)

`OPENROUTER_API_KEY` is set only as a Convex environment variable on each deployment. It is not in
[`secrets.sops.env`](../../secrets.sops.env), although the other secrets are there. Only Convex actions use the key, and a
copy in two places can get out of sync.

## Considered options

- **Key in sops and in Convex.** Rejected: two copies of one value.
- **The sops age key as the only Convex variable, and Convex decrypts sops.** Rejected: one leak of the age key opens
  every secret of the monorepo.

## Consequences

- `convex/convex.config.ts` declares the variable. Code reads it through `config.openRouterApiKey` in
  `convex/shared/builders.ts`. A missing key gives the error `NOT_CONFIGURED`.
- A person sets the key on each deployment with `npx convex env set OPENROUTER_API_KEY` (add `--prod` for production).
