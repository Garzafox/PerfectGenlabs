# Social media

The internal portal where the Perfect Genlabs team makes, checks, schedules and measures the content of its AI-generated
Personas on Instagram. It runs on `studio.perfect-genlabs.com` and shares nothing with the website. Use the terms in
[`CONTEXT.md`](CONTEXT.md): "Persona" and "Channel", never "creator", "influencer" or "account".

**Status: scaffold.** The shell, sign-in, the users page and the Convex setup exist. The first vertical slice (one image
Post from idea to published) is next. The design decisions are in the map
[Social-media portal](https://github.com/Garzafox/PerfectGenlabs/issues/52). The decisions that are hard to reverse
are in [`docs/adr/`](docs/adr/). Read them before you work on Instagram or Channel setup. Where an issue comment and an
ADR do not agree, the ADR is correct.

## Stack

| Part      | What                                                                                                    |
| --------- | ------------------------------------------------------------------------------------------------------- |
| Frontend  | TanStack Start (Vite, Nitro), React Aria, CSS modules over `src/styles/tokens-a.css` (style A, dark)    |
| Backend   | Convex Cloud, in `convex/`                                                                              |
| Sign-in   | Better Auth on Convex (Local Install in `convex/betterAuth/`): email and password, no sign-up, no email |
| Languages | Paraglide (`messages/es-MX.json`, `messages/en.json`) and React Aria `I18nProvider`, no URL prefix      |

## Run it locally

1. Run `pnpm install` at the repo root.
2. In `apps/social-media`, run `npx convex dev`. The first run asks you to sign in and to choose the project, and
   writes `.env.local` with your dev deployment. Keep it running: it pushes the functions on each change.
3. Set the two auth variables on your dev deployment, one time:

   ```bash
   npx convex env set SITE_URL http://localhost:3200
   openssl rand -base64 32 | npx convex env set BETTER_AUTH_SECRET
   ```

4. Make the first admin on your dev deployment, one time. Use a password for this deployment only.

   ```bash
   npx convex run users/bootstrap:createFirstAdmin '{"email":"you@perfect-genlabs.com","name":"Your Name","password":"…"}'
   ```

5. In a second terminal, run `pnpm dev` and open http://localhost:3200.

Without a Convex account, `CONVEX_AGENT_MODE=anonymous npx convex dev` runs a local backend instead.

| Script                 | What                                                                                                            |
| ---------------------- | --------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`             | The frontend on port 3200                                                                                       |
| `pnpm typecheck`       | Compiles the messages, then checks `src/` and `convex/` (each has its own tsconfig)                             |
| `pnpm test`            | Vitest: the app in Node, `convex/` in the edge runtime with `convex-test`                                       |
| `pnpm build`           | The production build in `.output/`                                                                              |
| `pnpm boundaries`      | Writes the Convex import rules into the root `.oxlintrc.json` after you add a context folder                    |
| `pnpm generate-routes` | Writes `src/routeTree.gen.ts` without the dev server                                                            |
| `pnpm live:browser`    | Opens the Instagram sign-up page in patchright on your Mac and sends a live view to the Studio "Navegador" page |

## Code layout

| Folder           | What                                                                                                     |
| ---------------- | -------------------------------------------------------------------------------------------------------- |
| `src/routes/`    | `/sign-in` is public. `_app.tsx` is the signed-in layout: its guard sends a signed-out user to /sign-in. |
| `src/ui/`        | The only folder that imports `react-aria-components`. A lint rule blocks it everywhere else.             |
| `src/shell/`     | Side bar (desktop), icon rail (tablet), tab bar (phone), account panel and page header                   |
| `src/features/`  | One folder for each screen area, for example `users/`                                                    |
| `convex/shared/` | `builders.ts` (the only import of `_generated/server`), roles, errors, `composeTables`                   |
| `convex/<name>/` | One folder for each context, with `builders.ts`, `tables.ts` and one file for each aggregate             |

### Convex contexts

Each context is a plain folder in `convex/` (issue [#66](https://github.com/Garzafox/PerfectGenlabs/issues/66)):

1. `<context>/builders.ts` calls `makeBuilders<"its" | "tables">()` one time. The `ctx.db` of these builders knows
   only the tables of that context, so a query on another context's table fails the typecheck.
2. Public builders need a signed-in user and put `ctx.user` (with `role`) on the context. Use `{ role: 'admin' }` to
   permit only admins. Internal builders do no auth check.
3. A query or a mutation calls another context through its `facade.ts`. An action calls its `internal.ts`.
4. `domain/` holds pure rules with no Convex. Only action files (`*Actions.ts`) import `adapters/`.
5. After you add a context folder, add its tables to `convex/schema.ts`, then run `pnpm boundaries`. A test fails
   when the import rules in `.oxlintrc.json` do not match the folders.

### Users and roles

1. Better Auth has two roles: `admin` and `user` (shown as "Equipo"). Admins manage users on `/settings/users`.
2. An admin makes each user with a temporary password and gives it to the person through a safe channel. The portal
   sends no email. An admin can also change a role, set a new temporary password, and disable or enable a user.
3. The language is a setting on the user (`locale`). The browser keeps a copy in the `__Host-PARAGLIDE_LOCALE` cookie. It has `Secure`,
   `SameSite=Lax` and no `Domain`. The dev server uses `PARAGLIDE_LOCALE`. After sign-in, the saved language wins.

## Deploy

1. One Convex project with the deployments `production`, `staging`, and one dev deployment for each developer.
2. `promote-staging.yml` and `release.yml` run `npx convex deploy` with `CONVEX_DEPLOY_KEY_STAGING` or
   `CONVEX_DEPLOY_KEY_PRODUCTION` before they move the branch. The keys are in [`secrets.sops.env`](secrets.sops.env)
   and in the GitHub Actions secrets.
3. Dokploy builds only the frontend from the `Dockerfile`. Each Dokploy app sets the build arguments `VITE_CONVEX_URL`
   and `VITE_CONVEX_SITE_URL` to the URLs of its Convex deployment.

| Environment | URL                                        | Branch       | Convex deployment |
| ----------- | ------------------------------------------ | ------------ | ----------------- |
| Production  | https://studio.perfect-genlabs.com         | `production` | `production`      |
| Staging     | https://studio-staging.perfect-genlabs.com | `staging`    | `staging`         |

The Convex project is `perfect-genlabs`. To set it up the first time, run `bash scripts/setup-convex.sh` in
`apps/social-media`. It signs in to Convex, links the folder to the project, makes the `staging` deployment, sets
`SITE_URL` and `BETTER_AUTH_SECRET` on each deployment, puts the deploy keys into sops and GitHub, deploys, and makes
the first admin of each environment. It prints no secret.

## Mail

Each persona uses its own address at `creators.perfect-genlabs.com`, for example `ana@creators.perfect-genlabs.com`.
You do not create these addresses. A catch-all sends all of them to one mailbox, `inbox@creators.perfect-genlabs.com`.
The server only receives mail. It does not send mail.

| Part            | Where                                                                                                                      |
| --------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Server          | [Stalwart](https://stalw.art) 1.0.1, Dokploy project **Perfect Genlabs** → `production` → compose service `mail`           |
| Admin panel     | https://mail.perfect-genlabs.com/admin/ (account `admin@creators.perfect-genlabs.com`)                                     |
| DNS (Hostinger) | A `mail` → `2.24.208.169`; MX `creators` → `mail.perfect-genlabs.com`, priority 10                                         |
| Port 25         | Open only because of the "Accept TCP 25" rule in the Hostinger VPS firewall `available-ports`                              |
| Secrets         | [`secrets.sops.env`](secrets.sops.env): `STALWART_API_KEY` (for scripts) and `STALWART_PASSWORD` (for the `inbox` mailbox) |

Scripts read the inbox through the JMAP API with the API key. [`scripts/inbox.mjs`](scripts/inbox.mjs) shows the inbox:

```bash
pnpm --filter @perfect-genlabs/social-media inbox      # the 20 newest emails, numbered
pnpm --filter @perfect-genlabs/social-media inbox 3    # the text of email number 3
```

Things to know about the server:

- Traefik ends HTTPS, so the compose file sets `STALWART_PUBLIC_URL` and `STALWART_HOSTNAME`. Without them, the admin sign-in fails.
- After you change a domain setting, such as the catch-all, restart the service. Stalwart keeps domains in a cache.
- A Dokploy deploy with an unchanged compose file does not restart the container. Use stop and start.
- An account makes its own API keys: sign in as that account and open **Account**. The admin cannot set them.

## Platform rules

- Meta labels photorealistic AI content ("AI info"); disclose rather than hide it.
- Personas never like, comment on or follow each other to inflate numbers (coordinated inauthentic behaviour).
- A post that promotes Perfect Genlabs follows the website's supplement copy rules
  ([`apps/web/docs/mexico-suplementos-publicidad.md`](../web/docs/mexico-suplementos-publicidad.md)) and is marked as advertising.
