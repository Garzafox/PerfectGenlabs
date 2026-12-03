import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(import.meta.dirname, '../../..')
const read = (path: string) => readFileSync(join(root, path), 'utf8')

const workflowFiles = readdirSync(join(root, '.github/workflows')).filter((name) => name.endsWith('.yml'))
const compositeActions = readdirSync(join(root, '.github/actions')).filter((name) =>
  existsSync(join(root, '.github/actions', name, 'action.yml')),
)
const LOCAL_ACTION = /^\.\/\.github\/actions\/([\w-]+)$/

const usesOf = (source: string) => [...source.matchAll(/^\s*-?\s*uses:\s*(\S+)/gm)].map((m) => m[1] ?? '')

function expectPinned(uses: readonly string[]) {
  for (const ref of uses) {
    const local = LOCAL_ACTION.exec(ref)?.[1]
    if (local) expect(compositeActions).toContain(local)
    else expect(ref).toMatch(/@[0-9a-f]{40}$/)
  }
}
const ci = read('.github/workflows/ci.yml')
const body = ci.slice(ci.search(/^jobs:$/m))

function jobBlock(id: string): string {
  const start = body.search(new RegExp(`^ {2}${id}:\\s*$`, 'm'))
  if (start < 0) throw new Error(`no job ${id} in ci.yml`)
  const rest = body.slice(start + 1)
  const next = rest.search(/^ {2}[\w-]+:\s*$/m)
  return next < 0 ? body.slice(start) : body.slice(start, start + 1 + next)
}

function jobIds(source: string): string[] {
  const jobs = source.slice(source.search(/^jobs:$/m))
  return [...jobs.matchAll(/^ {2}([\w-]+):\s*$/gm)].map((match) => match[1] ?? '')
}

describe('workflow hardening', () => {
  it.each(workflowFiles)('%s pins every action to a full commit SHA', (file) => {
    const uses = usesOf(read(`.github/workflows/${file}`))
    expect(uses.length).toBeGreaterThan(0)
    expectPinned(uses)
  })

  it.each(compositeActions)('the composite action %s pins every action to a full commit SHA', (name) => {
    expectPinned(usesOf(read(`.github/actions/${name}/action.yml`)))
  })

  it.each(workflowFiles)('%s limits the default token and bounds each job', (file) => {
    const source = read(`.github/workflows/${file}`)
    expect(source).toMatch(/^permissions:\n {2}contents: read$/m)
    const jobs = source.slice(source.search(/^jobs:$/m))
    const blocks = jobs.split(/^ {2}[\w-]+:\s*$/m).slice(1)
    expect(blocks.length).toBeGreaterThan(0)
    for (const block of blocks) expect(block).toMatch(/^ {4}timeout-minutes: \d+$/m)
  })

  it('runs ci.yml in the merge queue', () => {
    expect(ci).toMatch(/^ {2}merge_group:$/m)
  })

  it('keeps the security and coverage jobs', () => {
    expect(jobIds(ci)).toEqual(expect.arrayContaining(['coverage', 'audit', 'secret-scan', 'code-scan']))
    expect(jobBlock('coverage')).toContain('pnpm run test:coverage')
    expect(jobBlock('coverage')).toMatch(/app: \[web, social-media\]/)
    expect(jobBlock('secret-scan')).toContain('.gitleaks.toml')
    expect(jobBlock('code-scan')).toMatch(/image: \S+@sha256:[0-9a-f]{64}/)
    expect(jobBlock('audit')).toContain('pnpm audit --audit-level=high')
  })
})

describe('coverage floors', () => {
  it.each(['web', 'social-media'])('apps/%s has a floor and a coverage script', (app) => {
    const config = read(`apps/${app}/vitest.config.ts`)
    expect(config).toMatch(/thresholds: \{ statements: [1-9]\d*, branches: [1-9]\d*, functions: [1-9]\d*, lines: [1-9]\d* \}/)
    expect(JSON.parse(read(`apps/${app}/package.json`)).scripts['test:coverage']).toContain('--coverage')
  })
})

describe('CODEOWNERS', () => {
  const rules = read('.github/CODEOWNERS')
    .split('\n')
    .filter((line) => line.trim() && !line.startsWith('#'))
    .map((line) => line.trim().split(/\s+/))

  it('gives every rule an owner and protects itself', () => {
    expect(rules.every(([, ...owners]) => owners.length > 0)).toBe(true)
    expect(rules.some(([pattern]) => pattern === '/.github/CODEOWNERS')).toBe(true)
  })

  it.each(['/.github/workflows/', '/.sops.yaml', '/apps/social-media/secrets.sops.env', '/apps/social-media/convex/schema.ts'])(
    'covers %s',
    (path) => {
      expect(rules.some(([pattern]) => pattern === path)).toBe(true)
    },
  )

  it('names only paths that exist', () => {
    const planned = new Set(['/.github/actions/'])
    for (const [pattern = ''] of rules) {
      if (!planned.has(pattern)) expect(existsSync(join(root, pattern)), pattern).toBe(true)
    }
  })
})

describe('secrets.sops.env', () => {
  const lines = read('apps/social-media/secrets.sops.env')
    .split('\n')
    .filter((line) => line.trim())

  it('holds only encrypted values and SOPS metadata', () => {
    for (const line of lines) {
      const [key = '', ...rest] = line.split('=')
      const value = rest.join('=')
      if (key.startsWith('sops_')) continue
      expect(value, key).toMatch(/^ENC\[AES256_GCM,[^\]]+\]$/)
    }
  })

  it('has at least one encrypted value', () => {
    expect(lines.some((line) => line.includes('=ENC[AES256_GCM,'))).toBe(true)
  })
})
