# Personas and Instagram browser (`apps/social-media`)

## Sub-features

- Persona list and "Nueva Persona" dialog.
- Name suggestions.
- "Conectar Instagram" and "Desconectar Instagram" (admin menu), and the callback page `/instagram/callback`.
- "Navegador": the live view of the patchright browser on the owner's Mac.

## How to get to it (user POV)

Sign in, then open "Personas" or "Navegador" in the nav.

## Driving it with patchright

Run `node .claude/skills/verify/scripts/drive.mjs studio-connect` for the connect flow. It creates a Persona in the UI, opens "Conectar Instagram", stubs the Meta dialog page and checks the `state` rules on the callback page.
Before the flow, set test values for `CHANNEL_SECRET_KEY`, `META_APP_ID`, `META_CONFIG_ID`, `META_APP_SECRET` and `META_REDIRECT_URI` (`http://localhost:3207/instagram/callback`) on the anonymous deployment with `npx convex env set` in `apps/social-media`. Use random values. Never use the real Meta app secret.

## Gotchas

- "Sugerir nombres" calls an external model. The local copy has no key for it. The journey must report a failure with that reason. Do not mock it.
- The code exchange goes to Meta with a fake app, so Meta refuses it. The flow checks that the portal shows the provider error, not that a token is stored. The Convex tests in `convex/personas/connect.test.ts` cover the stored token.
- "Navegador" needs the script `pnpm live:browser` on a Mac. It opens Instagram. Do not run it in a verification.
