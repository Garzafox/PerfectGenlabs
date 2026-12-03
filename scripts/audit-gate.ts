import { spawnSync } from 'node:child_process'
import { readFileSync, realpathSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const FRAME_DAYS = { critical: 7, high: 30 } as const

type Blocked = keyof typeof FRAME_DAYS

export type Advisory = { id: string; severity: string; module: string; title: string }

export type Exception = { id: string; added: string; expires: string; reason: string }

export type Verdict = { blocking: string[]; excepted: string[]; stale: string[] }

const DAY_MS = 86_400_000

const isBlocked = (severity: string): severity is Blocked => severity === 'critical' || severity === 'high'

const isDate = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))

const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY_MS

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

function exceptionProblem(item: Record<string, unknown>): string | null {
  const { id, added, expires } = item
  if (typeof id !== 'string' || !/^GHSA-[\w-]+$/.test(id)) return '"id" must be a GHSA id.'
  if (!isDate(added) || !isDate(expires)) return '"added" and "expires" must be dates (YYYY-MM-DD).'
  if (text(item.reason) === '') return '"reason" is empty.'
  if (daysBetween(added, expires) < 0) return '"expires" is before "added".'
  return null
}

export function parseExceptions(json: unknown): { exceptions: Exception[]; problems: string[] } {
  const exceptions: Exception[] = []
  const problems: string[] = []
  if (!Array.isArray(json)) return { exceptions, problems: ['The exceptions file must be a JSON array.'] }
  for (const item of json) {
    const problem = isRecord(item) ? exceptionProblem(item) : 'Each entry must be an object.'
    if (problem || !isRecord(item)) problems.push(`${text(isRecord(item) ? item.id : '') || '(no id)'}: ${problem}`)
    else exceptions.push({ id: text(item.id), added: text(item.added), expires: text(item.expires), reason: text(item.reason) })
  }
  return { exceptions, problems }
}

export function gate(advisories: Advisory[], exceptions: Exception[], today: string): Verdict {
  const verdict: Verdict = { blocking: [], excepted: [], stale: [] }
  const seen = new Set<string>()
  for (const advisory of advisories) {
    if (!isBlocked(advisory.severity)) continue
    seen.add(advisory.id)
    const label = `${advisory.id} (${advisory.severity}) in ${advisory.module}: ${advisory.title}`
    const exception = exceptions.find((item) => item.id === advisory.id)
    const frame = FRAME_DAYS[advisory.severity]
    if (!exception) verdict.blocking.push(`${label}. No exception.`)
    else if (exception.expires < today) verdict.blocking.push(`${label}. The exception expired on ${exception.expires}.`)
    else if (daysBetween(exception.added, exception.expires) > frame)
      verdict.blocking.push(`${label}. The exception runs for more than ${frame} days.`)
    else verdict.excepted.push(`${label}. Excepted until ${exception.expires}.`)
  }
  for (const exception of exceptions) if (!seen.has(exception.id)) verdict.stale.push(exception.id)
  return { ...verdict }
}

export function parseAudit(output: string): Advisory[] {
  const json: unknown = JSON.parse(output)
  if (!isRecord(json) || !isRecord(json.advisories)) throw new Error('The audit output has no "advisories" field.')
  return Object.values(json.advisories)
    .filter(isRecord)
    .map((item) => ({
      id: String(item.github_advisory_id ?? item.id),
      severity: String(item.severity),
      module: String(item.module_name),
      title: String(item.title),
    }))
}

export function run(auditOutput: string, exceptionsJson: unknown, today: string): { code: number; lines: string[] } {
  const { exceptions, problems } = parseExceptions(exceptionsJson)
  const verdict = gate(parseAudit(auditOutput), exceptions, today)
  const lines = [
    ...problems.map((line) => `Exceptions file: ${line}`),
    ...verdict.blocking.map((line) => `BLOCKED: ${line}`),
    ...verdict.excepted.map((line) => `Excepted: ${line}`),
    ...verdict.stale.map((id) => `Note: the exception ${id} matches no finding. Remove it.`),
  ]
  const code = problems.length > 0 || verdict.blocking.length > 0 ? 1 : 0
  if (code === 0) lines.push('No high or critical advisory is outside an exception.')
  return { code, lines }
}

function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..')
  const audit = spawnSync('pnpm', ['audit', '--json'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const exceptions: unknown = JSON.parse(readFileSync(join(root, 'docs/dependency-exceptions.json'), 'utf8'))
  try {
    const { code, lines } = run(audit.stdout, exceptions, new Date().toISOString().slice(0, 10))
    for (const line of lines) console.log(line)
    process.exitCode = code
  } catch (error) {
    console.error(`The audit gate could not read the audit result: ${error instanceof Error ? error.message : String(error)}`)
    console.error(audit.stderr)
    process.exitCode = 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) main()
