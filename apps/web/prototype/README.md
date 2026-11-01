# Perfect Genlabs · design prototype (throwaway)

Throwaway design prototype for the Perfect Genlabs site redesign. **Not production code**: the real app is the TanStack Start
project at the repo root. It is kept as the primary source for the decisions in `docs/decisions.md`. Paths below are relative to
this folder.

```bash
pnpm prototype   # from the repo root: serves this folder on http://localhost:4321/
```

| Path | What |
|---|---|
| `index.html` | Switcher shell: `?round=3` (homepages A/B/C, default), `?round=2`, `?round=botes` (7 tub renderings) · `?device=fill\|laptop\|tablet\|phone\|all` |
| `round3/c.html` + `c-botes/` | **The winner**: homepage C with E's renders and B's 3D label reader in the drawer |
| `round3/_v1 _v2 _v3` | Earlier versions of the round-3 pages |
| `round3/_cumplimiento/revisar.py` | Copy-compliance checker (Mexican supplement-advertising law) |
| `botes/` | Bottle round: A–D React Three Fiber, E Blender bake, F Canvas 2D, G real photos; `_kit/` = label artwork, measurements, tools |
| `fuentes/` | PGL Tina font: tracing pipeline, validator, specimen |
| `BRIEF*.md` | The brief for every round (what was asked and decided) |
| `research/` | Legal research on supplement advertising in Mexico (also in `docs/` at the repo root) |
