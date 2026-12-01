import { describe, expect, it } from 'vitest'

import { decryptSecret, encryptSecret, generatePassword, KEY_VERSION } from './secretBox'

const key = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)))
const otherKey = btoa(String.fromCharCode(...new Uint8Array(32).fill(9)))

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
    expect(box.keyVersion).toBe(KEY_VERSION)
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
    await expect(encryptSecret('value', btoa('short'), 'channel-1')).rejects.toThrow('32 bytes')
  })

  it('reject an unknown key version', async () => {
    const box = await encryptSecret('value', key, 'channel-1')
    await expect(decryptSecret({ ...box, keyVersion: 2 }, key, 'channel-1')).rejects.toThrow('key version 2')
  })
})
