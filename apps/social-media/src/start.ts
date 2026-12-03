import { createMiddleware, createStart } from '@tanstack/react-start'

import { cspHeaders, generateNonce } from '#/lib/csp'
import { clientEnv } from '#/lib/env'

const cspMiddleware = createMiddleware({ type: 'request' }).server(async ({ next }) => {
  const nonce = generateNonce()
  const result = await next({ context: { nonce } })
  if (result.response.headers.get('content-type')?.startsWith('text/html')) {
    const headers = cspHeaders({ convexUrl: clientEnv.convexUrl, convexSiteUrl: clientEnv.convexSiteUrl, nonce })
    for (const [name, value] of Object.entries(headers)) result.response.headers.set(name, value)
  }
  return result
})

export const startInstance = createStart(() => ({ requestMiddleware: [cspMiddleware] }))
