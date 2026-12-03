import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

const script = join(dirname(fileURLToPath(import.meta.url)), '..', '.github', 'scripts', 'dokploy-deploy.sh')
const DIGEST_IMAGE = `ghcr.io/garzafox/perfect-genlabs-web@sha256:${'c'.repeat(64)}`

function fakeCurl(exitCode: number): { dir: string; log: string } {
  const dir = mkdtempSync(join(tmpdir(), 'fake-curl-'))
  const log = join(dir, 'calls.log')
  writeFileSync(log, '')
  const curl = join(dir, 'curl')
  writeFileSync(curl, `#!/usr/bin/env bash\necho "$* body=$(cat)" >>"${log}"\nexit ${exitCode}\n`)
  chmodSync(curl, 0o755)
  return { dir, log }
}

function run(vars: Record<string, string>) {
  const pairs = Object.entries({ RUNNER_TEMP: tmpdir(), ...vars }).map(([name, value]) => `${name}=${value}`)
  const command = 'PATH="${FAKE_BIN:+$FAKE_BIN:}$PATH" exec bash "$0"'
  return new Promise<{ code: number; output: string }>((resolve) => {
    const child = execFile('env', [...pairs, 'bash', '-c', command, script], (error, stdout, stderr) => {
      const code = error && typeof error.code === 'number' ? error.code : error ? 1 : 0
      resolve({ code, output: stdout + stderr })
    })
    child.stdin?.end()
  })
}

describe('dokploy-deploy.sh', () => {
  it('updates the image, then deploys, and keeps the API key out of argv', async () => {
    const curl = fakeCurl(0)
    const result = await run({ API_KEY: 'test-key', APP_ID: 'app1', IMAGE: DIGEST_IMAGE, FAKE_BIN: curl.dir })
    assert.equal(result.code, 0, result.output)
    const calls = readFileSync(curl.log, 'utf8').trim().split('\n')
    assert.equal(calls.length, 2)
    assert.match(
      calls[0] ?? '',
      /application\.update body=\{"applicationId":"app1","dockerImage":"ghcr\.io\/garzafox\/perfect-genlabs-web@sha256:c{64}"\}/,
    )
    assert.match(calls[1] ?? '', /application\.deploy body=\{"applicationId":"app1"\}/)
    assert.doesNotMatch(calls.join('\n'), /test-key/)
  })

  it('refuses a tag reference and calls nothing', async () => {
    const curl = fakeCurl(0)
    const result = await run({ API_KEY: 'k', APP_ID: 'app1', IMAGE: 'ghcr.io/garzafox/perfect-genlabs-web:latest', FAKE_BIN: curl.dir })
    assert.equal(result.code, 1)
    assert.match(result.output, /must be ghcr\.io\/garzafox\/perfect-genlabs-web@sha256/)
    assert.equal(readFileSync(curl.log, 'utf8'), '')
  })

  it('refuses an image from another repository', async () => {
    const curl = fakeCurl(0)
    const result = await run({ API_KEY: 'k', APP_ID: 'app1', IMAGE: `ghcr.io/garzafox/other@sha256:${'c'.repeat(64)}`, FAKE_BIN: curl.dir })
    assert.equal(result.code, 1)
    assert.equal(readFileSync(curl.log, 'utf8'), '')
  })

  it('stops when the API key is empty', async () => {
    const curl = fakeCurl(0)
    const result = await run({ API_KEY: '', APP_ID: 'app1', IMAGE: DIGEST_IMAGE, FAKE_BIN: curl.dir })
    assert.equal(result.code, 1)
    assert.match(result.output, /API_KEY is empty/)
  })

  it('does not deploy when the update fails', async () => {
    const curl = fakeCurl(22)
    const result = await run({ API_KEY: 'k', APP_ID: 'app1', IMAGE: DIGEST_IMAGE, FAKE_BIN: curl.dir })
    assert.equal(result.code, 1)
    assert.match(result.output, /application\.update failed/)
    assert.doesNotMatch(readFileSync(curl.log, 'utf8'), /application\.deploy/)
  })
})
