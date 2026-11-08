#!/usr/bin/env node
// Instagram API spike (issue #62): connect one Channel with Instagram business login.
// This is the same flow that the portal's "Connect Instagram" button will run.
//
// Run it in a terminal on this Mac. It opens the Instagram sign-in page in the browser.
//   pnpm --filter @perfect-genlabs/social-media graph:connect
//   pnpm --filter @perfect-genlabs/social-media graph:connect -- --refresh
//
// The script reads and writes apps/social-media/secrets.sops.env with sops.
// If the file has no INSTAGRAM_APP_ID or INSTAGRAM_APP_SECRET, the script asks for them one time.
// It writes INSTAGRAM_ACCESS_TOKEN, INSTAGRAM_USER_ID and INSTAGRAM_TOKEN_EXPIRES_AT.
// It never prints a token, a code or the app secret.
//
// Flags:
//   --redirect-uri <uri>  must match one "OAuth redirect URI" in the app dashboard.
//                         Default http://localhost:8765/instagram/callback
//   --refresh             refresh the stored token (it must be at least 24 hours old). No sign-in.
//   --force-reauth        ask Instagram for the password, also when the browser has a session
//   --no-open             print the sign-in URL. Do not open the browser.
//   --api-version v27.0

import { execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const { values: flags } = parseArgs({
  options: {
    'redirect-uri': { type: 'string', default: 'http://localhost:8765/instagram/callback' },
    refresh: { type: 'boolean', default: false },
    'force-reauth': { type: 'boolean', default: false },
    'no-open': { type: 'boolean', default: false },
    'api-version': { type: 'string', default: 'v27.0' },
  },
  allowPositionals: false,
})

const SCOPES = [
  'instagram_business_basic',
  'instagram_business_content_publish',
  'instagram_business_manage_insights',
]
const secretsFile = fileURLToPath(new URL('../secrets.sops.env', import.meta.url))
const graph = `https://graph.instagram.com/${flags['api-version']}`

/** Values that must never appear in the output. */
const hidden = []
const clean = (text) => hidden.filter(Boolean).reduce((out, secret) => out.split(secret).join('<hidden>'), String(text))

const report = []
const record = (step, ok, detail) => {
  report.push({ step, ok, detail })
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${step}: ${clean(detail)}`)
}

function readSecrets() {
  const json = execFileSync('sops', ['decrypt', '--output-type', 'json', secretsFile], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  return JSON.parse(json)
}

/** Write one key with sops. The value goes through stdin, so it is not in the process list. */
function writeSecret(key, value) {
  execFileSync('sops', ['set', '--value-stdin', secretsFile, `["${key}"]`], {
    input: JSON.stringify(String(value)),
    stdio: ['pipe', 'ignore', 'pipe'],
  })
}

async function ask(question, { secret = false } = {}) {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true })
  if (secret) {
    // Show the question, but not the typed characters.
    rl._writeToOutput = (text) => {
      if (text.includes(question)) process.stdout.write(question)
    }
  }
  const answer = await new Promise((resolve) => rl.question(question, resolve))
  rl.close()
  if (secret) process.stdout.write('\n')
  return answer.trim()
}

/** Parse a JSON answer. Throw an error with the API message if the call failed. */
async function parse(response, what) {
  const text = await response.text()
  let data
  try {
    data = JSON.parse(text)
  } catch {
    data = { raw: text.slice(0, 300) }
  }
  if (!response.ok || data.error || data.error_message) {
    const error = data.error ?? data
    throw new Error(clean(`${what}: HTTP ${response.status}: ${JSON.stringify(error)}`))
  }
  return data
}

const getJson = async (url, what) => parse(await fetch(url), what)
const postForm = async (url, fields, what) =>
  parse(await fetch(url, { method: 'POST', body: new URLSearchParams(fields) }), what)

/** Wait for the redirect. Catch it on localhost, or let the operator paste the address. */
function waitForCode(redirectUri, state) {
  const target = new URL(redirectUri)
  return new Promise((resolve, reject) => {
    let server
    let rl
    const finish = (callback, value) => {
      server?.close()
      rl?.close()
      callback(value)
    }
    /** Return a problem text, or null when the URL was handled. */
    const handle = (raw) => {
      let url
      try {
        url = new URL(raw.trim())
      } catch {
        return 'That is not a URL. Paste the full address from the browser.'
      }
      const error = url.searchParams.get('error')
      if (error) {
        const reason = [url.searchParams.get('error_reason'), url.searchParams.get('error_description')]
        finish(reject, new Error(`Instagram returned ${error}: ${reason.filter(Boolean).join(', ')}`))
        return null
      }
      const code = url.searchParams.get('code')
      if (!code) return 'The address has no "code" parameter.'
      if (url.searchParams.get('state') !== state) {
        finish(reject, new Error('The "state" parameter does not match. Start the script again.'))
        return null
      }
      finish(resolve, code.replace(/#_$/, ''))
      return null
    }

    const local = target.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(target.hostname)
    if (local) {
      server = createServer((request, response) => {
        const url = new URL(request.url ?? '/', redirectUri)
        if (url.pathname !== target.pathname) {
          response.writeHead(404).end()
          return
        }
        const problem = handle(url.href)
        response.writeHead(problem ? 400 : 200, { 'content-type': 'text/plain; charset=utf-8' })
        response.end(problem ?? 'The Channel is connected. Go back to the terminal.')
      })
      server.on('error', (error) => finish(reject, error))
      server.listen(Number(target.port || 80), target.hostname)
    }
    console.log(
      local
        ? 'Waiting for the redirect. If the browser shows an error page, paste its full address here.'
        : 'After the sign-in, the browser can show an error page. Paste its full address here.',
    )
    rl = createInterface({ input: process.stdin, output: process.stdout })
    rl.on('line', (line) => {
      if (!line.trim()) return
      const problem = handle(line)
      if (problem) console.log(problem)
    })
  })
}

async function appCredentials(secrets) {
  let appId = secrets.INSTAGRAM_APP_ID
  let appSecret = secrets.INSTAGRAM_APP_SECRET
  if (!appId) {
    console.log('Find the values in the app dashboard: Instagram > API setup with Instagram login >')
    console.log('3. Set up Instagram business login > Business login settings.')
    appId = await ask('Instagram app ID: ')
    writeSecret('INSTAGRAM_APP_ID', appId)
  }
  if (!appSecret) {
    appSecret = await ask('Instagram app secret (not shown): ', { secret: true })
    writeSecret('INSTAGRAM_APP_SECRET', appSecret)
  }
  hidden.push(appSecret)
  return { appId, appSecret }
}

async function checkAndStore(token, expiresIn) {
  const me = await getJson(
    `${graph}/me?fields=user_id,username,account_type&access_token=${encodeURIComponent(token)}`,
    'read /me',
  )
  record('channel (/me)', true, `user_id=${me.user_id} username=${me.username} account_type=${me.account_type}`)
  const expiresAt = new Date(Date.now() + Number(expiresIn) * 1000).toISOString()
  writeSecret('INSTAGRAM_ACCESS_TOKEN', token)
  writeSecret('INSTAGRAM_USER_ID', me.user_id)
  writeSecret('INSTAGRAM_TOKEN_EXPIRES_AT', expiresAt)
  record('stored in sops', true, `INSTAGRAM_ACCESS_TOKEN, INSTAGRAM_USER_ID, INSTAGRAM_TOKEN_EXPIRES_AT=${expiresAt}`)
}

async function connect() {
  const secrets = readSecrets()
  const { appId, appSecret } = await appCredentials(secrets)
  const redirectUri = flags['redirect-uri']
  const state = randomBytes(16).toString('hex')

  const authorize = new URL('https://www.instagram.com/oauth/authorize')
  authorize.searchParams.set('client_id', appId)
  authorize.searchParams.set('redirect_uri', redirectUri)
  authorize.searchParams.set('response_type', 'code')
  authorize.searchParams.set('scope', SCOPES.join(','))
  authorize.searchParams.set('state', state)
  authorize.searchParams.set('enable_fb_login', 'false')
  if (flags['force-reauth']) authorize.searchParams.set('force_reauth', 'true')

  console.log(`\nRedirect URI: ${redirectUri}`)
  console.log('This URI must be in the app dashboard under "OAuth redirect URIs".')
  console.log(`Sign in as the Channel on this page:\n${authorize.href}\n`)
  if (!flags['no-open'] && process.platform === 'darwin') {
    spawn('open', [authorize.href], { stdio: 'ignore', detached: true }).unref()
  }

  const code = await waitForCode(redirectUri, state)
  hidden.push(code)
  record('sign-in redirect', true, 'code received')

  // The code is valid for 1 hour and for one use only.
  const exchanged = await postForm(
    'https://api.instagram.com/oauth/access_token',
    { client_id: appId, client_secret: appSecret, grant_type: 'authorization_code', redirect_uri: redirectUri, code },
    'exchange the code',
  )
  const short = exchanged.data?.[0] ?? exchanged
  hidden.push(short.access_token)
  const granted = Array.isArray(short.permissions) ? short.permissions : String(short.permissions ?? '').split(',')
  const missing = SCOPES.filter((scope) => !granted.includes(scope))
  record('short-lived token', true, `user_id=${short.user_id} permissions=${granted.join(',')}`)
  record('permissions', missing.length === 0, missing.length === 0 ? 'all 3 granted' : `missing ${missing.join(',')}`)

  const long = await getJson(
    `https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=${encodeURIComponent(appSecret)}&access_token=${encodeURIComponent(short.access_token)}`,
    'exchange for a long-lived token',
  )
  hidden.push(long.access_token)
  record('long-lived token', true, `expires_in=${long.expires_in} seconds (${Math.round(long.expires_in / 86400)} days)`)
  await checkAndStore(long.access_token, long.expires_in)
}

async function refresh() {
  const secrets = readSecrets()
  const token = secrets.INSTAGRAM_ACCESS_TOKEN
  if (!token) throw new Error('INSTAGRAM_ACCESS_TOKEN is not in sops. Run graph:connect first.')
  hidden.push(token)
  const refreshed = await getJson(
    `https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`,
    'refresh the token',
  )
  hidden.push(refreshed.access_token)
  record('refresh', true, `expires_in=${refreshed.expires_in} seconds`)
  await checkAndStore(refreshed.access_token, refreshed.expires_in)
}

async function main() {
  console.log(`Instagram connect (spike #62). Secrets file: ${secretsFile}`)
  await (flags.refresh ? refresh() : connect())
  console.log('\n===== REPORT =====')
  for (const line of report) console.log(`${line.ok ? 'OK  ' : 'FAIL'} ${line.step}: ${clean(line.detail)}`)
  process.exitCode = report.some((line) => !line.ok) ? 1 : 0
}

main().catch((error) => {
  console.error(clean(`FAIL ${error.message ?? error}`))
  process.exit(2)
})
