import { createFileRoute } from '@tanstack/react-router'

import { ConnectCallbackPage, type ConnectAnswer } from '#/features/personas/ConnectCallbackPage'
import { m } from '#/paraglide/messages'

const text = (value: unknown): string | undefined => (typeof value === 'string' && value !== '' ? value : undefined)

export const Route = createFileRoute('/_app/instagram/callback')({
  validateSearch: (search: Record<string, unknown>): ConnectAnswer => ({
    code: text(search.code),
    state: text(search.state),
    error: text(search.error),
  }),
  head: () => ({ meta: [{ title: `${m.connect_callback_title()} · Genlabs Studio` }, { name: 'referrer', content: 'no-referrer' }] }),
  component: CallbackRoute,
})

function CallbackRoute() {
  return <ConnectCallbackPage answer={Route.useSearch()} />
}
