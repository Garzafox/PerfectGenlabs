import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, redirect } from '@tanstack/react-router'

import { ChangePasswordPage } from '#/features/account/ChangePasswordPage'
import { meQuery } from '#/lib/me'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/change-password')({
  beforeLoad: ({ context, location }) => {
    if (!context.isAuthenticated) {
      throw redirect({ to: '/sign-in', search: { redirect: location.href } })
    }
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(meQuery),
  head: () => ({ meta: [{ title: `${m.account_change_password()} · Genlabs Studio` }] }),
  component: ChangePasswordRoute,
})

function ChangePasswordRoute() {
  const { data: me } = useSuspenseQuery(meQuery)
  return <ChangePasswordPage isForced={me.mustChangePassword} />
}
