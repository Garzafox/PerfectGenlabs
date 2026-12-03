import { describe, expect, it } from 'vitest'

import { localeCookieOptions } from './locale-cookie'

describe('localeCookieOptions', () => {
  it('uses the __Host- prefix, Secure and SameSite=Lax in a build (ASVS V3.3.1)', () => {
    expect(localeCookieOptions('build')).toEqual({
      cookieName: '__Host-PARAGLIDE_LOCALE',
      cookieSecure: true,
      cookieSameSite: 'lax',
    })
  })

  it('keeps a plain name in the dev server, where the page can use plain http', () => {
    expect(localeCookieOptions('serve').cookieName).toBe('PARAGLIDE_LOCALE')
    expect(localeCookieOptions('serve').cookieSecure).toBe(false)
  })

  it('never sets a Domain, which the __Host- prefix forbids', () => {
    expect(localeCookieOptions('build')).not.toHaveProperty('cookieDomain')
  })
})
