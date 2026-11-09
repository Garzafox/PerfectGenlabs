import { createFileRoute } from '@tanstack/react-router'

import { handler } from '#/lib/auth-server'

/* Passes Better Auth requests from the browser to the Convex deployment, so the session cookie stays on this site. */
export const Route = createFileRoute('/api/auth/$')({
  server: {
    handlers: {
      GET: ({ request }) => handler(request),
      POST: ({ request }) => handler(request),
    },
  },
})
