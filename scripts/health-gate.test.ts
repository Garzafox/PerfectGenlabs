import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createServer } from 'node:http'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import { dirname, join } from 'node:path'
import { after, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

const script = join(dirname(fileURLToPath(import.meta.url)), '..', '.github', 'scripts', 'health-gate.sh')
const SHA = 'a'.repeat(40)
const OLD_SHA = 'b'.repeat(40)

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

const json = (response: ServerResponse, status: number, body: unknown) => {
  response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
}

const healthy = (sha: string) => ({ ok: true, sha, checks: { server: 'ok' } })

function runGate(vars: Record<string, string>) {
  const pairs = Object.entries({ TIMEOUT_SECONDS: '2', INTERVAL_SECONDS: '0.2', ...vars }).map(([name, value]) => `${name}=${value}`)
  return new Promise<{ code: number; output: string }>((resolve) => {
    const child = execFile('env', [...pairs, 'bash', script], (error, stdout, stderr) => {
      const code = error && typeof error.code === 'number' ? error.code : error ? 1 : 0
      resolve({ code, output: stdout + stderr })
    })
    child.stdin?.end()
  })
}

after(() => {
  for (const server of servers) server.close()
})

describe('health-gate.sh', () => {
  it('passes when the app serves the commit and the smoke pages answer 200', async () => {
    const url = await listen((request, response) => {
      if (request.url === '/healthz') json(response, 200, healthy(SHA))
      else response.writeHead(200).end('page')
    })
    const run = await runGate({ HEALTH_BASE_URL: url, EXPECTED_SHA: SHA, SMOKE_PATHS: '/ /sitemap.xml' })
    assert.equal(run.code, 0, run.output)
    assert.match(run.output, /Health gate passed/)
    assert.match(run.output, /Smoke: \/sitemap.xml answered 200/)
  })

  it('waits while the old commit is served and passes when the new one arrives', async () => {
    let calls = 0
    const url = await listen((request, response) => {
      if (request.url !== '/healthz') return void response.writeHead(200).end()
      calls += 1
      json(response, 200, healthy(calls < 3 ? OLD_SHA : SHA))
    })
    const run = await runGate({ HEALTH_BASE_URL: url, EXPECTED_SHA: SHA, TIMEOUT_SECONDS: '10' })
    assert.equal(run.code, 0, run.output)
    assert.match(run.output, /serving sha/)
  })

  it('fails with a stale diagnosis when another commit stays live', async () => {
    const url = await listen((_request, response) => json(response, 200, healthy(OLD_SHA)))
    const run = await runGate({ HEALTH_BASE_URL: url, EXPECTED_SHA: SHA })
    assert.notEqual(run.code, 0)
    assert.match(run.output, /Deploy diagnosis/)
    assert.match(run.output, /different commit/)
    assert.match(run.output, /failure: stale/)
  })

  it('fails when /healthz answers 404', async () => {
    const url = await listen((_request, response) => response.writeHead(404).end())
    const run = await runGate({ HEALTH_BASE_URL: url, EXPECTED_SHA: SHA })
    assert.notEqual(run.code, 0)
    assert.match(run.output, /failure: route-missing/)
  })

  it('fails when nothing answers', async () => {
    const run = await runGate({ HEALTH_BASE_URL: 'http://127.0.0.1:9', EXPECTED_SHA: SHA })
    assert.notEqual(run.code, 0)
    assert.match(run.output, /failure: unreachable/)
  })

  it('fails when the build reports no commit', async () => {
    const url = await listen((_request, response) => json(response, 200, healthy('unknown')))
    const run = await runGate({ HEALTH_BASE_URL: url, EXPECTED_SHA: SHA })
    assert.notEqual(run.code, 0)
    assert.match(run.output, /failure: unknown-sha/)
  })

  it('fails when the commit is right but a health check fails', async () => {
    const url = await listen((_request, response) => json(response, 503, { ok: false, sha: SHA, checks: { convex: 'fail' } }))
    const run = await runGate({ HEALTH_BASE_URL: url, EXPECTED_SHA: SHA })
    assert.notEqual(run.code, 0)
    assert.match(run.output, /failure: unhealthy/)
    assert.match(run.output, /convex/)
  })

  it('fails when the commit is right but a smoke page answers 500', async () => {
    const url = await listen((request, response) => {
      if (request.url === '/healthz') json(response, 200, healthy(SHA))
      else response.writeHead(500).end()
    })
    const run = await runGate({ HEALTH_BASE_URL: url, EXPECTED_SHA: SHA, SMOKE_PATHS: '/sign-in' })
    assert.notEqual(run.code, 0)
    assert.match(run.output, /\/sign-in answered 500/)
  })

  it('fails at once when a required variable is missing', async () => {
    const run = await runGate({ HEALTH_BASE_URL: 'http://127.0.0.1:9' })
    assert.notEqual(run.code, 0)
    assert.match(run.output, /EXPECTED_SHA is required/)
  })
})
