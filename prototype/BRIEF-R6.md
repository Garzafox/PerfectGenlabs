# PROTOTYPE round 6 — put the chosen tub font into the homepage variants (throwaway)

Read `BRIEF.md`, `BRIEF-R2.md`, `BRIEF-R3.md` for context. **This file wins on conflicts.** It's an UPDATE of `round2/a.html … e.html`:
keep each variant's concept, layout, data and interactions. Change only what's below.

## 1. Font: PGL Zarpazo → "PGL Tina" (the owner's chosen recreation of the tub lettering)
```css
@font-face{font-family:"PGL Tina";src:url(../assets/fonts/tina.woff2) format("woff2");font-display:swap}
```
- Replace every use of PGL Zarpazo (`../assets/fonts/zarpazo.woff2`) with PGL Tina. Remove the Zarpazo @font-face.
- It's an all-caps hand-painted face: letters traced from the tubs, long claws below the baseline (~0.45 em) and tall T/I/L above the cap line.
  Give product names `line-height` ≈ 1.25–1.35 and room below/above so claws and accents (Á) are never clipped (check `overflow:hidden` and `clip-path` containers).
- **Whole-word logos:** typing CREATINA, ELECTROLITOS, COLÁGENO (or COLAGENO) or SIN SABOR — any case — makes the font swap in the exact
  word as painted on the tub (OpenType `liga`/`rlig`, on by default). Keep it on for product names. Use `font-feature-settings:"liga" 0,"rlig" 0`
  ONLY on a name whose letters are coloured individually (see accents), because a ligature can't take per-letter colour.
- Use `font-kerning:normal`. Readable from ~24 px up; don't use it for body copy or anything under ~20 px.
- Reference specimen (how it should look): `prototype/fuentes/index.html` (served at http://localhost:4321/fuentes/).

## 2. Accent rules (owner feedback)
- **Colágeno Berry: no gradient.** Remove the berry red→violet gradient / seeded fill on C, G, O everywhere (letters, tub drawings,
  SVG gradients). The name is plain white with the black outline like the others; "SABOR BERRY" stays red text.
- **Colágeno sin sabor: Á, G, O solid yellow `#FCEF00`** (not leopard-filled), on black.
- Electrolitos: red `#D8263A` edge on the T's stays; "CITRUS PUNCH" red stays. Creatina: all white.
- **Never put lettering directly on the yellow leopard.** Every product name and every small sub-label sits on black
  (a ragged black slab / the tub's black band). If a variant currently puts text straight on yellow spots, give it a black backing.

## 3. Rules
- Edit only your own `round2/<x>.html`. Don't touch other files (the font is being rebuilt in parallel at the same path — that's fine).
- Don't use the shared in-app browser. Verify with headless Chrome/Playwright on a scratch copy (serve the repo's `prototype/` dir so relative
  paths resolve, e.g. `python3 -m http.server` from `prototype/` on a free port): 1440 px and 390 px, no console errors, no horizontal scroll,
  names not clipped, interactions still work. Look at your screenshots.
