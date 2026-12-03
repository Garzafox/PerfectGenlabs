import { afterEach, describe, expect, it, vi } from 'vitest'
import { ConvexEnvError, convexEnv, parseConvexEnv } from './env'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('convex env', () => {
  it('has no site URL when the variable is missing or empty', () => {
    expect(parseConvexEnv({}).siteUrl).toBeUndefined()
    expect(parseConvexEnv({ SITE_URL: '' }).siteUrl).toBeUndefined()
  })

  it('reads the site URL', () => {
    expect(parseConvexEnv({ SITE_URL: 'https://studio.example.com' }).siteUrl).toBe('https://studio.example.com')
  })

  it('reads each variable by name, because the Convex runtime does not list the keys of process.env', () => {
    const unlisted = new Proxy<Record<string, string | undefined>>(
      {},
      { get: (_target, name) => (name === 'SITE_URL' ? 'https://studio.example.com' : undefined) },
    )
    expect(Object.keys(unlisted)).toEqual([])
    expect(parseConvexEnv(unlisted).siteUrl).toBe('https://studio.example.com')
  })

  it('freezes the result', () => {
    expect(Object.isFrozen(parseConvexEnv({}))).toBe(true)
  })

  it('fails with one message that names the variable and shows no value', () => {
    const failing = () => parseConvexEnv({ SITE_URL: 'secret-value-123' })
    expect(failing).toThrow(ConvexEnvError)
    expect(failing).toThrow(/SITE_URL/)
    expect(failing).not.toThrow(/secret-value-123/)
  })

  it('reads the live environment on each call, not when the module loads', () => {
    vi.stubEnv('SITE_URL', 'https://one.example.com')
    expect(convexEnv().siteUrl).toBe('https://one.example.com')
    vi.stubEnv('SITE_URL', 'not a url')
    expect(() => convexEnv()).toThrow(ConvexEnvError)
  })
})
