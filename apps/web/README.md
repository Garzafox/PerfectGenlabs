# Perfect Genlabs website

Website for Perfect Genlabs, a Mexican brand of _suplementos alimenticios_ (San Pedro Garza García, N. L.).
Built with **[TanStack Start](https://tanstack.com/start)** (React, file-based routing, SSR via Nitro) and **plain CSS** (no Tailwind).
It is `apps/web` in the company monorepo; see the [root README](../../README.md) for the workspace and the release flow.

```bash
pnpm install     # from anywhere in the repo: installs the whole workspace
pnpm dev         # http://localhost:3000 (commands here run in apps/web)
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

## Deploy

GitHub Actions builds this folder's `Dockerfile` from the repo root and pushes the image to GHCR
(`ghcr.io/garzafox/perfect-genlabs-web:<sha>`). Dokploy (project **Perfect Genlabs**, apps `web` in `staging` and
`production`) pulls it by digest and serves it behind Traefik with Let's Encrypt certificates. See
[`docs/deploy-images.md`](../../docs/deploy-images.md). Branches and releases are in the
[root README](../../README.md#deploy):

| Environment  | URL                                 |
| ------------ | ----------------------------------- |
| `staging`    | https://staging.perfect-genlabs.com |
| `production` | https://perfect-genlabs.com         |

Staging and production run the same image: the release deploys the digest that staging ran.
Dashboards and account IDs for every outside service are in [`docs/tools.md`](docs/tools.md).

```bash
# from the repo root: the image that CI pushes to GHCR
docker build -f apps/web/Dockerfile -t perfect-genlabs . && docker run -p 3000:3000 perfect-genlabs
```

## Structure

| Path                                    | What                                                                                                                                                                                                                                                             |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/routes/`                           | File-based routes (`__root.tsx` = document shell, `_tienda.tsx` = the store layout: mounts the cart, drawers and footer once, and its loader shuffles the product order; under it `_tienda/index.tsx` = home and `_tienda/$producto.tsx` = one page per product) |
| `src/data/`                             | Single source of truth: `productos.ts` (label data, images), `negocio.ts` (price, shipping, contact), section copy                                                                                                                                               |
| `src/sections/`                         | Homepage sections in page order (Header, Tienda, Tablero, Etiqueta, Ingredientes, Preparar, Preguntas/Contacto, Footer); `Marco.tsx` = what every store page shares (cart state, drawers, footer); `producto/` = the product page                                |
| `src/drawers/`                          | Cart and "Ver etiqueta" drawers, toast; `lector/` = the 3D label reader (three.js, loaded on first open)                                                                                                                                                         |
| `src/state/`                            | Product order, cart (kept in sessionStorage), drawer/toast state                                                                                                                                                                                                 |
| `src/components/`                       | Shared pieces: product name (PGL Tina), buy button, leyenda, small tub, `ui.module.css`                                                                                                                                                                          |
| `public/botes/`                         | Tub renders: card stills, mini crops, turntable frames, label-reader textures and panels                                                                                                                                                                         |
| `scripts/revisar-copy.py`               | Copy-compliance checker (`pnpm check:copy`)                                                                                                                                                                                                                      |
| `scripts/imagen-compartir.py`           | Rebuilds the link-preview image `public/brand/compartir.jpg` from the card renders                                                                                                                                                                               |
| `src/lib/seo.ts`                        | Canonical URL, Open Graph and the schema.org JSON-LD (Organization, WebSite, one Product per tub)                                                                                                                                                                |
| `src/styles/tokens.css`                 | Design tokens: colours, fonts, leopard layers                                                                                                                                                                                                                    |
| `src/styles/base.css`                   | Reset, base typography, the required legal notice (`.leyenda`)                                                                                                                                                                                                   |
| `*.module.css`                          | Component styles (CSS Modules), next to the component                                                                                                                                                                                                            |
| `public/fonts/`                         | PGL Tina, the product-name typeface                                                                                                                                                                                                                              |
| `public/brand/`                         | Logo, leopard pattern and the link-preview image                                                                                                                                                                                                                 |
| `docs/decisions.md`                     | What the design prototype decided, and why                                                                                                                                                                                                                       |
| `docs/tools.md`                         | Outside tools and accounts (GA4, Search Console, Ads, Dokploy, Hostinger…) and what to check in each                                                                                                                                                             |
| `docs/mexico-suplementos-publicidad.md` | Legal research that governs all copy                                                                                                                                                                                                                             |
| `docs/productos.md`                     | Label data for the four products                                                                                                                                                                                                                                 |

## Styling rules

- Plain CSS only: global tokens and base in `src/styles/`, component styles in co-located `*.module.css`.
- Use the tokens (`var(--y)`, `var(--font-name)`, …), not raw values.
- PGL Tina (`--font-name`) is for product names only: `letter-spacing: 0`, size ≥ 20px.

## Prototype

The design exploration (every homepage round, the PGL Tina font work and the 7 bottle renderings) is kept, read-only, in
[`prototype/`](prototype/README.md). The homepage above was ported from `prototype/round3/c.html`. The app ignores the folder
(TypeScript, Vite, Nitro).

```bash
pnpm prototype   # http://localhost:4321/
```

See `docs/decisions.md` for what it decided.
