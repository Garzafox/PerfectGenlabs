import { createFileRoute } from '@tanstack/react-router'

import { LiveBrowserPage } from '#/features/live-browser/LiveBrowserPage'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/_app/browser')({
  head: () => ({ meta: [{ title: `${m.live_title()} · Genlabs Studio` }] }),
  component: LiveBrowserPage,
})
