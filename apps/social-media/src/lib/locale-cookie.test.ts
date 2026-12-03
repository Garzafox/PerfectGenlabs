import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { compile } from '@inlang/paraglide-js'
import { describe, expect, it } from 'vitest'

import { localeCookieOptions } from './locale-cookie'

describe('localeCookieOptions', () => {
  it('uses the __Host- prefix, Secure and SameSite=Lax in a build (ASVS V3.3.1)', () => {
    expect(localeCookieOptions('build')).toEqual({
      cookieName: '__Host-PARAGLIDE_LOCALE',
      cookieSecure: true,
      cookieSameSite: 'lax',
    })
  })

  it('keeps a plain name in the dev server, where the page can use plain http', () => {
    expect(localeCookieOptions('serve').cookieName).toBe('PARAGLIDE_LOCALE')
    expect(localeCookieOptions('serve').cookieSecure).toBe(false)
  })

  it('never sets a Domain, which the __Host- prefix forbids', () => {
    expect(localeCookieOptions('build')).not.toHaveProperty('cookieDomain')
  })
})

describe('the compiled Paraglide runtime', () => {
  it('has the build cookie options', async () => {
    const outdir = mkdtempSync(join(tmpdir(), 'paraglide-cookie-'))
    try {
      await compile({
        project: join(import.meta.dirname, '../../project.inlang'),
        outdir,
        ...localeCookieOptions('build'),
      })
      const runtime = readFileSync(join(outdir, 'runtime.js'), 'utf8')
      expect(runtime).toContain('export const cookieName = "__Host-PARAGLIDE_LOCALE";')
      expect(runtime).toMatch(/export const cookieSecure = [^\n]*\(true\);/)
      expect(runtime).toMatch(/export const cookieSameSite =\s*[^\n]*"lax"/)
    } finally {
      rmSync(outdir, { recursive: true, force: true })
    }
  })
})
