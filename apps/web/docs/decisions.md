# Design decisions (from the prototype)

The redesign was explored as a throwaway prototype. All variants, briefs, tools and assets are kept in
[`prototype/`](../prototype/README.md), the primary source. Run `pnpm prototype` and open http://localhost:4321/.

## Verdict

- **Homepage: round-3 C "Tablero"** (`prototype/round3/c.html`).
  - **Order:** Tienda (4 product cards) → Tablero (comparison table) → Etiqueta (how to read a label, desktop) → Ingredientes
    (glossary, desktop) → Cómo prepararlo → Preguntas + Contacto → compact footer.
  - **Layout:** full-height sections; no accordions, no top tickers; the products are listed in random order on every load (no position bias).
- **Tubs: Blender renders** (prototype variant E) in cards, line-up, Tablero, glossary and cart, with a hover quarter-turn from a
  36-frame turntable.
  - The **"Ver etiqueta" drawer** uses variant B's 3D label reader (three.js), loaded only when the drawer opens, with spin, panel
    snaps and zoom so the back label is readable.
- **Typeface: PGL Tina** (`public/fonts/tina.woff2`), traced from the tubs. It is used only for product names, with letter-spacing 0
  so the whole-word logos fire, at ≥ 20px.
- **Colour:** yellow `#FCEF00` and black. Leopard spots with a metallic-blue rim are used as frames and accents, never as a full-screen field.
- **Buy button:** "Agregar al carrito" carries slowly drifting leopard spots, and it is the one moving thing near a product.
- **Cart:** in-memory cart that ends in "Finalizar pedido por WhatsApp" (`wa.me/528180124362`).
  - Shipping: free when buying 3 or more products, $500 MXN for 1–2 (placeholder; `ENVIO`, `ENVIO_GRATIS_DESDE` in `src/data/negocio.ts`).
  - Price placeholder: $1,000 MXN per product, IVA incluido (`PRECIO` in `src/data/negocio.ts`).

## Product facts

- All four tubs are physically identical: **10.5 cm × 9 cm**. The older, taller Electrolitos tub is being resized.
- Lettering accents match the printed tubs:
  - Creatina: all white.
  - Electrolitos: red-edged T's, with "CITRUS PUNCH" in red.
  - Colágeno sin sabor: leopard-filled C, G and final O.
  - Colágeno Berry: berry-filled C, G and final O.
- Label content: [`productos.md`](productos.md).

## Copy & legal (non-negotiable)

Products are _suplementos alimenticios_: describe composition, ingredients, preparation, storage, price and shipping, never effects
on the body. See [`mexico-suplementos-publicidad.md`](mexico-suplementos-publicidad.md).

- **Leyenda under every price/CTA:** full size (≈16px), bold, uppercase, never fine print. It also appears in the cart on every
  device and in the footer. Use the `.leyenda` class.
- **Address**, as printed on the labels: Porfirio Díaz No. 1000, Local 2, Centro, San Pedro Garza García, Nuevo León, C.P. 66230.
- **Contact:** phone links `tel:+528180124362`; ventas@perfectgenlabs.com.mx; privacy notice link.
- **Colágeno:** never state a daily frequency.
- **Other legal items** (COFEPRIS permit, GMP certificate, barcode digits, final prices) are documented by the owner.
- **Compliance checker:** ported from the prototype as `scripts/revisar-copy.py` (`pnpm check:copy <url>`); it must report 0 errors.
  Its rules live in `src/data/reglas-copy.json`: `pnpm test` runs them over every string in `src/data`, and CI runs the checker
  on the homepage and every página de producto of a production build.

## Not chosen

Round-3 A (Etiqueta) and B (Ingredientes); round 2; bottle variants A, C, D, F and G (G showed that the existing photos can't be used as
product shots; a photo-shoot guide is in `prototype/botes/g/sesion-de-fotos.md`).
