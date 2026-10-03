# PROTOTYPE round 8 — iterate the three round-3 variants (throwaway)

Same three files, improved in place: `prototype/round3/a.html` (Etiqueta), `b.html` (Ingredientes), `c.html` (Tablero).
The previous versions are kept in `prototype/round3/_v1/` for comparison — don't edit those.
`BRIEF-R7.md` still applies in full (copy law, required notices, price/cart, verification). **This file wins on conflicts.**
The owner liked all three; this round fixes what they flagged. Keep everything not mentioned.

## 1. All variants
1. **Tubs: one size.** All four tubs are physically identical: **10.5 cm tall × 9 cm diameter** (height/width ≈ 1.17, lid included).
   Draw every tub with exactly the same proportions and size (no tall Electrolitos / wide Colágenos anymore).
2. **Random product order.** Every place that lists the products (selectors, tiles, board rows, spotlights, glossary product column, cart
   suggestions) uses an order shuffled once per page load (Fisher–Yates), so no product gets a first- or middle-position bias. The two
   Colágenos may stay adjacent to each other if your layout groups them, but the group's position is shuffled too. Support `?orden=fijo`
   for a fixed order (for testing/screenshots).
3. **Call-to-action with moving spots.** The main buy button ("Agregar al carrito") carries the leopard spots, and the spots drift slowly
   inside the button to pull the eye to it (e.g. animated `background-position` of the spot layers; pause on hover/focus; static under
   `prefers-reduced-motion`). It must stay readable: the label sits on a black slab or the button keeps enough contrast. Make it the one
   eye-catching thing in each product block — tone down other loud colour around it (A was "too much colour, hard to find the CTA").
4. **Phone links:** `tel:+528180124362` for every call link; WhatsApp `https://wa.me/528180124362?text=…` (no `521…`).
5. **Sections use the full device height.** Every major section is at least one screen tall (`min-height: calc(100svh - header)`) on
   desktop, tablet and phone, and lays its content out to use that height (not a small block floating in empty space). Content that is
   longer than a screen may grow, but don't leave half-empty screens.
6. **No accordions** (the owner dislikes them; C's open/close animation was "bad"). FAQs and long info must be shown another way:
   e.g. a question list + answer panel, tabs/segmented control, side-by-side cards, a horizontal snap row with every answer visible.
7. **Compact footer** (A's was "huge" on phone and desktop): ≤ ~120 px tall on desktop, ≤ ~220 px on phone, still with the leyenda,
   "Aliméntate sanamente y haz ejercicio", privacy link and legal line.
8. **Cart:**
   - **Cross-sell inside the cart:** list the products not yet in the cart with a quick "+ Agregar" (and the free-shipping nudge).
   - **On phones, remove the long leyenda from the cart panel** (owner request: it takes too much space and the leyenda is next to every
     product price on the page). Keep it in the cart on tablet/desktop.
   - Adding must give clear feedback on every device (count bump + a short confirmation or opening the cart), and must work for every
     product, repeatedly, from every add button on the page. Test it hard (see §3).
9. No top tickers / moving banners that compete with the CTA for attention (A's top scroller "drags the attention away from the CTA").

## 2. Per variant
**A — Etiqueta** (`round3/a.html`)
- Keep: the segmented control next to "Cuatro etiquetas" (selection style and animation are loved), add-to-cart in the first section,
  the desktop "Cómo leer la etiqueta", the contact section.
- **Fix the phone "Cómo leer la etiqueta"**: today the user must scroll down and up in a loop to interact (chips at the top, label below).
  Make it a self-contained phone pattern where the control, the highlighted label line and its explanation are all visible together
  (e.g. step-through: prev/next or swipe moves line by line, showing the label crop with that line highlighted and its explanation right
  under it — no scrolling to interact).
- CTAs: subtler overall palette, spotted CTA as the focus (§1.3). Remove the top ticker. Compact footer. Full-height sections.

**B — Ingredientes** (`round3/b.html`)
- Keep: desktop ingredient section (loved), subtle colours, contact, the Creatina and Electrolitos cards (make Colágeno's card match them).
- **Add-to-cart in the first section** (it's missing) — e.g. the three formula cards each get price + spotted CTA + leyenda.
- **First section on phones looks bad** — redesign it phone-first.
- **Ingredient glossary on phones needs another approach** (the formula switch + carousel "loses its charm"). Find a phone pattern that
  keeps the desktop's idea — ingredients ↔ products relationship and a big readable definition — e.g. a vertical "ingredient strip" with
  product dots and the definition revealed in place, or product-first stacks; your call, no accordions.

**C — Tablero** (`round3/c.html`)
- Keep: the cards, the envío block, the scoop/preparation part, the matrix, the label drawer, how easy it is to buy, contact.
- **Card separation:** it's hard to tell where one card ends and the next begins — give each card a clear boundary/gap.
- **Drawer → product detail:** make the whole card open the label (not just the image) and make it obvious (a visible "Ver etiqueta"
  button + hover/press states), while the add-to-cart button keeps working on its own.
- **Label drawer broken on phones:** the nutrition table overflows the right edge — fit it to 390 px (wrap/stack columns), no horizontal
  scroll inside the drawer.
- **Matrix:** drop the "Un solo ingrediente" column. **On phones the "tablero" must look like a table** (today it's chips + rows): e.g. a
  real compact table with products as columns and facts as rows, or a sticky-first-column table — readable at 390 px without zooming.
- **Email doesn't fit** in the phone contact section — fix the overflow.
- No accordions in Preguntas (§1.6).
- **Cart bug:** the owner hit a bug adding products to the cart (their message was cut off). Test thoroughly: every add button, repeated
  adds, adding from off-screen carousel tiles on phone, adds while the drawer is open, quantities, removing, the two Colágenos separately,
  the WhatsApp text and totals; fix anything wrong and report what you found.

## 3. Verify
- Copy checker (now also checks `tel:+528180124362`, `wa.me/528180124362`, and warns on accordions): **zero errors**, and no accordion warning.
- Headless Chrome/Playwright on your own server at **1440×900, 820×1180, 390×844**: screenshots of every section; each section ≥ one
  screen; no horizontal scroll (also inside drawers); random order works (reload twice) and `?orden=fijo` works; the CTA spots move and
  stop under reduced motion; cart tests per §1.8/§2-C; nav links land from top/middle/bottom.
