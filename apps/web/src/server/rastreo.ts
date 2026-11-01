/* What crawlers get, before the page renders: a URL with a trailing slash moves permanently (308) to the one without, so
   only one of the two is ever indexed (the router's own redirect is a temporary 307), and every host other than
   production (sitio.ts: the origin and its aliases) answers with X-Robots-Tag: noindex, so staging never shows up in search
   even when someone links to it. */
import { defineMiddleware } from 'nitro/h3'
import { esProduccion } from '#/lib/sitio'

export default defineMiddleware(async (event, next) => {
  const url = new URL(event.req.url)
  if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
    url.pathname = url.pathname.replace(/\/+$/, '') || '/'
    return new Response(null, { status: 308, headers: { location: url.pathname + url.search } })
  }
  const res = await next()
  if (esProduccion(event.req) || !(res instanceof Response)) return res
  const headers = new Headers(res.headers)
  headers.set('x-robots-tag', 'noindex, nofollow')
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers })
})
