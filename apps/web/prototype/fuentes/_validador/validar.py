#!/usr/bin/env python3
# PROTOTYPE validator for the round-4 tub-lettering fonts (throwaway).
#
#   validar.py FONT.ttf [--woff2 FONT.woff2] [--out DIR]
#
# 1. Hard checks (must all pass): loads, woff2 matches, character coverage, no empty glyphs,
#    vertical metrics contain every glyph (drips never clipped), sane sidebearings (ink within -0.6..1.6 x advance),
#    counters stay open,
#    every letter is a distinct drawing, OFL-safe naming, size budget.
# 2. Style score 0-100: shapes "CREATINA" and "ECTROLITOS" with HarfBuzz (kern + calt applied, like a browser) and compares measurable
#    traits with masks traced from the real tub photos (ref/*.png): proportions, stroke weight, ink
#    density, drip depth and count, spikes above the cap line, edge roughness, slant, bounce, silhouette.
# 3. Feedback: a plain-language fix list + comparison.png (tub vs your font) + alfabeto.png. LOOK AT THEM.
#
# v2 (round 5): the score is SHAPE FIDELITY — traced-letter outlines (45), whole-word silhouettes (25),
# family consistency of letters absent from the tubs (15), distinct letters at small size (15).
# The v1 global statistics are still printed, as diagnostics only.
# References (ref/creatina.png, ref/electrolitos.png, ref/letras/) have the tub's cylinder perspective removed
# (banco/cilindro.py, banco/corregir_palabras.py, banco/hacer_banco.py); the raw photo masks are ref/*-sin-corregir.png.
# Exit code 0 = PASS (all hard checks + score >= 82). Needs: fonttools brotli pillow numpy scipy.
import argparse, json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as ndi
from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
REF = os.path.join(HERE, "ref")
PASS_SCORE = 82
BODY = 200                                   # every mask is rescaled so its letter body is 200 px tall

REQUIRED = ("ABCDEFGHIJKLMNOPQRSTUVWXYZ" "abcdefghijklmnopqrstuvwxyz" "ÁÉÍÓÚÑÜáéíóúñü" "0123456789"
            ".,:;!¡?¿-+%&/()'\"#µ·")
COUNTER_GLYPHS = "OARPBDQ0468"
WORDS = [("CREATINA", "creatina.png"), ("ECTROLITOS", "electrolitos.png")]

# metric: (weight, tolerance as fraction of reference (or absolute if 'abs'), hint if too high, hint if too low)
METRICS = {
    "proporcion":  (1.0, .22, "Letters are too wide/loose for their height: condense the glyphs or tighten spacing.",
                               "Letters are too narrow/tight: widen glyphs or add spacing."),
    "trazo":       (2.0, .28, "Strokes are too heavy: thin the stems (the tub uses narrow brush strokes).",
                               "Strokes are too thin: thicken the stems."),
    "densidad":    (1.0, .25, "Too much ink in the letter body: open up counters / thin strokes.",
                               "Too little ink in the letter body: strokes are too spindly or letters too spaced."),
    "goteo":       (2.0, .35, "Drips hang too far below the baseline: shorten them.",
                               "Drips are too short: the tub's claws hang well below the baseline (make them longer and needle-thin)."),
    "goteos_letra":(1.5, .45, "Too many separate drips per letter: fewer, longer claws.",
                               "Too few drips per letter: add more claws (most stems end in 1-3 spikes)."),
    "picos_arriba":(1.0, .55, "Too much sticking up above the cap line: calm the top splinters.",
                               "Tops are too flat: add slanted cuts, splinters and taller letters (T, I, L rise above the others)."),
    "rugosidad":   (1.5, .25, "Edges are too jagged/noisy: smooth the edge noise a little.",
                               "Edges are too clean: add brush raggedness, bites and torn edges."),
    "inclinacion": (1.0, ("abs", 6.0), "Leans too far right: reduce the slant.",
                                      "Not slanted enough (or leans left): the tub lettering leans right."),
    "rebote":      (1.0, .55, "Letters bounce too much in height/angle: reduce per-glyph variation.",
                               "Letters are too regular: vary height, angle and baseline per glyph."),
    "silueta":     (1.0, None, None, "Overall silhouette differs from the tub word: compare comparison.png side by side."),
}


# ---------------- measurement ----------------
def body_band(m):
    p = m.sum(1).astype(float)
    p = ndi.uniform_filter1d(p, max(3, len(p) // 60))
    thr = .35 * p.max()
    rows = np.flatnonzero(p > thr)
    # largest contiguous run
    runs, start = [], rows[0]
    for a, b in zip(rows, rows[1:]):
        if b != a + 1:
            runs.append((start, a)); start = b
    runs.append((start, rows[-1]))
    t, b = max(runs, key=lambda r: r[1] - r[0])
    return int(t), int(b)


def normalize(m):
    ys, xs = np.nonzero(m)
    m = m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    t, b = body_band(m)
    s = BODY / max(1, b - t)
    im = Image.fromarray((m * 255).astype("uint8")).resize((max(1, int(m.shape[1] * s)), max(1, int(m.shape[0] * s))), Image.LANCZOS)
    m = np.asarray(im) > 127
    return m


def runs_1d(row):
    d = np.diff(np.concatenate([[0], row.astype(int), [0]]))
    s, e = np.flatnonzero(d == 1), np.flatnonzero(d == -1)
    return e - s


def shear(m, deg):
    h, w = m.shape
    k = math.tan(math.radians(deg))
    pad = int(abs(k) * h) + 2
    out = np.zeros((h, w + 2 * pad), bool)
    for y in range(h):
        off = int(round((h - y) * k)) if deg >= 0 else int(round((h - y) * k))
        out[y, pad - off: pad - off + w] = m[y]
    return out


def measure(m, nletters):
    m = normalize(m)
    t, b = body_band(m)
    H = b - t
    h, w = m.shape
    band = m[t:b]
    mid = band[int(H * .2):int(H * .8)]
    runs = np.concatenate([runs_1d(r) for r in mid if r.any()]) if mid.any() else np.array([1])
    cols = np.flatnonzero(m.any(0))
    bottom = np.array([np.flatnonzero(m[:, c])[-1] for c in cols])
    top = np.array([np.flatnonzero(m[:, c])[0] for c in cols])
    below = bottom - b
    below = below[below > .03 * H]
    above = t - top
    above = above[above > .03 * H]
    low = m[int(b + .12 * H):]
    lab, n = ndi.label(low)
    drips = 0
    if n:
        sl = ndi.find_objects(lab)
        drips = sum(1 for s in sl if (s[0].stop - s[0].start) > .08 * H)
    edge = m ^ ndi.binary_erosion(m)
    best, ang = -1, 0
    for deg in range(-20, 31, 2):
        v = shear(m, deg).sum(0).astype(float).var()
        if v > best:
            best, ang = v, deg
    top_band = top[(top < t + .35 * H)]
    return {
        "proporcion": w / H,
        "trazo": float(np.median(runs)) / H,
        "densidad": float(band.mean()),
        "goteo": float(np.percentile(below, 85)) / H if len(below) else 0.0,
        "goteos_letra": drips / nletters,
        "picos_arriba": float(np.percentile(above, 85)) / H if len(above) else 0.0,
        "rugosidad": float(edge.sum()) / math.sqrt(float(m.sum())),
        "inclinacion": float(ang),
        "rebote": float(np.std(top_band - t)) / H if len(top_band) > 5 else 0.0,
        "_mask": m,
    }


def silhouette(a, b):
    h, w = a.shape
    bb = np.asarray(Image.fromarray((b * 255).astype("uint8")).resize((w, h), Image.LANCZOS)) > 127
    fa = ndi.gaussian_filter(a.astype(float), 6)
    fb = ndi.gaussian_filter(bb.astype(float), 6)
    return float((np.minimum(fa, fb).sum()) / (np.maximum(fa, fb).sum() + 1e-9))


# ---------------- rendering ----------------
# Text is shaped with HarfBuzz (kern, calt, liga — same as a browser) and rasterised with FreeType.
# Falls back to Pillow's basic layout (no OpenType features) if those modules are missing.
import functools
try:
    import uharfbuzz as hb
    from fontTools.pens.freetypePen import FreeTypePen
    from fontTools.pens.transformPen import TransformPen
    from fontTools.pens.boundsPen import BoundsPen
    SHAPING = True
except Exception:
    SHAPING = False


@functools.lru_cache(maxsize=8)
def _shaper(path):
    blob = hb.Blob.from_file_path(path)
    face = hb.Face(blob)
    tt = TTFont(path)
    return hb.Font(face), face.upem, tt.getGlyphSet(), tt.getGlyphOrder()


def render(font_path, text, size=360, pad=None):
    pad = pad or size
    if SHAPING:
        font, upem, gs, order = _shaper(font_path)
        buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties()
        hb.shape(font, buf, {"kern": True, "calt": True, "liga": True})
        # one FreeType outline per glyph (a whole line can exceed FreeType's 32767-point limit), composited
        sc = size / upem
        placed, x = [], 0
        for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
            g = gs[order[info.codepoint]]
            bp = BoundsPen(gs); g.draw(bp)
            if bp.bounds:
                ox, oy = x + pos.x_offset, pos.y_offset
                x0, y0, x1, y1 = bp.bounds
                placed.append((g, ox, oy, x0 + ox, y0 + oy, x1 + ox, y1 + oy))
            x += pos.x_advance
        if not placed:
            return np.zeros((pad * 2, pad * 2), bool)
        gx0 = min(p[3] for p in placed); gy0 = min(p[4] for p in placed)
        gx1 = max(p[5] for p in placed); gy1 = max(p[6] for p in placed)
        W = int(math.ceil((gx1 - gx0) * sc)) + 4; Hh = int(math.ceil((gy1 - gy0) * sc)) + 4
        acc = np.zeros((Hh, W), np.float32)
        for g, ox, oy, x0, y0, x1, y1 in placed:
            w = int(math.ceil((x1 - x0) * sc)) + 4; h = int(math.ceil((y1 - y0) * sc)) + 4
            pen = FreeTypePen(None)
            g.draw(TransformPen(pen, (1, 0, 0, 1, ox, oy)))
            a = np.asarray(pen.array(width=w, height=h, transform=(sc, 0, 0, sc, -x0 * sc + 2, -y0 * sc + 2)), np.float32)
            c = int(round((x0 - gx0) * sc)); r = int(round((gy1 - y1) * sc))
            a = a[:max(0, Hh - r), :max(0, W - c)]
            acc[r:r + a.shape[0], c:c + a.shape[1]] = np.maximum(acc[r:r + a.shape[0], c:c + a.shape[1]], a)
        m = acc > .5
        if not m.any():
            return np.zeros((pad * 2, pad * 2), bool)
        out = np.zeros((m.shape[0] + 2 * pad, m.shape[1] + 2 * pad), bool)
        out[pad:pad + m.shape[0], pad:pad + m.shape[1]] = m
        return out
    f = ImageFont.truetype(font_path, size, layout_engine=ImageFont.Layout.BASIC)
    l, t, r, b = f.getbbox(text)
    im = Image.new("L", (r - l + 2 * pad, b - t + 2 * pad), 0)
    ImageDraw.Draw(im).text((pad - l, pad - t), text, fill=255, font=f)
    return np.asarray(im) > 127


def has_hole(mask):
    filled = ndi.binary_fill_holes(mask)
    holes = filled & ~mask
    return holes.sum() > .004 * mask.size and holes.sum() > 30


# ---------------- checks ----------------
def hard_checks(ttf, woff2):
    res = []

    def ok(name, cond, detail=""):
        res.append({"check": name, "ok": bool(cond), "detail": detail})

    try:
        f = TTFont(ttf)
    except Exception as e:
        ok("carga TTF", False, str(e)); return res, None
    ok("carga TTF", True)
    if woff2:
        try:
            w = TTFont(woff2)
            ok("woff2 = ttf", w.flavor == "woff2" and len(w.getGlyphOrder()) == len(f.getGlyphOrder()),
               f"woff2 glyphs {len(w.getGlyphOrder())} vs ttf {len(f.getGlyphOrder())}")
            kb = os.path.getsize(woff2) / 1024
            ok("peso woff2 < 200 KB", kb < 200, f"{kb:.0f} KB")
        except Exception as e:
            ok("woff2 = ttf", False, str(e))
    else:
        ok("woff2 = ttf", False, "no woff2 given (--woff2)")
    cmap = f.getBestCmap() or {}
    missing = [c for c in REQUIRED if ord(c) not in cmap]
    ok("cobertura de caracteres", not missing, "faltan: " + "".join(missing) if missing else f"{len(REQUIRED)} ok")
    ok("espacio", 32 in cmap)
    gs = f.getGlyphSet()
    glyf = f["glyf"] if "glyf" in f else None
    hmtx = f["hmtx"]
    empty, badsb = [], []
    ymin, ymax = 0, 0
    for c in REQUIRED:
        if ord(c) not in cmap:
            continue
        g = cmap[ord(c)]
        adv = hmtx[g][0]
        if glyf is not None:
            gl = glyf[g]
            if gl.numberOfContours == 0:
                empty.append(c); continue
            gl.recalcBounds(glyf)
            ymin, ymax = min(ymin, gl.yMin), max(ymax, gl.yMax)
            if adv <= 0 or gl.xMin < -.6 * adv or gl.xMax > 1.6 * adv:   # slanted clawed caps may overhang; use kerning to tuck
                badsb.append(c)
    ok("glifos con dibujo", not empty, "vacíos: " + "".join(empty) if empty else "")
    ok("márgenes laterales sanos", not badsb, "revisar: " + "".join(badsb) if badsb else "")
    hh, os2 = f["hhea"], f["OS/2"]
    clip = []
    if ymax > hh.ascent or ymax > os2.usWinAscent:
        clip.append(f"yMax {ymax} > ascent {hh.ascent}/winAscent {os2.usWinAscent}")
    if ymin < hh.descent or -ymin > os2.usWinDescent:
        clip.append(f"yMin {ymin} < descent {hh.descent}/winDescent -{os2.usWinDescent}")
    ok("métricas verticales contienen goteos", not clip, "; ".join(clip))
    closed = [c for c in COUNTER_GLYPHS if ord(c) in cmap and not has_hole(render(ttf, c, 240, 40))]
    ok("contraformas abiertas", not closed, "cerradas: " + "".join(closed) if closed else "")
    seen, dup = {}, []
    for c in "ABCDEFGHIJKLMNOPQRSTUVWXYZ":
        if ord(c) not in cmap:
            continue
        k = render(ttf, c, 120, 20).tobytes()
        if k in seen:
            dup.append(f"{seen[k]}={c}")
        seen[k] = c
    ok("cada letra es distinta", not dup, ", ".join(dup))
    # mixed-case text on the web must set exactly like caps (same glyphs, same kerning/alternates)
    words = ["Electrolitos", "Citrus Punch", "Colágeno Berry", "Creatina"]
    diff = [w for w in words if not np.array_equal(render(ttf, w, 120, 30), render(ttf, w.upper(), 120, 30))]
    ok("minúsculas = mayúsculas (glifos, kern, calt)", not diff,
       ("difieren: " + ", ".join(diff) + " — map lowercase to the capital glyphs in cmap (don't duplicate) or include them in kern/calt") if diff else "")
    name = f["name"].getDebugName(1) or ""
    ok("nombre propio (no Oswald/RFN)", name and "oswald" not in name.lower(), name)
    lic = f["name"].getDebugName(13) or ""
    ok("licencia declarada (name ID 13)", len(lic) > 10, lic[:60])
    return res, f


def style(ttf):
    per = {}
    renders = {}
    for word, ref in WORDS:
        rm = np.asarray(Image.open(os.path.join(REF, ref)).convert("L")) > 127
        r = measure(rm, len(word))
        c = measure(render(ttf, word), len(word))
        c["silueta"] = silhouette(r["_mask"], c["_mask"])
        r["silueta"] = 1.0
        per[word] = (r, c)
        renders[word] = (r["_mask"], c["_mask"])
    scores, rows, hints = {}, [], []
    for k, (wt, tol, hi, lo) in METRICS.items():
        rv = np.mean([per[w][0][k] for w, _ in WORDS])
        cv = np.mean([per[w][1][k] for w, _ in WORDS])
        if k == "silueta":
            s = max(0.0, min(1.0, (cv - .35) / .35))
            dirn = None if s > .7 else "low"
        else:
            t = tol[1] if isinstance(tol, tuple) else tol * abs(rv) + 1e-9
            s = max(0.0, 1 - abs(cv - rv) / t)
            dirn = None if s > .7 else ("high" if cv > rv else "low")
        scores[k] = s
        rows.append({"metrica": k, "tina": round(float(rv), 3), "tu_fuente": round(float(cv), 3), "puntos": round(s * 100)})
        if dirn == "high" and hi:
            hints.append((wt * (1 - s), f"[{k}] {hi} (tina {rv:.3g} vs tuya {cv:.3g})"))
        elif dirn == "low" and lo:
            hints.append((wt * (1 - s), f"[{k}] {lo} (tina {rv:.3g} vs tuya {cv:.3g})"))
    total = sum(METRICS[k][0] * scores[k] for k in scores) / sum(METRICS[k][0] for k in scores) * 100
    hints.sort(key=lambda x: -x[0])
    return total, rows, [h for _, h in hints], renders




# ---------------- v2: shape fidelity (what the eye sees) ----------------
# Every letter that exists on a tub is compared, outline against outline, with the real traced letters in
# ref/letras/ (built by banco/hacer_banco.py from variant C's segmentation). Words are compared as whole
# silhouettes. Letters that never appear on a tub are checked for family consistency with the traced ones,
# and the alphabet is checked for confusable pairs at small size.
from scipy.signal import fftconvolve
LET = os.path.join(REF, "letras")
NATURAL_PAIRS = {"OQ", "PR", "EF", "CG", "IJ", "BR", "BP"}


def _bank():
    idx = json.load(open(os.path.join(LET, "index.json")))
    bank = {}
    for it in idx["letters"]:
        if len(it["char"]) == 1:
            bank.setdefault(it["char"], []).append(np.asarray(Image.open(os.path.join(LET, it["file"]))) > 127)
    return bank


def _crop(m):
    ys, xs = np.nonzero(m)
    return m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def _toh(m, H, xs=1.0):
    m = _crop(m)
    w = max(1, int(round(m.shape[1] * H / m.shape[0] * xs)))
    return np.asarray(Image.fromarray((m * 255).astype("uint8")).resize((w, H), Image.LANCZOS)).astype(np.float32) / 255


def soft_match(ref, cand, H=160, scales=(.85, 1.0, 1.15), sigma=None):
    """best soft-IoU of cand vs ref after scaling both to height H, trying x-scales and the best 2D shift"""
    sigma = sigma or H * .025
    r = ndi.gaussian_filter(_toh(ref, H), sigma)
    best = 0.0
    for xs in scales:
        c = ndi.gaussian_filter(_toh(cand, H, xs), sigma)
        hh, ww = max(r.shape[0], c.shape[0]) + H // 2, r.shape[1] + c.shape[1] + H // 2
        R = np.zeros((hh, ww), np.float32); R[H // 4:H // 4 + r.shape[0], (ww - r.shape[1]) // 2:(ww - r.shape[1]) // 2 + r.shape[1]] = r
        corr = fftconvolve(R, c[::-1, ::-1], mode="valid")
        dy, dx = np.unravel_index(np.argmax(corr), corr.shape)
        C = np.zeros_like(R); C[dy:dy + c.shape[0], dx:dx + c.shape[1]] = c
        iou = float(np.minimum(R, C).sum() / (np.maximum(R, C).sum() + 1e-9))
        best = max(best, iou)
    return best


def _features(m):
    m = _crop(m)
    h = m.shape[0]
    dt = ndi.distance_transform_edt(m)
    ridge = (dt >= ndi.maximum_filter(dt, 3)) & (dt > 1)
    edge = m ^ ndi.binary_erosion(m)
    return {"trazo": 2 * float(np.median(dt[ridge])) / h if ridge.any() else 0.0,
            "rugosidad": float(edge.sum()) / math.sqrt(float(m.sum())),
            "tinta": float(m.mean()), "ancho": m.shape[1] / h}


def shape_fidelity(ttf):
    bank = _bank()
    per = {}
    for ch, refs in sorted(bank.items()):
        cand = render(ttf, ch, 400, 40)
        if not cand.any():
            per[ch] = 0.0; continue
        per[ch] = max(soft_match(r, cand) for r in refs)
    words = {}
    for word, ref in WORDS:
        rm = np.asarray(Image.open(os.path.join(REF, ref)).convert("L")) > 127
        words[word] = soft_match(rm, render(ttf, word, 360), H=200, scales=(.9, 1.0, 1.1))
    # family consistency of letters that never appear on a tub
    ref_f = [_features(r) for refs in bank.values() for r in refs]
    mu = {k: np.mean([f[k] for f in ref_f]) for k in ref_f[0]}
    sd = {k: np.std([f[k] for f in ref_f]) + 1e-6 for k in ref_f[0]}
    fam = {}
    for ch in "BDFGHJKMPQUVWXYZ0123456789":
        f = _features(render(ttf, ch, 400, 40))
        z = np.mean([min(1.0, abs(f[k] - mu[k]) / (2.5 * sd[k])) for k in ("trazo", "rugosidad", "tinta")])
        fam[ch] = 1 - float(z)
    # confusable letters at small size (~28 px)
    small = {c: _toh(render(ttf, c, 400, 40), 28) for c in "ABCDEFGHIJKLMNOPQRSTUVWXYZ"}
    conf = []
    keys = sorted(small)
    for i, a in enumerate(keys):
        for b in keys[i + 1:]:
            if a + b in NATURAL_PAIRS:
                continue
            v = soft_match(small[a] > .5, small[b] > .5, H=28, scales=(1.0,), sigma=.9)
            if v > .72:
                conf.append((a + b, round(v, 2)))
    return per, words, fam, conf


def letters_sheet(ttf, per, out):
    bank = _bank()
    H, rows = 120, []
    for ch in sorted(bank):
        tiles = [_toh(r, H) for r in bank[ch]] + [None, _toh(render(ttf, ch, 400, 40), H)]
        W = sum((t.shape[1] if t is not None else 30) for t in tiles) + 20 * len(tiles) + 200
        row = Image.new("RGB", (W, H + 34), (24, 24, 22))
        d = ImageDraw.Draw(row)
        x = 10
        for i, t in enumerate(tiles):
            if t is None:
                x += 30; continue
            col = (255, 255, 255) if i < len(bank[ch]) else (252, 239, 0)
            im = Image.fromarray((t * 255).astype("uint8"))
            row.paste(Image.new("RGB", im.size, col), (x, 28), im)
            x += im.width + 20
        d.text((10, 6), f"{ch}  tina (blanco) vs tu glifo (amarillo)  -  forma {per[ch] * 100:.0f}/100", fill=(220, 220, 210))
        rows.append(row)
    Wm = max(r.width for r in rows)
    sheet = Image.new("RGB", (Wm, sum(r.height for r in rows)), (12, 12, 11))
    y = 0
    for r in rows:
        sheet.paste(r, (0, y)); y += r.height
    sheet.save(os.path.join(out, "letras.png"))


# ---------------- images ----------------
def to_img(m, h, fg=255, bg=0):
    im = Image.fromarray(np.where(m, fg, bg).astype("uint8"))
    return im.resize((max(1, int(im.width * h / im.height)), h), Image.LANCZOS)


def comparison(ttf, renders, out):
    H = 170
    rows = []
    for word, (rm, cm) in renders.items():
        a, b = to_img(rm, H), to_img(cm, H)
        row = Image.new("L", (a.width + b.width + 60, H + 30), 30)
        row.paste(a, (10, 25)); row.paste(b, (a.width + 50, 25))
        d = ImageDraw.Draw(row)
        d.text((10, 5), f"TINA (foto) - {word}", fill=200); d.text((a.width + 50, 5), "TU FUENTE", fill=200)
        rows.append(row)
    photo = Image.open(os.path.join(REF, "colageno-foto.jpg")).convert("L")
    photo = photo.resize((int(photo.width * 220 / photo.height), 220))
    col = to_img(render(ttf, "COLÁGENO"), 200)
    row = Image.new("L", (photo.width + col.width + 60, 250), 30)
    row.paste(photo, (10, 25)); row.paste(col, (photo.width + 50, 35))
    ImageDraw.Draw(row).text((10, 5), "TINA (foto, solo referencia visual) - COLAGENO", fill=200)
    rows.append(row)
    W = max(r.width for r in rows)
    sheet = Image.new("L", (W, sum(r.height for r in rows) + 10 * len(rows)), 15)
    y = 0
    for r in rows:
        sheet.paste(r, (0, y)); y += r.height + 10
    sheet.save(os.path.join(out, "comparison.png"))


def alphabet(ttf, out):
    lines = ["ABCDEFGHIJKLM", "NÑOPQRSTUVWXYZ", "ÁÉÍÓÚÜ 0123456789", "¡SIN SABOR! ¿BERRY? 5G·300MG µG"]
    ims = [to_img(render(ttf, s, 200, 60), 130) for s in lines]
    small = []
    for px in (48, 24, 14):
        # shaped (kern/calt) at 4x, then downsampled so small sizes stay antialiased
        m = render(ttf, "Creatina · Electrolitos · Colágeno sin sabor · Colágeno Berry · Citrus Punch", px * 4, px * 2)
        ys, xs = np.nonzero(m)
        m = m[max(0, ys.min() - px):ys.max() + px, max(0, xs.min() - px):xs.max() + px]
        im = Image.fromarray((m * 255).astype("uint8"))
        small.append(im.resize((max(1, im.width // 4), max(1, im.height // 4)), Image.LANCZOS))
    allims = ims + small
    W = max(i.width for i in allims)
    sheet = Image.new("L", (W + 20, sum(i.height for i in allims) + 12 * len(allims)), 0)
    y = 6
    for i in allims:
        sheet.paste(i, (10, y)); y += i.height + 12
    sheet.save(os.path.join(out, "alfabeto.png"))


def composite(per, words, fam, conf):
    clip = lambda x: max(0.0, min(1.0, x))
    parts = {
        "letras_trazadas": (45, clip((np.mean(list(per.values())) - .55) / .40)),
        "palabras":        (25, clip((np.mean(list(words.values())) - .40) / .35)),
        "familia":         (15, clip((np.mean(list(fam.values())) - .50) / .35)),
        "distincion":      (15, clip(1 - .25 * len(conf))),
    }
    total = sum(w * v for w, v in parts.values())
    hints = []
    for ch, v in sorted(per.items(), key=lambda kv: kv[1]):
        if v < .85:
            hints.append((45 * (1 - v) / len(per), f"[forma {ch}] {v * 100:.0f}/100 vs la letra trazada de la tina — mira letras.png y acércala al trazo real."))
    for w, v in words.items():
        if v < .65:
            hints.append((25 * (1 - v) / 2, f"[palabra {w}] silueta {v * 100:.0f}/100 — compara comparison.png: anchos, interletrado, garras y alturas."))
    for ch, v in sorted(fam.items(), key=lambda kv: kv[1])[:6]:
        if v < .6:
            hints.append((15 * (1 - v) / len(fam), f"[familia {ch}] {v * 100:.0f}/100 — trazo/rugosidad/tinta fuera del rango de las letras de la tina."))
    for pair, v in conf:
        hints.append((15 * .25, f"[confusión {pair[0]}/{pair[1]}] se parecen {v * 100:.0f}% a ~28 px — diferéncialas."))
    hints.sort(key=lambda h: -h[0])
    return total, parts, [h for _, h in hints]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("ttf"); ap.add_argument("--woff2"); ap.add_argument("--out")
    a = ap.parse_args()
    out = a.out or os.path.join(os.path.dirname(os.path.abspath(a.ttf)), "_reporte")
    os.makedirs(out, exist_ok=True)
    checks, font = hard_checks(a.ttf, a.woff2)
    hard_ok = all(c["ok"] for c in checks)
    total, parts, hints, diag, per, words, fam, conf = 0, {}, [], [], {}, {}, {}, []
    if font is not None:
        _, diag, _, renders = style(a.ttf)                   # v1 statistics: diagnostics only, no weight
        per, words, fam, conf = shape_fidelity(a.ttf)
        total, parts, hints = composite(per, words, fam, conf)
        comparison(a.ttf, renders, out)
        alphabet(a.ttf, out)
        letters_sheet(a.ttf, per, out)
    verdict = "PASS" if hard_ok and total >= PASS_SCORE else "FAIL"
    rep = {"veredicto": verdict, "puntaje_estilo": round(total, 1), "minimo": PASS_SCORE,
           "partes": {k: {"peso": w, "puntos": round(v * 100)} for k, (w, v) in parts.items()},
           "forma_por_letra": {k: round(v * 100) for k, v in per.items()},
           "palabras": {k: round(v * 100) for k, v in words.items()},
           "familia_por_letra": {k: round(v * 100) for k, v in fam.items()},
           "confusiones": conf,
           "checks": checks, "metricas": diag, "arreglos_sugeridos": hints,
           "imagenes": [os.path.join(out, n) for n in ("letras.png", "comparison.png", "alfabeto.png")]}
    json.dump(rep, open(os.path.join(out, "reporte.json"), "w"), ensure_ascii=False, indent=2)
    print(f"\n=== {verdict} · fidelidad {total:.1f}/100 (mínimo {PASS_SCORE}) ===")
    print("\nChecks:")
    for c in checks:
        print(f"  {'✓' if c['ok'] else '✗'} {c['check']}" + (f" — {c['detail']}" if c['detail'] else ""))
    print("\nPuntaje (peso · puntos):")
    for k, (w, v) in parts.items():
        print(f"  {k:<16} {w:>3}% · {v * 100:5.1f}")
    print("  forma por letra:", " ".join(f"{k}{v * 100:.0f}" for k, v in per.items()))
    print("  palabras:", " ".join(f"{k} {v * 100:.0f}" for k, v in words.items()))
    print("  familia (sin referencia en la tina):", " ".join(f"{k}{v * 100:.0f}" for k, v in fam.items()))
    print("  confusiones a 28 px:", conf or "ninguna")
    print("\nDiagnóstico v1 (estadísticas globales, SIN peso en el puntaje):")
    for r in diag:
        print(f"  {r['metrica']:<13} tina {r['tina']:<8} tuya {r['tu_fuente']:<8}")
    if hints:
        print("\nArreglos sugeridos (más importante primero):")
        for h in hints:
            print("  -", h)
    print("\nAhora MIRA las imágenes con la herramienta Read — letras.png primero:")
    for p in rep["imagenes"]:
        print("  ", p)
    sys.exit(0 if verdict == "PASS" else 1)


if __name__ == "__main__":
    main()
