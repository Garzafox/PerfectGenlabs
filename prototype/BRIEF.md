# PROTOTYPE — Perfect Genlabs homepage redesign (throwaway)

Question this prototype answers: **what should the new perfectgenlabs.com.mx homepage look like?**
Seven radically different variants (A–G), each a standalone HTML file in `variants/`, switched via
`index.html?variant=X` and a floating bottom bar. Nothing here is production code.

## The client

- **Perfect Genlabs**, San Pedro Garza García, Nuevo León, México. Supplement brand.
- The owner is a **nutriologist (nutriólogo) who works with athletes**. The team: "nutriólogos, doctores y atletas".
- Related: "Garzafox Team", Instagram @athleticbodiesstudio.
- Brand mark: yellow `#FFCB08` + charcoal `#232323` + white, italic heavy wordmark with a cheetah head.
  Logo files: `../assets/logo.png` (153×42, for dark bg), `../assets/logo-ft.png` (350×118), `../assets/nosotros-perfectgenlabs.jpg` (491×300, logo on charcoal).
  Variants may reinterpret the brand, but the name must read "Perfect Genlabs".
- Site language: **Spanish (México)**. All copy in Spanish, `lang="es-MX"`, prices in `MXN $`.

## The page's job

1. Make an athlete (or anyone with a physical goal) trust that these products come from people who
   understand sports nutrition.
2. Help them find the right product for their goal.
3. Get them to buy / ask via WhatsApp or phone.

## Audiences (from the current site, "Nuestros productos están dirigidos a")

- **Hombres y mujeres…** que buscan mejorar su estado de salud.
- **Deportistas…** que buscan alcanzar cierto objetivo físico como pérdida de grasa, aumento de masa muscular, tonificación, entre otros.
- **Atletas…** que se están preparando para un evento o competencia.

## About (Nosotros) — real copy

"Somos un grupo de profesionales conformado por nutriólogos, doctores y atletas, quienes buscamos mejorar
tu estado de salud y ayudarte a alcanzar cualquiera que sea tu objetivo físico, ya sea adelgazar, tonificar,
aumentar masa muscular, entre otros. Queremos ayudarte a activar ese “Gen Perfecto” que todos tenemos, a
través de un estilo de vida saludable y suplementación."

"¿Por qué nuestros productos son diferentes? Son creados por expertos con amplia experiencia en el campo de
la salud… La calidad de sus ingredientes nos hace tu mejor opción."

## Products (5) — SUPERSEDED in round 3: the old line is discontinued, files deleted. Current line: `_content/productos-2026.md`.

~~Old~~ products — Full page text with ingredients, dosing and nutrition tables: `_content/*.txt`

| Name | Price | Format | Image (200×250 bottle, WHITE background) | Short job |
|---|---|---|---|---|
| **B + 2.0** (a.k.a. Burn + 2.0) | MXN $400 | 60 cápsulas vegetales × 550 mg | `../assets/product/burn-big.png` | Termogénico dosificable (2–3 tomas/día). Bajar o definir; en ejercicio >45 min ayuda a usar más grasa y menos glucógeno como combustible; disminuye apetito. Café, té verde, naranja agria, guaraná, jengibre, L-carnitina, L-tirosina. |
| **Colágeno** | MXN $600 | 480 g polvo, sabor arándano | `../assets/product/colageno-big.png` | Colágeno hidrolizado + arándano. Integridad de articulaciones y tendones en atletas, ayuda en tendinitis, piel firme, uñas y cabello. 2 medidas al día, preferentemente por la mañana. |
| **I.D. PRE** (I.D. PREVNT) | MXN $400 | 60 cápsulas × 600 mg | `../assets/product/idprevnt-big.png` | 100% natural. Bloquea absorción de grasas y almidones (arroz, pasta, pan, papa, tortillas…). Para comidas de más, fines de semana, vacaciones, navidad, cumpleaños. "Identifica tus comidas y prevé". |
| **LpCin** (LipoCin) | MXN $450 | 90 cápsulas × 550 mg | `../assets/product/lipocin-big.png` | Mejora la utilización de glucosa (canela vía GLUT4, cromo, gymnema, moringa, arándano). Subir magro / músculo de calidad: que los carbohidratos construyan músculo y no grasa. |
| **AGE** (Perfect AGE) | MXN $650 | 60 cápsulas × 550 mg | `../assets/product/perfectage-big.png` | Antioxidante (resveratrol de bambú japonés y uva, CoQ10, té verde, hialuronato). Elimina xenoestrógenos; en atletas apoya óxido nítrico y evita pérdida de testosterona por aromatasa; en mujeres ayuda con celulitis. |

Small thumbnails also exist: `../assets/product/{burn,colageno,idprevnt,lipocin,perfectage}.png` (193×150, white bg).
Because bottles sit on white, on non-white surfaces use `mix-blend-mode: multiply` or put them on a white/light tile.

## Photography available

- `../assets/slide-*.jpg` (1920×951): current hero slides — B&W gym photos with a product bottle composited in. One per product:
  `slide-burn-plus-2.0.jpg`, `slide-colageno.jpg`, `slide-id-prevnt.jpg`, `slide-lipocin.jpg`, `slide-perfect-age.jpg`.
- `../assets/about-fitness-img.png` (542×429): three bottles group shot.
- `../assets/nosotros-porque.jpg` (491×300).
Look at them (Read tool renders images) before deciding how to use them. You may also do without photos.
No other images exist. Do not hotlink stock photos. SVG / CSS drawing is fine.

## Contact (real)

- Ventas: Gral. Porfirio Díaz 1000, Local 3, Zona Los Callejones, San Pedro Garza García, N. L., 66230
- Tel: 81-8012-4362 → `tel:8180124362`
- WhatsApp: `https://api.whatsapp.com/send?phone=5218180124362`
- Email: ventas@perfectgenlabs.com.mx
- Facebook: https://www.facebook.com/PerfectGenlabs · Instagram: https://www.instagram.com/athleticbodiesstudio/
- Prices are "más gastos de envío".
- Footer: "© 2026 Perfect Genlabs · Aviso de privacidad" and the Mexican supplement legend:
  "Este producto no es un medicamento. El consumo de este producto es responsabilidad de quien lo recomienda y de quien lo usa."

## Hard rules for every variant

- **One self-contained HTML file** `variants/<letter>.html`: inline `<style>` and `<script>`; Google Fonts via `<link>` allowed; no other external JS/CSS, no build step, no frameworks.
- **Use only real content** from this brief / `_content/`. You may rewrite and tighten copy, but **do not invent**
  testimonials, athlete names, statistics, study results, certifications, awards, or new health claims. No lorem ipsum.
- Reachable CTAs: WhatsApp/phone/product links. Product "buy" buttons open WhatsApp with a prefilled message,
  e.g. `https://api.whatsapp.com/send?phone=5218180124362&text=Hola,%20me%20interesa%20B%20%2B%202.0`.
- Must look finished at 1440px desktop and at 390px mobile (no horizontal scroll). Visible keyboard focus. Respect `prefers-reduced-motion`.
- Leave ~80px clear at the bottom of the viewport free of fixed UI (the prototype switcher bar floats there).
- First line of the file: `<!-- PROTOTYPE variant <X>: <name> — throwaway, see ../BRIEF.md -->`.
- Banned as defaults (they read as generic AI output): Inter, Roboto, Arial, Space Grotesk, Poppins, Montserrat, Playfair Display,
  Bebas Neue, Oswald, Anton; the warm-cream + serif + terracotta look; near-black + single acid-green accent;
  purple-blue gradients; generic 3-up icon feature cards; "01/02/03" markers on content that isn't a real sequence.
