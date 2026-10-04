/* What search engines see: the canonical origin and which URLs go in /sitemap.xml. Served by src/routes/robots[.]txt.ts
   and src/routes/sitemap[.]xml.ts. */
import { PRODUCTOS } from '#/data/productos'
import type { FileRoutesByFullPath } from '#/routeTree.gen'

/** Production. staging.perfect-genlabs.com runs the same image, so every other host is told not to index (rastreo.ts). */
export const ORIGEN = 'https://perfect-genlabs.com'

/** Every route in the router and the public pages it serves, for the sitemap (none for robots.txt and the sitemap itself).
    A new route fails `pnpm typecheck` until it is listed here, so a page can't be left out (or a staging-only one slip
    in) by accident. */
const EN_SITEMAP = {
  '/': ['/'],
  '/$producto': PRODUCTOS.map((p) => `/${p.id}`),
  '/aviso-privacidad': ['/aviso-privacidad'],
  '/robots.txt': [],
  '/sitemap.xml': [],
} satisfies Record<keyof FileRoutesByFullPath, readonly string[]>

export const PAGINAS_PUBLICAS: readonly string[] = Object.values(EN_SITEMAP).flat()

export const esProduccion = (request: Request) => new URL(request.url).host === new URL(ORIGEN).host
