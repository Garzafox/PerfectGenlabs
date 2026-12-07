import { readFileSync } from 'node:fs'
import { join } from 'node:path'

async function signIn(page, base, email, password) {
  await page.goto(`${base}/sign-in`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(3000)
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña').fill(password)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.waitForURL((url) => !url.pathname.startsWith('/sign-in'))
}

async function pick(page, scope, label, option) {
  await scope.getByRole('button', { name: new RegExp(label) }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

async function createPersona(page, base, name, handle) {
  await page.goto(`${base}/personas`, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Nueva Persona' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Ciudad').fill('Monterrey')
  await dialog.getByLabel('Origen').fill('mexicana')
  await dialog.getByLabel('Nombre', { exact: true }).fill(name)
  await dialog.getByLabel('Usuario de Instagram').fill(handle)
  await pick(page, dialog, 'Día', '12')
  await pick(page, dialog, 'Mes', 'marzo')
  await pick(page, dialog, 'Año', '1995')
  await dialog.getByRole('button', { name: 'Crear Persona' }).click()
  await page.getByRole('status').first().waitFor()
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).click()
}

export default {
  app: 'social-media',
  async run({ page, base, stateDir, shot, check }) {
    const password = readFileSync(join(stateDir, 'admin-password'), 'utf8').trim()
    const suffix = String(Date.now() % 100000)
    const name = `Ada Connect ${suffix}`
    const handle = `ada.connect${suffix}`
    await signIn(page, base, 'verify-admin@example.test', password)
    await createPersona(page, base, name, handle)
    await shot('persona list with the new Persona')

    await page.getByRole('button', { name: `Acciones para ${name}` }).click()
    const connect = page.getByRole('menuitem', { name: 'Conectar Instagram' })
    check('the admin menu offers "Conectar Instagram"', (await connect.count()) === 1)
    await shot('admin menu with the connect action')
    await connect.click()
    await page.getByRole('dialog').getByText(`@${handle}`).waitFor()
    await shot('connect dialog')

    let metaUrl = ''
    await page.route('https://www.facebook.com/**', async (route) => {
      metaUrl = route.request().url()
      await route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Meta sign-in (stub, not called)</h1>' })
    })
    await page.getByRole('button', { name: 'Continuar a Meta' }).click()
    await page.waitForURL(/facebook\.com/)
    const params = new URL(metaUrl).searchParams
    check('the browser goes to the Meta dialog', metaUrl.startsWith('https://www.facebook.com/v27.0/dialog/oauth'), metaUrl.split('?')[0])
    check('the URL has a state of 43 characters (256 bits)', (params.get('state') ?? '').length === 43)
    check('the URL has the configuration and the redirect URI', params.get('config_id') !== null && params.get('redirect_uri') !== null)
    check('the URL holds no token and no app secret', !params.has('access_token') && !params.has('client_secret'))
    const state = params.get('state') ?? ''

    await page.goto(`${base}/instagram/callback?code=forged-code&state=forged-state`, { waitUntil: 'networkidle' })
    await page.getByRole('alert').waitFor()
    const forged = await page.getByRole('alert').innerText()
    check('a state that the portal did not make is refused', /no empezó en esta sesión/.test(forged), forged)
    check('the callback removes code and state from the address bar', !/code=|state=/.test(page.url()), page.url())
    await shot('forged state refused')

    await page.goto(`${base}/instagram/callback?error=access_denied&state=${state}`, { waitUntil: 'networkidle' })
    const denied = await page.getByRole('alert').innerText()
    check('a denied Meta answer shows the denied text', /Meta no dio acceso/.test(denied), denied)
    await shot('denied answer')

    await page.goto(`${base}/instagram/callback?code=real-looking-code&state=${state}`, { waitUntil: 'networkidle' })
    await page.getByRole('alert').waitFor()
    const exchange = await page.getByRole('alert').innerText()
    check('the real state reaches the code exchange; the fake Meta app fails there', /Meta no aceptó la conexión/.test(exchange), exchange)
    await shot('valid state, exchange refused by Meta for the fake app')

    await page.goto(`${base}/instagram/callback?code=real-looking-code&state=${state}`, { waitUntil: 'networkidle' })
    await page.getByRole('alert').waitFor()
    const reused = await page.getByRole('alert').innerText()
    check('the same state is refused the second time', /no empezó en esta sesión/.test(reused), reused)
    await shot('reused state refused')
  },
}
