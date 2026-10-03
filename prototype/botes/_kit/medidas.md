# Medidas del bote (normalizadas a 10.5 × 9 cm)

Numbers are in `medidas.json`; this page says where each one came from. y is the height from the surface the tub stands on.

```
 y (cm)
 10.50 ┬──────────────╮   tapa: Ø 9.0, top edge radius 0.22, 1.40 tall
       │   TAPA       │   (looks smooth through the shrink wrap: no visible ribs)
  9.10 ┼──────────────┤
  8.95 ┼─┐ anillo ┌───┤   ring/step: Ø 8.8, 0.15 tall (reads as a dark line)
  8.50 ┼─┴────────┴───┤   label top
       │              │
       │   ETIQUETA   │   label: 7.90 tall × 28.27 around (π × 9), full wrap
       │   (amarilla) │
  0.60 ┼──────────────┤   label bottom
  0.00 ┴──────────────╯   base: Ø 9.0, bottom edge radius 0.3, straight wall (taper < 1 %)
```

| part | value (cm) | median fraction of total height (3 photos) |
|---|---|---|
| base → label bottom | 0.60 | 0.056 (0.061 / 0.056 / 0.055) |
| label | 7.90 (0.60 – 8.50) | 0.758 (0.771 / 0.713 / 0.758) |
| label top → ring | 0.45 (8.50 – 8.95) | 0.044 (0.027 / 0.044 / 0.045) |
| ring | 0.15 (8.95 – 9.10), Ø 8.8 | 0.013 (0.014 / 0.010 / 0.013) |
| lid | 1.40 (9.10 – 10.50), Ø 9.0 | 0.130 (0.128 / 0.177 / 0.130) |
| label texture | 4096 × 1144 px = 28.27 × 7.90 cm (145 px/cm) | |

The photos are IMG_2674 (Creatina front), IMG_2680 (Berry front) and IMG_2676 (Creatina, nutrition side), all from `~/Downloads/*.HEIC` (full resolution, 3024 × 4032).

## How it was measured
1. **Camera fit per photo** (`herramientas/fotos/camfit.py`). The model is a pinhole camera with f = 2795 px (iPhone 14 Pro, 24 mm-eq, from EXIF) looking at a vertical cylinder of radius 4.5 (in cm, i.e. the owner's 9 cm). Unknowns: camera height and distance, yaw/pitch/roll, and the label height h. They are fitted by least squares to the yellow label's measured edges: the top and bottom ellipse arcs plus the left and right silhouettes. The fitted ellipses are drawn back onto the photo and checked by eye (`fit_<photo>.jpg` in scratch). Camera positions per photo are in `medidas.json → medicion.camaras_foto`.
2. **Heights.** Each feature (lid top edge, ring top and bottom, label top, base) was read on 10-px-gridded crops of the photo at the tub axis. It was then intersected with the fitted camera to get its height on the cylinder, using the near (front) arc, which is the visible one because the camera sits below the lid top in all three photos. The base gap (label bottom to table) was read on metric side views (`herramientas/fotos/sideview.py`, the photo resampled onto the cylinder with a cm ruler).
3. **Normalisation.** The three stacks give height/diameter = 1.150, 1.161 and 1.220; the owner's 10.5/9 is 1.167. Each part was taken as the median fraction of its photo's total height, then multiplied by 10.5. The label height (7.96 → 7.90) was rounded so that the texture is a clean 4096 × 1144 px.
4. **Diameters.** Lid vs body silhouette widths on IMG_2680 and IMG_2676 were corrected for their different distance to the lens and came out at 1.007 and 0.985. So the lid is flush with the body to within measurement error, and both are 9.0 cm (the owner's diameter is the maximum). The ring is visibly inset, so it is set to Ø 8.8 by eye.
5. **Taper.** A straight cylinder fits the left/right silhouettes over the whole label height to within the edge noise (≈ 3 px on a ≈ 1300 px tub), so taper is under 1 %. The tub is modelled straight-walled.
6. **Bottom radius** (0.3) and **lid top radius** (0.22) were judged by eye on the side views. These are the least certain numbers here (±0.1).

## Electrolitos
The photographed Electrolitos tub (IMG_2684–2686) is the older, taller one (its label measures h ≈ 8.5 on the same model). Per the owner, it is drawn at the same 10.5 × 9 cm as the rest. Its label artwork was squeezed vertically into the common 7.9 cm band, about 7 % shorter than the old print. `comparar.py` matches Electrolitos by **diameter**, not height, and aligns the label band centres.

## Label layout (u = x / 4096, v from the top)
- Front design centre is at **u = 0.5**. The ribbon and CONT. NET text is centred there. The photo's front centre was measured per product and rolled onto u = 0.5.
- Nutrition panel centre u ≈ 0.19, instructions panel u ≈ 0.88. Panel rectangles are in `herramientas/diseno.py → PANELS`. They were detected as the yellow-free rows and columns on `referencias/<id>-tira.jpg`.
- The three photos per product (front / table / instructions) do not overlap on the label, so the side positions come from where each panel sits, not from photo-to-photo registration. The arcs between panels (about 70° either side of the front) were seen only at grazing angles; there the spots are generated, not traced (README, "What is traced and what is drawn").
