import { convexBetterAuthReactStart } from '@convex-dev/better-auth/react-start'

import { convexSiteUrl, convexUrl } from './env'

/* Server helpers: the /api/auth proxy handler and the Convex token from the session cookie, for SSR. */
export const { handler, getToken } = convexBetterAuthReactStart({ convexUrl: convexUrl(), convexSiteUrl: convexSiteUrl() })
