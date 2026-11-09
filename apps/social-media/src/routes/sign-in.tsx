import { createFileRoute, redirect } from '@tanstack/react-router'

import { SignIn } from '#/features/sign-in/SignIn'
import { safeRedirect } from '#/lib/redirect'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/sign-in')({
  /* `redirect` is the page to open after sign-in. Without it, the home page opens. */
  validateSearch: (search: Record<string, unknown>): { redirect?: string } =>
    search.redirect === undefined ? {} : { redirect: safeRedirect(search.redirect) },
  beforeLoad: ({ context, search }) => {
    if (context.isAuthenticated) {
      throw redirect({ to: search.redirect ?? '/' })
    }
  },
  head: () => ({ meta: [{ title: `${m.sign_in_title()} · Genlabs Studio` }] }),
  component: SignInPage,
})

function SignInPage() {
  const { redirect: redirectTo = '/' } = Route.useSearch()
  return <SignIn redirectTo={redirectTo} />
}
