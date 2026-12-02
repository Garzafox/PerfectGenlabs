import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const watchPage = (page: Page) => {
  const problems: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()} ${message.location().url}`)
  })
  page.on('request', (request) => {
    const { protocol, hostname } = new URL(request.url())
    if (protocol.startsWith('http') && hostname !== '127.0.0.1') problems.push(`outside request: ${request.url()}`)
  })
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
  return problems
}

const answerSignedOut = (page: Page) => page.route('**/api/auth/get-session', (route) => route.fulfill({ json: null }))

test('the sign-in page loads with its form', async ({ page }) => {
  const problems = watchPage(page)
  await answerSignedOut(page)
  const response = await page.goto('/sign-in')
  expect(response?.status()).toBe(200)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByLabel(/email|correo/i)).toBeVisible()
  await expect(page.locator('input[type="password"]')).toBeVisible()
  await expect(page.getByRole('button', { name: /sign in|iniciar|entrar/i })).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(problems).toEqual([])
})

test('a signed-out visitor to the home page is sent to sign-in', async ({ page }) => {
  await answerSignedOut(page)
  await page.goto('/')
  await expect(page).toHaveURL(/\/sign-in/)
  await expect(page.locator('input[type="password"]')).toBeVisible()
})
