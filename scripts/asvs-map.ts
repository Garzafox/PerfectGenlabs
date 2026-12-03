export const STATUSES = ['met', 'gap', 'not applicable'] as const

export type Status = (typeof STATUSES)[number]

export type Row = {
  section: string
  id: string
  requirement: string
  control: string
  evidence: string
  status: string
  note: string
}

const EMPTY = new Set(['', 'none', '-'])

const isEmpty = (cell: string) => EMPTY.has(cell.trim().toLowerCase())

const isStatus = (value: string): value is Status => STATUSES.some((status) => status === value)

function cellsOf(line: string): string[] {
  const inner = line.trim().replace(/^\|/, '').replace(/\|$/, '')
  return inner.split('|').map((cell) => cell.trim())
}

function rowOf(section: string, line: string): Row {
  const [id = '', requirement = '', control = '', evidence = '', status = '', note = ''] = cellsOf(line)
  return { section, id, requirement, control, evidence, status, note }
}

const HEADING = /^##\s+(.+)$/
const REQUIREMENT_ROW = /^\|\s*V\d+\.\d+\.\d+\s*\|/

export function parseRows(markdown: string): Row[] {
  const rows: Row[] = []
  let section = ''
  for (const line of markdown.split('\n')) {
    const heading = HEADING.exec(line)?.[1]
    if (heading) section = heading.trim()
    else if (REQUIREMENT_ROW.test(line)) rows.push(rowOf(section, line))
  }
  return rows
}

export function rowProblems(row: Row): string[] {
  const problems: string[] = []
  const at = `${row.section} ${row.id}`
  if (isEmpty(row.requirement)) problems.push(`${at}: the requirement text is empty.`)
  if (!isStatus(row.status)) {
    problems.push(`${at}: the status "${row.status}" is not one of ${STATUSES.join(', ')}.`)
    return problems
  }
  if (row.status === 'not applicable') {
    if (isEmpty(row.note)) problems.push(`${at}: a "not applicable" row needs a reason in the last column.`)
    return problems
  }
  if (isEmpty(row.control)) problems.push(`${at}: the row has no control and no "not applicable" reason.`)
  if (row.status === 'met' && isEmpty(row.evidence)) problems.push(`${at}: a "met" row needs a test or file in Evidence.`)
  if (row.status === 'gap' && !/#\d+/.test(row.note)) problems.push(`${at}: a "gap" row needs a follow-up issue (#n) in the last column.`)
  return problems
}

export function evidencePaths(row: Row): string[] {
  return [...row.evidence.matchAll(/`([^`\s]+\/[^`\s/]+\.\w+)`/g)].map((match) => match[1] ?? '')
}

export function idProblems(rows: Row[], expected: readonly string[]): string[] {
  const seen = new Map<string, number>()
  for (const row of rows) seen.set(row.id, (seen.get(row.id) ?? 0) + 1)
  const problems: string[] = []
  for (const id of expected) if (!seen.has(id)) problems.push(`${id}: no row for this ASVS 5.0.0 level 1 requirement.`)
  for (const [id, count] of seen) {
    if (!expected.includes(id)) problems.push(`${id}: this id is not an ASVS 5.0.0 level 1 requirement.`)
    if (count > 1) problems.push(`${id}: ${count} rows have this id.`)
  }
  return problems
}

export function countLines(rows: Row[]): string[] {
  const sections = [...new Set(rows.map((row) => row.section))]
  return sections.flatMap((section) => {
    const own = rows.filter((row) => row.section === section)
    const counts = STATUSES.map((status) => `${status}: ${own.filter((row) => row.status === status).length}`)
    return [`${section}: ${own.length} rows`, ...counts.map((line) => `  ${line}`)]
  })
}
