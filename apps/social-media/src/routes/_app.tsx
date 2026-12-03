import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'

import { meQuery } from '#/lib/me'
import { AppShell } from '#/shell/AppShell'

/* The signed-in layout. Its guard sends a signed-out user to /sign-in (issue #69). */
export const Route = createFileRoute('/_app')({
  beforeLoad: async ({ context, location }) => {
    if (!context.isAuthenticated) {
      throw redirect({ to: '/sign-in', search: { redirect: location.href } })
    }
    const me = await context.queryClient.ensureQueryData(meQuery)
    if (me.mustChangePassword) {
      throw redirect({ to: '/change-password' })
    }
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(meQuery),
  component: SignedInLayout,
})

function SignedInLayout() {
  const { data: me } = useSuspenseQuery(meQuery)
  return (
    <AppShell user={me}>
      <Outlet />
    </AppShell>
  )
}
