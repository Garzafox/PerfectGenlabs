import { createFileRoute } from '@tanstack/react-router'

import { PersonasPage } from '#/features/personas/PersonasPage'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/_app/personas')({
  head: () => ({ meta: [{ title: `${m.personas_title()} · Genlabs Studio` }] }),
  component: PersonasPage,
})
