export default {
  app: 'web',
  async run({ page, base, shot, check }) {
    await page.goto(`${base}/`)
    await page.getByRole('button', { name: 'Rechazar' }).click()
    await shot('home with the four products')

    const add = page.getByRole('button', { name: /Agregar al carrito.*creatina/i }).first()
    await add.scrollIntoViewIfNeeded()
    await add.click()
    await shot('after Agregar al carrito on Creatina')

    const cartButton = page.getByRole('button', { name: /Carrito/ }).first()
    await cartButton.click()
    const drawer = page.getByRole('dialog', { name: 'Tu carrito' })
    await drawer.waitFor()
    await page.waitForTimeout(800)
    await shot('cart drawer open')

    check('cart drawer shows a Creatina line', (await drawer.getByText(/Creatina/i).count()) > 0)
    const quantity = drawer.getByRole('status', { name: /Cantidad de .*creatina/i })
    check('quantity of Creatina is 1', (await quantity.textContent())?.trim() === '1', await quantity.textContent())

    await drawer.getByRole('button', { name: /^Agregar uno de .*creatina/i }).click()
    check('quantity of Creatina is 2 after one more', (await quantity.textContent())?.trim() === '2', await quantity.textContent())
    await shot('quantity 2')

    const badge = (await cartButton.textContent()) ?? ''
    check('header cart count shows 2', /Carrito2productos/.test(badge), badge)

    await drawer.getByRole('button', { name: /^Quitar (?!uno).*creatina/i }).click()
    check('removing the line empties the cart', (await drawer.getByRole('status', { name: /Cantidad de .*creatina/i }).count()) === 0)
    const emptyBadge = (await cartButton.textContent()) ?? ''
    check('header cart count shows 0', /Carrito0productos/.test(emptyBadge), emptyBadge)
    await shot('cart empty again')
  },
}
