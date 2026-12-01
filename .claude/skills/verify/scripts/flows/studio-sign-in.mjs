import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export default {
  app: 'social-media',
  async run({ page, base, stateDir, shot, check }) {
    const email = 'verify-admin@example.test'
    const password = readFileSync(join(stateDir, 'admin-password'), 'utf8').trim()

    await page.goto(`${base}/sign-in`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(3000)
    await page.goto(`${base}/settings/users`, { waitUntil: 'networkidle' })
    await page.waitForURL(/\/sign-in/)
    check('a signed-out visit to /settings/users goes to /sign-in', /\/sign-in/.test(page.url()), page.url())
    await shot('sign-in page after the guard redirect')

    await page.getByLabel('Correo').fill(email)
    await page.getByLabel('Contraseña').fill('wrong-password-for-the-check')
    await page.getByRole('button', { name: 'Entrar' }).click()
    await page.getByRole('alert').waitFor()
    check('a wrong password keeps the user on /sign-in with an alert', /\/sign-in/.test(page.url()) && (await page.getByRole('alert').count()) > 0, page.url())
    await shot('wrong password refused')

    await page.getByLabel('Contraseña').fill(password)
    await page.getByRole('button', { name: 'Entrar' }).click()
    await page.waitForURL((url) => !url.pathname.startsWith('/sign-in'))
    await shot('signed in')
    check('sign-in leaves /sign-in', !/\/sign-in/.test(page.url()), page.url())

    await page.getByRole('link', { name: 'Usuarios' }).first().click()
    await page.getByRole('heading', { name: 'Usuarios', level: 1 }).waitFor()
    await shot('users page')
    check('the users page lists the admin', (await page.getByText(email).count()) > 0)
    check('the admin row is marked as the current user', (await page.getByText('Tú', { exact: true }).count()) > 0)
    check('the admin is active', (await page.getByText('Activo', { exact: true }).count()) > 0)
  },
}
