import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export const MARKER = '<!-- ai-review -->'
export const SEVERITIES = ['critical', 'high', 'medium', 'low'] as const
export type Severity = (typeof SEVERITIES)[number]
export const SERIOUS: readonly Severity[] = ['critical', 'high']

export type Finding = {
  severity: Severity
  category: string
  file: string
  line?: number
  title: string
  detail: string
}

export type Review = { summary: string; findings: Finding[] }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isSeverity(value: unknown): value is Severity {
  return SEVERITIES.some((severity) => severity === value)
}

function isFinding(value: unknown): value is Finding {
  if (!isRecord(value)) return false
  const { severity, title, detail, file } = value
  return isSeverity(severity) && typeof title === 'string' && typeof detail === 'string' && typeof file === 'string'
}

export function parseReview(raw: string | undefined): Review | undefined {
  if (!raw) return undefined
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return undefined
  }
  if (!isRecord(data)) return undefined
  const { summary, findings } = data
  if (typeof summary !== 'string' || !Array.isArray(findings)) return undefined
  return findings.every(isFinding) ? { summary, findings } : undefined
}

export const seriousFindings = (review: Review): Finding[] => review.findings.filter((f) => SERIOUS.includes(f.severity))

const STORED = /<!-- ai-review-data:([0-9a-f]{40}):([A-Za-z0-9+/=]+) -->/

export function encodeStored(review: Review, headSha: string): string {
  return `<!-- ai-review-data:${headSha}:${Buffer.from(JSON.stringify(review)).toString('base64')} -->`
}

export function readStored(body: string, headSha: string): string | undefined {
  const match = STORED.exec(body)
  if (!match || match[1] !== headSha || !body.startsWith(MARKER)) return undefined
  const raw = Buffer.from(match[2] ?? '', 'base64').toString('utf8')
  return parseReview(raw) ? raw : undefined
}

function plain(text: string): string {
  return text.replace(/[<>]/g, (c) => (c === '<' ? '&lt;' : '&gt;')).replace(/@/g, '@​')
}

export function renderComment(review: Review | undefined, notes: readonly string[] = [], stored = ''): string {
  if (!review) {
    return `${MARKER}\n## AI review\n\nThe review gave no usable result, so the check fails. Run the job again.\n`
  }
  const serious = seriousFindings(review)
  const verdict = serious.length > 0 ? `${serious.length} serious finding(s): the check fails.` : 'No serious finding: the check passes.'
  const rows = [...review.findings]
    .sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity))
    .map((f) => {
      const where = f.file ? `\`${f.file.replace(/`/g, '')}${f.line ? `:${f.line}` : ''}\`` : ''
      return `- **${f.severity}** (${plain(f.category ?? '')}) ${where} ${plain(f.title)}\n  ${plain(f.detail)}`
    })
  const noteLines = notes.flatMap((note) => [`Note: ${plain(note)}`, ''])
  return [MARKER, '## AI review', '', verdict, '', plain(review.summary), '', ...noteLines, ...rows, ...(stored ? [stored] : []), ''].join(
    '\n',
  )
}

export function applyOwnerMerge(review: Review): { review: Review; notes: string[] } {
  const isOwnerPath = (f: Finding) => f.category === 'owner-path' && f.severity === 'high'
  const files = [...new Set(review.findings.filter(isOwnerPath).map((f) => f.file.replace(/`/g, '')))]
  return {
    review: { ...review, findings: review.findings.filter((f) => !isOwnerPath(f)) },
    notes: files.map((file) => `Owner merges: \`${file}\``),
  }
}

function isSha(value: string): boolean {
  return /^[0-9a-f]{40}$/.test(value)
}

function printStored(): void {
  const [, , , file, headSha] = process.argv
  if (!file || !headSha) throw new Error('usage: node report.ts stored <comment file> <head sha>')
  const stored = readStored(readFileSync(file, 'utf8'), headSha)
  if (stored) process.stdout.write(stored)
}

function readReviewFile(path: string | undefined): string | undefined {
  try {
    return path ? readFileSync(path, 'utf8') : undefined
  } catch {
    return undefined
  }
}

function fail(message: string): never {
  console.error(`::error title=AI review::${message}`)
  process.exit(1)
}

function storedFor(review: Review | undefined, headSha: string): string {
  return review && isSha(headSha) ? encodeStored(review, headSha) : ''
}

function report(args: string[]): void {
  const [file = '', reviewFile, headSha = '', ownerMerge] = args
  const parsed = parseReview(readReviewFile(reviewFile))
  const applied = parsed && ownerMerge === 'true' ? applyOwnerMerge(parsed) : undefined
  const review = applied ? applied.review : parsed
  writeFileSync(file, renderComment(review, applied?.notes ?? [], storedFor(parsed, headSha)))
  if (!review) fail('The review gave no usable result.')
  const serious = seriousFindings(review)
  if (serious.length > 0) fail(`${serious.length} serious finding(s). Read the comment on the pull request.`)
}

function main(): void {
  if (process.argv[2] === 'stored') printStored()
  else report(process.argv.slice(2))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
