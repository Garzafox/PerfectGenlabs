import { parse } from '@babel/parser'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export const BASELINE_PATH = 'scripts/comment-ratchet.baseline.json'

const SCOPE = /\.(ts|tsx|mjs|js)$/
const GENERATED = /(^|\/)(node_modules|_generated|prototype|\.claude|dist|\.output)\/|routeTree\.gen\.ts$|\.d\.ts$/
const TOOL_DIRECTIVE =
  /biome-ignore|@ts-(expect-error|ignore|nocheck|check)|eslint-|prettier-ignore|@license|@preserve|@__PURE__|vite-ignore|webpackChunk|oxlint-|^\/\/\/\s*<|@jsx/
const JS_TYPE_TAG =
  /@(param|returns?|type|typedef|template|callback|satisfies|this|import|property|prop|augments|extends|implements|overload|enum)\b/

export type Counts = Record<string, number>

export function isAllowed(path: string, text: string, followedByExport = false): boolean {
  if (TOOL_DIRECTIVE.test(text)) return true
  if (followedByExport && text.startsWith('/**')) return true
  return /\.(mjs|js)$/.test(path) && JS_TYPE_TAG.test(text)
}

export function countComments(path: string, source: string): number {
  const ast = parse(source, {
    sourceType: 'module',
    errorRecovery: true,
    plugins: /\.(ts|tsx)$/.test(path) ? (path.endsWith('.tsx') ? ['typescript', 'jsx'] : ['typescript']) : ['jsx'],
  })
  return (ast.comments ?? []).filter((comment) => {
    const end = comment.end ?? 0
    const followedByExport = /^\s*export\b/.test(source.slice(end, end + 40))
    return !isAllowed(path, source.slice(comment.start ?? 0, end), followedByExport)
  }).length
}

export function trackedFiles(): string[] {
  return execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 26 })
    .split('\0')
    .filter((path) => SCOPE.test(path) && !GENERATED.test(path))
}

export function scan(files: string[] = trackedFiles()): Counts {
  const counts: Counts = {}
  for (const file of files) {
    const count = countComments(file, readFileSync(file, 'utf8'))
    if (count > 0) counts[file] = count
  }
  return counts
}

export function readBaseline(): Counts {
  const baseline: Counts = JSON.parse(readFileSync(BASELINE_PATH, 'utf8'))
  return baseline
}

export function growth(current: Counts, baseline: Counts): { file: string; count: number; allowed: number }[] {
  return Object.entries(current)
    .filter(([file, count]) => count > (baseline[file] ?? 0))
    .map(([file, count]) => ({ file, count, allowed: baseline[file] ?? 0 }))
}

export function lowered(current: Counts, baseline: Counts): Counts {
  const next: Counts = {}
  for (const [file, allowed] of Object.entries(baseline)) {
    const count = Math.min(allowed, current[file] ?? 0)
    if (count > 0) next[file] = count
  }
  return next
}

function total(counts: Counts): number {
  return Object.values(counts).reduce((a, b) => a + b, 0)
}

function main(args: string[]) {
  const current = scan()
  if (args.includes('--init')) {
    writeFileSync(BASELINE_PATH, `${JSON.stringify(current, null, 2)}\n`)
    console.log(`Wrote ${BASELINE_PATH}: ${Object.keys(current).length} files, ${total(current)} comments.`)
    return
  }
  if (args.includes('--update')) {
    const next = lowered(current, readBaseline())
    writeFileSync(BASELINE_PATH, `${JSON.stringify(next, null, 2)}\n`)
    console.log(`Lowered ${BASELINE_PATH}: ${Object.keys(next).length} files, ${total(next)} comments.`)
    return
  }
  const over = growth(current, readBaseline())
  for (const { file, count, allowed } of over) console.log(`${file}: ${count} comments, ${allowed} allowed`)
  if (over.length > 0) console.log('Delete the new comment. Write the decision in an ADR or in docs/ instead.')
  process.exitCode = over.length > 0 ? 1 : 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2))
