# PROTOTYPE round 9 — C wins; merge in the best of A and B (throwaway)

The owner chose **C — Tablero** (`prototype/round3/c.html`). This round edits **only `c.html`**, in place.
Round-8 copies of all three files are in `prototype/round3/_v2/` (read-only; use `_v2/a.html` and `_v2/b.html` as the sources to port from).
`BRIEF-R7.md` (copy law, notices, price/cart, verification) and `BRIEF-R8.md` still apply. **This file wins on conflicts.**
Keep everything in C that isn't mentioned here.

## 1. Desktop only: add three sections from A and B
On **desktop only** (viewport ≥ 1024 px wide), C gets these sections, ported to look like they do in A/B today (the owner sent screenshots of
exactly these). Below 1024 px (tablet and phone) they're not rendered, and C stays as it is now.
1. **A's "Cómo leer la etiqueta"** (`_v2/a.html`, `#leer`): the desktop version only — the Electrolitos label with left-side callouts,
   the chip grid and the black explanation card on the right, on its white paper background. Hover/tap a chip or label line highlights both.
2. **B's "Lo que hay dentro" glossary** (`_v2/b.html`, `#ingredientes`): the desktop 3-column version — ingredient chips grouped
   (Compuestos / Minerales / Vitaminas / Endulzantes y otros), the connector lines, the yellow-leopard-framed definition card with the
   product/cantidad/lugar table, and the "Dónde está" product column with mini tubs (product order shuffled per BRIEF-R8 §1.2).
3. **B's "Preguntas frecuentes" + "Escríbenos" contact** (`_v2/b.html`, `#preguntas`): the FAQ card grid on the left and the
   yellow-leopard-framed contact card on the right. On desktop this **replaces** C's own preguntas and contact sections. Keep
   `tel:+528180124362`, `wa.me/528180124362`, the address, email, privacy link and the founder placeholder line.

Suggested desktop order: Tienda → Tablero → Cómo leer la etiqueta → Lo que hay dentro → Cómo prepararlo → Preguntas + Contacto → footer.
Each is a full-height section (BRIEF-R8 §1.5) and must fit 1440×900 without inner scrolling.
Namespace the ported CSS/JS (prefix classes and ids, e.g. `lx-` / `gx-` / `qx-`) so nothing collides with C's existing styles or scripts.
Use C's tokens where the look is the same; don't change C's existing sections to match A/B.

## 2. Scoop section: A's segmented control
In C's "Cómo prepararlo" (scoop) section, replace the current product switch with **A's sliding segmented control** (the one in A's first
section, next to "Cuatro etiquetas": the selection slides between options with A's animation and styling). Use it on every device
(it may wrap to 2×2 on phones the way A does). Order stays shuffled.

## 3. Nav: every link must be able to become active
Today "Cómo prepararlo" and "Preguntas" are one section but the nav shows two links, so one is never highlighted. Every nav item must map to
exactly one section, and the scroll-spy must highlight each one as you scroll through it, on every device. On desktop the nav also
lists the new sections (e.g. Tienda · Tablero · Etiqueta · Ingredientes · Preparar · Preguntas · Contacto); on tablet/phone only the
sections that exist there. Links to sections hidden at that width must not be shown. Every link lands correctly from the top, middle and bottom.

## 4. Phone fixes
1. **Product carousel pager is broken:** the yellow active dot doesn't move after you swipe past the first product. The dots must follow
   the visible card (scroll-based, e.g. IntersectionObserver or scrollLeft / card width), and tapping a dot scrolls to its card.
2. **The "Cuatro botes. Todo a la vista." title takes too much space:** at 390 px it must be **one line**. Shorten it and/or size it to
   fit, without dropping below the display-size floor.

## 5. Cart
1. **Totals go below all products:** order is free-shipping progress → cart lines → "Agrega otro producto" cross-sell → subtotal /
   envío / total → leyenda → "Finalizar pedido por WhatsApp" → seller info.
2. **Put the leyenda back in the cart on phones too** (this reverses BRIEF-R8 §1.8). Same small fine-print style as elsewhere.
3. **Seller info block (bottom of the cart) is too visible and too tall on phones.** Make it quieter and more compact: smaller (≥ 11 px),
   muted but still readable (contrast ≥ 4.5:1 on its background), tighter line-height, fewer lines (e.g. run it inline with "·" separators).
   It must stay visible without any tap (LFPC: seller data before purchase); no accordions or "ver más".
4. **Desktop: the "Agregaste…" confirmation toast sits in the bottom-right corner** (it must not cover the cart button or the CTA you
   just pressed). Phone placement stays as it is.

## 6. Verify (as in BRIEF-R7 §6 / BRIEF-R8 §3)
- `python3 prototype/round3/_cumplimiento/revisar.py c.html` from the repo root: **0 errors**, no accordion warning.
- Headless Chrome/Playwright on your own server (not the shared in-app browser), at 1440×900, 1280×800, 1024×768, 820×1180 and 390×844:
  - screenshots of every section;
  - the new sections appear at ≥ 1024 px and not below;
  - no horizontal scroll anywhere, including the cart;
  - every nav item gets highlighted while you scroll and lands correctly;
  - the phone pager follows swipes and taps;
  - the phone title is one line;
  - the cart order and leyenda are as in §5, and the desktop toast is bottom-right;
  - every add button still works.
