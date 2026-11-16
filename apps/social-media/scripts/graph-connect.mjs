#!/usr/bin/env node
// Instagram API spike (issue #62): connect one Channel with Unified login (Facebook Login for Business).
// This is the same flow that the portal's "Connect Instagram" button will run.
// New Meta apps cannot use Instagram Login. The dashboard says so (2026-11-10).
//
// Run it in a terminal on this Mac. It opens the Meta sign-in page in the browser.
// The person can sign in with Instagram. The person must have a role on the app while it is in Development mode.
//   pnpm --filter @perfect-genlabs/social-media graph:connect -- --username <instagram user name>
//   pnpm --filter @perfect-genlabs/social-media graph:connect -- --check
//
// The script reads and writes apps/social-media/secrets.sops.env with sops.
// If the file has no META_APP_ID, META_APP_SECRET or INSTAGRAM_CONFIG_ID, the script asks for them one time.
// It writes INSTAGRAM_ACCESS_TOKEN, INSTAGRAM_USER_ID (the Instagram account ID) and INSTAGRAM_USERNAME.
// It never prints a token, a code or the app secret.
//
// Flags:
//   --username <name>     the Instagram account to store, if the token covers more than one
//   --redirect-uri <uri>  must be a redirect URL of the configuration. Meta rejects localhost.
//                         Default https://staging.perfect-genlabs.com/instagram/callback
//   --check               check the stored token. No sign-in.
//   --no-open             print the sign-in URL. Do not open the browser.
//   --api-version v27.0

import { execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const { values: flags } = parseArgs({
  options: {
    username: { type: 'string' },
    'redirect-uri': { type: 'string', default: 'https://staging.perfect-genlabs.com/instagram/callback' },
    check: { type: 'boolean', default: false },
    'no-open': { type: 'boolean', default: false },
    'api-version': { type: 'string', default: 'v27.0' },
  },
  allowPositionals: false,
})

// Unified login needs these for publishing and insights. The configuration sets the scopes, not the URL.
const NEEDED = ['instagram_basic', 'instagram_content_publish', 'instagram_manage_insights']
const secretsFile = fileURLToPath(new URL('../secrets.sops.env', import.meta.url))
const graph = `https://graph.facebook.com/${flags['api-version']}`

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
async function getJson(url, what) {
  const response = await fetch(url)
  const text = await response.text()
  let data
  try {
    data = JSON.parse(text)
  } catch {
    data = { raw: text.slice(0, 300) }
  }
  if (!response.ok || data.error) {
    throw new Error(clean(`${what}: HTTP ${response.status}: ${JSON.stringify(data.error ?? data)}`))
  }
  return data
}

/** The operator pastes the address of the page after the sign-in. The page itself can be a 404. */
async function waitForCode(state) {
  console.log('After the sign-in, the browser opens the redirect URL. The page can show "not found".')
  for (;;) {
    const raw = await ask('Paste the full address from the browser: ')
    let url
    try {
      url = new URL(raw)
    } catch {
      console.log('That is not a URL. Copy the full address from the address bar.')
      continue
    }
    const error = url.searchParams.get('error') ?? url.searchParams.get('error_code')
    if (error) {
      const reason = [url.searchParams.get('error_reason'), url.searchParams.get('error_description'), url.searchParams.get('error_message')]
      throw new Error(`Meta returned ${error}: ${reason.filter(Boolean).join(', ')}`)
    }
    const code = url.searchParams.get('code')
    if (!code) {
      console.log('The address has no "code" parameter. Copy the address after the sign-in.')
      continue
    }
    if (url.searchParams.get('state') !== state) throw new Error('The "state" parameter does not match. Start again.')
    return code.replace(/#_$/, '')
  }
}

async function appValues(secrets) {
  const values = {
    appId: secrets.META_APP_ID,
    appSecret: secrets.META_APP_SECRET,
    configId: secrets.INSTAGRAM_CONFIG_ID,
  }
  if (!values.appId) {
    console.log('The Meta app ID is at the top of the app dashboard (developers.facebook.com/apps).')
    values.appId = await ask('Meta app ID: ')
    writeSecret('META_APP_ID', values.appId)
  }
  if (!values.appSecret) {
    console.log('The app secret is in App settings > Basic > App secret > Show.')
    values.appSecret = await ask('Meta app secret (not shown): ', { secret: true })
    writeSecret('META_APP_SECRET', values.appSecret)
  }
  if (!values.configId) {
    console.log('The configuration ID is in Use cases > Instagram API > API setup with Unified login > 1.')
    values.configId = await ask('Configuration ID: ')
    writeSecret('INSTAGRAM_CONFIG_ID', values.configId)
  }
  hidden.push(values.appSecret)
  return values
}

/** Read the scopes and the expiry of a token. Needs the app token (app ID and app secret). */
async function inspect(token, { appId, appSecret }) {
  const appToken = `${appId}|${appSecret}`
  hidden.push(appToken)
  const { data } = await getJson(
    `${graph}/debug_token?input_token=${encodeURIComponent(token)}&access_token=${encodeURIComponent(appToken)}`,
    'debug_token',
  )
  const scopes = data.scopes ?? []
  const missing = NEEDED.filter((scope) => !scopes.includes(scope))
  const expires = data.expires_at ? new Date(data.expires_at * 1000).toISOString() : 'never'
  record('token', data.is_valid === true, `type=${data.type} valid=${data.is_valid} expires=${expires}`)
  record('permissions', missing.length === 0, missing.length === 0 ? scopes.join(',') : `missing ${missing.join(',')} (have ${scopes.join(',')})`)
}

/** Find the Instagram account that the token covers. */
async function account(token, username) {
  const { data } = await getJson(
    `${graph}/me/assigned_instagram_accounts?fields=id,username&access_token=${encodeURIComponent(token)}`,
    'read /me/assigned_instagram_accounts',
  )
  record('accounts', data.length > 0, data.map((a) => `${a.id}=${a.username}`).join(', ') || 'none')
  if (data.length === 0) throw new Error('The token covers no Instagram account. Is the account in the business portfolio?')
  if (username) {
    const match = data.find((a) => a.username?.toLowerCase() === username.toLowerCase())
    if (!match) throw new Error(`The token does not cover @${username}.`)
    return match
  }
  if (data.length > 1) throw new Error('The token covers more than one account. Start again with --username.')
  return data[0]
}

async function connect() {
  const values = await appValues(readSecrets())
  const state = randomBytes(16).toString('hex')

  const dialog = new URL(`https://www.facebook.com/${flags['api-version']}/dialog/oauth`)
  dialog.searchParams.set('client_id', values.appId)
  dialog.searchParams.set('config_id', values.configId)
  dialog.searchParams.set('redirect_uri', flags['redirect-uri'])
  dialog.searchParams.set('response_type', 'code')
  dialog.searchParams.set('override_default_response_type', 'true')
  dialog.searchParams.set('state', state)
  dialog.searchParams.set('prompt', 'login')

  console.log(`\nRedirect URL: ${flags['redirect-uri']}`)
  console.log('This URL must be a redirect URL of the configuration in the app dashboard.')
  console.log(`Sign in on this page. Choose "Continue with Instagram" and sign in as the Channel:\n${dialog.href}\n`)
  if (!flags['no-open'] && process.platform === 'darwin') {
    spawn('open', [dialog.href], { stdio: 'ignore', detached: true }).unref()
  }

  const code = await waitForCode(state)
  hidden.push(code)
  record('sign-in redirect', true, 'code received')

  // The code is valid for one use only. Use the Meta app ID and secret, not an Instagram app ID.
  const exchanged = await getJson(
    `${graph}/oauth/access_token?client_id=${encodeURIComponent(values.appId)}&client_secret=${encodeURIComponent(values.appSecret)}&redirect_uri=${encodeURIComponent(flags['redirect-uri'])}&code=${encodeURIComponent(code)}`,
    'exchange the code',
  )
  const token = exchanged.access_token
  hidden.push(token)
  record('code exchange', true, `token received, expires_in=${exchanged.expires_in ?? 'not given'}`)

  await inspect(token, values)
  const chosen = await account(token, flags.username)
  writeSecret('INSTAGRAM_ACCESS_TOKEN', token)
  writeSecret('INSTAGRAM_USER_ID', chosen.id)
  writeSecret('INSTAGRAM_USERNAME', chosen.username)
  record('stored in sops', true, `INSTAGRAM_ACCESS_TOKEN, INSTAGRAM_USER_ID=${chosen.id}, INSTAGRAM_USERNAME=${chosen.username}`)
}

async function check() {
  const secrets = readSecrets()
  const token = secrets.INSTAGRAM_ACCESS_TOKEN
  if (!token) throw new Error('INSTAGRAM_ACCESS_TOKEN is not in sops. Run graph:connect first.')
  hidden.push(token)
  await inspect(token, await appValues(secrets))
  const chosen = await account(token, secrets.INSTAGRAM_USERNAME)
  record('stored account', String(chosen.id) === String(secrets.INSTAGRAM_USER_ID), `${chosen.id}=${chosen.username}`)
}

async function main() {
  console.log(`Instagram connect (spike #62, Unified login). Secrets file: ${secretsFile}`)
  await (flags.check ? check() : connect())
  console.log('\n===== REPORT =====')
  for (const line of report) console.log(`${line.ok ? 'OK  ' : 'FAIL'} ${line.step}: ${clean(line.detail)}`)
  process.exitCode = report.some((line) => !line.ok) ? 1 : 0
}

main().catch((error) => {
  console.error(clean(`FAIL ${error.message ?? error}`))
  process.exit(2)
})
