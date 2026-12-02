import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, renameSync, writeFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { verifyEnv } from './env.mjs'

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim()
const flowName = process.argv[2]
const flowDir = join(root, '.claude/skills/verify/scripts/flows')

if (!flowName) {
  console.error(`usage: drive.mjs <flow>\nflows: ${readdirSync(flowDir).map((f) => f.replace(/\.mjs$/, '')).join(', ')}`)
  process.exit(2)
}

const flow = (await import(pathToFileURL(join(flowDir, `${flowName}.mjs`)).href)).default
const defaultPorts = { web: 3107, 'social-media': 3207 }
const port = verifyEnv.port ?? defaultPorts[flow.app]
const base = `http://localhost:${port}`
if (!/^http:\/\/localhost:\d+$/.test(base)) throw new Error(`refusing to drive ${base}`)

const stateDir = join(root, '.verify', flow.app)
if (!existsSync(join(stateDir, 'vite.pid'))) {
  console.error(`FAIL: no verify instance for ${flow.app}. Run: .claude/skills/verify/scripts/app.sh up ${flow.app}`)
  process.exit(1)
}

const requireFromApp = createRequire(join(root, 'apps/social-media/package.json'))
const { chromium } = requireFromApp('patchright')

const runName = verifyEnv.run ?? flowName
const outDir = resolve(root, '.verify/runs', runName)
mkdirSync(outDir, { recursive: true })

const steps = []
let n = 0
const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: flow.viewport ?? { width: 1280, height: 800 },
  recordVideo: { dir: outDir, size: flow.viewport ?? { width: 1280, height: 800 } },
})
const page = await context.newPage()
const consoleErrors = []
page.on('pageerror', (e) => consoleErrors.push(String(e)))

const ctx = {
  page,
  base,
  outDir,
  env: verifyEnv.processEnv,
  stateDir,
  async shot(label) {
    n += 1
    const file = `step-${String(n).padStart(3, '0')}.png`
    await page.screenshot({ path: join(outDir, file) })
    steps.push({ type: 'shot', label, file })
    console.log(`shot  ${file}  ${label}`)
    return file
  },
  check(label, ok, detail = '') {
    steps.push({ type: 'check', label, ok: Boolean(ok), detail })
    console.log(`${ok ? 'pass' : 'FAIL'}  ${label}${detail ? `  (${detail})` : ''}`)
  },
}

let crashed = null
try {
  await flow.run(ctx)
} catch (error) {
  crashed = String(error)
  steps.push({ type: 'check', label: 'flow finished without error', ok: false, detail: crashed })
  console.log(`FAIL  flow error: ${crashed}`)
  await ctx.shot('state at failure').catch(() => {})
}

ctx.check('no uncaught page errors', consoleErrors.length === 0, consoleErrors.join(' | '))
const video = page.video()
await context.close()
await browser.close()
if (video) {
  const tmp = await video.path()
  renameSync(tmp, join(outDir, 'video.webm'))
}

const failed = steps.filter((s) => s.type === 'check' && !s.ok)
writeFileSync(join(outDir, 'steps.json'), JSON.stringify({ flow: flowName, base, steps }, null, 2))
console.log(`\n${failed.length ? 'FAILED' : 'PASSED'}: ${steps.filter((s) => s.type === 'check').length - failed.length} checks passed, ${failed.length} failed`)
console.log(`proof: ${outDir}`)
process.exit(failed.length || crashed ? 1 : 0)
