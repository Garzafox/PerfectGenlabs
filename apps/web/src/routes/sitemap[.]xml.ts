import { createFileRoute } from '@tanstack/react-router'
import { ORIGEN, PAGINAS_PUBLICAS } from '#/lib/sitio'

/* The public pages at the production origin, on every host (staging serves the same file but robots.txt keeps crawlers out). */
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PAGINAS_PUBLICAS.map((ruta) => `  <url><loc>${ORIGEN}${ruta}</loc></url>`).join('\n')}
</urlset>
`

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: () =>
        new Response(xml, {
          headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=86400' },
        }),
    },
  },
})
