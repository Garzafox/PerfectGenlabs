import { getLocale, isLocale, locales, setLocale, type Locale } from '#/paraglide/runtime'

import { authClient } from './auth-client'

export { locales, type Locale }

/* Saves the language on the user, then sets the cookie and loads the page again in that language (issue #69). */
export async function changeLocale(locale: Locale) {
  await authClient.updateUser({ locale })
  await setLocale(locale)
}

/* After sign-in, the language saved on the user wins over the cookie of this browser. A full page load follows, so the
   Convex client starts with the new session. */
export function startSession(savedLocale: unknown, to: string) {
  if (isLocale(savedLocale) && savedLocale !== getLocale()) {
    void setLocale(savedLocale, { reload: false })
  }
  window.location.assign(to)
}

/* A full page load after sign-out, as the Convex + Better Auth guide says for `expectAuth: true`. */
export async function signOut() {
  await authClient.signOut()
  window.location.assign('/sign-in')
}
