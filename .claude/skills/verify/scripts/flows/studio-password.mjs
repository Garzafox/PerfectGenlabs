import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'


async function signIn(page, base, email, password) {
  await page.goto(`${base}/sign-in`, { waitUntil: 'networkidle' })
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña').fill(password)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.waitForURL((url) => !url.pathname.startsWith('/sign-in'))
}

async function signOut(page) {
  await page.getByRole('button', { name: 'Cuenta' }).first().click()
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await page.waitForURL(/\/sign-in/)
}

export default {
  app: 'social-media',
  async run({ page, base, stateDir, shot, check }) {
    const adminEmail = 'verify-admin@example.test'
    const adminPassword = readFileSync(join(stateDir, 'admin-password'), 'utf8').trim()
    const memberEmail = `verify-member-${Date.now()}@example.test`
    const chosen = randomBytes(12).toString('base64url')

    await page.goto(`${base}/sign-in`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(3000)
    await signIn(page, base, adminEmail, adminPassword)
    check('the first admin is not sent to /change-password', !/\/change-password/.test(page.url()), page.url())

    await page.goto(`${base}/settings/users`, { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: 'Agregar usuario' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Nombre').fill('Verify Member')
    await dialog.getByLabel('Correo').fill(memberEmail)
    const temporary = (await dialog.locator('output').innerText()).trim()
    await shot('admin creates a user with a temporary password')
    await dialog.getByRole('button', { name: 'Crear usuario' }).click()
    await dialog.getByRole('status').waitFor()
    await dialog.getByRole('button', { name: 'Cerrar' }).click()
    await signOut(page)

    await signIn(page, base, memberEmail, temporary)
    await page.waitForURL(/\/change-password/)
    check('a temporary password sends the user to /change-password', /\/change-password/.test(page.url()), page.url())
    await page.getByRole('heading', { name: 'Cambia tu contraseña' }).waitFor()
    await shot('forced password change')

    await page.goto(`${base}/personas`, { waitUntil: 'networkidle' })
    await page.waitForURL(/\/change-password/)
    check('other pages send the user back to /change-password', /\/change-password/.test(page.url()), page.url())

    await page.getByLabel('Contraseña actual').fill(temporary)
    await page.getByLabel('Contraseña nueva').fill('qwertyuiop')
    await page.getByRole('button', { name: 'Cambiar contraseña' }).click()
    await page.getByRole('alert').waitFor()
    const alert = await page.getByRole('alert').innerText()
    check('a common password is refused', /contraseñas comunes/.test(alert), alert)
    await shot('common password refused')

    await page.getByLabel('Contraseña nueva').fill(chosen)
    await page.getByRole('button', { name: 'Cambiar contraseña' }).click()
    await page.waitForURL((url) => !url.pathname.startsWith('/change-password'))
    await page.waitForLoadState('networkidle')
    check('after the change the user reaches the portal', !/\/change-password|\/sign-in/.test(page.url()), page.url())
    await shot('portal after the password change')

    await page.getByRole('button', { name: 'Cuenta' }).first().click()
    check('the account panel links to the password change', (await page.getByRole('link', { name: 'Cambiar contraseña' }).count()) > 0)
    await shot('account panel with the change-password link')
  },
}
