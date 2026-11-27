/* What crawlers get, before the page renders: a URL that is not the canonical form of a page moves permanently (308) to
   the one that is, so only one of them is ever indexed (the router's own redirect is a temporary 307), and every host
   other than production (sitio.ts: the origin and its aliases) answers with X-Robots-Tag: noindex, so staging never shows
   up in search even when someone links to it. */
import { defineMiddleware } from 'nitro/h3'
import { esProduccion } from '#/lib/sitio'

/* The store's pathless layout route is "/_tienda". Its ID is in the SSR script of every page, Googlebot reads it as a link,
   and "/_tienda" is a 404. It moves to the page it wraps: "/_tienda" to "/", "/_tienda/creatina" to "/creatina". */
const LAYOUT = /^\/_tienda(?=\/|$)/

/** The canonical path for `pathname`, or null when it is already canonical: no layout prefix, no trailing slash. */
export function rutaCanonica(pathname: string): string | null {
  const ruta = pathname.replace(LAYOUT, '').replace(/\/+$/, '') || '/'
  return ruta === pathname ? null : ruta
}

export default defineMiddleware(async (event, next) => {
  const url = new URL(event.req.url)
  const ruta = rutaCanonica(url.pathname)
  if (ruta) return new Response(null, { status: 308, headers: { location: ruta + url.search } })
  const res = await next()
  if (esProduccion(event.req) || !(res instanceof Response)) return res
  const headers = new Headers(res.headers)
  headers.set('x-robots-tag', 'noindex, nofollow')
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers })
})
