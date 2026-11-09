import { convexClient } from '@convex-dev/better-auth/client/plugins'
import { adminClient, inferAdditionalFields } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'

/* The browser side of Better Auth. Requests go to /api/auth on this site, which passes them to Convex. */
export const authClient = createAuthClient({
  plugins: [adminClient(), inferAdditionalFields({ user: { locale: { type: 'string', required: false } } }), convexClient()],
})
