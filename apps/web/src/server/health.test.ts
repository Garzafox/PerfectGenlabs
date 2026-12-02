import { describe, expect, it } from 'vitest'
import { collectHealth, readableDir, summarize, toResponse } from './health'

const SHA = 'c'.repeat(40)

describe('collectHealth', () => {
  it('reports ok with no archive configured', async () => {
    const health = await collectHealth({ sha: SHA, assetsArchive: undefined, probeDir: () => Promise.resolve(false) })
    expect(health).toEqual({ ok: true, sha: SHA, checks: { server: 'ok', assetsArchive: 'off' } })
  })

  it('reports ok when the archive folder is readable', async () => {
    const health = await collectHealth({ sha: SHA, assetsArchive: '/data/assets', probeDir: () => Promise.resolve(true) })
    expect(health.checks['assetsArchive']).toBe('ok')
  })

  it('reports degraded but still ok when the archive folder is not readable', async () => {
    const health = await collectHealth({ sha: SHA, assetsArchive: '/data/assets', probeDir: () => Promise.resolve(false) })
    expect(health.checks['assetsArchive']).toBe('degraded')
    expect(health.ok).toBe(true)
  })
})

describe('summarize', () => {
  it('is not ok when a check fails', () => {
    expect(summarize(SHA, { server: 'ok', other: 'fail' }).ok).toBe(false)
  })
})

describe('toResponse', () => {
  it('answers 200 with the commit and no cache', async () => {
    const response = toResponse(summarize(SHA, { server: 'ok' }))
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual({ ok: true, sha: SHA, checks: { server: 'ok' } })
  })

  it('answers 503 when a check fails', () => {
    expect(toResponse(summarize(SHA, { server: 'fail' })).status).toBe(503)
  })
})

describe('readableDir', () => {
  it('is true for a folder that exists and false for one that does not', async () => {
    expect(await readableDir('.')).toBe(true)
    expect(await readableDir('/no/such/folder')).toBe(false)
  })
})
