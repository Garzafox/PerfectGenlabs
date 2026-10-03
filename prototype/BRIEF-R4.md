# PROTOTYPE round 4 — the tub lettering font (throwaway)

Question: **what is the best web font for the brush/claw lettering on the new Perfect Genlabs tubs** (CREATINA, ELECTROLITOS, COLÁGENO)?
Five variants, each built with a *different construction method*, all aiming at the same target: the real tub lettering.
Specimen + switcher: `prototype/fuentes/index.html?variant=A..E` (served by `pnpm prototype` → http://localhost:4321/fuentes/).

## The target (look before you draw)
- `fuentes/_validador/ref/creatina-foto.jpg` — **the primary reference** (sharpest photo).
- `fuentes/_validador/ref/electrolitos-foto.jpg`, `fuentes/_validador/ref/colageno-foto.jpg` — secondary.
- `fuentes/_validador/ref/creatina.png`, `electrolitos.png` — the white lettering traced to masks (what the validator measures).
- Context: `assets/new-branding/*-front-reference.jpg`, `linea-completa-reference.jpg`.
- Current attempt for contrast: `assets/fonts/zarpazo.ttf` scores **39/100** (too regular, short drips, flat tops, too little slant/bounce, drips clipped by its own metrics).

What the lettering is: hand-painted **brush capitals**, strongly **right-leaning (~15–18°)**, condensed, medium-thin strokes that **taper**;
stem ends **tear into long needle claws** that hang far below the baseline (often 1–3 per stem, the longest ~⅓–½ of the cap height);
**slashed, splintered tops**; letters **bounce** in height/angle/baseline (T, I, L often stand taller; T has a long sweeping slanted bar);
curved letters (C, O, G, S, R's bowl) are drawn with a **calligraphic swing**, not geometric circles; edges are dry-brush ragged.
It is set white with a thick black outline on a ragged black slab (that part is CSS, not the font).

## Deliverables per variant (`prototype/fuentes/<x>/`, x = a…e)
- `fuente.ttf` + `fuente.woff2` (TrueType outlines), family name `PGL Tina <Name>` (e.g. `PGL Tina Fiel`).
- `generar.py` (or similar) that rebuilds the font from scratch with one command; a top comment with the method + dependencies.
- `README.md`: method in 5 lines, validator score history (one line per iteration), known limitations.
- `_reporte/` — the validator's output for the final build (the specimen page reads it).
- If you derive from an existing font: **SIL OFL only**, download from github.com/google/fonts, check the OFL header for a
  *Reserved Font Name* and never reuse that name, keep the original copyright + `OFL.txt` next to your font, set name ID 13/14.

## Character set (validator-enforced)
A–Z, a–z (may map to the capitals — all-caps face), Á É Í Ó Ú Ñ Ü á é í ó ú ñ ü, 0–9, space, `. , : ; ! ¡ ? ¿ - + % & / ( ) ' " # µ ·`.
Vertical metrics (hhea ascent/descent, OS/2 typo + win) **must contain every glyph's yMin/yMax** so drips are never clipped.

## The validator — use it every iteration
```bash
VENV=/private/tmp/claude-501/-Users-gerardogalan-Code-perfect-genlabs/e2a1dbe6-03d2-401f-98a3-c456ef29667a/scratchpad/venv
$VENV/bin/python prototype/fuentes/_validador/validar.py prototype/fuentes/<x>/fuente.ttf \
    --woff2 prototype/fuentes/<x>/fuente.woff2 --out prototype/fuentes/<x>/_reporte
```
(run from `/Users/gerardogalan/Code/perfect_genlabs`). It prints hard checks, a style score 0–100 against the tub, metric-by-metric deltas and a ranked
fix list, and writes `_reporte/comparison.png` (tub vs your font, same words) and `_reporte/alfabeto.png` (full set + small sizes).
**PASS = all hard checks ✓ and style ≥ 72.**
Text is shaped with HarfBuzz (`kern`, `calt`, `liga` applied, like Chrome) and rasterised with FreeType, so kerning and contextual
alternates count. Sidebearing rule: each glyph's ink must stay within −0.6…1.6 × its advance — use kerning to tuck letters under T bars.

Protocol:
1. Build → validate → **Read both PNGs** (the numbers can be gamed; the picture can't) → fix the top items → repeat.
2. Minimum 4 iterations; keep going until PASS *and* the comparison image genuinely looks like the tub, or 12 iterations.
3. Don't overfit a metric with ugly shapes (e.g. random spikes to raise `picos_arriba`): every change must look like brush lettering.
4. Record each iteration's score + what you changed in README.md.

The shared venv (`$VENV`) has fonttools, brotli, skia-pathops, pillow, numpy, scipy, uharfbuzz, freetype-py. **Do not pip-install into it** (others are using it).
If you need more packages, create your own: `python3 -m venv <scratchpad>/venv-<x>` and install there (you may install the same base packages).
Scratch files go in `<scratchpad>/r4-<x>/`, never in the project except your deliverables.

## Rules
- Edit only `prototype/fuentes/<x>/`. Don't touch the validator, the specimen page, other variants or `round2/`.
- Do NOT use the shared in-app browser tools. To see the browser rendering, use headless Chrome/Playwright on your own scratch copy, or rely on the validator images.
- The font is a display face for product names and short labels; it must still be readable at 24 px.
