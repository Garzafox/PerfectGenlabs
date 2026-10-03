# botes/_kit — shared kit for the tub round (BRIEF-BOTES §1)

Start here. Everything below is relative to `prototype/botes/_kit/`.

| file | what |
|---|---|
| `medidas.json` / `medidas.md` | tub proportions in cm (10.5 × 9), how they were measured, and each front photo's camera |
| `etiquetas/<id>.png` | full unwrapped label, **4096 × 1144** (28.27 × 7.90 cm), sRGB, front centred at **u = 0.5** |
| `etiquetas/<id>-2048.png`, `<id>-1024.png` | lighter versions |
| `etiquetas/<id>-rim.png` (+ `-2048-rim`, `-1024-rim`) | 8-bit mask of the blue-grey spot rims (white = rim): drive iridescence/sheen with it |
| `etiquetas/<id>.svg` | the same artwork as vectors, **PGL Tina embedded** (woff2 data URL), so it rasterises correctly anywhere |
| `referencias/<id>-frente.jpg` + `frentes.json` | each product's front photo, cropped and scaled so the tub is 1000 px tall (Electrolitos: matched by diameter) |
| `referencias/<id>-tira.jpg` | the photos unwrapped off the cylinder into label coordinates (4096 × 1144), for checking artwork |
| `comparar.py` | realism check: render vs photo at the same tub size, plus a 50 % mix and a difference map (+ an HTML toggle) |
| `r3f-boot.html` | verified no-build R3F page: one label on a tub |
| `comparaciones/` | the kit's own checks (see the end of this page) |
| `herramientas/` | how the labels were built (rebuild steps at the end) |

ids: `creatina`, `electrolitos`, `colageno`, `colageno-berry`.

## 1. R3F: pinned import map (verified)
```html
<script type="importmap">{ "imports": {
  "react": "https://esm.sh/react@18.3.1",
  "react-dom/client": "https://esm.sh/react-dom@18.3.1/client?deps=react@18.3.1",
  "three": "https://esm.sh/three@0.169.0",
  "three/addons/": "https://esm.sh/three@0.169.0/examples/jsm/",
  "@react-three/fiber": "https://esm.sh/@react-three/fiber@8.17.10?deps=three@0.169.0,react@18.3.1,react-dom@18.3.1",
  "@react-three/drei": "https://esm.sh/@react-three/drei@9.117.3?deps=three@0.169.0,react@18.3.1,react-dom@18.3.1,@react-three/fiber@8.17.10"
}}</script>
```
- Keep the same `?deps=` set on fiber and drei. esm.sh then resolves drei's internal `@react-three/fiber` import to the same module URL as yours, so there is one React, one three and one fiber.
- Check it in the console: `window.__THREE__` is `"169"`, and there is no "Multiple instances of Three.js" warning. R3F 8 needs React 18 (R3F 9 is React 19); drei 9 goes with fiber 8.
- There is no JSX: use `const h = React.createElement`, or add `htm` (`"htm": "https://esm.sh/htm@3.1.1"`).
- Extra drei components need nothing more: `import { Environment, ContactShadows, View, MeshReflectorMaterial } from '@react-three/drei'`. The import map above already covers them.

**URL params of r3f-boot.html:** `?id=<id>` · `&res=4096|2048|1024` · `&yaw=<deg>` (180 shows the back) · `&static` (no orbit controls, hides the status line) · `&cam=foto` (the camera of that product's reference photo; use it for `comparar.py`).

### Loading the label texture
```js
const map = useTexture('../_kit/etiquetas/creatina-2048.png');
map.colorSpace = THREE.SRGBColorSpace;                 // the PNG is sRGB artwork; without this it looks washed out
map.anisotropy = gl.capabilities.getMaxAnisotropy();   // 16 on Chrome/Mac; keeps back-panel text sharp at grazing angles
map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter;
// rim mask: data, not colour -> leave colorSpace at NoColorSpace (the default)
const rim = useTexture('../_kit/etiquetas/creatina-2048-rim.png');
```
- 4096 × 1144 is not a power of two. WebGL2 mipmaps it fine.
- Use `gl.toneMapping = THREE.NeutralToneMapping`. ACES Filmic turns #FCEF00 pale lemon.

### Cylinder UVs: u = 0.5 faces the camera
```js
// open label cylinder: thetaStart = -PI puts u = 0.5 at theta = 0 = +Z (towards a default camera), u grows to +X (screen right)
const g = new THREE.CylinderGeometry(4.512, 4.512, 7.9, 256, 1, true, -Math.PI, Math.PI * 2);
g.translate(0, 0.6 + 7.9 / 2, 0);   // label from y 0.6 to 8.5 cm above the base
// rotate the tub by -yaw around Y to turn it: rotation.y = -Math.PI shows the back (u = 0 / 1 seam behind)
```
In three.js, `CylinderGeometry` places x = r·sin θ and z = r·cos θ, with u = (θ − thetaStart) / thetaLength. The body and lid are `LatheGeometry` profiles from `medidas.json`; see `bodyGeometry()` and `lidGeometry()` in r3f-boot.html.

## 2. Headless Chrome with WebGL (verified)
```
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new \
   --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist --enable-webgl
```
- **Default: deterministic, works on any machine.** Renderer: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device …))`, WebGL 2, max anisotropy 16.
  - Chrome ≥ 137 dropped the silent SwiftShader fallback, so `--enable-unsafe-swiftshader` is required, or headless gets no WebGL context.
  - SwiftShader is a CPU renderer: fine for screenshots. Do not use it for FPS numbers.
  - The "GPU stall due to ReadPixels" console *warnings* come from the screenshot readback, not from your page.
- **Real GPU, for frame-cost and FPS measurements:** `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`. Renderer: `ANGLE Metal Renderer: Apple M3 Max`. Verified with a clean console.
- Plain `--headless=new` also gets Metal on this Mac. Verified.
- Chrome 154.0.8037.97 + playwright-core 1.x (`executablePath` = the Chrome above).
- The Playwright cache's "Google Chrome for Testing" (chromium-1217) **does not launch**: its Framework bundle is missing. Use the installed Chrome.

Ready-made screenshot script (waits for `window.__ready`, prints the GL renderer and the console):
```
npm i playwright-core            # anywhere; then point NODE_PATH at that node_modules
NODE_PATH=…/node_modules node herramientas/captura.cjs "http://127.0.0.1:PORT/botes/_kit/r3f-boot.html?static&id=creatina" out.png 1000 1200
GL_ARGS="--use-angle=metal --enable-gpu --ignore-gpu-blocklist" node herramientas/captura.cjs …    # GPU instead
```
Serve with your own server on a free port: `python3 -m http.server 8763 --bind 127.0.0.1 --directory prototype`. In your own pages, set `window.__ready = true` after a few `useFrame`s so the script knows when to shoot.

## 3. comparar.py
```
python3 comparar.py <captura.png> <id> [--caja x0,y0,x1,y1] [--fondo #rrggbb] [--salida out.png]
python3 comparar.py --plano etiquetas/<id>.png <id>          # flat artwork vs unwrapped photo strip
```
- It finds the tub in your screenshot (pixels that differ from the border colour), or you pass `--caja`.
- It scales the tub to the reference (same tub height; Electrolitos by diameter, label bands aligned), then writes:
  - `out.png`: render | photo | 50 % mix | difference heat map;
  - `out.html`: side by side / overlay with an opacity slider / difference blend.
- **Look at the sheet.** The mean |diff| printed at the bottom is only a hint (the photos are dim and lit unevenly).
- For a like-for-like front view, use the photo camera from `medidas.json → medicion.camaras_foto`, as `r3f-boot.html?cam=foto` does. It needs only pillow and numpy; scipy is optional.

## 4. Blender (variant E)
- **Blender 5.2.0 LTS** (build 2026-07-14), `/Applications/Blender.app/Contents/MacOS/Blender`.
- Background Cycles render verified: `Blender -b --factory-startup --python-expr "…"` rendered a cylinder at 320 × 320, 16 spp, and wrote the PNG.
- Cycles sees `Apple M3 Max (GPU - 40 cores)` as a `METAL` device. Enable it with `prefs.compute_device_type = 'METAL'`, then `prefs.get_devices()`, set every `d.use = True`, and `scene.cycles.device = 'GPU'`.
- Startup takes ~50 s the first time (Metal kernel compile), much less afterwards.
- In Blender, map the label with a cylinder UV whose u = 0.5 points at the camera, or rotate the object 180° after Blender's default cylinder unwrap.

## 5. Using the labels without WebGL (F, G, cards)
- The PNGs are flat artwork: wrap them per column with u = 0.5 + asin(x/R)/(2π) for a cylinder seen from far away.
- `medidas.json` gives the label band (0.6–8.5 cm) and the lid (9.1–10.5 cm) for drawing the tub procedurally.
- The SVG can be inlined or used as `<img>`. It is ~0.8–1 MB because the traced spots are vectors, so prefer the PNG for runtime.

## 6. What is traced and what is drawn (honest provenance)
- **Traced from the photos:** front-zone spots, the ragged black name slab, ribbon plates and badge plates (photo mask → potrace, x 1290–2760 where the front photo saw the label at cos θ ≥ 0.45). Also the panel rectangles, and every text element's position, size and horizontal scale (fitted to the photo by Dice overlap: `herramientas/ajuste.json`, plus a few hand-placed in `diseno.py → MANUAL`).
- **Generated:** spots everywhere else (the sides and back, between and under the panels). The photos there are too oblique, too dim or blurred by the shrink wrap to trace. They are random rounded "potato" spots, placed largest first at the print's ~40 % coverage with ≥ 8–11 px of yellow between spots. About half carry a rim, offset up-right like the print.
- **Lettering:** the product names are the PGL Tina whole-word logo glyphs (letter-spacing 0, default ligatures). Sub-labels (CREATINA MONOHIDRATADA, TAURINA…) are Tina letters. Figures, ribbon, CONT. NET and the back panels are Arial Bold/Regular paths (the print uses a similar grotesque).
- **Accents:** drawn on the accent letters' own outlines, split out of the whole-word logo glyph by `herramientas/letras.py` (→ `letras.json`). Letters the ligature fuses (T+R in ELECTROLITOS, L+Á and G+E in COLÁGENO) are separated with the font's plain letter glyphs fitted into the fused outline as guides, so no neighbouring letter carries any accent colour. (Until 2026-10-03 the accents were clip polygons with hand-set slanted edges, which leaked into the L of Colágeno, the first O of Berry and the R/I/O next to the T's.)
  - Electrolitos: the two T's, with a red offset copy of each T behind it. "CITRUS PUNCH": solid red Tina, tilted 3.5° like the print, with a dark outline and a black backing that closes the holes the trace left in the slab under it (placed by hand in `diseno.py → MANUAL`, clear of the name's descenders).
  - Colágeno: C, G and the last O filled with leopard print, as on the print (the brief said Á, G, O; the photo shows the Á white).
  - Berry: C, G and the last O filled with a berry-red→violet gradient plus light dots; "SABOR: BERRY" in red Tina with a pale outline.
- **Wordmark:** vectorised from `assets/logo-ft.png` (potrace at 8×), yellow on a traced black plate.

## 7. Rebuild
Python 3.14 venv with pillow, numpy, scipy, fonttools, brotli, uharfbuzz and potracer, plus node with playwright-core:
```
cd herramientas
python ajustar.py && python ajustar.py --logo     # fit text + logo to referencias/*-tira.jpg (ajuste*.json)
python logo.py                                    # wordmark vectors (logo.json)
python trazar.py [ids]  [--debug]                 # leopard layer -> trazos/<id>.json  (~30 s each)
python letras.py [--debug]                        # accent letters split out of the name logos -> letras.json (venv-c: + opencv, scikit-image, skia-pathops)
python etiquetas.py [ids]                         # -> ../etiquetas/<id>.svg (+ tmp/<id>-rim.svg)
NODE_PATH=… node rasterizar.cjs [ids]             # Chrome rasterises the SVGs -> <id>.png, <id>-rim.png
python reducir.py [ids]                           # 2048 / 1024 versions
```
- `herramientas/fotos/` holds the photo side: `camfit.py` (camera fit), `unwrap.py` / `compose2.py` (the `-tira` strips), `frentes.py` (the `-frente` crops) and `cams.json`. It runs on the HEICs converted with `sips -s format jpeg` and EXIF-rotated (`up_<n>.jpg`).
- Note: freetype-py segfaults next to uharfbuzz on Python 3.14, so text is rasterised from fontTools outlines instead.

## 8. The kit's own checks (`comparaciones/`)
- `<id>-plano.jpg`: label artwork vs the unwrapped photo (strips, mix, difference, 1:1 zooms of front / table / instructions).
- `<id>-r3f-vs-foto.png` (+ `.html`): r3f-boot with `?cam=foto` vs the photo.
- `<id>-r3f.png` and `<id>-r3f-reverso.png`: the raw renders (front; back at 4096 px).
