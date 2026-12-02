import { createFileRoute } from '@tanstack/react-router'

import { clientEnv } from '#/lib/env'
import { collectHealth, reachable, toResponse } from '#/lib/health'

export const Route = createFileRoute('/healthz')({
  server: {
    handlers: {
      GET: async () => toResponse(await collectHealth({ sha: __RELEASE_SHA__, probeConvex: reachable(clientEnv.convexSiteUrl) })),
    },
  },
})
