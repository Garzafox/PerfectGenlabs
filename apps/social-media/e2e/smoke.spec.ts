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

test('every response carries the security headers, and pages a report-only CSP with their nonce', async ({ request }) => {
  for (const path of ['/sign-in', '/healthz', '/fonts/sofia-sans-latin.woff2']) {
    const headers = (await request.get(path)).headers()
    expect(headers['strict-transport-security'], path).toBe('max-age=31536000')
    expect(headers['x-content-type-options'], path).toBe('nosniff')
    expect(headers['referrer-policy'], path).toBe('strict-origin-when-cross-origin')
    expect(headers['permissions-policy'], path).toContain('camera=()')
    expect(headers['content-security-policy'], path).toBe("frame-ancestors 'none'")
  }
  const page = await request.get('/sign-in')
  const policy = page.headers()['content-security-policy-report-only'] ?? ''
  const nonce = /'nonce-([^']+)'/.exec(policy)?.[1]
  expect(nonce).toBeTruthy()
  const scripts = [...(await page.text()).matchAll(/<script\b[^>]*>/g)].map((match) => match[0])
  expect(scripts.length).toBeGreaterThan(0)
  for (const script of scripts) expect(script).toContain(`nonce="${nonce}"`)
  expect(page.headers()['content-type']).toBe('text/html; charset=utf-8')
})

test('the CSP report endpoint takes a report', async ({ request }) => {
  const response = await request.post('/api/csp-report', {
    headers: { 'content-type': 'application/csp-report' },
    data: { 'csp-report': { 'effective-directive': 'img-src', 'blocked-uri': 'https://example.org/x.png' } },
  })
  expect(response.status()).toBe(204)
})
