import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, redirect } from '@tanstack/react-router'

import { UsersPage } from '#/features/users/UsersPage'
import { meQuery } from '#/lib/me'
import { m } from '#/paraglide/messages'

/* Admins only (issue #69). Better Auth checks the role again on each admin request. */
export const Route = createFileRoute('/_app/settings/users')({
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery)
    if (me.role !== 'admin') {
      throw redirect({ to: '/' })
    }
  },
  head: () => ({ meta: [{ title: `${m.users_title()} · Genlabs Studio` }] }),
  component: UsersRoute,
})

function UsersRoute() {
  const { data: me } = useSuspenseQuery(meQuery)
  return <UsersPage meId={me.id} />
}
