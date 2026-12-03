import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { FRAME_DAYS, gate, parseAudit, parseExceptions, run } from './audit-gate.ts'
import type { Advisory, Exception } from './audit-gate.ts'

const TODAY = '2026-12-03'
const high: Advisory = { id: 'GHSA-aaaa-bbbb-cccc', severity: 'high', module: 'left-pad', title: 'Bad' }
const critical: Advisory = { ...high, id: 'GHSA-dddd-eeee-ffff', severity: 'critical' }
const moderate: Advisory = { ...high, id: 'GHSA-gggg-hhhh-iiii', severity: 'moderate' }
const exception = (over: Partial<Exception> = {}): Exception => ({
  id: high.id,
  added: '2026-12-01',
  expires: '2026-12-20',
  reason: 'No patch yet. The code path is unused.',
  ...over,
})

describe('gate', () => {
  it('passes with no advisory', () => {
    assert.deepEqual(gate([], [], TODAY), { blocking: [], excepted: [], stale: [] })
  })

  it('ignores moderate and low advisories', () => {
    assert.equal(gate([moderate], [], TODAY).blocking.length, 0)
  })

  it('blocks a high advisory without an exception', () => {
    assert.equal(gate([high], [], TODAY).blocking.length, 1)
  })

  it('blocks a critical advisory without an exception', () => {
    assert.equal(gate([critical], [], TODAY).blocking.length, 1)
  })

  it('passes an advisory with a valid exception', () => {
    const verdict = gate([high], [exception()], TODAY)
    assert.equal(verdict.blocking.length, 0)
    assert.equal(verdict.excepted.length, 1)
  })

  it('passes on the day the exception expires', () => {
    assert.equal(gate([high], [exception({ expires: TODAY })], TODAY).blocking.length, 0)
  })

  it('blocks an advisory whose exception expired', () => {
    const verdict = gate([high], [exception({ expires: '2026-12-02' })], TODAY)
    assert.match(verdict.blocking[0] ?? '', /expired on 2026-12-02/)
  })

  it('blocks an exception longer than the time frame for its severity', () => {
    const long = exception({ id: critical.id, added: '2026-12-01', expires: '2026-12-20' })
    assert.match(gate([critical], [long], TODAY).blocking[0] ?? '', /more than 7 days/)
    const ok = exception({ added: '2026-11-03', expires: '2026-12-03' })
    assert.equal(gate([high], [ok], TODAY).blocking.length, 0)
    assert.equal(FRAME_DAYS.high, 30)
  })

  it('lists an exception that matches no finding', () => {
    assert.deepEqual(gate([], [exception()], TODAY).stale, [high.id])
  })
})

describe('parseExceptions', () => {
  it('accepts an empty list', () => {
    assert.deepEqual(parseExceptions([]), { exceptions: [], problems: [] })
  })

  it('rejects a value that is not an array', () => {
    assert.equal(parseExceptions({}).problems.length, 1)
  })

  it('rejects a bad id, a bad date, an empty reason and a reversed range', () => {
    const bad = [
      { ...exception(), id: 'CVE-1' },
      { ...exception(), expires: 'soon' },
      { ...exception(), reason: ' ' },
      { ...exception(), added: '2026-12-10', expires: '2026-12-01' },
      null,
    ]
    assert.equal(parseExceptions(bad).problems.length, 5)
  })
})

describe('parseAudit', () => {
  it('reads advisories from the pnpm audit JSON', () => {
    const out = JSON.stringify({
      advisories: { 1: { id: 1, github_advisory_id: high.id, severity: 'high', module_name: 'left-pad', title: 'Bad' } },
    })
    assert.deepEqual(parseAudit(out), [high])
  })

  it('fails closed when the output is not an audit result', () => {
    assert.throws(() => parseAudit('{"error":{"code":"ENOTFOUND"}}'))
    assert.throws(() => parseAudit('not json'))
  })
})

describe('run', () => {
  const out = JSON.stringify({
    advisories: { 1: { id: 1, github_advisory_id: high.id, severity: 'high', module_name: 'left-pad', title: 'Bad' } },
  })

  it('exits 1 for an unexcepted high advisory', () => {
    assert.equal(run(out, [], TODAY).code, 1)
  })

  it('exits 0 for an excepted advisory', () => {
    assert.equal(run(out, [exception()], TODAY).code, 0)
  })

  it('exits 1 when the exceptions file has a problem', () => {
    assert.equal(run('{"advisories":{}}', [{ id: 'x' }], TODAY).code, 1)
  })
})
