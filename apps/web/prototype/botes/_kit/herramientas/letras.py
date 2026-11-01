"""Split a PGL Tina whole-word logo glyph into its individual letters, as vector outlines, for the accent letters.
   python letras.py [--debug]          (venv-c: fonttools, skia-pathops, scipy, scikit-image, opencv)
-> herramientas/letras.json  {word: {letter_key: svg path d in font units (y up, pen origin at 0,0)}}

Why: the name logos (ELECTROLITOS, COLÁGENO) are single ligature glyphs whose letters are drawn overlapping, so some
letters are fused into one outline (T+R, L+I in ELECTROLITOS; L+Á and G+E in COLÁGENO). The accent colours used to be
applied with hand-set slanted clip polygons, which leaked into the neighbouring letters. Here:
  1. the glyph is rasterised at 1 px per font unit and split into connected components (holes stay with their letter);
  2. components are mapped to letters left to right (WORDS says how many letters each component holds);
  3. a component that holds two fused letters is split with the font's own plain letter glyphs as guides: each plain
     glyph is fitted into the component (position + width/height scale), the pixels only one of them covers seed the
     two letters, and the remaining pixels (the fused neck) go to the geodesically nearer seed (split_two);
  4. every pixel of the plane goes to its nearest letter (its "territory"); the territory of each wanted letter is
     traced to a polygon and intersected with the exact glyph outline (skia-pathops), so every letter keeps the font's
     own curves and only the cut across a fused neck comes from the raster (at 1 font unit = 0.25-0.34 label px).
The pieces of one word tile the glyph exactly: no letter carries any of its neighbour's area."""
import os, sys, json, numpy as np
import cv2, pathops
from scipy import ndimage as ndi
from skimage.segmentation import watershed
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
from fontTools.pens.svgPathPen import SVGPathPen

HERE = os.path.dirname(os.path.abspath(__file__))
TINA = os.path.join(HERE, '..', '..', '..', 'assets', 'fonts', 'tina.ttf')

# word -> (ligature glyph name as HarfBuzz picks it with default features, letters left to right,
#          letters per connected component left to right; small specks (< 1.5 % of the glyph area) are not counted)
WORDS = {
    # L+I stays one piece: neither carries an accent
    'ELECTROLITOS': ('E_L_E_C_T_R_O_L_I_T_O_S', ['E1', 'L1', 'E2', 'C', 'T1', 'R', 'O1', 'LI', 'T2', 'O2', 'S'],
                     [1, 1, 1, 1, 2, 1, 1, 1, 1, 1]),
    'COLÁGENO': ('C_O_L_Aacute_G_E_N_O', ['C', 'O1', 'L', 'Á', 'G', 'E', 'N', 'O2'], [1, 1, 2, 2, 1, 1]),
}
GLYPH = {'T1': 'T', 'R': 'R', 'L': 'L', 'Á': 'Aacute', 'G': 'G', 'E': 'E'}   # plain glyphs of fused letters
SPECK_OWNER = {'COLÁGENO': {'acute': 'Á'}}   # the acute accent floats over the G: it belongs to the Á


class Flat(BasePen):
    def __init__(self, gs):
        super().__init__(gs); self.polys = []; self.cur = []
    def _moveTo(self, p): self.cur = [p]
    def _lineTo(self, p): self.cur.append(p)
    def _curveToOne(self, p1, p2, p3):
        p0 = self.cur[-1]
        for t in np.linspace(0, 1, 17)[1:]:
            u = 1 - t
            self.cur.append((u**3*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t**3*p3[0], u**3*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t**3*p3[1]))
    def _qCurveToOne(self, p1, p2):
        p0 = self.cur[-1]
        for t in np.linspace(0, 1, 13)[1:]:
            u = 1 - t
            self.cur.append((u*u*p0[0] + 2*u*t*p1[0] + t*t*p2[0], u*u*p0[1] + 2*u*t*p1[1] + t*t*p2[1]))
    def _closePath(self):
        if len(self.cur) > 2: self.polys.append(self.cur)
        self.cur = []
    _endPath = _closePath


def glyph_mask(gs, name, k, ky=None):
    """raster of a single glyph at k px per font unit across (ky down; default k), y down; returns mask"""
    ky = k if ky is None else ky
    fp = Flat(gs); gs[name].draw(fp)
    allp = np.concatenate([np.array(p) for p in fp.polys])
    gx0, gy0 = allp.min(0); gx1, gy1 = allp.max(0)
    m = np.zeros((int((gy1 - gy0) * ky) + 3, int((gx1 - gx0) * k) + 3), np.uint8)
    for p in fp.polys:
        t = np.zeros_like(m)
        cv2.fillPoly(t, [np.round(np.array([((x - gx0) * k + 1, (gy1 - y) * ky + 1) for x, y in p]) * 4).astype(np.int32)], 1, shift=2)
        m ^= t
    return m.astype(bool)


def fit_letter(comp, g):
    """best placement (2*overlap - |g|, i.e. Dice-like, penalises glyph ink outside the component) of the plain letter
    glyph g inside the component mask; both at the same raster scale. Returns the placed mask (comp-sized)."""
    from scipy.signal import fftconvolve
    if g.shape[0] > comp.shape[0] or g.shape[1] > comp.shape[1]:
        pad = ((0, max(0, g.shape[0] - comp.shape[0])), (0, max(0, g.shape[1] - comp.shape[1])))
        comp = np.pad(comp, pad)
    c = fftconvolve(comp.astype(np.float32), g[::-1, ::-1].astype(np.float32), mode='valid')
    score = 2 * c - g.sum()
    iy, ix = np.unravel_index(score.argmax(), score.shape)
    out = np.zeros(comp.shape, bool); out[iy:iy + g.shape[0], ix:ix + g.shape[1]] = g
    return out, float(score.max()), float(c.max() / g.sum()), (int(iy), int(ix))


def split_two(mask, gs, names):
    """cut a component that holds two fused letters. Seeds: the font's own plain glyphs of those two letters (ligatures
    off), each fitted into the component by position and scale; the seed of a letter is the part of the component its
    fitted glyph covers while the other fitted glyph is not near. The rest (the fused neck, and any ink neither glyph
    covers) goes to the seed that is nearer through the component (geodesic flood), so the cut follows the letters'
    own shapes, not a hand-set line.
    Stray fragments of a letter are given to the other one, so each letter is one connected piece."""
    ys, xs = np.where(mask)
    by0, bx0 = ys.min(), xs.min()
    M = mask[by0:ys.max() + 1, bx0:xs.max() + 1]
    s = .25                                                         # fit at quarter resolution
    Ms = cv2.resize(M.astype(np.uint8), None, fx=s, fy=s, interpolation=cv2.INTER_AREA) > 0
    fits = []
    for n in names:
        best = None
        for scx in np.arange(.6, 1.41, .05):                 # width and height scaled independently
            for scy in np.arange(.6, 1.41, .05):
                g = glyph_mask(gs, n, s * scx, s * scy)
                placed, sco, inside, pos = fit_letter(Ms, g)  # raw score: comparable across scales
                if best is None or sco > best[3]: best = (pos, inside, (round(scx, 2), round(scy, 2)), sco)
        fits.append(best)
    # refine at full resolution: the glyph rendered at 1 px per unit at the chosen scale, +-6 px around the coarse spot
    up = []
    Mp = np.pad(M, 40)
    for (iy, ix), _, sc, _ in fits:
        g = glyph_mask(gs, names[len(up)], *sc)
        bestv, bestp = -1e18, None
        for dy in range(-6, 7):
            for dx in range(-6, 7):
                y, x = int(iy / s) + dy + 40, int(ix / s) + dx + 40
                if y < 0 or x < 0: continue
                win = Mp[y:y + g.shape[0], x:x + g.shape[1]]
                gg = g[:win.shape[0], :win.shape[1]]
                v = 2 * np.count_nonzero(win & gg) - np.count_nonzero(g)
                if v > bestv: bestv, bestp = v, (y, x)
        canvas = np.zeros(Mp.shape, bool)
        y, x = bestp; hh = min(g.shape[0], canvas.shape[0] - y); ww = min(g.shape[1], canvas.shape[1] - x)
        canvas[y:y + hh, x:x + ww] = g[:hh, :ww]
        up.append(canvas[40:-40, 40:-40])
    # seeds: component pixels that one fitted glyph covers while the other fitted glyph is more than MARGIN font units
    # away; everything else (the fused neck and whatever neither glyph covers) is flooded by the watershed
    MARGIN = 20
    d = [ndi.distance_transform_edt(~u) for u in up]
    markers = np.zeros(M.shape, np.int32)
    markers[M & (d[0] == 0) & (d[1] > MARGIN)] = 1
    markers[M & (d[1] == 0) & (d[0] > MARGIN)] = 2
    # unseeded pixels go to the geodesically nearest seed (flood on a flat landscape = breadth-first through the component)
    ws = watershed(np.zeros(M.shape, np.float32), markers, mask=M)
    if os.environ.get('LETRAS_DEBUG'):
        im = np.full(M.shape + (3,), 255, np.uint8); im[M] = (200, 200, 200)
        im[up[0] & M] = (120, 160, 255); im[up[1] & M] = (255, 160, 120); im[up[0] & up[1] & M] = (200, 120, 200)
        im[up[0] & ~M] = (210, 225, 255); im[up[1] & ~M] = (255, 225, 210)
        im[markers == 1] = (0, 0, 200); im[markers == 2] = (200, 60, 0)
        cv2.imwrite(os.path.join(HERE, 'tmp', f'fit-{names[0]}-{names[1]}.png'), im[:, :, ::-1])
    for k in (1, 2):
        lab, n = ndi.label(ws == k, np.ones((3, 3)))
        if n > 1:
            keep = 1 + np.argmax(ndi.sum(np.ones_like(lab), lab, range(1, n + 1)))
            ws[(lab > 0) & (lab != keep)] = 3 - k
    a = np.zeros_like(mask); b = np.zeros_like(mask)
    a[by0:by0 + M.shape[0], bx0:bx0 + M.shape[1]] = ws == 1
    b[by0:by0 + M.shape[0], bx0:bx0 + M.shape[1]] = ws == 2
    return a, b, [(round(float(f[1]), 3), tuple(float(v) for v in f[2])) for f in fits]


def to_path(polys_xy):
    p = pathops.Path(); pen = p.getPen()
    for poly in polys_xy:
        pen.moveTo(tuple(poly[0]))
        for q in poly[1:]: pen.lineTo(tuple(q))
        pen.closePath()
    return p


def path_d(p):
    pen = SVGPathPen(None, ntos=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.'))
    p.draw(pen)
    return pen.getCommands()


def split_word(word, debug=False):
    gname, letters, per_comp = WORDS[word]
    tt = TTFont(TINA); gs = tt.getGlyphSet()
    glyph = pathops.Path(); gs[gname].draw(glyph.getPen())
    glyph.simplify(fix_winding=True)
    fp = Flat(gs); gs[gname].draw(fp)
    allp = np.concatenate([np.array(p) for p in fp.polys])
    x0, y0 = np.floor(allp.min(0)) - 8; x1, y1 = np.ceil(allp.max(0)) + 8
    Wm, Hm = int(x1 - x0), int(y1 - y0)
    tr = lambda x, y: (x - x0, y1 - y)                          # font units -> raster px (y down)
    acc = np.zeros((Hm, Wm), np.uint8)
    for p in fp.polys:                                          # even-odd, as the outlines alternate outer/hole
        m = np.zeros_like(acc)
        cv2.fillPoly(m, [np.round(np.array([tr(x, y) for x, y in p]) * 4).astype(np.int32)], 1, lineType=cv2.LINE_8, shift=2)
        acc ^= m
    mask = acc.astype(bool)
    lab, n = ndi.label(mask, np.ones((3, 3)))
    sizes = ndi.sum(mask, lab, range(1, n + 1))
    comps = sorted([i + 1 for i in range(n) if sizes[i] > .015 * mask.sum()], key=lambda i: np.where(lab == i)[1].min())
    assert len(comps) == len(per_comp), (word, len(comps), per_comp)
    L = np.zeros(mask.shape, np.int32)                          # letter index + 1 per pixel
    li = 0; necks = {}
    for c, k in zip(comps, per_comp):
        cm = lab == c
        if k == 1:
            L[cm] = li + 1
        else:
            a, b, fit = split_two(cm, gs, [GLYPH[letters[li]], GLYPH[letters[li + 1]]])
            L[a] = li + 1; L[b] = li + 2
            necks[f'{letters[li]}|{letters[li + 1]}'] = fit
        li += k
    # specks: the acute goes to its owner, anything else to the nearest letter
    owner = SPECK_OWNER.get(word, {})
    for i in range(1, n + 1):
        if i in comps: continue
        sm = lab == i
        ys, xs = np.where(sm)
        if 'acute' in owner and ys.mean() < Hm * .25:
            L[sm] = letters.index(owner['acute']) + 1
        else:
            _, (iy, ix) = ndi.distance_transform_edt(L == 0, return_indices=True)
            L[sm] = L[iy[ys[0], xs[0]], ix[ys[0], xs[0]]]
    # territories: every pixel of the plane to its nearest letter pixel
    _, (iy, ix) = ndi.distance_transform_edt(L == 0, return_indices=True)
    T = L[iy, ix]
    out = {}
    total = pathops.Path()
    for j, key in enumerate(letters):
        tm = (T == j + 1).astype(np.uint8)
        cs, hier = cv2.findContours(tm, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
        polys = []
        for c in cs:
            c = cv2.approxPolyDP(c, .6, True)[:, 0, :].astype(float)
            if len(c) < 3: continue
            # pixel centres -> font units
            polys.append([(x + x0 + .5, y1 - (y + .5)) for x, y in c])
        terr = to_path(polys); terr.simplify(fix_winding=True)
        piece = pathops.op(glyph, terr, pathops.PathOp.INTERSECTION, fix_winding=True)
        out[key] = path_d(piece)
        total = pathops.op(total, piece, pathops.PathOp.UNION)
    # sanity: the pieces tile the glyph (area check)
    ga, ta = abs(glyph.area), abs(total.area)
    print(f'{word}: glyph area {ga:.0f}, pieces {ta:.0f} ({ta / ga * 100:.2f} %), fused splits (share of fitted glyph inside, scale) {necks}')
    if debug:
        cols = np.array([(230,25,75),(60,180,75),(0,130,200),(245,130,48),(145,30,180),(70,240,240),(240,50,230),(210,245,60),
                         (250,190,212),(0,128,128),(170,110,40),(128,0,0)], np.uint8)
        im = np.full(mask.shape + (3,), 255, np.uint8)
        im[mask] = cols[(L[mask] - 1) % len(cols)]
        cv2.imwrite(os.path.join(HERE, 'tmp', f'letras-{word}.png'), im[:, :, ::-1])
    return out


if __name__ == '__main__':
    debug = '--debug' in sys.argv
    os.makedirs(os.path.join(HERE, 'tmp'), exist_ok=True)
    res = {w: split_word(w, debug) for w in WORDS}
    json.dump(res, open(os.path.join(HERE, 'letras.json'), 'w'), ensure_ascii=False)
    print('->', os.path.join(HERE, 'letras.json'))
