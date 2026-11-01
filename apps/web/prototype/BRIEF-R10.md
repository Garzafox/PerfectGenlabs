# PROTOTYPE round 10 — the real tubs go into homepage C (throwaway)

Edit **only `prototype/round3/c.html`** plus a new asset folder `prototype/round3/c-botes/`.
Backup of the current page: `round3/_v3/c.html`. BRIEF-R7/R8/R9 still apply (copy law, required notices, cart, random order, full-height
sections, no accordions, compact footer); **this file wins on conflicts.**
The owner's choice from the bottle round (`BRIEF-BOTES.md`, pages in `prototype/botes/`) is **E renders in the cards + B's label reader in the drawer**.

## 1. Replace every drawn tub with E's Blender renders
C currently draws tubs as inline SVG (`function tub(p, mini)` in `c.html`). Replace every use with **variant E's renders** (`prototype/botes/e/`;
read `botes/e.html`, `botes/e/manifest.json` and its encode script for the available sizes and formats):
- **Tienda cards:** E's transparent card stills (AVIF with WebP fallback via `<picture>`, `srcset` for 1×/2×), framed the way E frames them in
  C's card (≈74 % height, 6 % from the bottom). On hover/focus on desktop (fine pointer, motion allowed), **scrub E's 36-frame turntable** a
  quarter-turn and back, the way variant D turns its tubs. Load frames lazily, only after first hover. Keep it subtle.
- **Line-up / any multi-tub image** (hero, envío block, Tablero headers, "Dónde está" column in the ingredients glossary, cart lines and
  cross-sell, label-drawer header): use E's stills at the right size. For tiny slots (≤ 60 px) make proper small crops/resizes in
  `c-botes/` so they stay crisp and light. Don't scale a 600 px image into a 46 px box.
- Keep the shadow/transparent look consistent on the #f0efe8 card paper and on black.
- Copy the files you use into `round3/c-botes/` (don't link into `../botes/`). The page must not depend on the bottle-round folder.
- `alt` text: factual ("Bote de Creatina sin sabor, 300 g"), no claims.

## 2. "Ver etiqueta" drawer → B's label reader
Replace the drawer's image/label area with **variant B's 3D label reader** (`prototype/botes/b.html` + `botes/b/`). Port its scene, controls,
zoom textures and fallbacks:
- **Controls:** drag-to-spin with inertia, Frente / Información nutrimental / Instrucciones snaps, Acercar / + / − zoom, pinch,
  double-tap, and the high-resolution panel swap.
- **Lazy loading:** load the 3D (esm.sh import map, scene module, textures) **only when the drawer first opens**. The rest of the page
  must not pay for it. Show E's front still instantly while it loads, then cross-fade to the live tub.
- **Keep the drawer's existing content** (price, add-to-cart, leyenda, nutrition table as HTML, precautions). The reader replaces only the
  picture. On phones the drawer must still fit 390 px with no horizontal scroll, and the reader should be a sensible height (not the whole
  screen).
- **Fallbacks:** no WebGL, `prefers-reduced-motion` or a module-load failure → E's stills (front/back) plus B's flat 3× panel images, as B does.
- Copy B's assets into `round3/c-botes/` (labels, zoom panels, stills, scene module).

## 3. Don't break anything
- `python3 prototype/round3/_cumplimiento/revisar.py c.html` → **0 errors**.
- Every add-to-cart, the cart, nav/scroll-spy, random order + `?orden=fijo`, and the R9 desktop-only sections still work.
- Headless Chrome on your own server at 1440×900, 1024×768, 820×1180 and 390×844:
  - screenshots of the tienda cards (idle and hover), the drawer open with the reader (front, nutrition zoomed), the glossary column, the
    cart, Tablero and the phone carousel;
  - no console errors and no horizontal scroll.
- Measure first-load transfer before and after (the drawer's 3D must not be in the first load), plus drawer-open cost and time to live tub.
