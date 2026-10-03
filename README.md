# Perfect Genlabs · prototype branch (throwaway)

Throwaway design prototype for the Perfect Genlabs site redesign. **Not production code**; the real app lives on `main`.
It is kept here as the primary source for the decisions recorded in `main:docs/decisions.md`.

This branch is checked out as a git worktree at `prototype/` inside the `main` checkout, so every path below is also valid from
the repo root as `prototype/<path>`:

```bash
git worktree add prototype prototype   # once, from the main checkout (prototype/ is ignored on main)
pnpm prototype                          # from the main checkout, or from here
```
Then open http://localhost:4321/.

| Path | What |
|---|---|
| `index.html` | Switcher shell: `?round=3` (homepages A/B/C, default), `?round=2`, `?round=botes` (7 tub renderings) · `?device=fill\|laptop\|tablet\|phone\|all` |
| `round3/c.html` + `c-botes/` | **The winner**: homepage C with E's renders and B's 3D label reader in the drawer |
| `round3/_v1 _v2 _v3` | Earlier versions of the round-3 pages |
| `round3/_cumplimiento/revisar.py` | Copy-compliance checker (Mexican supplement-advertising law) |
| `botes/` | Bottle round: A–D React Three Fiber, E Blender bake, F Canvas 2D, G real photos; `_kit/` = label artwork, measurements, tools |
| `fuentes/` | PGL Tina font: tracing pipeline, validator, specimen |
| `BRIEF*.md` | The brief for every round (what was asked and decided) |
| `research/` | Legal research on supplement advertising in Mexico |
