# C — "Calco + logotipos" · `PGL Tina Logotipos`

## Method (5 lines)
1. **Product names are traced whole.** `trazos/logos.py` cuts CREATINA, ELECTROLITOS, COLÁGENO and SIN SABOR out of the full-resolution HEIC photos. Each name becomes one glyph. It is de-curved with a hand-fitted cap line and baseline: flat for CREATINA, linear for ELECTROLITOS, an arc for COLÁGENO, which wraps most of the tub. The masks are saved as `trazos/logo-*.png`.
2. **Repairs, always using the same hand:**
   - ELECTROLITOS: the first E is hidden behind the next tub. It is filled in with the word's own traced second E, placed at the E→L distance. The half-hidden L stem is continued down to its foot.
   - COLÁGENO (Berry, IMG_2680): O L Á E N are white. G and the last O are outline-only closed curves, so they are flood-filled from seeds. The C outline is broken, so it is filled from a polygon traced along the painted line.
   - COLAGENO (no accent) gets a second glyph with the accent removed.
3. **OpenType.** One `LOGOS` lookup sits in both `liga` and `rlig`, ahead of `calt`. It replaces the letter sequence with the logo glyph only when the whole word is there: `ignore` rules block it when a letter or digit touches either end. Lowercase maps to the capital glyphs, so `Creatina`, `creatina` and `CREATINA` all fire. `CREATINAS` and `ELECTRO` fall back to letters.
4. **Everything else is base's Calco** (`segmentar` → `lienzo` → `recetas` → potrace/pathops/cu2qu, kern, calt, ss01). Since round 5b, the constructed letters are cut from the perspective-corrected traced letters (see Perspective). The weakest constructed letters were redrawn from traced parts:
   - D, J, 3 and 5 now use the traced C mirrored, a brush ")" shape.
   - U is now the bottom third of the O on long stems, with N's spike. Its top is open, so it no longer reads as an O.
   - M and W have their hair-splinters healed.
5. The logo glyphs are spaced like letters (side bearing 8 plus auto-kerning against every letter). They sit inside the font's vertical metrics: ascent 986, descent −472.

Rebuild: `<venv>/bin/python prototype/fuentes/logotipos/generar.py`. Dependencies: fonttools, brotli, skia-pathops, pillow, numpy, scipy, scikit-image and potracer. `python trazos/logos.py` re-traces the logos; it needs macOS `sips` and the HEICs in `~/Downloads`. `python trazos/medir.py` prints the per-letter measurements quoted below (before/after the perspective correction).

6. **Perspective correction (round 5, owner feedback).** `cilindro.py` undoes the tub's cylinder perspective for the logos and for every traced letter and alternate. See the next section.

## Perspective correction (round 5, owner feedback)
The tubs are cylinders photographed from about 4 radii away. Letters towards the sides of a tub came out squeezed sideways and, where the guide lines did not compensate, smaller. The owner's example: CREATINA's 2nd A looked smaller than the 1st, but on the tub they are the same size.

**Model (`cilindro.py`)**, per photo, from two numbers read on the photo: the tub axis `cx` and the silhouette half-width `R`, taken from the yellow label's left and right edges at the word's rows. IMG_2674 is 1668/662 px, IMG_2686 is 1455/540, IMG_2680 is 1575/950.
- **Foreshortening.** On a pinhole view of a cylinder, a point at `u = (x − cx)/R` has a horizontal-to-vertical scale ratio of exactly `sqrt(1 − u²)`, whatever the camera distance. So every column is unwrapped with `x' = R·asin(u)`. `u` is clamped at ±0.965, where the label turns away from the lens.
- **Distance.** A point further round the tub is further from the lens. Its scale is `(D − r)/(D − r cos t)`, with `D/r` taken from the lens (24 mm-equivalent, about 2795 px focal length) and `R`. This applies only where the word's guide lines don't already follow the letters:
  - CREATINA (flat lines) gets it in full.
  - SIN SABOR, ELECTROLITOS and COLÁGENO already have lines fitted to their letters' own tops and bottoms. The one exception is a measured +9% ramp on COLÁGENO's last O, which the arc fit left 8% shorter than the first O.

**Where it is applied**
- **Logos (`trazos/logos.py`).** It is one continuous warp: the unwrap and scale are folded into the existing de-curving, so x = ∫ s(x)·k(x) dx. Touching letters stay joined, and every gap keeps the painter's spacing in its own local scale. ELECTROLITOS's drawn repairs (the L stem and the copied first E) are carried into the new frame.
- **Letters (`lienzo.normalize`).** The same model is applied per letter: unwrap plus the word's scale at the letter's centre.
- **Constructed letters (round 5b).** B D F G H J K M P Q U V W X Y Z, digits, punctuation, Ñ/Ü marks and µ are now cut from the corrected letters as well. The recipes keep their cut lines. Each line is written in the letter's old frame and moved onto the corrected letter by `recetas.rp()`, which uses the same model (`recetas._frame`). The offsets and stretches were then re-set by eye for the wider parts. For example, the mirrored C in D/J/3/5 now takes 0.62–0.95× where it used to take 1.0–1.3×, because the corrected C is 1.58× wider.

**Sharp edges.** No resampling blur was added. Both warps sample the lightly smoothed source mask (the same σ 0.8/0.5/0.7 as before) 4×4 times per output pixel and threshold each sample at 0.5. Those samples are averaged into anti-aliased coverage. Potrace, its settings and `THRESH` are untouched. Checks:
- **Centred letters are unchanged.** On 900 px renders, A keeps the same rugosity (8.6 → 8.6) and the same 11 needle tips.
- **Stretched letters only lose rugosity by the stretch geometry.** N 11.3 → 10.0 and A.alt 11.1 → 9.4, which is the expected `1/sqrt(stretch)`. Their needle tips are kept: N 11 → 11, CREATINA logo 76 → 73, ELECTROLITOS 77 → 77, SIN SABOR 28 → 28.
- **Letters with their claws in view.** `letras.png` and the 900 px renders show the same crisp edges and pointed claws.
- **Constructed letters (round 5b).** The pipeline is unchanged: piece moves are still bilinear on the 4×4-supersampled parts, with the same potrace settings and `THRESH`. No smoothing was added; only M and W keep their round-4 seam heal (σ 1.6). On 900 px renders, rugosity before → after is B 9.3→9.3, H 8.4→8.2, D 8.2→7.7, G 9.3→8.6, V 9.7→8.5, W 12.0→10.5 and M 13.1→12.3. That drop is the stretch geometry seen on N and A.alt above. K and Y also lose the star-shaped leg tip on purpose. The constructed glyphs now have 4468 outline points against 3955 before.
- **Letter-by-letter kerning (round 5b).** With ligatures off, `COLÁGENO` / `COLAGENO` / `ELECTROLITOS` no longer tuck the L foot under Á/A/E. Kerning now also checks the foot zone (rows −60…30, closest approach 16 units); R/Q/K/X legs are exempt and still tuck in, as on the tub. Y and X also get a 2-D check of their top-left arm. L+A went from −208 to −50, and R.alt+Y from −210 to 0.

**Measurements** (`trazos/medir.py`, flattened frame with cap = 300 px; H = body height without claws/spikes, W = median ink width of the body; "fit" = the horizontal scale at which the letter best overlaps its partner, soft-IoU):
| | before | after |
|---|---|---|
| CREATINA A1 / A2 height | 382 / 348 (A2 −9%) | 384 / 379 (−1%) |
| CREATINA A1 / A2 width (median) | 102 / 43 | 104 / 87 |
| A2 → A1 best-fit horizontal scale | 1.70 | 1.00 |
| ELECTROLITOS left E, C height · right O, S height | 281, 306 · 287, 284 | 282, 306 · 287, 284 |
| ELECTROLITOS widths E · C · O(2nd) · S | 99 · 121 · 100 · 65 | 118 · 130 · 133 · 100 |
| ELECTROLITOS O(2nd) → O(1st) best fit | 1.30 | 1.00 |
| COLÁGENO C width · height | 74 · 309 | 138 · 309 |
| COLÁGENO last O width · height (first O: 121·313 → 166·313) | 58 · 287 | 139 · 311 |
| COLÁGENO last O → first O · C → ELECTROLITOS C best fit | 1.75 · 1.75 | 1.05 · 1.00 |

On the photo, ELECTROLITOS's left letters are 12–15% shorter than its right ones (E 154 px and C 174 vs O 182 and S 182). The round-5 guide lines had already equalised the heights. What still made the left half read small was the squeeze (E W/H 0.35, S 0.23), and the unwrap removes it.

Single glyphs (ink bbox in canvas px, 1 px = 2 font units):

| glyph | width before → after | height before → after |
|---|---|---|
| A.alt | 172 → 309 | 445 → 478 |
| C | 172 → 272 | 369 → 390 |
| S (source S2) | 121 → 193 | |
| N | 319 → 429 | |
| O.alt | 158 → 210 | |
| N.alt | 282 → 393 | |
| E.alt | 321 → 351 | |
| A, E, O, R.alt, T.alt | change ≤ 2% (they sat near a tub's axis) | |

**Validator caveat.** The validator's letter bank (`_validador/ref/letras/`) holds the same photo perspective as its word masks. It was built from the uncorrected segmentation. So `letras_trazadas` drops along with `palabras`: C 98→78, N 99→80, S 98→63, L 96→90, T 98→90.

As a cross-check, the bank was rebuilt in scratch with the corrected `lienzo.normalize`, and the validator's own `soft_match` was run against it (validator untouched):
- this font scores A99 C98 E98 I99 L99 N99 O99 R99 S98 T99, so letras = 100;
- the round-5 font scores 82.2.

The letterforms are kept; only the reference changed. `generar.py --letras-sin-corregir` (with `PGL_OUT=<path>`) builds the comparison font with the logos corrected and the single letters as in round 5. It scores 84.1 PASS, but its A.alt, C, N and S stay squeezed.

**Chrome** (headless Chrome, scratch page, font as a data URL, re-checked on the round-5b build): `_reporte/chrome-ligaduras.png`. White = default rendering, yellow = `liga 0, rlig 0`. All 16 widths match HarfBuzz to 0.01 px:

| text | default (Chrome) | `liga 0, rlig 0` |
|---|---|---|
| `Creatina` | `C_R_E_A_T_I_N_A` | `C R E A T I N A.alt` |
| `ELECTROLITOS` | the logo | `E L E.alt C T R O L.alt I T.alt O.alt S` |
| `Colágeno Berry` | the logo + letters `B E R R.alt Y` | `C O L Aacute G E N O.alt` + `B E R R.alt Y` |
| `Sin sabor` | `S_I_N_space_S_A_B_O_R` | letters |
| `COLÁGENO` / `Colageno` | `C_O_L_Aacute_G_E_N_O` / `C_O_L_A_G_E_N_O` | letters |
| `CREATINAS` | letters `C R E A T I N A.alt S` | same |
| `ELECTRO` | letters `E L E.alt C T R O` | same |

## Logo glyphs
| glyph | typed as | source |
|---|---|---|
| `C_R_E_A_T_I_N_A` | creatina (any case) | IMG_2674, white fill, as painted |
| `E_L_E_C_T_R_O_L_I_T_O_S` | electrolitos | IMG_2686. First E = the word's 2nd E. L stem completed down to its foot. |
| `C_O_L_Aacute_G_E_N_O` | colágeno | IMG_2680 Berry. White letters, plus G/O outlines flood-filled and the C polygon-filled, all in solid white. |
| `C_O_L_A_G_E_N_O` | colageno | same, accent removed |
| `S_I_N_space_S_A_B_O_R` | sin sabor | IMG_2674 white sub-label, about ⅓ size, so softer |

CITRUS PUNCH and BERRY were skipped. They are small and red, and on the curved tub edge: BERRY is half cut off and CITRUS PUNCH is blurred.

Chrome proof: see the Perspective section (re-checked on the round-5 perspective build).

## Validator score history
| it | score | what changed |
|---|---|---|
| 0 | 80.5 FAIL | base/ as delivered (reference run) |
| 1 | 89.3 PASS | Logo glyphs for CREATINA, ELECTROLITOS, COLÁGENO (linear guide lines) + liga/rlig. palabras 65→100: CREATINA 72→98, by construction (same photo). COLÁGENO's last O floated high. |
| 2 | 95.2 PASS | COLÁGENO re-flattened on arc guide lines (last O and C back on the baseline). New D, J, U, 3, 5, M; O/U confusion gone (distinción 75→100); familia 54→68. |
| 3 | 95.2 PASS | Added the SIN SABOR logo (sub-label of IMG_2674). |
| 4 | 95.3 PASS | M and W splinters healed. |
| 5 | 95.3 PASS | Final rebuild (header only). Familia: D 51→91, J 48→80, 5 42→91, 3 84→87, U 63→73; M 47→52, W 47→46. |
| 6 | 76.2 FAIL | **Perspective correction** (cilindro.py): cylinder unwrap + distance scale on logos and traced letters/alternates, 4×4 supersampled warp. letras 100→82 (C78 N80 S63 L90 T90: the bank is the squeezed photo), palabras 100→55 (CREATINA 98→65, ECTROLITOS 54), familia 69, distinción 100, all hard checks ✓. Against a perspective-corrected bank: letras 100. |
| 7 | 84.1 PASS | Comparison build only (`--letras-sin-corregir`): logos corrected, single letters as in round 5. letras 100, palabras 55. Not delivered: its A.alt/C/N/S keep the squeeze. |
| 8 | 76.2 FAIL | Delivered build = run 6, rebuilt in place. Same parts. Chrome check redone. |
| — | 86.4 PASS | (The validator's references were perspective-corrected, then the font was re-validated unchanged: letras 100, palabras 67, familia 64, distinción 100.) |
| 9 | 85.7 FAIL | **Round 5b: constructed glyphs rebuilt from the corrected parts.** `segmentar.py` now reads `ref/*-sin-corregir.png`, because the corrected `ref/creatina.png` no longer matches the photo-coordinate seeds and a rebuild would have mis-cut every letter. Recipes moved onto the corrected letters (`rp()`). X redone on the I stem with the R leg (it read as R), K arms without the star tip, 1's flag from the E bar, 7/Z diagonals from the I stem. New foot-zone kerning (rows −60…30, target 16, skipping R/Q/K/X legs) so the L foot no longer slides under Á/A. familia 64→78, but 4 lost its counter and I/Y were confusable. |
| 10 | 85.7 PASS | 4: a steeper diagonal (rot −24) closes the counter and now reads as a 4. Y's arm moved left/up (I/Y confusion gone, X/Y 0.78 though). |
| 11 | 89.5 PASS | X leg longer, Y arm shorter: no confusions, distinción 100. |
| 12 | 89.5 PASS | Y arm larger (BERRY read BERRI at 60 px). |
| 13 | 89.4 PASS | Y arm kept inside the kerning rows; 2-D arm clearance for Y/X against a shorter left neighbour (R.alt + Y was kerned −240 and the arm sat on R's bowl). Final: letras 100, palabras 71 (CREATINA 78, ECTROLITOS 52), familia 77 (K 52→75, X 57→70, Y 59→77, Z 54→73, 1 60→77, 7 44→71, 6 64→84; M 47→50, W 41→56), distinción 100. Traced letters and logos byte-identical. Chrome check redone. |

## Known limitations
- **The word score for CREATINA is circular.** The validator mask is the same photo the logo was traced from. The palabras gain says nothing about the letters. **ECTROLITOS set from letters is still 54**: only the full word ELECTROLITOS gets the exact drawing. A partial or other word gets base's heavier CREATINA letters.
- **The validator's references keep the perspective.** Both the word masks and the letter bank do, so after the round-5 perspective fix the validator reports FAIL (76.2). See the Perspective section for the corrected-bank check (letras 100) and the `--letras-sin-corregir` comparison build (84.1 PASS).
- **Perspective model limits.** The tub axis and radius are read off the label edges, and the lens focal length comes from EXIF (24 mm-equivalent). Letters within ~4% of the silhouette (COLÁGENO's last O, right edge) are clamped at u = 0.965. Same-letter pairs agree to within 0–10% after the fix, which is the painter's own variation.
- **ELECTROLITOS repeats its E**, two identical E's at the start. The completed L stem edge is drawn, not traced.
- **Logo glyphs are fixed.** Letter-spacing or `font-variant-ligatures: none` won't split them, because they are also in `rlig`. Use `font-feature-settings: "liga" 0, "rlig" 0` to get letters.
- **Validator familia is 77.** M (50) and W (56) remain the weakest: they inherit N's claws on four stems, and the metric reads that as roughness. Smoothing M more (σ 2.2) gained only 2 points and made it blobby, so it was not kept. The traced N and T themselves would score 55 and 45 on the same metric.
- **Round-5b shape changes beyond the re-cut.** The 4 is now an open "4" (steeper diagonal) instead of a box. The X is the I stem crossed by the R leg (it used to read like an R). K and Y use the R leg without its star tip. The 1 has a short bar flag. The 7 stem and the Z diagonal are the I stem.
- **`--letras-sin-corregir`** still builds the uncorrected single letters, but its constructed letters now also come from the corrected parts.
- All caps only. Readable at 24 px, rough at 14 px. The line box is tall, so set `line-height` in CSS.
