export type LocaleCookieOptions = {
  cookieName: string
  cookieSecure: boolean
  cookieSameSite: 'lax'
}

export function localeCookieOptions(command: 'serve' | 'build'): LocaleCookieOptions {
  if (command === 'serve') {
    return { cookieName: 'PARAGLIDE_LOCALE', cookieSecure: false, cookieSameSite: 'lax' }
  }
  return { cookieName: '__Host-PARAGLIDE_LOCALE', cookieSecure: true, cookieSameSite: 'lax' }
}
