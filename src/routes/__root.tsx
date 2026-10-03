import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'

import { gaSnippet } from '#/lib/analytics'
import appCss from '../styles.css?url'

/* Same families as the prototype (round-3 C): Archivo for the label guide, Barlow (Semi) Condensed for the glossary and FAQ */
const fonts =
  'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=Barlow+Condensed:wght@500;600;700&family=Barlow+Semi+Condensed:wght@400;500;600;700&family=Big+Shoulders+Display:wght@600;700;800;900&family=Kanit:ital,wght@1,700;1,800;1,900&family=Sofia+Sans:ital,wght@0,400;0,500;0,700;0,800;1,400&display=swap'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Perfect Genlabs · Suplementos alimenticios' },
      { name: 'theme-color', content: '#0a0a09' },
    ],
    links: [
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
      { rel: 'stylesheet', href: fonts },
      { rel: 'preload', href: '/fonts/tina.woff2', as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
      { rel: 'stylesheet', href: appCss },
      /* the favicon set from perfectgenlabs.com.mx */
      { rel: 'icon', href: '/favicon/favicon-16x16.png', type: 'image/png', sizes: '16x16' },
      { rel: 'icon', href: '/favicon/favicon-32x32.png', type: 'image/png', sizes: '32x32' },
      { rel: 'icon', href: '/favicon/favicon-96x96.png', type: 'image/png', sizes: '96x96' },
      { rel: 'icon', href: '/favicon/android-icon-192x192.png', type: 'image/png', sizes: '192x192' },
      { rel: 'apple-touch-icon', href: '/favicon/apple-icon-180x180.png', sizes: '180x180' },
    ],
    scripts: [{ children: gaSnippet }],
  }),
  shellComponent: RootDocument,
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
