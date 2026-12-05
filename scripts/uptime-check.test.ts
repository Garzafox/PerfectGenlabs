import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

const scripts = join(dirname(fileURLToPath(import.meta.url)), '..', '.github', 'scripts')
const SHA = 'a'.repeat(40)

type Handler = (request: IncomingMessage, response: ServerResponse) => void

const servers: Server[] = []

async function listen(handler: Handler): Promise<string> {
  const server = createServer(handler)
  servers.push(server)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (typeof address !== 'object' || !address) throw new Error('no address')
  return `http://127.0.0.1:${address.port}`
}

function run(script: string, vars: Record<string, string>) {
  const pairs = Object.entries({ ATTEMPTS: '2', RETRY_SECONDS: '0', MAX_TIME: '2', ...vars }).map(([name, value]) => `${name}=${value}`)
  return new Promise<{ code: number; stdout: string; output: string }>((resolve) => {
    const command = 'PATH="${FAKE_BIN:+$FAKE_BIN:}$PATH" exec bash "$0"'
    const child = execFile('env', [...pairs, 'bash', '-c', command, join(scripts, script)], (error, stdout, stderr) => {
      const code = error && typeof error.code === 'number' ? error.code : error ? 1 : 0
      resolve({ code, stdout, output: stdout + stderr })
    })
    child.stdin?.end()
  })
}

function fakeGh(openIssue: string): { dir: string; log: string } {
  const dir = mkdtempSync(join(tmpdir(), 'fake-gh-'))
  const log = join(dir, 'calls.log')
  writeFileSync(log, '')
  const gh = join(dir, 'gh')
  writeFileSync(gh, `#!/usr/bin/env bash\necho "$*" >>"${log}"\nif [ "$1 $2" = "issue list" ]; then printf '%s' '${openIssue}'; fi\n`)
  chmodSync(gh, 0o755)
  return { dir, log }
}

const alertVars = { SITE: 'production web', BASE_URL: 'https://example.test', DETAIL: 'down: test', RUN_URL: 'https://run.test' }

after(() => {
  for (const server of servers) server.close()
})

describe('uptime-check.sh', () => {
  it('reports up when /healthz answers 200 with ok true', async () => {
    const url = await listen((_request, response) => {
      response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: true, sha: SHA }))
    })
    const result = await run('uptime-check.sh', { BASE_URL: url })
    assert.equal(result.code, 0, result.output)
    assert.match(result.stdout, new RegExp(`up: /healthz answered 200, sha ${SHA}`))
  })

  it('falls back to / when the build has no /healthz', async () => {
    const url = await listen((request, response) => {
      response.writeHead(request.url === '/healthz' ? 404 : 200).end('page')
    })
    const result = await run('uptime-check.sh', { BASE_URL: url })
    assert.equal(result.code, 0, result.output)
    assert.match(result.stdout, /up: \/ answered 200/)
  })

  it('reports down after every attempt answers 502', async () => {
    let calls = 0
    const url = await listen((_request, response) => {
      calls += 1
      response.writeHead(502).end('Bad Gateway')
    })
    const result = await run('uptime-check.sh', { BASE_URL: url, ATTEMPTS: '3' })
    assert.equal(result.code, 1, result.output)
    assert.equal(calls, 3)
    assert.match(result.stdout, /down: \/healthz answered HTTP 502/)
  })

  it('reports up when a later attempt succeeds', async () => {
    let calls = 0
    const url = await listen((_request, response) => {
      calls += 1
      if (calls === 1) response.writeHead(502).end()
      else response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: true, sha: SHA }))
    })
    const result = await run('uptime-check.sh', { BASE_URL: url })
    assert.equal(result.code, 0, result.output)
  })

  it('reports down when /healthz says ok false', async () => {
    const url = await listen((_request, response) => {
      response.writeHead(503, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: false, sha: SHA }))
    })
    const result = await run('uptime-check.sh', { BASE_URL: url })
    assert.equal(result.code, 1, result.output)
    assert.match(result.stdout, /down: \/healthz answered HTTP 503, ok 'false'/)
  })

  it('reports down when nothing answers', async () => {
    const result = await run('uptime-check.sh', { BASE_URL: 'http://127.0.0.1:9' })
    assert.equal(result.code, 1, result.output)
    assert.match(result.stdout, /down: no answer/)
  })
})

describe('uptime-alert.sh', () => {
  it('opens an issue assigned to the owner when the site is down and no issue is open', async () => {
    const gh = fakeGh('')
    const result = await run('uptime-alert.sh', { ...alertVars, STATE: 'down', ALERT_ASSIGNEE: 'owner', FAKE_BIN: gh.dir })
    assert.equal(result.code, 0, result.output)
    assert.match(readFileSync(gh.log, 'utf8'), /issue create --title Site down: production web --label uptime --assignee owner/)
  })

  it('does not open a second issue while one is open', async () => {
    const gh = fakeGh('12')
    const result = await run('uptime-alert.sh', { ...alertVars, STATE: 'down', FAKE_BIN: gh.dir })
    assert.equal(result.code, 0, result.output)
    assert.doesNotMatch(readFileSync(gh.log, 'utf8'), /issue create/)
  })

  it('closes the open issue when the site is up again', async () => {
    const gh = fakeGh('12')
    const result = await run('uptime-alert.sh', { ...alertVars, STATE: 'up', DETAIL: 'up: test', FAKE_BIN: gh.dir })
    assert.equal(result.code, 0, result.output)
    assert.match(readFileSync(gh.log, 'utf8'), /issue close 12/)
  })

  it('does nothing when the site is up and no issue is open', async () => {
    const gh = fakeGh('')
    const result = await run('uptime-alert.sh', { ...alertVars, STATE: 'up', DETAIL: 'up: test', FAKE_BIN: gh.dir })
    assert.equal(result.code, 0, result.output)
    assert.doesNotMatch(readFileSync(gh.log, 'utf8'), /issue (create|close|comment)/)
  })
})

describe('uptime-run.sh', () => {
  it('checks the next site when the alert of a site fails', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'failing-gh-'))
    writeFileSync(join(dir, 'gh'), '#!/usr/bin/env bash\nexit 1\n')
    chmodSync(join(dir, 'gh'), 0o755)
    const down = await listen((_request, response) => {
      response.writeHead(502).end()
    })
    const up = await listen((_request, response) => {
      response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: true, sha: SHA }))
    })
    const result = await run('uptime-run.sh', { SITES: `first|${down}\nsecond|${up}`, RUN_URL: 'https://run.test', FAKE_BIN: dir })
    assert.equal(result.code, 1, result.output)
    assert.match(result.output, /The alert for first failed/)
    assert.match(result.output, /second \(http:\/\/127\.0\.0\.1:\d+\): up/)
  })
})
