import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  applyOwnerMerge,
  encodeStored,
  MARKER,
  parseReview,
  readStored,
  renderComment,
  seriousFindings,
} from '../.github/actions/ai-review-report/report.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const script = join(root, '.github/actions/ai-review-report/report.ts')
const workflow = readFileSync(join(root, '.github/workflows/ai-review.yml'), 'utf8')

const finding = (severity: string, extra = {}) => ({ severity, category: 'bug', file: 'a.ts', line: 3, title: 'T', detail: 'D', ...extra })
const json = (findings: unknown[]) => JSON.stringify({ summary: 'S', findings })
const SHA = 'a'.repeat(40)

function review(findings: unknown[]) {
  const parsed = parseReview(json(findings))
  assert.ok(parsed)
  return parsed
}

function run(raw: string | undefined, ownerMerge = false) {
  const dir = mkdtempSync(join(tmpdir(), 'ai-review-'))
  const file = join(dir, 'comment.md')
  const input = join(dir, 'review.json')
  if (raw !== undefined) writeFileSync(input, raw)
  const result = spawnSync('node', [script, file, input, SHA, String(ownerMerge)], { encoding: 'utf8' })
  return { status: result.status, comment: readFileSync(file, 'utf8') }
}

describe('the AI review report', () => {
  it('reads a valid review and refuses a missing or malformed one', () => {
    assert.equal(parseReview(json([finding('low')]))?.findings.length, 1)
    assert.equal(parseReview(undefined), undefined)
    assert.equal(parseReview(''), undefined)
    assert.equal(parseReview('not json'), undefined)
    assert.equal(parseReview('{"summary":"S"}'), undefined)
    assert.equal(parseReview(json([finding('urgent')])), undefined)
  })

  it('counts critical and high findings as serious, and no other', () => {
    const serious = seriousFindings(review([finding('critical'), finding('high'), finding('medium'), finding('low')]))
    assert.deepEqual(
      serious.map((f) => f.severity),
      ['critical', 'high'],
    )
  })

  it('shows the worst finding first and marks the comment', () => {
    const text = renderComment(review([finding('low', { title: 'minor' }), finding('high', { title: 'major' })]))
    assert.ok(text.startsWith(MARKER))
    assert.ok(text.indexOf('major') < text.indexOf('minor'))
    assert.match(text, /1 serious finding\(s\): the check fails\./)
  })

  it('does not pass model text through as HTML or as a mention', () => {
    const text = renderComment(review([finding('low', { title: '<img src=x> @owner' })]))
    assert.ok(!text.includes('<img'))
    assert.ok(!text.includes('@owner'))
  })

  it('says that no result fails the check', () => {
    assert.match(renderComment(undefined), /no usable result/)
  })

  it('stores the review for one commit only', () => {
    const body = renderComment(review([finding('low')]), [], encodeStored(review([finding('low')]), SHA))
    assert.ok(readStored(body, SHA))
    assert.equal(readStored(body, 'b'.repeat(40)), undefined)
  })
})

describe('the AI review report, as the workflow runs it', () => {
  it('passes with no serious finding', () => {
    assert.equal(run(json([finding('medium')])).status, 0)
    assert.equal(run(json([])).status, 0)
  })

  it('fails on a serious finding, on no output and on a broken output', () => {
    assert.equal(run(json([finding('critical')])).status, 1)
    assert.equal(run(json([finding('high')])).status, 1)
    assert.equal(run(undefined).status, 1)
    assert.equal(run('{').status, 1)
  })
})

describe('the owner-merge label', () => {
  const ownerPath = finding('high', { category: 'owner-path', file: '.github/workflows/ci.yml' })

  it('turns a serious owner-path finding into a note', () => {
    const applied = applyOwnerMerge(review([ownerPath, finding('low')]))
    assert.equal(seriousFindings(applied.review).length, 0)
    assert.deepEqual(applied.notes, ['Owner merges: `.github/workflows/ci.yml`'])
  })

  it('keeps a critical owner-path finding', () => {
    const applied = applyOwnerMerge(review([finding('critical', { category: 'owner-path' })]))
    assert.equal(seriousFindings(applied.review).length, 1)
  })

  it('refuses a finding with no file', () => {
    assert.equal(
      parseReview(JSON.stringify({ summary: 'S', findings: [{ severity: 'high', category: 'bug', title: 'T', detail: 'D' }] })),
      undefined,
    )
  })

  it('keeps a serious finding of another category', () => {
    const applied = applyOwnerMerge(review([ownerPath, finding('high')]))
    assert.equal(seriousFindings(applied.review).length, 1)
  })

  it('the owner-path finding fails the check without the label and passes with it', () => {
    assert.equal(run(json([ownerPath])).status, 1)
    const labeled = run(json([ownerPath]), true)
    assert.equal(labeled.status, 0)
    assert.match(labeled.comment, /Owner merges: `\.github\/workflows\/ci\.yml`/)
  })

  it('the label does not hide a bug', () => {
    assert.equal(run(json([ownerPath, finding('critical')]), true).status, 1)
  })
})

describe('the AI review workflow', () => {
  it('runs again when a label changes', () => {
    assert.match(workflow, /types: \[[^\]]*\blabeled\b[^\]]*\bunlabeled\b/)
  })

  it('reads the owner-merge label', () => {
    assert.match(workflow, /name == "owner-merge"/)
  })

  it('counts the owner-merge label only when a repository admin set it', () => {
    assert.match(workflow, /\.event == "labeled" and \.label\.name == "owner-merge"/)
    assert.match(workflow, /\[ "\$permission" = "admin" \]/)
  })

  it('the review job cannot write to the repository', () => {
    assert.match(workflow, /--disallowedTools "Edit,Write,NotebookEdit,WebFetch,WebSearch"/)
    assert.match(workflow, /contents: read/)
    assert.ok(!/contents: write/.test(workflow))
  })

  it('fails with a message that names the missing secret', () => {
    assert.match(
      workflow,
      /::error title=AI review: secret missing::The repository secret CLAUDE_CODE_OAUTH_TOKEN or ANTHROPIC_API_KEY is missing/,
    )
  })

  it('accepts either secret', () => {
    assert.match(workflow, /secrets\.CLAUDE_CODE_OAUTH_TOKEN != '' \|\| secrets\.ANTHROPIC_API_KEY != ''/)
    assert.match(workflow, /claude_code_oauth_token: \$\{\{ secrets\.CLAUDE_CODE_OAUTH_TOKEN \}\}/)
  })

  it('uses the secret only through the secrets context and never prints it', () => {
    assert.ok(!/echo[^\n]*\$\{\{\s*secrets\./.test(workflow))
    assert.ok(!/ANTHROPIC_API_KEY:\s*\$\{\{/.test(workflow.replace(/anthropic_api_key/g, '')))
  })
})
