# Style prototype for the portal

This prototype is throwaway. Its only purpose is to help you choose a style direction for the portal. Do not copy its code into the portal.

## Rounds

| Folder | Content |
|---|---|
| [`round2/`](round2/README.md) | Round 2. Five screens (Inicio, Contenido, Estudio, Revisión, Componentes) in three styles. 15 pages, real photos, real charts. |
| [`round1/`](round1/README.md) | Round 1. One dashboard in three styles. |

[`index.html`](index.html) links to both rounds. Round 2 is first.

## Run it

1. Run `pnpm --filter @perfect-genlabs/social-media prototype` from the repo root.
2. Open http://localhost:4322/.
3. Change the window width to see the tablet and phone layouts.

Round 2 pages: http://localhost:4322/round2/inicio-a.html.
Skeleton loading (style A only, issue #61): http://localhost:4322/round2/carga-a.html. Use the bottom bar or the ← and → keys to change the variant.
Final style A tokens: [`tokens-a.css`](tokens-a.css). Round 1 pages: http://localhost:4322/round1/a.html.

## Change it

- Round 2: edit the files in `round2/src/`, then run `round2/build.sh`.
- Round 1: edit `round1/dashboard.template.html`, then run `round1/build.sh`.
