import { convexBetterAuthReactStart } from '@convex-dev/better-auth/react-start'

import { clientEnv } from './env'

/* Server helpers: the /api/auth proxy handler and the Convex token from the session cookie, for SSR. */
export const { handler, getToken } = convexBetterAuthReactStart({ convexUrl: clientEnv.convexUrl, convexSiteUrl: clientEnv.convexSiteUrl })
