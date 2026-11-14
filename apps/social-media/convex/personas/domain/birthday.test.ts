import { describe, expect, it } from 'vitest'

import { ageOn, isValidBirthday } from './birthday'

const now = new Date(Date.UTC(2026, 10, 12))

describe('ageOn', () => {
  it('counts full years', () => {
    expect(ageOn('2000-11-12', now)).toBe(26)
    expect(ageOn('2000-11-13', now)).toBe(25)
    expect(ageOn('2000-01-01', now)).toBe(26)
  })

  it('rejects dates that do not exist or have another format', () => {
    expect(ageOn('2001-02-30', now)).toBeNull()
    expect(ageOn('12/11/2000', now)).toBeNull()
    expect(ageOn('', now)).toBeNull()
  })
})

describe('isValidBirthday', () => {
  it('accepts an adult', () => {
    expect(isValidBirthday('2008-11-12', now)).toBe(true)
    expect(isValidBirthday('1998-05-20', now)).toBe(true)
  })

  it('rejects a person under 18 or over 80', () => {
    expect(isValidBirthday('2008-11-13', now)).toBe(false)
    expect(isValidBirthday('1940-01-01', now)).toBe(false)
  })
})
