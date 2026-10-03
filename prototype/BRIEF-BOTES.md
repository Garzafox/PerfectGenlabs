# PROTOTYPE · bottle round — 7 ways to draw the tub (throwaway)

**Question:** how should the four tubs look on the site, and how close to the real product can we get?
The owner's words: "create 7 variants, make sure half are on 3d with r3f, they should look like the real thing as close as possible."
Pages: `prototype/botes/a.html … g.html`. The shell is `prototype/index.html?round=botes` (`pnpm prototype` → http://localhost:4321/?round=botes).
The winning homepage is round-3 **C** (`prototype/round3/c.html`). The tub will end up in C's product cards, label drawer and sections.

- **A–D** are real-time 3D with **React Three Fiber**.
- **E–G** are not WebGL at runtime.

## 0. The real thing (read before drawing anything)
Reference photos are in `prototype/assets/new-branding/*-reference.jpg` and `prototype/fuentes/_validador/ref/*-foto.jpg`. Look at all of them, zoomed.
- **Size:** all four tubs are physically identical: **10.5 cm tall overall (lid included) × 9 cm diameter.**
  The photos still show an older, taller Electrolitos tub that is being resized to match. Draw Electrolitos at the same size as the rest.
- **Body:** matte black plastic and straight-walled. Check the photos for slight taper and the bottom-edge radius.
- **Lid:** black screw lid, slightly glossier than the body.
  - It is wrapped in a **clear shrink-wrap seal**, which gives the glossy, wrinkly highlights on the lid top and side.
  - Check the side for ribs or knurling, and look for the thin step or ring where lid meets body.
- **Label:** full-wrap paper label in **#FCEF00** yellow with black leopard spots. Many spots carry a **blue-grey offset rim**.
  The owner calls it metallic blue: it "changes color based on the room lighting".
  - **Front:** the PERFECT GENLABS cheetah wordmark top-left (yellow letters, black outline) and an "N PORCIONES" badge top-right.
  - **Name slab:** the product name in our brush lettering (PGL Tina font, `prototype/assets/fonts/tina.ttf`/`.woff2`; whole-word ligature logos fire with letter-spacing 0). It sits on a ragged black slab, with the figures and yellow brush sub-labels under it.
  - **Front, lower:** "SUPLEMENTO ALIMENTICIO EN POLVO A BASE DE …" on a black ribbon, then "CONT. NET …".
  - **Back:** a translucent grey "Información nutrimental" panel, an "Instrucciones de uso" + leyendas + precautions panel, "Hecho en México / Hecho para …", barcode, recycle and trash icons, and the GMP seal.
  - **Text:** all of it is in `prototype/_content/productos-2026.md`.
- **Per-product lettering accents** (match the photos, not the website):
  - Creatina: all-white.
  - Electrolitos: red-edged T's, with "CITRUS PUNCH" in red brush.
  - Colágeno sin sabor: Á, G and O filled with leopard print.
  - Colágeno Berry: C, G and O filled berry-red→violet with light dots, plus "SABOR BERRY" in red brush.
- **Label text exceptions** (legal, see `research/mexico-suplementos-publicidad.md`):
  - On both Colágeno labels, drop the daily-frequency sentence from the instructions.
  - On Electrolitos, print "—" in the per-100 g column for sodio, taurina, potasio and magnesio. The printed label has a mg/g typo there.
  - Everything else reads as printed.

## 1. Shared kit — `prototype/botes/_kit/` (built first; all variants use it)
- `medidas.json` + `medidas.md`: measured proportions in cm, normalised to 10.5 × 9 cm. They cover:
  - lid height and diameter, lid ribs, the lid–body ring;
  - body diameter and bottom radius;
  - label top and bottom from the base, label wrap width (circumference) and label height.
  Explain how each was measured from the photos.
- `etiquetas/<id>.svg` + `etiquetas/<id>.png`: the full unwrapped label (≥ 4096 px wide, aspect = circumference : label height).
  - The front panel is centred at u = 0.5. The ids are `creatina`, `electrolitos`, `colageno`, `colageno-berry`.
  - Plus `etiquetas/<id>-rim.png`, a mask of the blue spot rims (for iridescence or sheen).
  - Plus 2048 and 1024 px versions for lighter use.
  - The SVG embeds the font, so rasterising it anywhere gives the right lettering.
- `referencias/`: crops of each product's front from the photos at a common scale. Also the unwrapped label strips from the photos (the
  cylinder unwrap is in `prototype/fuentes/logotipos/cilindro.py`), for comparing artwork against reality.
- `comparar.py <screenshot.png> <id>`: writes a side-by-side sheet of your render next to the reference crop, scaled to the same tub height.
  It has an overlay/diff toggle. This is the realism check: **look at it**. The owner judges by eye, and numeric scores misled us before.
- `r3f-boot.html`: a verified minimal no-build R3F page (an import map to esm.sh with pinned React 18 / @react-three/fiber 8 /
  @react-three/drei 9 / three, with dedup `?deps=`; no JSX, use `React.createElement` or `htm`). It loads one label PNG on a cylinder.
  It comes with the exact headless-Chrome flags that make WebGL render in screenshots.
- `README.md`: how to use all of the above.

## 2. Every variant page shows
1. **Hero:** one tub, large, with a switch for the four products. The user can see the **back** of the label too (spin, drag, flip, or
   any way that fits the variant).
2. **Line-up:** all four tubs together, same size.
3. **In C's card:** the tub at real card size inside a copy of C's product card frame. The card is about 300 × 290 px of image area on
   #f0efe8, inside the yellow leopard frame. Copy the frame markup and CSS from `round3/c.html`. Show all four.
4. **Phone (390 px):** everything above works and fits.
5. **A small "Ficha técnica" footer:** technique, total transfer size, texture sizes, rough frame cost / FPS (3D), and what happens with
   `prefers-reduced-motion` and with no WebGL (3D variants must fall back to a still image).

Copy on these pages is minimal and factual: product names, net content, "Ver frente / Ver reverso". No benefit claims (BRIEF-R7 §1).
No site header/cart needed. Each page is self-contained HTML; no build step. Assets go in `prototype/botes/<letter>/` if needed.

## 3. The seven variants (structurally different on purpose)
- **A · Estudio (R3F):** the photoreal product shot.
  - `MeshPhysicalMaterial` everywhere: matte body; glossier lid with real rib geometry; the shrink-wrap as a thin clearcoat/transmission
    layer with wrinkle normals; the label as slightly satin paper; spot rims with iridescence from the rim mask.
  - Studio HDRI environment, soft ground shadow, slow auto-rotate with drag.
- **B · Giro 360 (R3F):** a label reader.
  - Drag-to-spin with inertia, and snap buttons "Frente / Información nutrimental / Instrucciones".
  - A zoom or loupe that makes the back text readable. Texture crispness is the point: max anisotropy and mipmaps.
- **C · Mostrador (R3F):** the owner's own photo, recreated.
  - All four tubs on a glossy black counter with real reflections (`MeshReflectorMaterial`), warm indoor light, and subtle
    pointer/scroll parallax.
  - Click a tub to bring it forward. Optional depth of field.
- **D · Tarjetas vivas (R3F):** what it costs on the real site.
  - One shared `<Canvas>` with drei `<View>` renders a live tub inside each of C's four product cards, plus C's label-drawer image slot.
  - Hover gives a slow quarter-turn. Use `frameloop="demand"`, lighter geometry, 1–2K textures.
  - Report measured cost.
- **E · Horneado (no runtime WebGL):** photoreal pre-rendered stills and turntables.
  - Bake with **Blender Cycles** (`/Applications/Blender.app/Contents/MacOS/Blender -b -P script.py`), or three.js in headless Chrome as
    a fallback.
  - Deliver a 36-frame turntable sprite per product (WebP/AVIF) scrubbed by drag, and transparent stills for the cards.
  - Keep the bake script in `botes/e/`.
- **F · Lienzo 2D (no WebGL):** a Canvas-2D cylinder warp of the flat label.
  - Per-column sine mapping and shading/specular gradients, with the lid drawn procedurally.
  - Drag rotates by sliding the texture around the cylinder. It should look photographic, not flat-illustrated.
- **G · Foto real (no WebGL):** the owner's real photos, cleaned up.
  - Cut the tubs out, correct white balance and exposure, reduce glare, and normalise every tub to the same size (scale Electrolitos down to match).
  - Add consistent shadows. Show how far real photos get us.
  - Include a short **photo-shoot spec** (`botes/g/sesion-de-fotos.md`): angles, light, background, resolution, and the shots needed for the
    site, so the owner can shoot proper photos.

## 4. Verify (every variant)
- Your own server and your own headless Chrome/Playwright; don't use the shared in-app browser. Use the kit's WebGL flags for 3D.
- Screenshots at 1440×900, 820×1180 and 390×844. There must be no console errors and no horizontal scroll.
- Run `comparar.py` on the hero front view of **every product**. Iterate until the shape, proportions, lid, label placement and lettering
  match the photos as closely as you can get them, and say honestly what still differs.
- Report: what you built, screenshots plus comparison-sheet paths, measured cost, and the weakest point.
