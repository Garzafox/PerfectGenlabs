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
