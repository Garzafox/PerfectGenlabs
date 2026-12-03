import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

import { countLines, evidencePaths, idProblems, parseRows, rowProblems } from './asvs-map.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const map = readFileSync(join(root, 'docs/asvs.md'), 'utf8')
const rows = parseRows(map)
const LEVEL_1 = 'Level 1'
const LEVEL_2 = 'Level 2: OAuth and social network tokens'

const ASVS_5_0_0_LEVEL_1 = [
  'V1.2.1',
  'V1.2.2',
  'V1.2.3',
  'V1.2.4',
  'V1.2.5',
  'V1.3.1',
  'V1.3.2',
  'V1.5.1',
  'V2.1.1',
  'V2.2.1',
  'V2.2.2',
  'V2.3.1',
  'V3.2.1',
  'V3.2.2',
  'V3.3.1',
  'V3.4.1',
  'V3.4.2',
  'V3.5.1',
  'V3.5.2',
  'V3.5.3',
  'V4.1.1',
  'V4.4.1',
  'V5.2.1',
  'V5.2.2',
  'V5.3.1',
  'V5.3.2',
  'V6.1.1',
  'V6.2.1',
  'V6.2.2',
  'V6.2.3',
  'V6.2.4',
  'V6.2.5',
  'V6.2.6',
  'V6.2.7',
  'V6.2.8',
  'V6.3.1',
  'V6.3.2',
  'V6.4.1',
  'V6.4.2',
  'V7.2.1',
  'V7.2.2',
  'V7.2.3',
  'V7.2.4',
  'V7.4.1',
  'V7.4.2',
  'V8.1.1',
  'V8.2.1',
  'V8.2.2',
  'V8.3.1',
  'V9.1.1',
  'V9.1.2',
  'V9.1.3',
  'V9.2.1',
  'V10.4.1',
  'V10.4.2',
  'V10.4.3',
  'V10.4.4',
  'V10.4.5',
  'V11.3.1',
  'V11.3.2',
  'V11.4.1',
  'V12.1.1',
  'V12.2.1',
  'V12.2.2',
  'V13.4.1',
  'V14.2.1',
  'V14.3.1',
  'V15.1.1',
  'V15.2.1',
  'V15.3.1',
] as const

const row = (cells: string) => `## ${LEVEL_1}\n| ${cells} |\n`

describe('docs/asvs.md', () => {
  it('has one row for each ASVS 5.0.0 level 1 requirement', () => {
    const level1 = rows.filter((r) => r.section === LEVEL_1)
    assert.deepEqual(idProblems(level1, ASVS_5_0_0_LEVEL_1), [])
    assert.equal(level1.length, ASVS_5_0_0_LEVEL_1.length)
  })

  it('has the level 2 section for OAuth and social network tokens', () => {
    assert.ok(rows.some((r) => r.section === LEVEL_2))
  })

  it('gives each row a control, or a reason for "not applicable"', () => {
    assert.deepEqual(rows.flatMap(rowProblems), [])
  })

  it('names evidence paths that exist', () => {
    const missing = rows.flatMap((r) =>
      evidencePaths(r)
        .filter((path) => !existsSync(join(root, path)))
        .map((path) => `${r.id}: ${path}`),
    )
    assert.deepEqual(missing, [])
  })

  it('states that it is a checklist, not a certification and not legal advice', () => {
    assert.match(map, /not a certification/)
    assert.match(map, /not legal advice/)
  })
})

describe('the counts', () => {
  it('derives the counts from the rows, not from the doc', () => {
    assert.doesNotMatch(map, /^\| `(met|gap|not applicable)` +\|/m)
    assert.match(map, /pnpm asvs:counts/)
  })

  it('counts the rows of each status in each section', () => {
    const lines = countLines(
      parseRows(`${row('V0.0.1 | Canary. | A control. | `docs/asvs.md` | met |  ')}${row('V0.0.2 | Canary. | None | None | gap | #1 ')}`),
    )
    assert.deepEqual(lines, ['Level 1: 2 rows', '  met: 1', '  gap: 1', '  not applicable: 0'])
  })
})

describe('the canary rows', () => {
  it('fails a row with no control and no "not applicable" reason', () => {
    const [canary] = parseRows(row('V0.0.1 | Canary. | None | `docs/asvs.md` | met |  '))
    assert.ok(canary)
    assert.deepEqual(rowProblems(canary), ['Level 1 V0.0.1: the row has no control and no "not applicable" reason.'])
  })

  it('fails a "not applicable" row with no reason', () => {
    const [canary] = parseRows(row('V0.0.2 | Canary. | None | None | not applicable |  '))
    assert.ok(canary)
    assert.deepEqual(rowProblems(canary), ['Level 1 V0.0.2: a "not applicable" row needs a reason in the last column.'])
  })

  it('fails a "gap" row with no follow-up issue', () => {
    const [canary] = parseRows(row('V0.0.3 | Canary. | Planned: a fix. | None | gap | later'))
    assert.ok(canary)
    assert.deepEqual(rowProblems(canary), ['Level 1 V0.0.3: a "gap" row needs a follow-up issue (#n) in the last column.'])
  })

  it('fails a "met" row with no evidence', () => {
    const [canary] = parseRows(row('V0.0.4 | Canary. | A control. | None | met |  '))
    assert.ok(canary)
    assert.deepEqual(rowProblems(canary), ['Level 1 V0.0.4: a "met" row needs a test or file in Evidence.'])
  })

  it('fails an unknown status', () => {
    const [canary] = parseRows(row('V0.0.5 | Canary. | A control. | `docs/asvs.md` | done |  '))
    assert.ok(canary)
    assert.match(rowProblems(canary)[0] ?? '', /is not one of met, gap, not applicable/)
  })

  it('passes a "not applicable" row with a reason and no control', () => {
    const [canary] = parseRows(row('V0.0.6 | Canary. | None | None | not applicable | No app does this.'))
    assert.ok(canary)
    assert.deepEqual(rowProblems(canary), [])
  })

  it('reports a missing, an extra and a duplicate id', () => {
    const parsed = parseRows(
      `## ${LEVEL_1}\n| V1.2.1 | a | b | c | met | |\n| V1.2.1 | a | b | c | met | |\n| V9.9.9 | a | b | c | met | |\n`,
    )
    assert.deepEqual(idProblems(parsed, ['V1.2.1', 'V1.2.2']), [
      'V1.2.2: no row for this ASVS 5.0.0 level 1 requirement.',
      'V1.2.1: 2 rows have this id.',
      'V9.9.9: this id is not an ASVS 5.0.0 level 1 requirement.',
    ])
  })
})
