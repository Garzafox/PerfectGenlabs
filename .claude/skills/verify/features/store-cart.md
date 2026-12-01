# Store and cart (`apps/web`)

## Sub-features

- Add a product to the cart from the product card.
- Cart drawer: quantity buttons, remove, free-shipping progress.
- Cart count in the header.

## How to get to it (user POV)

1. Open `/`. Reject the cookie banner.
2. Press "Agregar al carrito" on a product card.
3. Press "Carrito" in the header. The drawer "Tu carrito" opens.

## Driving it with patchright

- Flow: `node .claude/skills/verify/scripts/drive.mjs web-cart`.
- Handles: button `Agregar al carrito: <product>`, button `Carrito`, dialog `Tu carrito`, status `Cantidad de <product>`, buttons `Agregar uno de <product>` and `Quitar <product>`.
- End state that proves it: quantity 1, then 2, header count `2`, then the line is gone and the count is `0`.

## Gotchas

- The cookie banner covers the page. The flow rejects it first.
- Product names change case between the card and the cart. Match with `/creatina/i`.
- `Quitar uno de` and `Quitar` both match a loose pattern. Use `^Quitar (?!uno)`.
- Checkout (Stripe) is not part of this flow. It needs Stripe keys that the local copy does not have.
