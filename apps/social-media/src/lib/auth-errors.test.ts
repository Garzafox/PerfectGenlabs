import { describe, expect, it } from 'vitest'

import { m } from '#/paraglide/messages'

import { authErrorText } from './auth-errors'

describe('authErrorText', () => {
  it('names the password rules of the server', () => {
    expect(authErrorText({ code: 'PASSWORD_TOO_COMMON' })).toBe(m.error_password_too_common())
    expect(authErrorText({ code: 'TEMPORARY_PASSWORD_EXPIRED' })).toBe(m.error_temporary_password_expired())
    expect(authErrorText({ code: 'INVALID_PASSWORD' })).toBe(m.error_password_wrong())
  })

  it('names the rate limit, which has no code', () => {
    expect(authErrorText({ status: 429 })).toBe(m.error_too_many_attempts())
  })

  it('falls back to the generic text', () => {
    expect(authErrorText({ code: 'SOMETHING_ELSE' })).toBe(m.error_generic())
    expect(authErrorText(null)).toBe(m.error_generic())
  })
})
