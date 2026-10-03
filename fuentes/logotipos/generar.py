#!/usr/bin/env python3
# PGL Tina Logotipos -- round-5 variant C (throwaway prototype). Base = round-4 "Calco".
#
# METHOD "Calco + logotipos": the product names are traced whole, the rest is Calco.
#   0. trazos/logos.py traced CREATINA (IMG_2674), ELECTROLITOS (IMG_2686, hidden first E completed with the word's
#                    own traced E), COLAGENO (IMG_2680, outline-only C/G/O filled) and SIN SABOR (IMG_2674) as whole
#                    words, de-curved -> trazos/logo-*.png (committed; re-run only to re-trace from the HEICs).
#   1. segmentar.py  cuts the tub masks into single letters (stroke seeds + geodesic split).
#   2. lienzo.py     de-curves each word and puts every letter on cap 700 / baseline 0; cilindro.py undoes the tub
#                    perspective (cylinder unwrap x' = R asin((x-cx)/R) + distance scale) for letters and logos alike.
#   3. recetas.py    traced letters C R E A T I N O L S (+ alternates); the rest assembled from traced parts.
#      logotipos.py  puts the logo masks on the same canvas.
#   4. this file     potrace -> skia-pathops -> cu2qu -> TrueType; kern, calt, ss01 and the LOGOS lookup in liga+rlig
#                    (whole word only, any case: lowercase shares the capital glyphs).
# Run:  <venv>/bin/python prototype/fuentes/logotipos/generar.py
# Deps: fonttools brotli skia-pathops pillow numpy scipy scikit-image potracer
import os, sys
import numpy as np
from scipy import ndimage as ndi

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import potrace, pathops
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.ttLib import TTFont
import lienzo, recetas, logotipos
from lienzo import U, TOP
from piezas import union, xf

FAMILY = "PGL Tina Logotipos"
PS = "PGLTinaLogotipos-Regular"
SB_PUNCT = 40      # punctuation is not auto-kerned, so it gets real air
SB = 8            # side bearing around the letter body (claws/bars may overhang)
SPACE = 230
THRESH = .6       # a hair above .5: thins the strokes ~2 units (the photo masks bleed a little)

# char -> glyph name for the base set (lowercase reuses the capitals: all-caps face)
BASE = {c: c for c in "ABCDEFGHIJKLMNOPQRSTUVWXYZ"}
BASE.update({"0": "zero", "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six",
             "7": "seven", "8": "eight", "9": "nine", ".": "period", ",": "comma", ":": "colon",
             ";": "semicolon", "!": "exclam", "¡": "exclamdown", "?": "question", "¿": "questiondown",
             "-": "hyphen", "+": "plus", "%": "percent", "&": "ampersand", "/": "slash", "(": "parenleft",
             ")": "parenright", "'": "quotesingle", '"': "quotedbl", "#": "numbersign", "µ": "mu",
             "·": "periodcentered"})
ACCENTED = {"Á": ("A", "_acute"), "É": ("E", "_acute"), "Í": ("I", "_acute"), "Ó": ("O", "_acute"),
            "Ú": ("U", "_acute"), "Ñ": ("N", "_tilde"), "Ü": ("U", "_dieresis")}
NAMES = {"Á": "Aacute", "É": "Eacute", "Í": "Iacute", "Ó": "Oacute", "Ú": "Uacute", "Ñ": "Ntilde", "Ü": "Udieresis"}


def body_extent(g, full=False):
    """x range of the ink inside the letter body (y 80..620): what spacing is measured on
    (punctuation/digits: the whole drawing)"""
    r0, r1 = ((TOP - 620) // U, (TOP - 80) // U) if not full else ((TOP - 760) // U, (TOP + 40) // U)
    band = g.a[r0:r1] > .5
    cols = np.flatnonzero(band.any(0))
    if len(cols) == 0:
        cols = np.flatnonzero((g.a > .5).any(0))
    return g.x0 + cols.min() * U, g.x0 + cols.max() * U


def add_mark(base, mark, dx=0, lift=0):
    """put an accent above a letter: over the centre of the letter body, shifted along the slant"""
    from piezas import SLANT
    bx0, by0, bx1, by1 = base.bbox(.5)
    lb, rb = body_extent(base)
    mx0, my0, mx1, my1 = mark.bbox(.5)
    y = 770 + lift
    cx = (lb + rb) / 2 + SLANT * (y - 350)
    return union(base, xf(mark, dx=cx + dx - (mx0 + mx1) / 2, dy=y - my0, slanted=False))


def trace(g):
    """bitmap -> pathops.Path in font units"""
    a = ndi.gaussian_filter(g.a, .8) > THRESH
    a = np.pad(a, 2)
    curves = potrace.Bitmap(~a).trace(turdsize=10, alphamax=1.0, opticurve=True, opttolerance=.35)
    P = lambda p: (g.x0 + (p.x - 2) * U, TOP - (p.y - 2) * U)
    path = pathops.Path()
    pen = path.getPen()
    for c in curves:
        pen.moveTo(P(c.start_point))
        for s in c.segments:
            if s.is_corner:
                pen.lineTo(P(s.c)); pen.lineTo(P(s.end_point))
            else:
                pen.curveTo(P(s.c1), P(s.c2), P(s.end_point))
        pen.closePath()
    path.simplify(fix_winding=True, clockwise=True)
    return path


def to_glyph(path, shift):
    tt = TTGlyphPen(None)
    pen = Cu2QuPen(tt, max_err=1.2, reverse_direction=False)
    from fontTools.pens.transformPen import TransformPen
    path.draw(TransformPen(pen, (1, 0, 0, 1, shift, 0)))
    return tt.glyph()


def metrics(g, path, full=False):
    lb, rb = body_extent(g, full)
    xmin, ymin, xmax, ymax = path.bounds
    sb = SB_PUNCT if full else SB
    shift = sb - lb
    adv = rb - lb + 2 * sb
    # keep overhangs inside the validator's sane-sidebearing window (-.6 adv .. 1.6 adv) with margin;
    # kerning (below) tucks the neighbours back under T bars / over claws
    adv = max(adv, (xmax + shift) / 1.55, -(xmin + shift) / .55 if xmin + shift < 0 else 0)
    return int(round(shift)), int(round(adv))


KERN_ROWS = range(30, 700, 15)
TARGET = 10          # closest approach between neighbouring letter bodies (the tub sets them almost touching)
# round 5b: the foot zone (feet of L/E/Z/2, the baseline ends of A/N/V legs) is checked too. Before, a
# letter's foot could slide right under its neighbour (L+A in COLAGENO set letter by letter, E+L in ELECTROLITOS).
# Legs and tails that the painter tucks under the next letter (R, Q, K, X) keep the old rule.
FOOT_ROWS = range(-60, 30, 10)
FOOT_TARGET = 16
FOOT_SKIP = {"R", "R.alt", "Q", "K", "X"}     # legs/tails drawn to tuck under the next letter, as on the tub
# ... and the top-left arm of Y/X (cap height and a bit above) must stay clear of a shorter left neighbour
# (R.alt is shorter than the cap: Y's arm used to land on its bowl and BERRY read BERRI). Checked in 2-D: each
# arm row against the neighbour's ink up to ARM_DY below it (a T bar above the arm may still overhang it).
ARM_GLYPHS, ARM_ROWS, ARM_DY, ARM_TARGET = {"Y", "X"}, range(450, 790, 15), 90, 30


def profiles(g, shift, rows=KERN_ROWS):
    L, R = [], []
    for y in rows:
        r = (TOP - y) // U
        xs = np.flatnonzero(g.a[r] > .5)
        if len(xs):
            L.append(g.x0 + xs.min() * U + shift); R.append(g.x0 + xs.max() * U + shift)
        else:
            L.append(None); R.append(None)
    return L, R


def autokern(prof, adv, names, foot=None, arm=None):
    pairs = []
    for a in names:
        Ra = prof[a][1]
        for b in names:
            Lb = prof[b][0]
            gaps = [adv[a] + l - r for l, r in zip(Lb, Ra) if l is not None and r is not None]
            if not gaps:
                continue
            k = TARGET - min(gaps)
            if foot is not None and a not in FOOT_SKIP:
                fg = [adv[a] + l - r for l, r in zip(foot[b][0], foot[a][1]) if l is not None and r is not None]
                if fg:
                    k = max(k, FOOT_TARGET - min(fg))
            if arm is not None and b in ARM_GLYPHS:
                ag = []
                for y, l in zip(ARM_ROWS, arm[b][0]):
                    near = [r for yy, r in zip(arm[a][2], arm[a][1]) if r is not None and -ARM_DY <= yy - y <= 15]
                    if l is not None and near:
                        ag.append(adv[a] + l - max(near))
                if ag:
                    k = max(k, ARM_TARGET - min(ag))
            k = int(round(max(-320, min(60, k))))
            if abs(k) >= 8:
                pairs.append((a, b, k))
    return pairs


ALTS = {"A": "A.alt", "C": "C.alt", "E": "E.alt", "R": "R.alt", "T": "T.alt", "I": "I.alt", "N": "N.alt",
        "O": "O.alt", "L": "L.alt"}


def logo_lookup(word_chars):
    """one lookup for every product-name logo: the whole word (and only the whole word: no letter or digit
    directly before/after it) becomes the logo glyph. Lowercase shares the capital glyphs, so any case works."""
    out = ["lookup LOGOS {"]
    for name, (_, seq) in logotipos.LOGOS.items():
        marked = " ".join(f"{g}'" for g in seq)
        out.append(f"  ignore sub @WORD {marked};")
        out.append(f"  ignore sub {marked} @WORD;")
        out.append(f"  sub {marked} by {name};")
    out.append("} LOGOS;")
    return out


def features(pairs, letters, word_chars):
    """liga/rlig (product names -> traced logo glyphs) + kern + calt (a repeated letter takes the tub's other
    drawing of it, like the second A of CREATINA, the second T and O of ELECTROLITOS) + ss01 (all alternates)"""
    fea = ["languagesystem DFLT dflt;", "languagesystem latn dflt;", "@LET = [%s];" % " ".join(letters),
           "@WORD = [%s];" % " ".join(word_chars)]
    fea += logo_lookup(word_chars)            # defined first: it runs before calt swaps letters for .alt
    fea += ["feature liga {", "  lookup LOGOS;", "} liga;", "feature rlig {", "  lookup LOGOS;", "} rlig;"]
    fea.append("feature kern {")
    fea += [f"  pos {a} {b} {k};" for a, b, k in pairs]
    fea.append("} kern;")
    fea.append("feature calt {")
    for base, alt in ALTS.items():
        for n in range(0, 7):
            ctx = " ".join([base] + ["@LET"] * n)
            fea.append(f"  sub {ctx} {base}' by {alt};")
    fea.append("} calt;")
    fea.append("feature ss01 {")
    fea += [f"  sub {b} by {a};" for b, a in ALTS.items()]
    fea.append("} ss01;")
    return "\n".join(fea)


def main():
    # perspective-corrected traced letters (cilindro.py); --letras-sin-corregir keeps the round-5 letters (logos
    # stay corrected) -- only to compare with the validator, whose letter bank still holds the photo perspective
    # (round 5b: the constructed letters are always cut from the corrected letters)
    T0 = recetas.load_traced(perspectiva=False) if "--letras-sin-corregir" in sys.argv else None
    P = recetas.load_traced(perspectiva=True)      # loaded last: recetas.FRAME must hold the corrected frames
    T = P if T0 is None else T0
    G, _ = recetas.build(T, P)
    G.update(logotipos.build())
    for ch, (b, m) in ACCENTED.items():
        lift = 0
        G[NAMES[ch]] = add_mark(G[b], G[m], lift=lift)
    order = [".notdef", "space"]
    glyphs, hmtx = {}, {}
    # notdef: a plain stem
    pen = TTGlyphPen(None)
    pen.moveTo((60, 0)); pen.lineTo((60, 700)); pen.lineTo((300, 700)); pen.lineTo((300, 0)); pen.closePath()
    glyphs[".notdef"] = pen.glyph(); hmtx[".notdef"] = (360, 60)
    glyphs["space"] = TTGlyphPen(None).glyph(); hmtx["space"] = (SPACE, 0)
    prof, advs, foot, arm = {}, {}, {}, {}
    for name, g in G.items():
        if name.startswith("_"):
            continue
        path = trace(g)
        shift, adv = metrics(g, path, full=not (len(name) == 1 or name.endswith(".alt") or name in NAMES.values()
                                                or name in logotipos.LOGOS))
        glyphs[name] = to_glyph(path, shift)
        order.append(name)
        hmtx[name] = (adv, 0)
        prof[name] = profiles(g, shift)
        foot[name] = profiles(g, shift, FOOT_ROWS)
        arm_rows = range(ARM_ROWS.start - ARM_DY, ARM_ROWS.stop + 15, 15)
        arm[name] = profiles(g, shift, ARM_ROWS)[:1] + profiles(g, shift, arm_rows)[1:] + (list(arm_rows),)
        advs[name] = adv
    cmap = {32: "space", 0xA0: "space"}
    for ch, n in BASE.items():
        cmap[ord(ch)] = n
        if ch.isalpha() and ch.upper() == ch and ch.lower() != ch:
            cmap[ord(ch.lower())] = n
    for ch, n in NAMES.items():
        cmap[ord(ch)] = n
        cmap[ord(ch.lower())] = n
    cmap[0x3BC] = "mu"
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyphs)
    glyf = fb.font["glyf"]
    ymin, ymax = 0, 0
    for n in order:
        gl = glyf[n]
        if gl.numberOfContours:
            gl.recalcBounds(glyf)
            ymin, ymax = min(ymin, gl.yMin), max(ymax, gl.yMax)
    hm = {n: (hmtx[n][0], glyf[n].xMin if glyf[n].numberOfContours else 0) for n in order}
    fb.setupHorizontalMetrics(hm)
    asc, desc = int(ymax + 20), int(ymin - 20)
    fb.setupHorizontalHeader(ascent=asc, descent=desc, lineGap=0)
    fb.setupNameTable({
        "familyName": FAMILY, "styleName": "Regular", "uniqueFontIdentifier": f"{PS};r5-logotipos",
        "fullName": f"{FAMILY} Regular", "psName": PS, "version": "Version 0.5",
        "licenseDescription": "Prototype lettering traced from the Perfect Genlabs tub artwork (hand-painted brush "
                              "capitals). Internal prototype use only; no third-party font outlines are included.",
        "description": "Variant Logotipos (round 5): Calco letters traced from photos of the CREATINA, "
                       "ELECTROLITOS and COLAGENO tubs, plus each product name traced whole as one ligature glyph.",
    })
    fb.setupOS2(sTypoAscender=asc, sTypoDescender=desc, sTypoLineGap=0, usWinAscent=asc, usWinDescent=-desc,
                sxHeight=700, sCapHeight=700, achVendID="PGLB", fsType=0, version=4)
    fb.setupPost()
    DIGITS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"]
    kernable = [n for n in order if len(n) == 1 or n.endswith(".alt") or n in NAMES.values() or n in DIGITS
                or n in logotipos.LOGOS]
    letters = [n for n in kernable if (len(n) == 1 or n.endswith(".alt") or n in NAMES.values())]
    word_chars = [n for n in order if len(n) == 1 or n in NAMES.values() or n in DIGITS]
    pairs = autokern(prof, advs, kernable, foot, arm)
    from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
    addOpenTypeFeaturesFromString(fb.font, features(pairs, letters, word_chars))
    from fontTools.misc.timeTools import timestampNow
    fb.setupHead(unitsPerEm=1000, created=timestampNow(), modified=timestampNow())
    out = os.environ.get("PGL_OUT") or os.path.join(HERE, "fuente.ttf")
    fb.save(out)
    f = TTFont(out)
    f.flavor = "woff2"
    f.save(out[:-4] + ".woff2")
    print("ok", out, len(order), "glyphs", "ascent", asc, "descent", desc)


if __name__ == "__main__":
    main()
