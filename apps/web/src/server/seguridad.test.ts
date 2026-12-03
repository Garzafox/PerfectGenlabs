import { describe, expect, it, vi } from 'vitest'

import { CABECERAS_SEGURIDAD } from './cabeceras'
import { cabecerasCsp, leerConTope, leerReporteCsp, nuevoNonce, politicaCsp, recibirReporteCsp } from './seguridad'

const directiva = (csp: string, nombre: string) =>
  csp
    .split('; ')
    .find((parte) => parte.split(' ')[0] === nombre)
    ?.split(' ')
    .slice(1) ?? []

describe('CABECERAS_SEGURIDAD', () => {
  it('sends HSTS for one year, nosniff, a referrer policy and no framing by other sites', () => {
    expect(CABECERAS_SEGURIDAD['strict-transport-security']).toBe('max-age=31536000')
    expect(CABECERAS_SEGURIDAD['x-content-type-options']).toBe('nosniff')
    expect(CABECERAS_SEGURIDAD['referrer-policy']).toBe('strict-origin-when-cross-origin')
    expect(CABECERAS_SEGURIDAD['content-security-policy']).toBe("frame-ancestors 'self'")
    expect(CABECERAS_SEGURIDAD['permissions-policy']).toContain('camera=()')
  })
})

describe('politicaCsp', () => {
  const csp = politicaCsp('abc==')

  it('allows scripts only from this site, the request nonce and the analytics hosts', () => {
    const scripts = directiva(csp, 'script-src')
    expect(scripts).toEqual(expect.arrayContaining(["'self'", "'nonce-abc=='", "'strict-dynamic'"]))
    expect(scripts).toEqual(
      expect.arrayContaining(['https://www.googletagmanager.com', 'https://www.clarity.ms', 'https://datos.perfect-genlabs.com']),
    )
    expect(scripts).not.toContain("'unsafe-inline'")
    expect(scripts).not.toContain("'unsafe-eval'")
  })

  it('lets GA4, Clarity and Umami send their data', () => {
    expect(directiva(csp, 'connect-src')).toEqual(
      expect.arrayContaining(['https://*.google-analytics.com', 'https://*.clarity.ms', 'https://datos.perfect-genlabs.com']),
    )
  })

  it('keeps objects, base URI, forms and framing closed, and reports to this site', () => {
    expect(directiva(csp, 'object-src')).toEqual(["'none'"])
    expect(directiva(csp, 'base-uri')).toEqual(["'self'"])
    expect(directiva(csp, 'form-action')).toEqual(["'self'"])
    expect(directiva(csp, 'frame-ancestors')).toEqual(["'self'"])
    expect(directiva(csp, 'report-uri')).toEqual(['/api/csp-report'])
  })
})

describe('cabecerasCsp', () => {
  it('sends the policy in report-only mode', () => {
    const cabeceras = cabecerasCsp('abc==')
    expect(cabeceras['content-security-policy-report-only']).toBe(politicaCsp('abc=='))
    expect(cabeceras['content-security-policy']).toBeUndefined()
    expect(cabeceras['reporting-endpoints']).toBe('csp="/api/csp-report"')
  })
})

describe('nuevoNonce', () => {
  it('makes 128 random bits, never the same twice', () => {
    const nonce = nuevoNonce()
    expect(atob(nonce)).toHaveLength(16)
    expect(nuevoNonce()).not.toBe(nonce)
  })
})

describe('leerReporteCsp', () => {
  it('reads a report-uri report and drops the query strings', () => {
    const texto = JSON.stringify({
      'csp-report': {
        'document-uri': 'https://perfect-genlabs.com/?q=1',
        'effective-directive': 'img-src',
        'blocked-uri': 'https://x.test/a.png?t=2',
      },
    })
    expect(leerReporteCsp(texto)).toEqual([
      { directiva: 'img-src', bloqueado: 'https://x.test/a.png', pagina: 'https://perfect-genlabs.com/' },
    ])
  })

  it('reads a Reporting API batch', () => {
    const texto = JSON.stringify([
      {
        type: 'csp-violation',
        body: { documentURL: 'https://perfect-genlabs.com/', effectiveDirective: 'script-src-elem', blockedURL: 'inline' },
      },
    ])
    expect(leerReporteCsp(texto)).toEqual([{ directiva: 'script-src-elem', bloqueado: 'inline', pagina: 'https://perfect-genlabs.com/' }])
  })

  it('reads at most ten items of one batch', () => {
    const item = { body: { effectiveDirective: 'img-src', blockedURL: 'https://x.test/a.png' } }
    expect(leerReporteCsp(JSON.stringify(Array.from({ length: 50 }, () => item)))).toHaveLength(10)
  })

  it('ignores bad JSON, other shapes and large bodies', () => {
    expect(leerReporteCsp('nope')).toEqual([])
    expect(leerReporteCsp('[1, null, {"x": 1}]')).toEqual([])
    expect(leerReporteCsp(JSON.stringify({ 'csp-report': { 'blocked-uri': 'x'.repeat(20_000) } }))).toEqual([])
  })
})

describe('recibirReporteCsp', () => {
  it('logs each violation as one line and answers 204', async () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const cuerpo = JSON.stringify({ 'csp-report': { 'effective-directive': 'img-src', 'blocked-uri': 'https://x.test/a.png' } })
    const respuesta = await recibirReporteCsp(new Request('http://localhost/api/csp-report', { method: 'POST', body: cuerpo }))
    expect(respuesta.status).toBe(204)
    expect(aviso).toHaveBeenCalledWith(
      JSON.stringify({ evento: 'csp_violation', directiva: 'img-src', bloqueado: 'https://x.test/a.png', pagina: '' }),
    )
    aviso.mockRestore()
  })
})

describe('leerConTope', () => {
  const porPartes = (tamano: number) => {
    const opciones = {
      method: 'POST',
      body: new ReadableStream({
        start(control) {
          for (let enviado = 0; enviado < tamano; enviado += 1024) control.enqueue(new Uint8Array(1024).fill(120))
          control.close()
        },
      }),
      duplex: 'half',
    }
    return new Request('http://localhost/api/csp-report', opciones)
  }

  it('reads a small chunked body with no content-length', async () => {
    expect(await leerConTope(porPartes(2048), 16 * 1024)).toHaveLength(2048)
  })

  it('stops a chunked body that passes the limit', async () => {
    expect(await leerConTope(porPartes(64 * 1024), 16 * 1024)).toBe('')
  })
})
