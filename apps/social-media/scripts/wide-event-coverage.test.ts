import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

import { describe, expect, it } from 'vitest'

const CONVEX_DIR = join(import.meta.dirname, '..', 'convex')
const REGISTRARS = ['mutation', 'action', 'internalMutation', 'internalAction', 'httpAction', 'mutationGeneric', 'actionGeneric']
const ALLOWED: readonly string[] = ['shared/builders.ts']

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === '_generated' ? [] : sourceFiles(path)
    return entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts') ? [path] : []
  })
}

function registers(source: string): boolean {
  return REGISTRARS.some(
    (name) => new RegExp(`\\b${name}\\s*\\(`).test(source) || new RegExp(`import[^;]*\\b${name}\\b[^;]*from`).test(source),
  )
}

const bypassing = sourceFiles(CONVEX_DIR)
  .map((path) => relative(CONVEX_DIR, path))
  .filter((path) => registers(readFileSync(join(CONVEX_DIR, path), 'utf8')))

describe('wide event coverage', () => {
  it('lets only the allow-list register a mutation or an action without the builders', () => {
    const unexpected = bypassing.filter((path) => !ALLOWED.includes(path))
    expect(unexpected).toEqual([])
  })

  it('keeps the allow-list short: remove an entry that no longer registers a function', () => {
    const stale = ALLOWED.filter((path) => !bypassing.includes(path))
    expect(stale).toEqual([])
  })

  it('instruments each builder of a context in shared/builders.ts', () => {
    const source = readFileSync(join(CONVEX_DIR, 'shared/builders.ts'), 'utf8')
    for (const name of ['mutation', 'action', 'internalMutation', 'internalAction']) {
      expect(source).toMatch(new RegExp(`instrument\\(${name},`))
    }
  })
})
