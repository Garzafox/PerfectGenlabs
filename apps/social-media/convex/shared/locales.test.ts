import { describe, expect, it } from 'vitest'

import { DEFAULT_LOCALE, isLocale, LOCALES } from './locales'

describe('isLocale', () => {
  it('accepts every portal locale', () => {
    for (const locale of LOCALES) expect(isLocale(locale)).toBe(true)
  })

  it('rejects other values', () => {
    expect(isLocale('fr')).toBe(false)
    expect(isLocale(undefined)).toBe(false)
  })

  it('has a default that is a locale', () => {
    expect(isLocale(DEFAULT_LOCALE)).toBe(true)
  })
})
