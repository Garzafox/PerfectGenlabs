/* What search engines see: the canonical origin and which routes go in /sitemap.xml. Served by src/routes/robots[.]txt.ts
   and src/routes/sitemap[.]xml.ts. */
import type { FileRoutesByFullPath } from '#/routeTree.gen'

/** Production. staging.perfect-genlabs.com runs the same image, so every other host is told not to crawl (robots.txt). */
export const ORIGEN = 'https://perfect-genlabs.com'

/** Every route in the router, and whether it is a public page for the sitemap. A new route fails `pnpm typecheck` until
    it is listed here, so a page can't be left out (or a staging-only one slip in) by accident. */
const EN_SITEMAP = {
  '/': true,
  '/aviso-privacidad': true,
  '/robots.txt': false,
  '/sitemap.xml': false,
} satisfies Record<keyof FileRoutesByFullPath, boolean>

export const PAGINAS_PUBLICAS = Object.entries(EN_SITEMAP)
  .filter(([, publica]) => publica)
  .map(([ruta]) => ruta)

export const esProduccion = (request: Request) => new URL(request.url).host === new URL(ORIGEN).host
