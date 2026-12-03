import { createFileRoute } from '@tanstack/react-router'

import { recibirReporteCsp } from '#/server/seguridad'

export const Route = createFileRoute('/api/csp-report')({
  server: {
    handlers: {
      POST: ({ request }) => recibirReporteCsp(request),
    },
  },
})
