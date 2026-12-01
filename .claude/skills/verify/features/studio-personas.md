# Personas and Instagram browser (`apps/social-media`)

## Sub-features

- Persona list and "Nueva Persona" dialog.
- Name suggestions.
- "Navegador": the live view of the patchright browser on the owner's Mac.

## How to get to it (user POV)

Sign in, then open "Personas" or "Navegador" in the nav.

## Driving it with patchright

No flow script exists yet. Sign in first with the code of `flows/studio-sign-in.mjs`.

## Gotchas

- "Sugerir nombres" calls an external model. The local copy has no key for it. The journey must report a failure with that reason. Do not mock it.
- "Navegador" needs the script `pnpm live:browser` on a Mac. It opens Instagram. Do not run it in a verification.
