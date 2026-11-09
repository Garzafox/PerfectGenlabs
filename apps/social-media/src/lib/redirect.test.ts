import { describe, expect, it } from 'vitest'

import { safeRedirect } from './redirect'

describe('safeRedirect', () => {
  it('keeps a path on this site', () => {
    expect(safeRedirect('/settings/users')).toBe('/settings/users')
  })

  it('sends any other value to the home page', () => {
    for (const value of ['https://example.com', '//example.com', '/\\example.com', 'settings', undefined, 42]) {
      expect(safeRedirect(value)).toBe('/')
    }
  })
})
