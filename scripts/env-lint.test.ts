import assert from 'node:assert/strict'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, it } from 'node:test'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const scratchDir = join(root, 'apps/web/src/envGuardScratch')
const RULE = 'genlabs-env(no-direct-env)'

const READS: Record<string, string> = {
  dot: 'export const port = process.env.PORT\n',
  bracket: "export const port = process.env['PORT']\n",
  spread: 'export const copy = { ...process.env }\n',
  meta: 'export const url = import.meta.env.VITE_CONVEX_URL\n',
  metaBracket: "export const url = import.meta.env['VITE_CONVEX_URL']\n",
}

function lint(args: string[]) {
  const run = spawnSync(join(root, 'node_modules/.bin/oxlint'), ['--type-aware', '--deny-warnings', '-f', 'json', ...args], {
    cwd: root,
    encoding: 'utf8',
  })
  const report: { diagnostics: Array<{ code: string; filename: string }> } = JSON.parse(run.stdout)
  return { status: run.status, diagnostics: report.diagnostics }
}

function lintScratch(files: Record<string, string>) {
  rmSync(scratchDir, { recursive: true, force: true })
  mkdirSync(scratchDir, { recursive: true })
  try {
    for (const [name, source] of Object.entries(files)) writeFileSync(join(scratchDir, `${name}.ts`), source)
    return lint([scratchDir])
  } finally {
    rmSync(scratchDir, { recursive: true, force: true })
  }
}

describe('env lint ban', () => {
  it('fails on every direct read', () => {
    const run = lintScratch(READS)
    assert.notEqual(run.status, 0)
    const hits = run.diagnostics.filter((d) => d.code === RULE)
    assert.equal(hits.length, Object.keys(READS).length)
  })

  it('allows code that does not read the environment', () => {
    const run = lintScratch({
      clean: "export const name = 'env'\nexport const process = { envName: 1 }\nexport const x = process.envName\n",
    })
    assert.equal(run.status, 0)
    assert.deepEqual(run.diagnostics, [])
  })

  it('allows the env modules and the tool config files', () => {
    const modules = [
      'apps/web/src/server/env.ts',
      'apps/social-media/src/lib/env.ts',
      'apps/social-media/convex/env.ts',
      'apps/social-media/scripts/env.ts',
      '.claude/skills/verify/scripts/env.mjs',
      'apps/social-media/vite.config.ts',
      'apps/social-media/convex/convex.config.ts',
    ]
    const run = lint(modules)
    assert.deepEqual(
      run.diagnostics.filter((d) => d.code === RULE),
      [],
    )
    assert.equal(run.status, 0)
  })
})
