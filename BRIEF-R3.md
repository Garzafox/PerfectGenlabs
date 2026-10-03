# PROTOTYPE round 3 update — new product line + custom font (throwaway)

Read `BRIEF.md`, then `BRIEF-R2.md`, then this. **This file wins on conflicts.**
This is an UPDATE of the five existing round-2 variants (`round2/a.html` … `round2/e.html`), not a redesign:
keep each variant's concept, layout, interactions and attitude. Change what's below.

## 1. Product line is now exactly 4 products
Real data for all four: `_content/productos-2026.md` (transcribed from the tub labels — use it verbatim).

| Product | Key front claims | Size | Porciones | Scoop |
|---|---|---|---|---|
| **Creatina** (sin sabor) | 5 g creatina monohidratada | 300 g | 60 | 5 g in 236 ml, 1–2×/día |
| **Electrolitos** (Citrus Punch) | 1060 mg mezcla de electrolitos · 500 mg taurina | 400 g | 50 | 8 g in 296 ml, 1–2×/día |
| **Colágeno** (sin sabor) | 5 g colágeno hidrolizado · 300 mg vit C · 300 µg biotina | 201 g | 30 | 6.7 g in 236 ml, mañanas, 1–2×/día |
| **Colágeno Berry** | same actives, sabor berry | 300 g | 30 | 10 g in 236 ml, mañanas, 1–2×/día |

- **Remove every trace** of B + 2.0, the old Colágeno ($600), I.D. PRE, LpCin, AGE: products, prices, ingredients (guaraná, canela, resveratrol…),
  goals that only existed for them (e.g. "eventos y fines de semana", "bajar grasa"), compare presets, stacks, WhatsApp texts, counters, old bottle photos.
- **No prices** for any product → "Precio por WhatsApp". Totals become "Arma tu pedido por WhatsApp"-style CTAs, not sums.
- Treat the two Colágenos as **one product with two flavors/sizes** where that reads better (flavor toggle Sin sabor / Berry), but both must be orderable.
- Goals to map to (adapt names to the variant): **Fuerza y potencia** (Creatina) · **Hidratación y rendimiento** (Electrolitos) ·
  **Articulaciones, tendones y piel / recuperación** (Colágeno) · optionally **Día de entrenamiento completo** (the three together).
  Stacks: Creatina + Electrolitos (same shaker, train days), Creatina + Colágeno, all three. Mark stack reasoning `data-review="nutriologo"`.
- Education lines ("por qué importa") for the new ingredients are allowed under the BRIEF-R2 education rule and must be marked `data-review="nutriologo"`:
  creatina monohidratada, sodio/potasio/magnesio (electrolitos perdidos en el sudor), taurina, colágeno hidrolizado tipo 1, L-lisina, vitamina C (formación de colágeno),
  biotina, zinc, vitamina D3. One or two conservative sentences each.
- Nutrition tables: use the real values; for Electrolitos show only the per-porción column for sodio/taurina/potasio/magnesio (label typo, see data file).

## 2. Product imagery: draw the four tubs
There are no clean product photos. Draw each tub in CSS/SVG (no old bottle photos, no `assets/product/*`, no `slide-*.jpg`):
matte black lid + body, yellow leopard label (`--leo-sp`/`--leo-wr`/`--foil` layers from BRIEF-R2), black ragged slab with the product name in **PGL Zarpazo**,
the small figures row, logo, "N PORCIONES" badge. Proportions: Electrolitos tall, Creatina medium, both Colágenos short and wide (see
`assets/new-branding/linea-completa-reference.jpg`). Make one reusable tub component per variant with per-product data.
Reference fronts: `assets/new-branding/{creatina,electrolitos,colageno-sinsabor,colageno-berry}-front-reference.jpg`, line-up: `linea-completa-reference.jpg`.

## 3. Custom font: PGL Zarpazo
Our recreation of the tub lettering: `assets/fonts/zarpazo.woff2` (all caps, lowercase maps to caps, includes Á É Í Ó Ú Ñ Ü, digits, basic punctuation).
```css
@font-face{font-family:"PGL Zarpazo";src:url(../assets/fonts/zarpazo.woff2) format("woff2");font-display:swap}
```
- **Replace** every brush face in the variant (Protest Revolution, Creepster, Metal Mania, Knewave, etc.) with PGL Zarpazo and drop their Google Fonts links.
- Product-name treatment (like the tubs): white fill, thick black outline (`-webkit-text-stroke:.07em #111; paint-order:stroke fill`), on a ragged black slab;
  `line-height` ~.95 and leave room below for the claw drips (they hang ~0.3em under the baseline).
- Letter accents per product (wrap specific letters in spans):
  Electrolitos → the "T"s get a red `#D8263A` inner outline/shadow, "CITRUS PUNCH" in red Zarpazo;
  Colágeno sin sabor → "Á", "G", "O" filled with yellow leopard (`background-clip:text` with the leopard layers) instead of white;
  Colágeno Berry → "C", "G", final "O" filled berry red `#C0263F` fading to violet `#7B3FA8` (bright enough to read on the black slab), "SABOR BERRY" in red Zarpazo;
  Creatina → all white.
- Also usable for big brand moments (sparingly). Body/UI type stays as each variant already has it.

## Unchanged
Everything else in BRIEF-R2: `#FCEF00`, leopard layers, sharp edges, micro-interactions, reduced motion, 1440/390 with no horizontal scroll,
WhatsApp CTAs, the "Textos educativos en revisión…" note, ~80px clear at the bottom, Aviso de privacidad URL.
Address: use the website's (Gral. Porfirio Díaz 1000, Local 3, Zona Los Callejones…) in contact sections; the label's "Local 2, Centro" is an open question for the owner.
