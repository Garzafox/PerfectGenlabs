import { describe, expect, it, vi } from 'vitest'

import { buildCsp, cspHeaders, generateNonce, originOf, parseCspReport, readCapped, receiveCspReport, websocketOriginOf } from './csp'
import { SECURITY_HEADERS } from './headers'

const input = { convexUrl: 'https://happy-otter-123.convex.cloud', convexSiteUrl: 'https://happy-otter-123.convex.site', nonce: 'abc==' }

const directive = (csp: string, name: string) =>
  csp
    .split('; ')
    .find((part) => part.split(' ')[0] === name)
    ?.split(' ')
    .slice(1) ?? []

describe('SECURITY_HEADERS', () => {
  it('sends HSTS for one year, nosniff, a referrer policy and no framing', () => {
    expect(SECURITY_HEADERS['strict-transport-security']).toBe('max-age=31536000')
    expect(SECURITY_HEADERS['x-content-type-options']).toBe('nosniff')
    expect(SECURITY_HEADERS['referrer-policy']).toBe('strict-origin-when-cross-origin')
    expect(SECURITY_HEADERS['content-security-policy']).toBe("frame-ancestors 'none'")
    expect(SECURITY_HEADERS['x-frame-options']).toBe('DENY')
  })
})

describe('origins', () => {
  it('keeps http and https origins only', () => {
    expect(originOf('https://a.convex.cloud/path')).toBe('https://a.convex.cloud')
    expect(originOf('javascript:alert(1)')).toBeNull()
    expect(originOf('nope')).toBeNull()
  })

  it('maps an origin to its websocket origin', () => {
    expect(websocketOriginOf('https://a.convex.cloud')).toBe('wss://a.convex.cloud')
    expect(websocketOriginOf('http://127.0.0.1:3210')).toBe('ws://127.0.0.1:3210')
    expect(websocketOriginOf('')).toBeNull()
  })
})

describe('buildCsp', () => {
  const csp = buildCsp(input)

  it('allows scripts only from this site and the request nonce', () => {
    expect(directive(csp, 'script-src')).toEqual(["'self'", "'nonce-abc=='", "'strict-dynamic'"])
  })

  it('allows Convex over https and wss, and its HTTP actions host', () => {
    expect(directive(csp, 'connect-src')).toEqual(
      expect.arrayContaining([
        'https://happy-otter-123.convex.cloud',
        'wss://happy-otter-123.convex.cloud',
        'https://happy-otter-123.convex.site',
      ]),
    )
  })

  it('names no Meta host, because the portal shows no Meta asset yet', () => {
    expect(csp).not.toMatch(/facebook|fbcdn|instagram/)
  })

  it('keeps frames, objects, base URI, forms and framing closed, and reports to this site', () => {
    expect(directive(csp, 'frame-src')).toEqual(["'none'"])
    expect(directive(csp, 'object-src')).toEqual(["'none'"])
    expect(directive(csp, 'base-uri')).toEqual(["'self'"])
    expect(directive(csp, 'form-action')).toEqual(["'self'"])
    expect(directive(csp, 'frame-ancestors')).toEqual(["'none'"])
    expect(directive(csp, 'report-uri')).toEqual(['/api/csp-report'])
  })
})

describe('cspHeaders', () => {
  it('sends the policy in report-only mode', () => {
    const headers = cspHeaders(input)
    expect(headers['content-security-policy-report-only']).toBe(buildCsp(input))
    expect(headers['content-security-policy']).toBeUndefined()
    expect(headers['reporting-endpoints']).toBe('csp="/api/csp-report"')
  })
})

describe('generateNonce', () => {
  it('makes 128 random bits, never the same twice', () => {
    const nonce = generateNonce()
    expect(atob(nonce)).toHaveLength(16)
    expect(generateNonce()).not.toBe(nonce)
  })
})

describe('parseCspReport', () => {
  it('reads a report-uri report and drops the query strings', () => {
    const text = JSON.stringify({
      'csp-report': {
        'document-uri': 'https://studio.test/?q=1',
        'effective-directive': 'img-src',
        'blocked-uri': 'https://x.test/a.png?t=2',
      },
    })
    expect(parseCspReport(text)).toEqual([{ directive: 'img-src', blocked: 'https://x.test/a.png', page: 'https://studio.test/' }])
  })

  it('reads a Reporting API batch', () => {
    const text = JSON.stringify([
      {
        type: 'csp-violation',
        body: { documentURL: 'https://studio.test/', effectiveDirective: 'connect-src', blockedURL: 'wss://x.test' },
      },
    ])
    expect(parseCspReport(text)).toEqual([{ directive: 'connect-src', blocked: 'wss://x.test', page: 'https://studio.test/' }])
  })

  it('reads at most ten items of one batch', () => {
    const item = { body: { effectiveDirective: 'img-src', blockedURL: 'https://x.test/a.png' } }
    expect(parseCspReport(JSON.stringify(Array.from({ length: 50 }, () => item)))).toHaveLength(10)
  })

  it('ignores bad JSON, other shapes and large bodies', () => {
    expect(parseCspReport('nope')).toEqual([])
    expect(parseCspReport('[1, null, {"x": 1}]')).toEqual([])
    expect(parseCspReport(JSON.stringify({ 'csp-report': { 'blocked-uri': 'x'.repeat(20_000) } }))).toEqual([])
  })
})

describe('receiveCspReport', () => {
  it('logs each violation as one line and answers 204', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const body = JSON.stringify({ 'csp-report': { 'effective-directive': 'img-src', 'blocked-uri': 'https://x.test/a.png' } })
    const response = await receiveCspReport(new Request('http://localhost/api/csp-report', { method: 'POST', body }))
    expect(response.status).toBe(204)
    expect(warn).toHaveBeenCalledWith(
      JSON.stringify({ event: 'csp_violation', directive: 'img-src', blocked: 'https://x.test/a.png', page: '' }),
    )
    warn.mockRestore()
  })
})

describe('readCapped', () => {
  const chunked = (size: number) => {
    const opciones = {
      method: 'POST',
      body: new ReadableStream({
        start(controller) {
          for (let sent = 0; sent < size; sent += 1024) controller.enqueue(new Uint8Array(1024).fill(120))
          controller.close()
        },
      }),
      duplex: 'half',
    }
    return new Request('http://localhost/api/csp-report', opciones)
  }

  it('reads a small chunked body with no content-length', async () => {
    expect(await readCapped(chunked(2048), 16 * 1024)).toHaveLength(2048)
  })

  it('stops a chunked body that passes the limit', async () => {
    expect(await readCapped(chunked(64 * 1024), 16 * 1024)).toBe('')
  })
})
