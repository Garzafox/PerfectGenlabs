import { createFileRoute } from '@tanstack/react-router'
import { ORIGEN, esProduccion } from '#/lib/sitio'

/* A server route rather than public/robots.txt: the answer depends on the host. Production lets everything be crawled;
   staging (and any other host pointing at this server) shuts crawlers out so it never competes with production. */
const produccion = `User-agent: *
Allow: /

Sitemap: ${ORIGEN}/sitemap.xml
`
const otroHost = `User-agent: *
Disallow: /
`

export const Route = createFileRoute('/robots.txt')({
  server: {
    handlers: {
      GET: ({ request }) =>
        new Response(esProduccion(request) ? produccion : otroHost, {
          headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=86400' },
        }),
    },
  },
})
