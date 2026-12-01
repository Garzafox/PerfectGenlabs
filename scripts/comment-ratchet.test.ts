import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { countComments, growth, lowered, readBaseline, scan } from './comment-ratchet.ts'

describe('countComments', () => {
  it('counts line, block and JSX comments', () => {
    assert.equal(countComments('a.tsx', '// one\n/* two */\nconst a = <p>{/* three */}</p>'), 3)
  })

  it('does not count comment markers inside strings, templates, regexes or JSX text', () => {
    const source = "const url = 'https://example.org'\nconst t = `// not a comment`\nconst r = /\\/\\//\nconst p = <p>see // this</p>"
    assert.equal(countComments('a.tsx', source), 0)
  })

  it('allows tool directives', () => {
    assert.equal(
      countComments(
        'a.ts',
        '// biome-ignore lint/suspicious/noExplicitAny: reason\nlet a: any\n// @ts-expect-error reason\nlet b: number = ""',
      ),
      0,
    )
    assert.equal(countComments('a.ts', '/** @license MIT */\n/// <reference types="vite/client" />\nconst a = 1'), 0)
  })

  it('allows JSDoc on an export and counts JSDoc on other code', () => {
    assert.equal(countComments('a.ts', '/** Public API. */\nexport const a = 1'), 0)
    assert.equal(countComments('a.ts', '/** Private note. */\nconst a = 1'), 1)
    assert.equal(countComments('a.ts', '// Public API.\nexport const a = 1'), 1)
  })

  it('allows oxlint directives', () => {
    assert.equal(countComments('a.ts', '// oxlint-disable-next-line complexity\nexport const a = 1'), 0)
  })

  it('allows the "use client" directive, which is not a comment', () => {
    assert.equal(countComments('a.tsx', "'use client'\nexport const a = 1"), 0)
  })

  it('allows JSDoc type tags in .mjs files only', () => {
    assert.equal(countComments('a.mjs', '/** @param {string} name */\nexport const f = (name) => name'), 0)
    assert.equal(countComments('a.ts', '/** @param name the name */\nconst f = (name: string) => name'), 1)
  })
})

describe('growth and lowered', () => {
  it('reports a file whose count passes the baseline, and a file that is not in it', () => {
    assert.deepEqual(growth({ 'a.ts': 3, 'b.ts': 1, 'c.ts': 2 }, { 'a.ts': 3, 'b.ts': 1, 'c.ts': 1 }), [
      { file: 'c.ts', count: 2, allowed: 1 },
    ])
    assert.deepEqual(growth({ 'new.ts': 1 }, {}), [{ file: 'new.ts', count: 1, allowed: 0 }])
  })

  it('lowers the baseline and never raises it', () => {
    assert.deepEqual(lowered({ 'a.ts': 1, 'b.ts': 9 }, { 'a.ts': 3, 'b.ts': 2, 'gone.ts': 4 }), { 'a.ts': 1, 'b.ts': 2 })
  })
})

describe('a new comment', () => {
  it('fails the ratchet, and an allowed directive passes it', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ratchet-'))
    const bad = join(dir, 'bad.ts')
    const good = join(dir, 'good.ts')
    writeFileSync(bad, '// explain the code\nexport const a = 1\n')
    writeFileSync(good, '// @ts-expect-error the type is wrong on purpose\nexport const a: number = ""\n')
    assert.equal(growth(scan([bad]), {}).length, 1)
    assert.equal(growth(scan([good]), {}).length, 0)
  })
})

describe('the repository', () => {
  it('has no more comments in a file than the baseline allows. Delete the comment, or run node scripts/comment-ratchet.ts --update after you delete comments', () => {
    assert.deepEqual(growth(scan(), readBaseline()), [])
  })
})
