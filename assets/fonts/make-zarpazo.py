# PROTOTYPE helper: builds "PGL Zarpazo", the custom display face that recreates the brush/claw
# lettering on the new Perfect Genlabs tubs (CREATINA, COLÁGENO, ELECTROLITOS).
#
# Base skeleton: Oswald (SIL OFL 1.1, no reserved font name) at weight 600, see src/OFL-Oswald.txt.
# The derivative is also OFL. What this script does to every glyph:
#   1. flattens the outline, roughens the edges with low-frequency noise (dry brush edge)
#   2. tears every bottom edge into claw drips that hang below the baseline
#   3. adds slanted splinters on some top edges and the occasional shard off a left stem
#   4. slants ~7deg, wobbles each glyph slightly, merges everything into clean outlines
# All-caps: lowercase maps to the capitals.
#
# Needs: pip install fonttools brotli skia-pathops
# Run:   python3 make-zarpazo.py   -> zarpazo.woff2 + zarpazo.ttf next to this file
import math, random, os
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.fontBuilder import FontBuilder
import pathops

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "src", "Oswald-VF.ttf")
FAMILY = "PGL Zarpazo"
SEED = 41
SLANT = math.tan(math.radians(7))
XSCALE = .93                          # a touch more condensed than the base
WEIGHT = 480
DRIP_MIN, DRIP_MAX = 120, 420         # how far claws hang below the baseline (units, UPM 1000)
ROUGH = 12                            # edge roughness amplitude

CHARS = ("ABCDEFGHIJKLMNOPQRSTUVWXYZ" "ÁÉÍÓÚÑÜ" "0123456789"
         ".,:;!¡?¿-+%&/()'\"#@$*µ")


# ---------- outline helpers ----------
def flatten(rec):
    """RecordingPen value -> list of closed polylines [(x,y),...]."""
    contours, cur, last = [], [], None

    def quad(p0, p1, p2, n=8):
        return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
                 (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1])
                for t in (i / n for i in range(1, n + 1))]

    def cubic(p0, p1, p2, p3, n=10):
        out = []
        for i in range(1, n + 1):
            t = i / n; u = 1 - t
            out.append((u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0],
                        u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1]))
        return out

    for op, args in rec:
        if op == "moveTo":
            cur = [args[0]]; last = args[0]
        elif op == "lineTo":
            cur.append(args[0]); last = args[0]
        elif op == "qCurveTo":
            pts = list(args)
            if pts[-1] is None:                       # closed all-off-curve contour
                pts = pts[:-1]
                start = ((pts[-1][0] + pts[0][0]) / 2, (pts[-1][1] + pts[0][1]) / 2)
                cur = [start]; last = start; pts = pts + [start]
            offs, end = pts[:-1], pts[-1]
            p0 = last
            for i, off in enumerate(offs):
                nxt = end if i == len(offs) - 1 else ((off[0] + offs[i + 1][0]) / 2, (off[1] + offs[i + 1][1]) / 2)
                cur += quad(p0, off, nxt); p0 = nxt
            last = end
        elif op == "curveTo":
            cur += cubic(last, *args); last = args[-1]
        elif op in ("closePath", "endPath"):
            if len(cur) > 2:
                if cur[0] == cur[-1]:
                    cur = cur[:-1]
                contours.append(cur)
            cur = []
    return contours


def area(c):
    return sum(c[i - 1][0] * c[i][1] - c[i][0] * c[i - 1][1] for i in range(len(c))) / 2


def resample(c, step=9.0):
    out = []
    for i in range(len(c)):
        a, b = c[i], c[(i + 1) % len(c)]
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        n = max(1, int(L / step))
        out += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n)]
    return out


def roughen(c, rnd, amp):
    n = len(c)
    ph = [rnd.uniform(0, 6.28) for _ in range(3)]
    fr = [rnd.uniform(.035, .06), rnd.uniform(.11, .17), rnd.uniform(.3, .45)]
    out = []
    for i, (x, y) in enumerate(c):
        px, py = c[i - 1]; nx_, ny_ = c[(i + 1) % n]
        tx, ty = nx_ - px, ny_ - py
        L = math.hypot(tx, ty) or 1
        nx, ny = ty / L, -tx / L
        d = amp * (.55 * math.sin(i * fr[0] + ph[0]) + .3 * math.sin(i * fr[1] + ph[1]) + .15 * math.sin(i * fr[2] + ph[2]))
        out.append((x + nx * d, y + ny * d))
    return out


def runs(c, pred):
    """Consecutive index runs (on a closed contour) where pred(point) holds."""
    n = len(c); flags = [pred(p) for p in c]
    if all(flags):
        return [list(range(n))]
    start = flags.index(False)
    res, cur = [], []
    for k in range(1, n + 1):
        i = (start + k) % n
        if flags[i]:
            cur.append(i)
        elif cur:
            res.append(cur); cur = []
    if cur:
        res.append(cur)
    return res


def oriented(poly, sign):
    return poly if (area(poly) > 0) == (sign > 0) else poly[::-1]


def drip(x0, x1, ybase, length, lean, rnd):
    """Long claw drip hanging from the edge segment [x0,x1] at ybase; overlaps upward into the stem."""
    w = x1 - x0
    ax = x0 + w * rnd.uniform(.3, .75) + lean
    ay = ybase - length
    pinch = rnd.uniform(.18, .34) * w                 # waist: drip narrows fast, then a long thin claw
    return [(x0, ybase + 30), (x0 + pinch * .5, ybase - length * .22), (ax - w * .08, ybase - length * .55),
            (ax - 2, ay + length * .08), (ax, ay), (ax + 3, ay + length * .1),
            (ax + w * .07, ybase - length * .5), (x1 - pinch * .4, ybase - length * .2), (x1, ybase + 30)]


def splinter_up(x0, x1, ytop, length, rnd):
    ax = x0 + (x1 - x0) * rnd.uniform(.55, 1.0) + rnd.uniform(5, 40)
    return [(x0, ytop - 30), (ax - 8, ytop + length * .55), (ax, ytop + length), (x1, ytop - 30)]


def slash_cut(x0, x1, ytop, rnd):
    """Triangle removed from the top-left of a stem: the slanted brush start."""
    d = rnd.uniform(.35, .8) * (x1 - x0)
    return [(x0 - 40, ytop + 40), (x0 + d, ytop + 40), (x0 - 40, ytop - d * rnd.uniform(.5, 1.1))]


def bite(c, rnd):
    """Small inward notch at a random point of an outer edge."""
    i = rnd.randrange(len(c))
    (px, py), (qx, qy) = c[i - 2], c[(i + 2) % len(c)]
    x, y = c[i]
    tx, ty = qx - px, qy - py
    L = math.hypot(tx, ty) or 1
    nx, ny = ty / L, -tx / L
    dep, half = rnd.uniform(14, 34), rnd.uniform(10, 22)
    return [(x - tx / L * half + nx * 20, y - ty / L * half + ny * 20), (x - nx * dep, y - ny * dep),
            (x + tx / L * half + nx * 20, y + ty / L * half + ny * 20)]


def shard_left(xleft, y0, y1, length, rnd):
    ym = (y0 + y1) / 2
    return [(xleft + 30, y0), (xleft - length, ym + rnd.uniform(10, 40)), (xleft - length * .55, ym - 6), (xleft + 30, y1)]


# ---------- glyph treatment ----------
def treat(contours, rnd, ymin, ymax):
    if not contours:
        return []
    sign = 1 if area(max(contours, key=lambda c: abs(area(c)))) > 0 else -1
    out = []
    for c in contours:
        is_outer = (area(c) > 0) == (sign > 0)
        c2 = resample(c)
        out.append(roughen(c2, rnd, ROUGH if is_outer else ROUGH * .45))
    extra, cuts = [], []
    if ymax - ymin < 120:                       # punctuation / small marks: just roughen
        return out, extra, cuts, sign
    for c in contours:
        if (area(c) > 0) != (sign > 0):
            continue
        c2 = resample(c, 6)
        # bottom edges -> claw drips
        for r in runs(c2, lambda p: p[1] < ymin + 22):
            xs = [c2[i][0] for i in r]
            x0, x1 = min(xs), max(xs)
            if x1 - x0 < 28:
                continue
            nd = 1 if x1 - x0 < 90 else rnd.choice((1, 2, 2, 3))
            splits = sorted(rnd.uniform(x0, x1) for _ in range(nd - 1))
            edges = [x0] + splits + [x1]
            for k in range(nd):
                a, b = edges[k], edges[k + 1]
                if b - a < 22:
                    continue
                L = rnd.uniform(DRIP_MIN, DRIP_MAX) * (1.0 if k == 0 else rnd.uniform(.35, .8))
                extra.append(drip(a, b, ymin, L, rnd.uniform(-25, 10), rnd))
        # top edges -> splinters (not every one)
        for r in runs(c2, lambda p: p[1] > ymax - 18):
            xs = [c2[i][0] for i in r]
            x0, x1 = min(xs), max(xs)
            if x1 - x0 >= 40:
                if rnd.random() < .7:
                    cuts.append(slash_cut(x0, x1, ymax, rnd))
                if rnd.random() < .6:
                    extra.append(splinter_up(x0 + (x1 - x0) * .3, x1, ymax, rnd.uniform(50, 150), rnd))
        # long left stems -> an occasional shard
        lx = min(p[0] for p in c2)
        for r in runs(c2, lambda p: p[0] < lx + 14):
            ys = [c2[i][1] for i in r]
            if max(ys) - min(ys) > 260 and rnd.random() < .4:
                y0 = rnd.uniform(min(ys) + 60, max(ys) - 120)
                extra.append(shard_left(lx, y0, y0 + rnd.uniform(45, 80), rnd.uniform(45, 110), rnd))
        for _ in range(rnd.randint(1, 3)):
            cuts.append(bite(c2, rnd))
    return out, extra, cuts, sign


def transform(pts, cx, cy, rot, dy, sy=1.0):
    ca, sa = math.cos(rot), math.sin(rot)
    res = []
    for x, y in pts:
        x, y = (x - cx) * XSCALE, (y - cy) * sy
        x, y = x * ca - y * sa, x * sa + y * ca
        x, y = x + cx, y + cy + dy
        res.append((x + y * SLANT, y))
    return res


def build():
    base = TTFont(SRC)
    inst = instantiateVariableFont(base, {"wght": WEIGHT}, inplace=False)
    gs = inst.getGlyphSet()
    cmap = inst.getBestCmap()
    upm = inst["head"].unitsPerEm
    hm = inst["hmtx"]

    order = [".notdef", "space"]
    glyphs, metrics, cmap_out = {}, {}, {32: "space"}
    pen = TTGlyphPen(None); glyphs[".notdef"] = pen.glyph(); metrics[".notdef"] = (500, 0)
    pen = TTGlyphPen(None); glyphs["space"] = pen.glyph(); metrics["space"] = (int(hm[cmap[32]][0] * .9), 0)

    for idx, ch in enumerate(CHARS):
        cp = ord(ch)
        if cp not in cmap:
            continue
        gname = cmap[cp]
        rec = DecomposingRecordingPen(gs)
        gs[gname].draw(rec)
        contours = flatten(rec.value)
        if not contours:
            continue
        ys = [p[1] for c in contours for p in c]
        rnd = random.Random(SEED * 1000 + cp)
        base_out, extra, cuts, sign = treat(contours, rnd, min(ys), max(ys))
        xs = [p[0] for c in contours for p in c]
        cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
        rot = math.radians(rnd.uniform(-4, 4))
        dy = rnd.uniform(-30, 30)
        sy = rnd.uniform(.9, 1.07)

        path = pathops.Path()
        for c in base_out:
            c = transform(c, cx, cy, rot, dy, sy)
            path.moveTo(*c[0]); [path.lineTo(*p) for p in c[1:]]; path.close()
        for poly in extra:
            poly = oriented(transform(poly, cx, cy, rot, dy, sy), sign)
            path.moveTo(*poly[0]); [path.lineTo(*p) for p in poly[1:]]; path.close()
        path = pathops.simplify(path, fix_winding=True, keep_starting_points=False)
        if cuts:
            cut = pathops.Path()
            for poly in cuts:
                poly = transform(poly, cx, cy, rot, dy, sy)
                cut.moveTo(*poly[0]); [cut.lineTo(*p) for p in poly[1:]]; cut.close()
            cut = pathops.simplify(cut, fix_winding=True)
            path = pathops.op(path, cut, pathops.PathOp.DIFFERENCE, fix_winding=True, keep_starting_points=False)

        pen = TTGlyphPen(None)
        path.draw(pen)
        g = pen.glyph()
        name = f"z{idx:03d}"
        order.append(name)
        glyphs[name] = g
        adv = int(hm[gname][0] * XSCALE * .97 + 12)
        metrics[name] = (adv, 0)
        cmap_out[cp] = name
        low = ch.lower()
        if low != ch and len(low) == 1:
            cmap_out[ord(low)] = name                 # all caps: lowercase -> capitals

    fb = FontBuilder(upm, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap(cmap_out)
    fb.setupGlyf(glyphs)
    glyf = fb.font["glyf"]
    hmtx = {}
    for n in order:
        g = glyf[n]
        g.recalcBounds(glyf)
        hmtx[n] = (metrics[n][0], getattr(g, "xMin", 0))
    fb.setupHorizontalMetrics(hmtx)
    asc = inst["hhea"].ascent
    fb.setupHorizontalHeader(ascent=asc, descent=-320)
    fb.setupNameTable({
        "familyName": FAMILY, "styleName": "Regular",
        "uniqueFontIdentifier": "PGLZarpazo-Regular-proto", "fullName": FAMILY, "psName": "PGLZarpazo-Regular",
        "version": "Version 0.100 (prototype)",
        "copyright": "Derived from Oswald, Copyright 2016 The Oswald Project Authors. Modifications for Perfect Genlabs (prototype).",
        "licenseDescription": "This Font Software is licensed under the SIL Open Font License, Version 1.1.",
        "licenseInfoURL": "https://openfontlicense.org",
    })
    fb.setupOS2(sTypoAscender=asc, sTypoDescender=-320, sTypoLineGap=0,
                usWinAscent=asc + 120, usWinDescent=360, fsType=0,
                sxHeight=int(asc * .75), sCapHeight=int(asc * .8))
    fb.setupPost()
    ttf = os.path.join(HERE, "zarpazo.ttf")
    fb.save(ttf)
    f = TTFont(ttf); f.flavor = "woff2"; f.save(os.path.join(HERE, "zarpazo.woff2"))
    print(len(order) - 2, "glyphs ->", os.path.getsize(os.path.join(HERE, "zarpazo.woff2")) // 1024, "KB woff2")


if __name__ == "__main__":
    build()
