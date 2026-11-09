/// <reference types="vite/client" />
import { ConvexBetterAuthProvider } from '@convex-dev/better-auth/react'
import type { ConvexQueryClient } from '@convex-dev/react-query'
import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, HeadContent, Outlet, Scripts, useRouteContext } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import type { ReactNode } from 'react'

import { authClient } from '#/lib/auth-client'
import { getToken } from '#/lib/auth-server'
import { getLocale } from '#/paraglide/runtime'
import appCss from '#/styles/app.css?url'
import { UiProvider } from '#/ui/Providers'

/* The session token from the cookie, read on the server. */
const getAuth = createServerFn({ method: 'GET' }).handler(async () => (await getToken()) ?? null)

/* Fonts that the first view paints. tokens-a.css loads them; the preload starts the download earlier. */
const fonts = ['/fonts/big-shoulders-display-latin.woff2', '/fonts/sofia-sans-latin.woff2']

export const Route = createRootRouteWithContext<{ queryClient: QueryClient; convexQueryClient: ConvexQueryClient }>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      { name: 'theme-color', content: '#0a0a09' },
      { name: 'robots', content: 'noindex, nofollow' },
      { title: 'Genlabs Studio' },
    ],
    links: [
      ...fonts.map((href) => ({ rel: 'preload', href, as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' as const })),
      { rel: 'stylesheet', href: appCss },
    ],
  }),
  beforeLoad: async ({ context }) => {
    const token = await getAuth()
    /* During SSR only, Convex HTTP queries use the token of the request. */
    if (token) {
      context.convexQueryClient.serverHttpClient?.setAuth(token)
    }
    return { isAuthenticated: token !== null, token }
  },
  component: RootComponent,
})

function RootComponent() {
  const context = useRouteContext({ from: Route.id })
  return (
    <ConvexBetterAuthProvider client={context.convexQueryClient.convexClient} authClient={authClient} initialToken={context.token}>
      <RootDocument>
        <Outlet />
      </RootDocument>
    </ConvexBetterAuthProvider>
  )
}

function RootDocument({ children }: { children: ReactNode }) {
  const locale = getLocale()
  return (
    <html lang={locale}>
      <head>
        <HeadContent />
      </head>
      <body>
        <UiProvider locale={locale}>{children}</UiProvider>
        <Scripts />
      </body>
    </html>
  )
}
