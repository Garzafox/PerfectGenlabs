import { createFileRoute } from '@tanstack/react-router'

import { receiveCspReport } from '#/lib/csp'

export const Route = createFileRoute('/api/csp-report')({
  server: {
    handlers: {
      POST: ({ request }) => receiveCspReport(request),
    },
  },
})
