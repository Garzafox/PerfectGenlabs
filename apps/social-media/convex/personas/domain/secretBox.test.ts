import { describe, expect, it } from 'vitest'

import { decryptSecret, encryptSecret, generatePassword, isStale, keyringOf, reencryptSecret } from './secretBox'

const keyBytes = (fill: number) => btoa(String.fromCharCode(...new Uint8Array(32).fill(fill)))
const key = keyringOf({ key: keyBytes(7) })
const otherKey = keyringOf({ key: keyBytes(9) })

describe('generatePassword', () => {
  it('has 20 characters with each character kind', () => {
    for (let i = 0; i < 50; i++) {
      const password = generatePassword()
      expect(password).toHaveLength(20)
      expect(password).toMatch(/[a-z]/)
      expect(password).toMatch(/[A-Z]/)
      expect(password).toMatch(/[2-9]/)
      expect(password).toMatch(/[!#$%&*+\-=?@_]/)
      expect(password).not.toMatch(/[lIO01]/)
    }
  })

  it('gives a different password each time', () => {
    expect(new Set(Array.from({ length: 20 }, generatePassword)).size).toBe(20)
  })
})

describe('encryptSecret and decryptSecret', () => {
  it('give back the plaintext', async () => {
    const box = await encryptSecret('s3cret!Pass', key, 'channel-1')
    expect(box.keyVersion).toBe(1)
    expect(box.ciphertext).not.toContain('s3cret')
    await expect(decryptSecret(box, key, 'channel-1')).resolves.toBe('s3cret!Pass')
  })

  it('use a new IV for each value', async () => {
    const first = await encryptSecret('same', key, 'channel-1')
    const second = await encryptSecret('same', key, 'channel-1')
    expect(first.iv).not.toBe(second.iv)
    expect(first.ciphertext).not.toBe(second.ciphertext)
  })

  it('fail with a wrong key', async () => {
    const box = await encryptSecret('value', key, 'channel-1')
    await expect(decryptSecret(box, otherKey, 'channel-1')).rejects.toThrow()
  })

  it('fail for another Channel', async () => {
    const box = await encryptSecret('value', key, 'channel-1')
    await expect(decryptSecret(box, key, 'channel-2')).rejects.toThrow()
  })

  it('fail when the ciphertext changed', async () => {
    const box = await encryptSecret('value', key, 'channel-1')
    const bytes = Uint8Array.from(atob(box.ciphertext), (char) => char.charCodeAt(0))
    bytes[0] = (bytes[0] ?? 0) ^ 1
    await expect(decryptSecret({ ...box, ciphertext: btoa(String.fromCharCode(...bytes)) }, key, 'channel-1')).rejects.toThrow()
  })

  it('reject a key that is not 32 bytes', async () => {
    await expect(encryptSecret('value', keyringOf({ key: btoa('short') }), 'channel-1')).rejects.toThrow('32 bytes')
  })

  it('reject an unknown key version', async () => {
    const box = await encryptSecret('value', key, 'channel-1')
    await expect(decryptSecret({ ...box, keyVersion: 2 }, key, 'channel-1')).rejects.toThrow('key version 2')
  })
})

describe('keyringOf', () => {
  it('uses version 1 when no version is set', () => {
    expect(keyringOf({ key: 'k', version: '' })).toEqual({ current: { version: 1, key: 'k' } })
  })

  it('gives the previous key the version before the current version', () => {
    expect(keyringOf({ key: 'new', version: '3', previousKey: 'old' })).toEqual({
      current: { version: 3, key: 'new' },
      previous: { version: 2, key: 'old' },
    })
  })

  it('rejects a version that is not a whole number of 1 or more', () => {
    expect(() => keyringOf({ key: 'k', version: '0' })).toThrow('CHANNEL_SECRET_KEY_VERSION')
    expect(() => keyringOf({ key: 'k', version: 'two' })).toThrow('CHANNEL_SECRET_KEY_VERSION')
  })

  it('rejects a previous key next to version 1', () => {
    expect(() => keyringOf({ key: 'k', previousKey: 'old' })).toThrow('CHANNEL_SECRET_PREVIOUS_KEY')
  })
})

describe('key rotation', () => {
  const v1 = keyringOf({ key: keyBytes(7) })
  const v2 = keyringOf({ key: keyBytes(8), version: '2', previousKey: keyBytes(7) })
  const v2Only = keyringOf({ key: keyBytes(8), version: '2' })

  it('opens a value of the previous key and marks it stale', async () => {
    const box = await encryptSecret('token', v1, 'channel-1')
    expect(isStale(box, v2)).toBe(true)
    await expect(decryptSecret(box, v2, 'channel-1')).resolves.toBe('token')
  })

  it('re-encrypts a value with the current key, so the previous key is not needed after', async () => {
    const box = await encryptSecret('token', v1, 'channel-1')
    const rotated = await reencryptSecret(box, v2, 'channel-1')
    expect(rotated.keyVersion).toBe(2)
    expect(isStale(rotated, v2)).toBe(false)
    await expect(decryptSecret(rotated, v2Only, 'channel-1')).resolves.toBe('token')
    await expect(decryptSecret(box, v2Only, 'channel-1')).rejects.toThrow('key version 1')
  })

  it('keeps the additional data, so a rotated value still opens only for its Channel', async () => {
    const rotated = await reencryptSecret(await encryptSecret('token', v1, 'channel-1'), v2, 'channel-1')
    await expect(decryptSecret(rotated, v2, 'channel-2')).rejects.toThrow()
  })
})
