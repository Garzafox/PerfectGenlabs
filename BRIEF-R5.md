# PROTOTYPE round 5 — tub lettering font, built on "Calco" (throwaway)

Round 4 verdict (owner): only **Calco** (letters traced from the tub photos) looks like the real thing. The round-4 validator
measured global statistics and ranked it last — wrong instrument. A, B, D, E are deleted. This round: three variants that all
start from Calco and attack its real weaknesses. Read `BRIEF-R4.md` for the deliverables, character set, OFL/naming rules and the
"don't touch other folders / don't use the shared browser" rules — they still apply. **This file wins on conflicts.**

Specimen + switcher: http://localhost:4321/fuentes/?variant=0 (base), A, B, C.

## Folders
- `prototype/fuentes/base/` — Calco as delivered in round 4 (read-only reference; don't edit). README.md explains its pipeline:
  `segmentar.py` (split touching letters with stroke seeds) → `lienzo.py` (de-curve onto a common canvas) → `recetas.py`
  (assemble missing glyphs from traced parts) → `generar.py` (potrace → pathops → TrueType, kern, calt, ss01).
- Your folder already contains a copy of base's scripts to evolve: `prototype/fuentes/<ampliado|dibujo|logotipos>/`.
  Deliver `fuente.ttf`, `fuente.woff2`, `generar.py` (one-command rebuild), `README.md` (method, score history, limitations), `_reporte/`.
  Family names: `PGL Tina Ampliado`, `PGL Tina Dibujo`, `PGL Tina Logotipos`.
- Python: the shared venv `$VENV` (see BRIEF-R4) for the validator; base's pipeline needs scikit-image + potracer — use
  `/private/tmp/claude-501/-Users-gerardogalan-Code-perfect-genlabs/e2a1dbe6-03d2-401f-98a3-c456ef29667a/scratchpad/venv-c` (already has them)
  or make your own venv. Never pip-install into the shared venvs.

## The validator v2 (`prototype/fuentes/_validador/validar.py`) — shape fidelity, not statistics
Same command as BRIEF-R4. The score now measures what the eye sees:
| part | weight | what |
|---|---|---|
| letras_trazadas | 45 | each glyph that exists on a tub (A C E I L N O R S T) vs every traced instance in `_validador/ref/letras/` — aligned soft-IoU of the outlines |
| palabras | 25 | CREATINA and ECTROLITOS set with your font (kern/calt/liga applied) vs the tub word masks — aligned silhouette |
| familia | 15 | letters absent from the tubs (B D F G H J K M P Q U V W X Y Z, digits): stroke width, roughness and ink density inside the traced letters' range |
| distincion | 15 | no confusable letter pairs at ~28 px |
Old global statistics are printed as diagnostics only. **PASS = all hard checks + fidelidad ≥ 82.** Outputs: `letras.png` (tub letter in white
vs your glyph in yellow, per letter — **look at it first**), `comparison.png`, `alfabeto.png`.

**Baseline to beat (base/): 80.5 FAIL** — letras_trazadas 100 · palabras 65 (CREATINA 72, ECTROLITOS 54) · familia 54
(weak: J 48, M 47, W 47, D 51, 3 62, 5 42) · distincion 75 (O/U confusable — base builds U from O's bowl).
Note: the validator's letter bank IS the traced tub letters, so keeping traced letters traced keeps the 45 points; your gains must come from
words, the untraced letters and legibility. The numbers are a guard-rail; the owner judges by eye. Read the PNGs every iteration.

Protocol: build → validate → read letras.png + alfabeto.png + comparison.png → fix → repeat. Min 4, max 12 iterations. README history line per run.

## What every variant must also fix
- O vs U must be clearly different letters; same for any pair the validator flags.
- ELECTROLITOS must set closer to its tub (lighter, shorter/fewer claws than CREATINA's letters): e.g. contextual alternates that use
  the ELECTROLITOS-traced drawings when they're there, better kerning, or per-word tuning — your call.
- Readable at 24 px (it's a display face; 14 px may stay rough).

## Sources you may trace (full-resolution originals, convert with `sips -s format jpeg`, fix EXIF rotation)
- `/Users/gerardogalan/Downloads/IMG_2674.HEIC` Creatina front (sharpest) · `IMG_2677.HEIC` Colágeno sin sabor front ·
  `IMG_2680.HEIC` Colágeno Berry front · `IMG_2686.HEIC` line-up (Electrolitos front; its first "E" is hidden behind another tub) ·
  `IMG_2683.HEIC` Electrolitos (motion-blurred, avoid).
- Product names are white with a black outline; the small sub-labels under the front figures are **yellow, same brush hand**
  ("CREATINA MONOHIDRATADA", "SIN SABOR", "COLÁGENO HIDROLIZADO", "VITAMINA C", "BIOTINA", "MEZCLA DE ELECTROLITOS", "TAURINA",
  "CITRUS PUNCH" red, "SABOR BERRY" red). They are small (low resolution) and on curved tubs.
