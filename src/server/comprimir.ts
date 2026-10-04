/* gzip for the server-rendered HTML. Static files are pre-compressed at build time (compressPublicAssets in vite.config.ts)
   and served before this runs; this covers what Nitro renders per request, which otherwise went out uncompressed. */
import { defineMiddleware } from 'nitro/h3'

const COMPRIMIBLE = /^(text\/|application\/(json|javascript|xml))/

export default defineMiddleware(async (event, next) => {
  const res = await next()
  if (!(res instanceof Response) || !res.body) return res
  if (res.headers.has('content-encoding') || !COMPRIMIBLE.test(res.headers.get('content-type') ?? '')) return res
  if (!/\bgzip\b/.test(event.req.headers.get('accept-encoding') ?? '')) return res
  const headers = new Headers(res.headers)
  headers.set('content-encoding', 'gzip')
  headers.delete('content-length')
  headers.append('vary', 'accept-encoding')
  return new Response(res.body.pipeThrough(new CompressionStream('gzip')), { status: res.status, statusText: res.statusText, headers })
})
