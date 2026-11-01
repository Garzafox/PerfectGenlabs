# PROTOTYPE round 7 — three homepage variants, compliant copy (throwaway)

Three NEW variants of the Perfect Genlabs homepage: `prototype/round3/a.html`, `b.html`, `c.html` (one self-contained HTML file each).
Shell: `prototype/index.html` (default round 3; `?device=fill|laptop|tablet|phone|all`). Run: `pnpm prototype` → http://localhost:4321/.
Older context (only for facts and assets, not for copy): `BRIEF.md`, `BRIEF-R2.md`, `BRIEF-R3.md`, `BRIEF-R6.md`, `round2/*.html`.
**This file wins on conflicts. The copy rules below override every earlier brief and every round-2 page.**

---

## 1. Copy & content — the law (read `research/mexico-suplementos-publicidad.md` in full first)

In Mexico these are *suplementos alimenticios*. The site (product info, banners, cart, everything) may only describe the products:
composition, amounts, ingredients, flavour, sweeteners, preparation, storage, precautions, price, shipping. It may **not** say what they do
to the body. The research's tables "Qué SÍ / qué NO decir" (Practical section A–E) are your copy source — reuse its ✅ lines verbatim
where you can.

**Never write (in any language, any element, alt text, JS data, CSS class names you'd show):**
fuerza, potencia, rendimiento, masa muscular, músculo, recuperación, hidratación / hidrata, articulaciones, tendones, piel, cabello, uñas,
energía / energizante, estimulante, "activa tu…", pérdida de grasa, quema, tonifica, define, adelgaza, metabolismo, apetito, resistencia,
fatiga, calambres, lesiones, previene, cura, alivia, regenera, rejuvenece, fortalece, dietético, "sustituye una comida", clínicamente probado,
garantizado, "el mejor", #1, resultados, transforma tu cuerpo, antes/después, "avalado / recomendado por nutriólogos/doctores", "aprobado por
COFEPRIS", "Precio por WhatsApp". Also drop the old tagline "Activa tu Gen Perfecto" and the old Nosotros copy (adelgazar, tonificar…).
**No goal-based navigation** (no "objetivos", "fuerza", "hidratación"…). Navigate by **product**, **ingredient** or **how it's used**
("Se mezcla en agua", "Sin sabor", "Con sabor", "En polvo").

**Allowed and encouraged (factual, "orientador y educativo"):**
- Legal denomination: "Suplemento alimenticio en polvo a base de creatina / electrolitos / colágeno hidrolizado".
- Composition per serving, servings per tub, net content, flavour, sweeteners, kcal, full ingredient list, nutrition table (real values from
  `_content/productos-2026.md`; Electrolitos: per-serving only for sodio/taurina/potasio/magnesio).
- Preparation: "Mezcla un scoop (5 g) en 236 ml de agua fría o la bebida de tu preferencia y agita 30 segundos." Creatina and Electrolitos
  may add "Consúmelo de una a dos veces por día". **Colágeno: never state a daily frequency** (vitamin daily-maximum issue, research §7).
- Product properties (not body effects): "Un solo ingrediente", "Se disuelve fácil y no tiene sabor, así que puedes mezclarla con tu bebida
  habitual", "Micronizada", "Sabor Citrus Punch, endulzado con sucralosa y stevia", "12.4 kcal por porción", "Hecho en México".
- Target group without outcome: "para personas que entrenan" (gray but OK if never tied to a result).
- Brand facts: "Marca mexicana de suplementos alimenticios · San Pedro Garza García, N. L." Team as facts with visible placeholders:
  "Fundada por [Nombre], Lic. en Nutrición ([Institución]), Céd. Prof. [número]." — never as an endorsement of the products.
- "GMP" only as "Fabricado en instalación con certificación GMP" (keep the label's GMP seal; certificate to be confirmed — fine for prototype).
- "Aliméntate sanamente y haz ejercicio."

**Required on the page (checker-enforced):**
- Directly under **every** product's price/CTA block (not only the footer, not inside accordions/tooltips), bold, uppercase, contrasting, full size (≈16px; round 10 owner decision: no fine print, also in the phone cart):
  **"ESTE PRODUCTO NO ES UN MEDICAMENTO. EL CONSUMO DE ESTE PRODUCTO ES RESPONSABILIDAD DE QUIEN LO RECOMIENDA Y DE QUIEN LO USA."**
  Repeat it in the footer.
- Product precautions where the product is detailed: "No se deje al alcance de los niños. Si es susceptible a alguno de los ingredientes
  evite su consumo." + the facility allergen statement + "Manténgase en un lugar fresco y seco."
- Electrolitos: "Contiene sodio. Si llevas una dieta baja en sodio, consulta a un profesional de la salud antes de consumirlo."
- Online-sale data before purchase (LFPC 76 Bis): address as printed on the labels (Porfirio Díaz No. 1000, Local 2, Centro, San Pedro Garza García,
  Nuevo León, C.P. 66230 — round 10 owner decision), phone 81-8012-4362, WhatsApp, ventas@perfectgenlabs.com.mx, "Aviso de privacidad" link
  (https://perfectgenlabs.com.mx/aviso-privacidad.html).

## 2. Price, cart, shipping (new)
- **Placeholder price: MXN $1,000 per product, "IVA incluido"**, shown visibly on every product (LFPC 7 Bis: total price visible).
  The two Colágenos are separate products (each $1,000).
- **Cart** (in memory only — no localStorage/cookies): add-to-cart on every product, a cart icon with count in the header, a cart drawer/panel
  with lines, quantity +/−, remove, subtotal, shipping, total, and **"Finalizar pedido por WhatsApp"** that opens
  `https://api.whatsapp.com/send?phone=5218180124362&text=…` with the order (items, qty, total).
- **Shipping copy: "Envío gratis al comprar 2 productos."** Show it near prices and in the cart with progress
  ("Te falta 1 producto para el envío gratis" → "¡Tu envío es gratis!"). Placeholder shipping for 1 product: **$150 MXN** (to be confirmed).
- The leyenda must also appear in the cart panel (it names products and prices).

## 3. Owner feedback to apply (all variants)
Keep: the **PGL Tina** font (`../assets/fonts/tina.woff2`, rules in BRIEF-R6 §1: letter-spacing 0 so the whole-word logos fire, line-height
≈1.3, ≥20px only; accents: Electrolitos red-edged T's, Colágeno sin sabor solid-yellow Á/G/O, Berry plain white); sections that look
**distinct** from each other; **contact sections** (A, B, C were all liked); B's **nutrition-label card look**; B/D **product card styling**;
D's distinct per-product sections and the visually appealing **"3 fórmulas"** section; C's **ingredient section and colours**; E's
**spot (leopard) frame around products** and its **short scroll**; A's **sliding selector micro-interaction**; A's moving banner idea
(only if it fits the desktop width — it was cut off).
Avoid: mouse-move shine effects; comparing two labels side by side; stack builder; goal matrix; big yellow-flooded heroes (use the leopard
as frames/accents on black, not as a full-screen field); oversized footer (keep it compact); long scroll.

**Fit & navigation (hard requirements):**
- At **1440×900** every major section fits the viewport (no section taller than 900px of essential content; product info must not need
  scrolling inside a section). Aim for ≤ 5 screens of total page height on desktop.
- On **390×844** keep it short: tabs/carousels/accordions for long lists (but never hide the leyenda), sticky bottom bar with cart.
- Also check **820×1180** (tablet).
- Header nav: every link must scroll to its section from any scroll position (use `scroll-margin-top` = header height; sticky bars must not
  swallow the jump). Test each link from top, middle and bottom of the page.

## 4. Education section (required, compliant)
"Orientador y educativo" content that helps without claiming effects. Pick what fits your variant, e.g.:
- **Cómo leer la etiqueta** — what porción, porciones por envase, contenido energético, ingredientes (en orden descendente), lote y
  caducidad, and the two leyendas mean (generic label literacy, using our real labels as the example).
- **Cómo prepararlo** — scoop size, ml of water, agitar 30 s, almacenamiento.
- **Glosario de ingredientes** — what each ingredient IS (origin/chemical form), never what it does: e.g. "Creatina monohidratada: creatina
  unida a una molécula de agua; 'micronizada' significa molida en partículas finas, por eso se disuelve fácil." "Colágeno hidrolizado bovino
  tipo 1: proteína de origen bovino, fragmentada (hidrolizada) para disolverse en agua." "Taurina: un compuesto orgánico de tipo aminoácido."
  "Sodio, potasio y magnesio: minerales; aquí vienen de cloruro de sodio, cloruro de potasio y citrato de magnesio." "Sucralosa y stevia:
  edulcorantes."
- **Preguntas frecuentes** — ¿Tiene sabor? ¿Qué endulzantes usa? ¿Contiene alérgenos? ¿Cuántas porciones trae? ¿Cómo se guarda?
  ¿Envíos y pagos? ¿Por qué no hay recomendaciones de efectos? ("Porque es un suplemento alimenticio: complementa tu alimentación…").

## 5. Tubs (product images)
The owner says the drawn tubs "don't look right"; a dedicated bottle round with real dimensions comes next. For now: reuse one clean drawn tub
from round 2 (CSS/SVG, black tub, yellow leopard label, black slab with the Tina name, correct proportions: Electrolitos tall, Creatina medium,
Colágenos short and wide), keep it a single reusable component, and don't build features that depend on tub details.

## 6. Verify (both checks, every iteration)
1. **Copy compliance:** `python3 prototype/round3/_cumplimiento/revisar.py <a|b|c>.html` (run from the repo root; renders the page in
   headless Chrome and scans everything, incl. JS strings). **Zero errors required.** Read every warning and either change the wording or be
   ready to justify it. Report remaining warnings in your final reply.
2. **Visual:** headless Chrome/Playwright on your own server (`python3 -m http.server` from `prototype/`; don't use the shared in-app
   browser): screenshots at 1440×900, 820×1180, 390×844; measure each section's height at 1440×900; no horizontal scroll; no console
   errors; cart, nav links, selectors work. Look at your screenshots.
