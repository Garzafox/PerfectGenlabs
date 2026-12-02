import { execFileSync } from 'node:child_process'
import { readFileSync, realpathSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const UI_PATHS = [
  /^apps\/(web|social-media)\/src\/.+\.tsx$/,
  /^apps\/(web|social-media)\/src\/.+\.css$/,
  /^apps\/social-media\/messages\/[^/]+\.json$/,
  /^apps\/(web|social-media)\/public\/.+\.(png|svg|jpe?g|webp|ico)$/,
]

export function isUiPath(path: string): boolean {
  return UI_PATHS.some((pattern) => pattern.test(path))
}

const GENERATED = [/\/_generated\//, /\.test\.ts$/]

export function isBackendPath(path: string): boolean {
  return /^apps\/social-media\/convex\/.+\.ts$/.test(path) && !GENERATED.some((pattern) => pattern.test(path))
}

const withoutComments = (body: string) => body.replace(/<!--[\s\S]*?-->/g, '')

export function renderedText(body: string): string {
  return withoutComments(body)
    .replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, '')
    .replace(/`[^`\n]*`/g, '')
}

const IMAGES = [
  /!\[[^\]]*\]\(\s*<?https?:\/\/[^)\s]+/,
  /<img\b[^>]*\bsrc\s*=\s*["']?https?:\/\//i,
  /https:\/\/github\.com\/user-attachments\/assets\/[\w-]+/,
]

export function showsImage(body: string): boolean {
  const text = renderedText(body)
  return IMAGES.some((pattern) => pattern.test(text))
}

export function showsDiagram(body: string): boolean {
  return /^(`{3,}|~{3,})[ \t]*mermaid[ \t]*\n(?!\1)\s*\S/m.test(withoutComments(body))
}

export function waiverReason(body: string, line: string): string | null {
  for (const [, key, reason] of renderedText(body).matchAll(/^([\w-]+):[ \t]*(\S.*)$/gm)) {
    if (key?.toLowerCase() === line) return reason?.trim() ?? null
  }
  return null
}

type Rule = {
  kind: string
  applies: (path: string) => boolean
  shown: (body: string) => boolean
  shows: string
  lacks: string
  waiver: string
  waived: string
  fix: string[]
}

export const UI_WAIVER = 'no-visual-change'
export const FLOW_WAIVER = 'no-flow-change'

const RULES: Rule[] = [
  {
    kind: 'UI',
    applies: isUiPath,
    shown: showsImage,
    shows: 'an image',
    lacks: 'no image',
    waiver: UI_WAIVER,
    waived: 'no screen changes',
    fix: [
      'Add a screenshot of the changed screen to the Test evidence section of the description.',
      'Make it with the verify skill (.claude/skills/verify/SKILL.md). Use test accounts and local data only.',
      `If the change has no visible effect, add this line to the description: ${UI_WAIVER}: <reason>`,
    ],
  },
  {
    kind: 'backend',
    applies: isBackendPath,
    shown: (body) => showsDiagram(body) || showsImage(body),
    shows: 'a diagram or an image',
    lacks: 'no diagram and no image',
    waiver: FLOW_WAIVER,
    waived: 'no flow changes',
    fix: [
      'Add a Mermaid diagram of the changed flow to the Summary section of the description (a ```mermaid block).',
      'Or add a screenshot of the flow in the Test evidence section. Make it with the verify skill.',
      `If the change alters no flow, add this line to the description: ${FLOW_WAIVER}: <reason>`,
    ],
  },
]

export type PullRequest = { author: string; files: string[]; body: string }

const LISTED = 10

function refusal(rule: Rule, files: string[]): string {
  const more = files.length > LISTED ? [`  … and ${files.length - LISTED} more`] : []
  return [
    `This pull request changes ${files.length} ${rule.kind} file(s) and its description shows ${rule.lacks}:`,
    ...files.slice(0, LISTED).map((file) => `  ${file}`),
    ...more,
    '',
    ...rule.fix,
  ].join('\n')
}

type Verdict = { pass: boolean; message: string }

function verdict(rule: Rule, pr: PullRequest): Verdict | null {
  const files = pr.files.filter(rule.applies)
  if (files.length === 0) return null
  const changes = `This pull request changes ${files.length} ${rule.kind} file(s)`
  if (rule.shown(pr.body)) return { pass: true, message: `${changes} and its description shows ${rule.shows}.` }
  const reason = waiverReason(pr.body, rule.waiver)
  if (reason) return { pass: true, message: `${changes}. The author states that ${rule.waived}: ${reason}` }
  return { pass: false, message: refusal(rule, files) }
}

export function evidenceGate(pr: PullRequest): Verdict {
  if (pr.author.endsWith('[bot]')) return { pass: true, message: `${pr.author} opened this pull request. No evidence is necessary.` }
  const verdicts = RULES.map((rule) => verdict(rule, pr)).filter((v) => v !== null)
  if (verdicts.length === 0)
    return { pass: true, message: 'This pull request changes no UI file and no backend file. No evidence is necessary.' }
  const ordered = [...verdicts.filter((v) => !v.pass), ...verdicts.filter((v) => v.pass)]
  return { pass: verdicts.every((v) => v.pass), message: ordered.map((v) => v.message).join('\n\n') }
}

const gh = (args: string[]) => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })

function readPullRequest(number: string): PullRequest {
  const pr: { body: string | null; user: { login: string } } = JSON.parse(gh(['api', `repos/{owner}/{repo}/pulls/${number}`]))
  const files = gh(['api', '--paginate', `repos/{owner}/{repo}/pulls/${number}/files`, '--jq', '.[].filename'])
  return { author: pr.user.login, body: pr.body ?? '', files: files.split('\n').filter(Boolean) }
}

function fromArgs([first = '', second, ...rest]: string[]): PullRequest {
  if (first === '--body' && second) return { author: 'local', body: readFileSync(second, 'utf8'), files: rest }
  if (/^\d+$/.test(first)) return readPullRequest(first)
  throw new Error('Usage: node scripts/pr-evidence-gate.ts <PR number> | --body <file> <changed path>...')
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const out = evidenceGate(fromArgs(process.argv.slice(2)))
  console.log(out.message)
  if (!out.pass) console.log(`::error title=Evidence is missing::${out.message.split('\n')[0]}`)
  process.exit(out.pass ? 0 : 1)
}
