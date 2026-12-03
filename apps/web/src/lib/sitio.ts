/* What search engines see: the canonical origin and which URLs go in /sitemap.xml. Served by src/routes/robots[.]txt.ts
   and src/routes/sitemap[.]xml.ts. */
import type { Producto, ProductoId } from '#/data/productos'
import { PRODUCTOS } from '#/data/productos'
import type { FileRoutesByFullPath } from '#/routeTree.gen'

/** Production. staging.perfect-genlabs.com runs the same image, so every other host is told not to index (rastreo.ts). */
export const ORIGEN = 'https://perfect-genlabs.com'

/** Every hostname that serves production: the origin and its aliases. They count as real traffic (consentimiento.ts loads
    the tags) and may be indexed: their canonical links already point at ORIGEN (seo.ts), so search engines fold them into it. */
export const HOSTS_PRODUCCION: readonly string[] = [
  new URL(ORIGEN).hostname,
  'www.perfect-genlabs.com',
  'perfectgenlabs.com.mx',
  'www.perfectgenlabs.com.mx',
]

export const esHostProduccion = (hostname: string) => HOSTS_PRODUCCION.includes(hostname)

/** A producto's página de producto (the `/$producto` route). */
export const rutaProducto = (id: ProductoId) => `/${id}`

export interface Miga {
  nombre: string
  ruta: string
}

/** The breadcrumb a página de producto shows, and the BreadcrumbList its structured data repeats (seo.ts). */
export const migasProducto = (p: Producto): Miga[] => [
  { nombre: 'Tienda', ruta: '/' },
  { nombre: p.completo, ruta: rutaProducto(p.id) },
]

/** Every route in the router and the public pages it serves, for the sitemap (none for healthz, robots.txt and the sitemap itself).
    A new route fails `pnpm typecheck` until it is listed here, so a page can't be left out (or a staging-only one slip
    in) by accident. */
const EN_SITEMAP = {
  '/': ['/'],
  '/$producto': PRODUCTOS.map((p) => rutaProducto(p.id)),
  '/api/csp-report': [],
  '/aviso-privacidad': ['/aviso-privacidad'],
  '/healthz': [],
  '/robots.txt': [],
  '/sitemap.xml': [],
} satisfies Record<keyof FileRoutesByFullPath, readonly string[]>

export const PAGINAS_PUBLICAS: readonly string[] = Object.values(EN_SITEMAP).flat()

export const esProduccion = (request: Request) => esHostProduccion(new URL(request.url).hostname)
