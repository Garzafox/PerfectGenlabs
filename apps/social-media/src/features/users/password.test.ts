import { describe, expect, it } from 'vitest'

import { temporaryPassword } from './password'

describe('temporaryPassword', () => {
  it('has 16 characters that are easy to read', () => {
    const password = temporaryPassword()
    expect(password).toHaveLength(16)
    expect(password).toMatch(/^[a-km-zA-HJ-NP-Z2-9]+$/)
  })

  it('skips the bytes that would make some characters more likely', () => {
    const bytes = [255, 254, 0, 1]
    let next = 0
    const password = temporaryPassword(2, (size) => Uint8Array.from({ length: size }, () => bytes[next++] ?? 0))
    expect(password).toBe('ab')
  })
})
