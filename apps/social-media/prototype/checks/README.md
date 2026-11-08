# Checks prototype

This prototype is throwaway. It shows the decisions of the ticket "Check registry and the review Step" (issue #71) as portal screens in style A. Do not copy its code into the portal.

## Run it

1. Run `pnpm --filter @perfect-genlabs/social-media prototype` from the repo root.
2. Open http://localhost:4322/checks/.
3. Use the yellow bar at the top to change the case or the screen.

## Pages

| Page | Shows |
|---|---|
| `revision-pasa-sola.html` | All Checks pass. No Brand, so the review passes by itself. |
| `revision-regenerada.html` | The face fails on v1. The Run regenerates by itself. v2 passes and waits for Approval. |
| `revision-rostro.html` | The face fails 3 times. The Run waits for a person. |
| `revision-copy.html` | A banned claim in the caption. No regeneration. |
| `revision-error.html` | The vision model is down. The Check fails closed. |
| `revision-canal.html` | The Channel bio has no AI statement (a Política Check). |
| `revision-a-pedido.html` | The face match is on demand. Approval waits until a person runs it or marks it by eye. |
| `ajustes.html` | Workflow settings: the mode of each Check, cost, the automatic regeneration and Approval. |
| `registro.html` | The Check registry and what a revision change does. |

## Change it

1. Edit `build.mjs` or `checks.css`.
2. Run `node build.mjs` in this folder. It reuses the shell, icons and CSS of `../round2/`.
