# Perfect Genlabs · prototype branch (throwaway)

Website for Perfect Genlabs, a Mexican brand of *suplementos alimenticios* (San Pedro Garza García, N. L.).
Built with **[TanStack Start](https://tanstack.com/start)** (React, file-based routing, SSR via Nitro) and **plain CSS** (no Tailwind).

```bash
pnpm install
pnpm dev         # http://localhost:3000
pnpm build       # production build → .output/
pnpm typecheck
```

## Structure
| Path | What |
|---|---|
| `src/routes/` | File-based routes (`__root.tsx` = document shell, `index.tsx` = home) |
| `src/styles/tokens.css` | Design tokens: colours, fonts, leopard layers |
| `src/styles/base.css` | Reset, base typography, the required legal notice (`.leyenda`) |
| `*.module.css` | Component styles (CSS Modules), next to the component |
| `public/fonts/` | PGL Tina, the product-name typeface |
| `public/brand/` | Logo and leopard pattern |
| `docs/decisions.md` | What the design prototype decided, and why |
| `docs/mexico-suplementos-publicidad.md` | Legal research that governs all copy |
| `docs/productos.md` | Label data for the four products |

## Styling rules
- Plain CSS only: global tokens and base in `src/styles/`, component styles in co-located `*.module.css`.
- Use the tokens (`var(--y)`, `var(--font-name)`, …), not raw values.
- PGL Tina (`--font-name`) is for product names only: `letter-spacing: 0`, size ≥ 20px.

## Prototype
The design exploration (every homepage round, the font work, and the 7 bottle renderings) is preserved on the
[`prototype`](https://github.com/Garzafox/PerfectGenlabs/tree/prototype) branch, checked out as a worktree at `prototype/`
(ignored on `main`):

```bash
git worktree add prototype prototype   # once, after cloning
pnpm prototype                          # http://localhost:4321/
```

See `docs/decisions.md`.
