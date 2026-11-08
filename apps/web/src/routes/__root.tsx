import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'

import { snippetHead } from '#/lib/consentimiento'
import { NoEncontrada } from '#/sections/NoEncontrada'
import appCss from '../styles.css?url'

/* Fonts painted in the first viewport: Tina (product names), Kanit italic 800 (the buy button) and 900 (the shop title,
   which wraps to two lines in the fallback font and pushed the desktop tiles 30 px when Kanit swapped in), Big Shoulders
   Display (headline) and Sofia Sans (body). The rest load on demand from styles/fonts.css. */
const fuentesIniciales = [
  '/fonts/tina.woff2',
  '/fonts/google/kanit-latin-italic-8c0145.woff2',
  '/fonts/google/kanit-latin-italic-d0ad80.woff2',
  '/fonts/google/big-shoulders-display-latin-82c0b9.woff2',
  '/fonts/google/sofia-sans-latin-83805d.woff2',
]

export const Route = createRootRoute({
  head: ({ matches }) => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      /* the pages set their own title, so this one only shows on the 404 (the router marks the match that renders it) */
      { title: matches.some((m) => m._notFound) ? 'Página no encontrada · Perfect Genlabs' : 'Perfect Genlabs · Suplementos alimenticios' },
      { name: 'theme-color', content: '#0a0a09' },
    ],
    links: [
      ...fuentesIniciales.map((href) => ({ rel: 'preload', href, as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' as const })),
      { rel: 'stylesheet', href: appCss },
      /* the favicon set from perfectgenlabs.com.mx */
      { rel: 'icon', href: '/favicon/favicon-16x16.png', type: 'image/png', sizes: '16x16' },
      { rel: 'icon', href: '/favicon/favicon-32x32.png', type: 'image/png', sizes: '32x32' },
      { rel: 'icon', href: '/favicon/favicon-96x96.png', type: 'image/png', sizes: '96x96' },
      { rel: 'icon', href: '/favicon/android-icon-192x192.png', type: 'image/png', sizes: '192x192' },
      { rel: 'apple-touch-icon', href: '/favicon/apple-icon-180x180.png', sizes: '180x180' },
    ],
    scripts: [{ children: snippetHead }],
  }),
  shellComponent: RootDocument,
  notFoundComponent: NoEncontrada,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
