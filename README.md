# Perfect Genlabs · prototype branch (throwaway)

Throwaway design prototype for the Perfect Genlabs site redesign. **Not production code**; the real app lives on `main`.
It is kept here as the primary source for the decisions recorded in `main:docs/decisions.md`.

```bash
pnpm prototype   # python3 -m http.server 4321 --directory prototype
```
Then open http://localhost:4321/.

| Path | What |
|---|---|
| `prototype/index.html` | Switcher shell: `?round=3` (homepages A/B/C, default), `?round=2`, `?round=botes` (7 tub renderings) · `?device=fill\|laptop\|tablet\|phone\|all` |
| `prototype/round3/c.html` + `c-botes/` | **The winner**: homepage C with E's renders and B's 3D label reader in the drawer |
| `prototype/round3/_v1 _v2 _v3` | Earlier versions of the round-3 pages |
| `prototype/round3/_cumplimiento/revisar.py` | Copy-compliance checker (Mexican supplement-advertising law) |
| `prototype/botes/` | Bottle round: A–D React Three Fiber, E Blender bake, F Canvas 2D, G real photos; `_kit/` = label artwork, measurements, tools |
| `prototype/fuentes/` | PGL Tina font: tracing pipeline, validator, specimen |
| `prototype/BRIEF*.md` | The brief for every round (what was asked and decided) |
| `research/` | Legal research on supplement advertising in Mexico |
