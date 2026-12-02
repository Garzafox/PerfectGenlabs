import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, it } from 'node:test'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const scratchDir = join(root, 'apps/web/src/lintGuardScratch')

const CAST_EXCEPTION_LIMIT = 4

const VIOLATIONS: Record<string, string> = {
  'typescript(no-floating-promises)': 'async function task() {}\nexport function run() {\n  task()\n}\n',
  'typescript(no-misused-promises)': 'export const handler: () => void = async () => {}\n',
  'typescript(await-thenable)': 'export async function wait() {\n  await 1\n}\n',
  'typescript(switch-exhaustiveness-check)':
    "type Kind = 'a' | 'b'\nexport function name(kind: Kind) {\n  switch (kind) {\n    case 'a':\n      return 1\n  }\n  return 0\n}\n",
  'typescript(only-throw-error)': "export function fail() {\n  throw 'text'\n}\n",
  'typescript(consistent-type-imports)': "import { ProductoId } from '#/data/productos'\nexport const id = (value: ProductoId) => value\n",
  'typescript(no-explicit-any)': 'export const anything: any = 1\n',
  'typescript(consistent-type-assertions)': "export const size = ('text' as string).length\n",
  'typescript(no-non-null-assertion)': 'export const size = (text: string | undefined) => text!.length\n',
}

function lintScratch(files: Record<string, string>) {
  rmSync(scratchDir, { recursive: true, force: true })
  mkdirSync(scratchDir, { recursive: true })
  try {
    for (const [name, source] of Object.entries(files)) writeFileSync(join(scratchDir, `${name}.ts`), source)
    const run = spawnSync(join(root, 'node_modules/.bin/oxlint'), ['--type-aware', '--deny-warnings', '-f', 'json', scratchDir], {
      cwd: root,
      encoding: 'utf8',
    })
    const report: { diagnostics: Array<{ code: string; severity: string }> } = JSON.parse(run.stdout)
    return { status: run.status, diagnostics: report.diagnostics }
  } finally {
    rmSync(scratchDir, { recursive: true, force: true })
  }
}

describe('strict lint', () => {
  it('fails on every banned pattern', () => {
    const run = lintScratch(Object.fromEntries(Object.values(VIOLATIONS).map((source, i) => [`case${i}`, source])))
    assert.notEqual(run.status, 0)
    for (const rule of Object.keys(VIOLATIONS)) {
      const hit = run.diagnostics.find((d) => d.code === rule)
      assert.ok(hit, `${rule} did not fire`)
      assert.equal(hit.severity, 'error', `${rule} is not an error`)
    }
  })

  it('allows as const and satisfies', () => {
    const run = lintScratch({ clean: "export const kind = 'a' as const\nexport const size = { width: 1 } satisfies { width: number }\n" })
    assert.equal(run.status, 0)
    assert.deepEqual(run.diagnostics, [])
  })

  it('keeps the cast exception list from growing', () => {
    const text = readFileSync(join(root, '.oxlintrc.json'), 'utf8')
    const config: { overrides: Array<{ files: string[]; rules: Record<string, unknown> }> } = JSON.parse(
      text.replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[\]}])/g, '$1'),
    )
    const files = config.overrides
      .filter((override) => override.rules['typescript/consistent-type-assertions'] === 'off')
      .flatMap((override) => override.files)
    assert.ok(files.length <= CAST_EXCEPTION_LIMIT, `${files.length} cast exceptions, the limit is ${CAST_EXCEPTION_LIMIT}`)
    for (const file of files) assert.ok(existsSync(join(root, file)), `${file} does not exist`)
  })

  it('passes a file without banned patterns', () => {
    const run = lintScratch({ clean: 'export const double = (value: number) => value * 2\n' })
    assert.equal(run.status, 0)
    assert.deepEqual(run.diagnostics, [])
  })

  it('keeps the strict TypeScript flags in tsconfig.base.json', () => {
    const text = readFileSync(join(root, 'tsconfig.base.json'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const { compilerOptions }: { compilerOptions: Record<string, unknown> } = JSON.parse(text)
    for (const flag of ['strict', 'noUncheckedIndexedAccess', 'noImplicitReturns', 'noImplicitOverride', 'exactOptionalPropertyTypes']) {
      assert.equal(compilerOptions[flag], true, `${flag} is not true`)
    }
  })

  it('runs the lint script with deny-warnings', () => {
    const { scripts }: { scripts: Record<string, string> } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
    assert.match(scripts.lint ?? '', /--deny-warnings/)
  })
})
