import { describe, expect, it } from 'vitest'

import { hasRole, mainRole } from './roles'

describe('roles', () => {
  it('reads one role from the comma-separated value of Better Auth', () => {
    expect(hasRole('user, admin', 'admin')).toBe(true)
    expect(hasRole('user', 'admin')).toBe(false)
    expect(hasRole(null, 'user')).toBe(false)
  })

  it('makes admin the main role when a user has it', () => {
    expect(mainRole('user,admin')).toBe('admin')
    expect(mainRole(undefined)).toBe('user')
  })
})
