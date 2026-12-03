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
  page.on('requestfailed', (request) => problems.push(`requestfailed: ${request.url()}`))
  return problems
}

const sitemapPaths = async (page: Page) => {
  const response = await page.request.get('/sitemap.xml')
  expect(response.status()).toBe(200)
  const xml = await response.text()
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1] ?? '').pathname)
}

test('the home page loads with no errors', async ({ page }) => {
  const problems = watchPage(page)
  const response = await page.goto('/')
  expect(response?.status()).toBe(200)
  await expect(page.getByRole('main')).toBeVisible()
  await expect(page.getByRole('button', { name: /Carrito/ })).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(problems).toEqual([])
})

test('every page of the sitemap answers 200 and renders', async ({ page }) => {
  const paths = await sitemapPaths(page)
  expect(paths.length).toBeGreaterThan(1)
  for (const path of paths) {
    const problems = watchPage(page)
    const response = await page.goto(path)
    expect(response?.status(), path).toBe(200)
    await expect(page.getByRole('main'), path).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect(problems, path).toEqual([])
  }
})

test('the cart opens empty, takes a product and closes', async ({ page }) => {
  const problems = watchPage(page)
  await page.goto('/')
  await page.getByRole('button', { name: /Carrito/ }).click()
  const cart = page.getByRole('dialog', { name: 'Tu carrito' })
  await expect(cart).toBeVisible()
  await expect(cart.getByText('Tu carrito está vacío')).toBeVisible()
  await cart
    .getByRole('button', { name: /^Agregar .* al carrito/ })
    .first()
    .click()
  await expect(cart.getByRole('button', { name: /^Quitar uno de / })).toBeVisible()
  await cart.getByRole('button', { name: 'Cerrar carrito' }).click()
  await expect(cart).toBeHidden()
  expect(problems).toEqual([])
})

test('robots.txt answers 200', async ({ request }) => {
  const response = await request.get('/robots.txt')
  expect(response.status()).toBe(200)
})

test('every response carries the security headers, and pages a report-only CSP with their nonce', async ({ request }) => {
  for (const path of ['/', '/robots.txt', '/sitemap.xml', '/healthz', '/fonts/tina.woff2']) {
    const headers = (await request.get(path)).headers()
    expect(headers['strict-transport-security'], path).toBe('max-age=31536000')
    expect(headers['x-content-type-options'], path).toBe('nosniff')
    expect(headers['referrer-policy'], path).toBe('strict-origin-when-cross-origin')
    expect(headers['permissions-policy'], path).toContain('camera=()')
    expect(headers['content-security-policy'], path).toBe("frame-ancestors 'self'")
  }
  const page = await request.get('/')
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
