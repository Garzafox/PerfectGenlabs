# Perfect Genlabs · prototype branch (throwaway)

Website for Perfect Genlabs, a Mexican brand of *suplementos alimenticios* (San Pedro Garza García, N. L.).
Built with **[TanStack Start](https://tanstack.com/start)** (React, file-based routing, SSR via Nitro) and **plain CSS** (no Tailwind).

```bash
pnpm install
pnpm dev         # http://localhost:3000
pnpm build       # production build → .output/
pnpm typecheck
pnpm check:copy  # copy-compliance check of a running server (default http://localhost:3000/)
```

### Copy compliance (`pnpm check:copy`)
`scripts/revisar-copy.py` renders a page in headless Chrome (installed Google Chrome; override the path with `CHROME=…`) and
scans its text, `alt`/`aria-label`/meta description and the strings in its JavaScript (drawers, cart and toast copy) for the
claims the legal research forbids. It also checks the required items: the leyenda near every price, precautions, IVA, free
shipping, address, phone (`tel:+528180124362`), WhatsApp number and privacy link. It exits 1 on any error; warnings are
gray-zone wording to justify. Run it against a dev or preview server:

```bash
pnpm dev                                   # or: pnpm build && pnpm preview
pnpm check:copy http://localhost:3000/     # report in .cumplimiento/
```

## Structure
| Path | What |
|---|---|
| `src/routes/` | File-based routes (`__root.tsx` = document shell, `index.tsx` = home: loader shuffles the product order) |
| `src/data/` | Single source of truth: `productos.ts` (label data, images), `negocio.ts` (price, shipping, contact), section copy |
| `src/sections/` | Homepage sections in page order (Header, Tienda, Tablero, Etiqueta, Ingredientes, Preparar, Preguntas/Contacto, Footer) |
| `src/drawers/` | Cart and "Ver etiqueta" drawers, toast; `lector/` = the 3D label reader (three.js, loaded on first open) |
| `src/state/` | Product order, in-memory cart, drawer/toast state |
| `src/components/` | Shared pieces: product name (PGL Tina), buy button, leyenda, small tub, `ui.module.css` |
| `public/botes/` | Tub renders: card stills, mini crops, turntable frames, label-reader textures and panels |
| `scripts/revisar-copy.py` | Copy-compliance checker (`pnpm check:copy`) |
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
