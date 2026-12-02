/* Opens the Instagram sign-up page in a visible Chrome driven by patchright and sends a live view of the page to the Studio (issue #83).
   The Studio can take control: then the script waits, and Studio clicks and keys go to the page.
     pnpm --filter @perfect-genlabs/social-media live:browser
   Then open the "Navegador" page in the Studio. The profile in .chrome-profile/ keeps the Instagram session. */
import { fileURLToPath } from 'node:url'

import { chromium, type BrowserContext, type CDPSession, type Locator, type Page } from 'patchright'
import { WebSocketServer, type RawData, type WebSocket } from 'ws'

import type { ControlMode, HelperMessage, Modifier, SignUpForm, SignUpState, StudioMessage } from '../src/features/live-browser/protocol.ts'
import { isModifier, LIVE_BROWSER_PORT, MODIFIERS, toPagePoint } from '../src/features/live-browser/protocol.ts'
import { loadScriptEnv } from './env.ts'

const env = loadScriptEnv()

/* Only Studio pages can connect. Without this check any web page could control the signed-in browser. */
const STUDIO_ORIGINS = new Set([
  'http://localhost:3200',
  'https://staging.perfect-genlabs.com',
  'https://studio.perfect-genlabs.com',
  ...env.liveBrowserOrigins,
])

const profile = fileURLToPath(new URL('../.chrome-profile', import.meta.url))

type HelperState = {
  mode: ControlMode
  step: string
  page: Page | null
  cdp: CDPSession | null
  size: { width: number; height: number }
  lastFrame: HelperMessage | null
  waiters: (() => void)[]
}

const state: HelperState = {
  mode: 'script',
  step: 'Abrir el navegador',
  page: null,
  cdp: null,
  size: { width: 1280, height: 800 },
  lastFrame: null,
  waiters: [],
}

const server = new WebSocketServer({
  host: '127.0.0.1',
  port: LIVE_BROWSER_PORT,
  verifyClient: ({ origin }: { origin: string }) => STUDIO_ORIGINS.has(origin),
})

function broadcast(message: HelperMessage) {
  const text = JSON.stringify(message)
  for (const client of server.clients) {
    if (client.readyState === client.OPEN) client.send(text)
  }
}

function sendStatus() {
  broadcast({ type: 'status', mode: state.mode, step: state.step, url: state.page?.url() ?? '' })
}

function setMode(mode: ControlMode) {
  state.mode = mode
  if (mode === 'script') state.waiters.splice(0).forEach((resume) => resume())
  sendStatus()
}

/* One automation step. In person mode the script waits here until the Studio gives control back. */
async function step(name: string, action: (page: Page) => Promise<void>) {
  if (state.mode === 'person') await new Promise<void>((resume) => state.waiters.push(resume))
  state.step = name
  sendStatus()
  if (state.page) await action(state.page)
}

/* The screencast follows one page. A new tab (a popup) becomes the shown page. */
async function show(page: Page, context: BrowserContext) {
  await state.cdp?.detach().catch(() => undefined)
  state.page = page
  const cdp = await context.newCDPSession(page)
  state.cdp = cdp
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    state.size = { width: metadata.deviceWidth, height: metadata.deviceHeight }
    state.lastFrame = { type: 'frame', data, ...state.size }
    broadcast(state.lastFrame)
    void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined)
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 70, maxWidth: 1600, maxHeight: 1000 })
  page.on('framenavigated', (frame) => frame === page.mainFrame() && sendStatus())
  page.on('close', () => {
    const last = context.pages().at(-1)
    if (state.page === page && last) void show(last, context)
  })
  sendStatus()
}

const held = new Set<Modifier>()

/* Puts the page's modifier keys in the state that the Studio reports, before a key that is not a modifier. */
async function syncModifiers(page: Page, wanted: Modifier[]) {
  for (const name of MODIFIERS) {
    if (wanted.includes(name) && !held.has(name)) await page.keyboard.down(name)
    if (!wanted.includes(name) && held.has(name)) await page.keyboard.up(name)
  }
  held.clear()
  wanted.forEach((name) => held.add(name))
}

async function press(page: Page, { action, key, modifiers }: Extract<StudioMessage, { type: 'key' }>) {
  if (isModifier(key)) {
    if (action === 'down') held.add(key)
    else held.delete(key)
  } else {
    await syncModifiers(page, modifiers)
  }
  try {
    await (action === 'down' ? page.keyboard.down(key) : page.keyboard.up(key))
  } catch {
    // A character that patchright does not know as a key, for example "ñ", goes in as text.
    if (action === 'down' && Array.from(key).length === 1) await page.keyboard.insertText(key)
  }
}

/* The Instagram sign-up form has three comboboxes. Only the open list is visible, so the visible options are its
   items. The page also has a hidden language <select>, whose options the filter removes. The waits are fixed: they give
   each list time to open. */
const OPEN_WAIT_MS = 300
const CLICK_TIMEOUT_MS = 5000

async function choose(page: Page, field: RegExp, pickOption: (options: Locator) => Locator) {
  await page.getByRole('combobox', { name: field }).click({ timeout: CLICK_TIMEOUT_MS })
  await page.waitForTimeout(OPEN_WAIT_MS)
  await pickOption(page.getByRole('option').filter({ visible: true })).click({ timeout: CLICK_TIMEOUT_MS })
  await page.waitForTimeout(OPEN_WAIT_MS)
}

async function fillBirthday(page: Page, birthday: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthday)
  if (!match) throw new Error(`Bad birthday "${birthday}".`)
  const [, y = '', m = '', d = ''] = match
  const [year, month, day] = [y, Number(m), Number(d)]
  const before = state.step
  state.step = 'Rellenando la fecha de nacimiento'
  sendStatus()
  try {
    // Months and days are in calendar order, so the position works in every language.
    await choose(page, /month|mes/i, (options) => options.nth(month - 1))
    await choose(page, /day|día/i, (options) => options.nth(day - 1))
    await choose(page, /year|año/i, (options) => options.filter({ hasText: new RegExp(`^${year}$`) }))
    state.step = before
  } catch (error) {
    // The person sees the failure in the step title and fills the date by hand.
    state.step = 'No se pudo rellenar la fecha. Rellénala a mano.'
    await page.keyboard.press('Escape').catch(() => undefined)
    throw error
  } finally {
    sendStatus()
  }
}

/* The sign-up pages, read once a second. It runs in patchright's isolated world, so the page scripts do not see it.
   Instagram keeps earlier steps in the page but hides them, so only visible elements count. Inputs are found by kind
   and order, not by their labels, because the labels change with the page language. The password value stays in the
   page: only `hasPassword` comes back. */
function readSignUpPage(): { form: SignUpForm | null; hasCodeInput: boolean } {
  const visible = (el: Element | undefined): el is HTMLElement =>
    !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'
  const all = <T extends Element>(selector: string) => [...document.querySelectorAll<T>(selector)].filter(visible)
  // The confirmation code step has one input, named "Confirmation code" (or "Código de confirmación").
  const describe = (input: HTMLInputElement) =>
    [input.getAttribute('aria-label'), input.placeholder, input.name, input.autocomplete, input.closest('label')?.innerText].join(' ')
  // The input attributes do not always name the code, so the visible page title ("Enter the confirmation code") also counts.
  const hasCodeInput =
    all<HTMLInputElement>('input').some((input) => /code|código|codigo/i.test(describe(input))) ||
    /confirmation code|c[óo]digo de confirmaci[óo]n/i.test(document.body.innerText)
  const password = all<HTMLInputElement>('input[type=password]')[0]
  if (!password) return { form: null, hasCodeInput }
  const texts = all<HTMLInputElement>('input[type=text]')
  const username = all<HTMLInputElement>('input[type=search]')[0]
  // Each list shows its label, then the chosen value on a second line.
  const chosen = (el: HTMLElement | undefined) => {
    const lines = el?.innerText.split('\n') ?? []
    return lines.length > 1 ? (lines.at(-1)?.trim() ?? '') : ''
  }
  const [month, day, year] = all<HTMLElement>('div[role=combobox]')
  const form = {
    email: texts[0]?.value ?? '',
    name: texts[1]?.value ?? '',
    username: username?.value ?? '',
    hasPassword: password.value.length > 0,
    birthday: { month: chosen(month), day: chosen(day), year: chosen(year) },
  }
  return { form, hasCodeInput }
}

const signUp: SignUpState & { seenForm: boolean; last: string } = { stage: 'none', form: null, seenForm: false, last: '' }

function signUpMessage(): HelperMessage {
  return { type: 'signup', stage: signUp.stage, form: signUp.form }
}

/* form → sent (terms) → code → done. "done" is the first Instagram page outside sign-up and login after the form. */
function stageOf(url: string, page: { form: SignUpForm | null; hasCodeInput: boolean }): SignUpState['stage'] {
  if (page.form) return 'form'
  if (page.hasCodeInput) return 'code'
  if (!signUp.seenForm) return 'none'
  if (url.includes('/accounts/emailsignup')) return 'sent'
  return url.includes('instagram.com') && !url.includes('/accounts/login') ? 'done' : 'none'
}

async function watchSignUp() {
  const page = state.page
  if (!page) return
  const read = await page.evaluate(readSignUpPage).catch(() => null)
  if (!read) return
  // Keep the last values of the form: after the Submit they are what Instagram got.
  if (read.form) {
    signUp.form = read.form
    signUp.seenForm = true
  }
  signUp.stage = stageOf(page.url(), read)
  const text = JSON.stringify(signUpMessage())
  if (text !== signUp.last) {
    signUp.last = text
    broadcast(signUpMessage())
  }
}

async function submitSignUp(page: Page) {
  const button = page.locator('form button[type=submit]').or(page.getByRole('button', { name: /^(submit|enviar|registrarte|sign up)$/i }))
  await button.first().click({ timeout: CLICK_TIMEOUT_MS })
}

/* Studio input reaches the page only in person mode. A fill runs in both modes, because the person asked for it. */
async function replay(message: StudioMessage) {
  const page = state.page
  if (message.type === 'control') return setMode(message.mode)
  if (message.type === 'fillBirthday') return page ? fillBirthday(page, message.birthday) : undefined
  if (message.type === 'submitSignUp') return page ? submitSignUp(page) : undefined
  if (!page || state.mode !== 'person') return
  if (message.type === 'text') return page.keyboard.insertText(message.text)
  if (message.type === 'key') return press(page, message)
  return point(page, message)
}

async function point(page: Page, message: Extract<StudioMessage, { type: 'mouse' | 'wheel' }>) {
  const { x, y } = toPagePoint(message, state.size)
  await page.mouse.move(x, y)
  if (message.type === 'wheel') return page.mouse.wheel(message.deltaX, message.deltaY)
  if (message.action === 'down') await page.mouse.down({ button: message.button, clickCount: message.clickCount })
  if (message.action === 'up') await page.mouse.up({ button: message.button, clickCount: message.clickCount })
}

/* Input must reach the page in the order the person typed it, so each message waits for the one before it. */
let queue = Promise.resolve()
function decodeMessage(raw: RawData): string {
  if (Array.isArray(raw)) return Buffer.concat(raw).toString()
  return raw instanceof ArrayBuffer ? Buffer.from(raw).toString() : raw.toString()
}

function enqueue(message: StudioMessage) {
  queue = queue.then(() => replay(message)).catch((error: unknown) => console.error('Input failed:', error))
}

server.on('connection', (socket: WebSocket) => {
  sendStatus()
  if (state.lastFrame) socket.send(JSON.stringify(state.lastFrame))
  socket.send(JSON.stringify(signUpMessage()))
  socket.on('message', (raw) => {
    try {
      const message: StudioMessage = JSON.parse(decodeMessage(raw))
      enqueue(message)
    } catch {
      console.error('Bad message from the Studio.')
    }
  })
})

// The settings patchright recommends: the installed Chrome, headed, no fixed viewport.
const context = await chromium.launchPersistentContext(profile, { channel: 'chrome', headless: false, viewport: null })
context.on('page', (page) => void show(page, context))
await show(context.pages()[0] ?? (await context.newPage()), context)
console.log(`Live view on ws://127.0.0.1:${LIVE_BROWSER_PORT}. Open "Navegador" in the Studio.`)

// A new Persona needs a new account, so the script opens the sign-up page, not the login page.
const SIGN_UP_URL = 'https://www.instagram.com/accounts/emailsignup/'
await step('Abrir el registro de Instagram', (page) => page.goto(SIGN_UP_URL).then(() => undefined))
await step('Esperando a la persona', async () => undefined)

const SIGN_UP_POLL_MS = 1000
const watcher = setInterval(() => void watchSignUp(), SIGN_UP_POLL_MS)

// When Chrome closes, the helper stops. Open sockets would keep the process alive, so close them too.
await new Promise((closed) => context.on('close', closed))
clearInterval(watcher)
for (const client of server.clients) client.terminate()
server.close()
