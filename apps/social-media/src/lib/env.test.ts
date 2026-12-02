import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const valid = { VITE_CONVEX_URL: 'https://a.convex.cloud', VITE_CONVEX_SITE_URL: 'https://a.convex.site' }

async function loadModule() {
  vi.resetModules()
  return import('./env')
}

beforeEach(() => {
  vi.stubEnv('VITE_CONVEX_URL', valid.VITE_CONVEX_URL)
  vi.stubEnv('VITE_CONVEX_SITE_URL', valid.VITE_CONVEX_SITE_URL)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('client env', () => {
  it('reads the public variables when the module loads', async () => {
    const { clientEnv } = await loadModule()
    expect(clientEnv).toEqual({ convexUrl: 'https://a.convex.cloud', convexSiteUrl: 'https://a.convex.site' })
    expect(Object.isFrozen(clientEnv)).toBe(true)
  })

  it('drops every variable that is not in the schema', async () => {
    const { parseClientEnv } = await loadModule()
    const env = parseClientEnv({ ...valid, DB_SECRET: 'hunter2' })
    expect(JSON.stringify(env)).not.toContain('hunter2')
    expect(Object.keys(env)).toEqual(['convexUrl', 'convexSiteUrl'])
  })

  it('lists every problem in one message and shows no value', async () => {
    const { ClientEnvError, parseClientEnv } = await loadModule()
    const failing = () => parseClientEnv({ VITE_CONVEX_URL: 'secret-value-123' })
    expect(failing).toThrow(ClientEnvError)
    expect(failing).toThrow(/VITE_CONVEX_URL/)
    expect(failing).toThrow(/VITE_CONVEX_SITE_URL/)
    expect(failing).not.toThrow(/secret-value-123/)
  })

  it('treats an empty value as missing', async () => {
    const { parseClientEnv } = await loadModule()
    expect(() => parseClientEnv({ ...valid, VITE_CONVEX_URL: '' })).toThrow(/VITE_CONVEX_URL/)
  })

  it('fails when the module loads without the variables', async () => {
    vi.stubEnv('VITE_CONVEX_URL', '')
    vi.stubEnv('VITE_CONVEX_SITE_URL', '')
    await expect(loadModule()).rejects.toThrow(/VITE_CONVEX_URL/)
  })
})
