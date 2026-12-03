import { ConvexQueryClient } from '@convex-dev/react-query'
import { notifyManager, QueryClient } from '@tanstack/react-query'
import { createRouter } from '@tanstack/react-router'
import { getGlobalStartContext } from '@tanstack/react-start'
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query'

import { clientEnv } from '#/lib/env'
import { NotFound } from '#/shell/NotFound'

import { routeTree } from './routeTree.gen'

/* The router context holds the query clients, as the Convex + Better Auth guide for TanStack Start sets them up.
   `expectAuth: true` waits for the session token before the first Convex query, so SSR and the browser agree. */
function ssrNonce() {
  const nonce = getGlobalStartContext()?.nonce
  return nonce ? { ssr: { nonce } } : {}
}

export function getRouter() {
  if (typeof document !== 'undefined') {
    notifyManager.setScheduler(window.requestAnimationFrame)
  }
  const convexQueryClient = new ConvexQueryClient(clientEnv.convexUrl, { expectAuth: true })
  const queryClient: QueryClient = new QueryClient({
    defaultOptions: { queries: { queryKeyHashFn: convexQueryClient.hashFn(), queryFn: convexQueryClient.queryFn() } },
  })
  convexQueryClient.connect(queryClient)

  const router = createRouter({
    routeTree,
    defaultPreload: 'intent',
    defaultNotFoundComponent: NotFound,
    context: { queryClient, convexQueryClient },
    scrollRestoration: true,
    ...ssrNonce(),
  })
  setupRouterSsrQueryIntegration({ router, queryClient })
  return router
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
