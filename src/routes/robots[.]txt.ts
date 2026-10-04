import { createFileRoute } from '@tanstack/react-router'
import { ORIGEN, esProduccion } from '#/lib/sitio'

/* A server route rather than public/robots.txt: the answer depends on the host. Production lists the sitemap. Other hosts
   (staging) are kept out of search by the X-Robots-Tag: noindex header src/server/rastreo.ts adds, and crawlers have to
   be allowed in to read it: a Disallow here would hide the header, and Google can still index a disallowed URL that is
   linked from somewhere. */
const produccion = `User-agent: *
Allow: /

Sitemap: ${ORIGEN}/sitemap.xml
`
const otroHost = `User-agent: *
Allow: /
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
