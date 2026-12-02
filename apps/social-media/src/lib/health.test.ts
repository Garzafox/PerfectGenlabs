import { createServer } from 'node:http'
import { describe, expect, it } from 'vitest'
import { collectHealth, reachable, toResponse } from './health'

const SHA = 'd'.repeat(40)

describe('collectHealth', () => {
  it('reports ok when Convex answers', async () => {
    const health = await collectHealth({ sha: SHA, probeConvex: () => Promise.resolve(true) })
    expect(health).toEqual({ ok: true, sha: SHA, checks: { server: 'ok', convex: 'ok' } })
  })

  it('reports not ok when Convex does not answer', async () => {
    const health = await collectHealth({ sha: SHA, probeConvex: () => Promise.resolve(false) })
    expect(health.ok).toBe(false)
    expect(health.checks['convex']).toBe('fail')
  })
})

describe('toResponse', () => {
  it('answers 200 with the commit and no cache', async () => {
    const response = toResponse({ ok: true, sha: SHA, checks: { server: 'ok' } })
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual({ ok: true, sha: SHA, checks: { server: 'ok' } })
  })

  it('answers 503 when not ok', () => {
    expect(toResponse({ ok: false, sha: SHA, checks: { convex: 'fail' } }).status).toBe(503)
  })
})

describe('reachable', () => {
  it('is true for any HTTP answer and false when nothing listens', async () => {
    const server = createServer((_request, response) => response.writeHead(404).end())
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const address = server.address()
    const port = typeof address === 'object' && address ? address.port : 0
    expect(await reachable(`http://127.0.0.1:${port}`)()).toBe(true)
    await new Promise((resolve) => server.close(resolve))
    expect(await reachable(`http://127.0.0.1:${port}`)()).toBe(false)
  })
})
