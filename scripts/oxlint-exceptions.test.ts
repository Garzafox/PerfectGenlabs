import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

interface Override {
  files: string[]
  rules?: Record<string, unknown>
}

const ENV_FILES = [
  'apps/web/src/server/env.ts',
  'apps/social-media/src/lib/env.ts',
  'apps/social-media/convex/env.ts',
  'apps/social-media/scripts/env.ts',
  '.claude/skills/verify/scripts/env.mjs',
  '**/*.config.ts',
]

const ALLOWED_OFF: string[][] = [
  ENV_FILES,
  ['**/*.test.ts', '**/*.test.tsx'],
  ['apps/social-media/src/ui/**'],
  ['apps/social-media/convex/betterAuth/**'],
  [
    'apps/social-media/convex/betterAuth/auth.ts',
    'apps/social-media/convex/shared/auth.ts',
    'apps/social-media/convex/shared/builders.ts',
    'apps/social-media/convex/shared/composeTables.ts',
  ],
]

function stripComments(text: string): string {
  return text.replace(/^\s*\/\/.*$/gm, '')
}

function readOverrides(text: string): Override[] {
  const config: { overrides?: Override[] } = JSON.parse(stripComments(text))
  return config.overrides ?? []
}

function exceptions(overrides: Override[]): Override[] {
  return overrides.filter((override) => {
    const turnsOff = Object.values(override.rules ?? {}).some((value) => value === 'off' || (Array.isArray(value) && value[0] === 'off'))
    const allowed = ALLOWED_OFF.some((files) => JSON.stringify(files) === JSON.stringify(override.files))
    return turnsOff && !allowed
  })
}

describe('oxlint exception list', () => {
  it('has no exception for any file', () => {
    const found = exceptions(readOverrides(readFileSync(join(root, '.oxlintrc.json'), 'utf8')))
    assert.deepEqual(found, [], `Remove the exception. Fix the file instead: ${found.map((o) => o.files.join(', ')).join('; ')}`)
  })

  it('has no override for apps/web outside the env allow-list', () => {
    const web = readOverrides(readFileSync(join(root, '.oxlintrc.json'), 'utf8')).filter(
      (o) => o.files.some((f) => f.includes('apps/web')) && JSON.stringify(o.files) !== JSON.stringify(ENV_FILES),
    )
    assert.deepEqual(web, [])
  })

  it('catches a new exception', () => {
    const added = `{ "overrides": [ { "files": ["apps/web/src/a.ts"], "rules": { "complexity": "off" } } ] }`
    assert.equal(exceptions(readOverrides(added)).length, 1)
  })

  it('catches an exception that uses the array form', () => {
    const added = `{ "overrides": [ { "files": ["apps/web/src/a.ts"], "rules": { "max-params": ["off"] } } ] }`
    assert.equal(exceptions(readOverrides(added)).length, 1)
  })

  it('allows an override that keeps a rule on', () => {
    const kept = `{ "overrides": [ { "files": ["apps/web/src/a.ts"], "rules": { "max-params": ["error", { "max": 6 }] } } ] }`
    assert.equal(exceptions(readOverrides(kept)).length, 0)
  })
})
