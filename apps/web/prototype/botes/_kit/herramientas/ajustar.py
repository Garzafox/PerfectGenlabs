"""Register lettering against the photo strip: find size / horizontal scale / position of a text element so that its
rendered mask best overlaps (Dice) the matching colour class of referencias/<id>-tira.jpg inside a search box.
   python ajustar.py            -> herramientas/ajuste.json (one entry per element, with the Dice score)
The fitted numbers feed etiquetas.py (lettering + sub-labels + ribbon/CONT NET/badge text)."""
import os, sys, json, numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as ndi
from scipy.signal import fftconvolve
from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont
import uharfbuzz as hb
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from diseno import W, H

TINA = os.path.join(HERE, '..', '..', '..', 'assets', 'fonts', 'tina.ttf')
ARIAL_B = '/System/Library/Fonts/Supplemental/Arial Bold.ttf'
ARIAL = '/System/Library/Fonts/Supplemental/Arial.ttf'
_tt = TTFont(TINA); _ORDER = _tt.getGlyphOrder()
_hbfont = hb.Font(hb.Face(hb.Blob.from_file_path(TINA)))


def shape_tina(text):
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties(); hb.shape(_hbfont, buf, {})
    return [(_ORDER[i.codepoint], p.x_advance, p.x_offset, p.y_offset) for i, p in zip(buf.glyph_infos, buf.glyph_positions)]


class _Flat(BasePen):
    """collect glyph contours as flattened polygons"""
    def __init__(self, gs):
        super().__init__(gs); self.polys = []; self.cur = []
    def _moveTo(self, p): self.cur = [p]
    def _lineTo(self, p): self.cur.append(p)
    def _curveToOne(self, p1, p2, p3):
        p0 = self.cur[-1]
        for t in np.linspace(0, 1, 9)[1:]:
            u = 1 - t
            self.cur.append((u**3*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t**3*p3[0], u**3*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t**3*p3[1]))
    def _qCurveToOne(self, p1, p2):
        p0 = self.cur[-1]
        for t in np.linspace(0, 1, 7)[1:]:
            u = 1 - t
            self.cur.append((u*u*p0[0] + 2*u*t*p1[0] + t*t*p2[0], u*u*p0[1] + 2*u*t*p1[1] + t*t*p2[1]))
    def _closePath(self):
        if len(self.cur) > 2: self.polys.append(self.cur)
        self.cur = []
    _endPath = _closePath


_GS = _tt.getGlyphSet()


def render_tina(text, size, sx=1.0, ss=3):
    """coverage mask of `text` set in PGL Tina (HarfBuzz shaping, default features = whole-word logos), rasterised
    from the outlines with even-odd fill at ss x ss supersampling. Returns (mask, ox, oy): pen origin on the baseline
    sits at (ox, oy) in mask pixels. (fontTools + PIL only: freetype-py segfaulted next to uharfbuzz on py3.14)"""
    k = size / 1000.0
    polys = []; pen_x = 0.0
    for name, adv, xo, yo in shape_tina(text):
        fp = _Flat(_GS); _GS[name].draw(fp)
        for p in fp.polys:
            polys.append([((pen_x + xo + x) * k * sx, -(y + yo) * k) for x, y in p])
        pen_x += adv
    if not polys:
        return np.zeros((2, 2), np.float32), 0.0, 0.0
    allp = np.concatenate([np.array(p) for p in polys])
    x0, y0 = np.floor(allp.min(0)) - 2; x1, y1 = np.ceil(allp.max(0)) + 2
    Wm, Hm = int(x1 - x0), int(y1 - y0)
    acc = np.zeros((Hm * ss, Wm * ss), bool)
    for p in polys:
        im = Image.new('1', (Wm * ss, Hm * ss), 0)
        ImageDraw.Draw(im).polygon([((x - x0) * ss, (y - y0) * ss) for x, y in p], fill=1)
        acc ^= np.asarray(im, bool)
    m = acc.reshape(Hm, ss, Wm, ss).mean((1, 3)).astype(np.float32)
    return m, float(-x0), float(-y0)


def render_arial(text, size, sx=1.0, bold=True):
    f = ImageFont.truetype(ARIAL_B if bold else ARIAL, int(round(size)))
    l, t, r, b = f.getbbox(text, anchor='ls')
    im = Image.new('L', (r - l + 4, b - t + 4), 0)
    ImageDraw.Draw(im).text((2 - l, 2 - t), text, font=f, fill=255, anchor='ls')
    ox, oy = 2 - l, 2 - t
    if abs(sx - 1) > 1e-3:
        im = im.resize((max(1, int(im.width * sx)), im.height), Image.BILINEAR); ox *= sx
    return np.asarray(im, np.float32) / 255, ox, oy


def targets(pid):
    a = np.asarray(Image.open(os.path.join(HERE, '..', 'referencias', f'{pid}-tira.jpg')).convert('RGB')).astype(np.float32) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    lum = .3 * r + .59 * g + .11 * b
    mx = a.max(-1); mn = a.min(-1); sat = (mx - mn) / (mx + 1e-4)
    hue = (np.degrees(np.arctan2(np.sqrt(3) * (g - b), 2 * r - g - b)) + 360) % 360
    loc = ndi.maximum_filter(ndi.uniform_filter(lum, 9), 61)
    white = (lum > .62 * loc) & (sat < .3)
    yellow = (hue > 36) & (hue < 82) & (sat > .3) & (lum > .45 * loc)
    red = ((hue < 25) | (hue > 320)) & (sat > .25) & (lum > .12)
    return {'white': white, 'yellow': yellow, 'red': red}


def fit(target, box, render, sizes, sxs):
    x0, y0, x1, y1 = box
    T = target[y0:y1, x0:x1].astype(np.float32)
    nT = T.sum()
    best = None
    for s in sizes:
        for sx in sxs:
            m, ox, oy = render(s, sx)
            if m.shape[0] >= T.shape[0] or m.shape[1] >= T.shape[1]:
                continue
            ov = fftconvolve(T, m[::-1, ::-1], mode='valid')       # overlap for each top-left placement
            nM = m.sum()
            dice = 2 * ov / (nM + nT + 1e-6)
            i = np.unravel_index(np.argmax(dice), dice.shape)
            d = float(dice[i])
            if best is None or d > best['dice']:
                best = dict(dice=d, size=float(s), sx=float(sx), x=float(x0 + i[1] + ox), y=float(y0 + i[0] + oy))
    return best


def refine(target, box, render, b):
    s0, sx0 = b['size'], b['sx']
    return fit(target, box, render, np.linspace(s0 * .96, s0 * 1.04, 9), np.linspace(sx0 * .96, sx0 * 1.04, 9))


# element: id -> (font, text, colour class, search box, size range (px em), sx range)
ELEMENTS = {
    'creatina': {
        'name': ('tina', 'CREATINA', 'white', (1380, 154, 2700, 698), (300, 380), (.85, 1.15)),
        'sinsabor': ('tina', 'SIN SABOR', 'white', (2080, 605, 2680, 780), (80, 130), (.85, 1.2)),
        'sub1': ('tina', 'CREATINA MONOHIDRATADA', 'yellow', (1540, 657, 2120, 759), (36, 62), (.8, 1.25)),
        'fig1': ('arialb', '5g', 'white', (1400, 616, 1580, 770), (70, 110), (.85, 1.2)),
        'rib1': ('arialb', 'SUPLEMENTO ALIMENTICIO EN POLVO', 'white', (1560, 821, 2600, 908), (36, 56), (.85, 1.15)),
        'rib2': ('arialb', 'A BASE DE CREATINA', 'white', (1700, 872, 2450, 959), (36, 56), (.85, 1.15)),
        'cont': ('arialb', 'CONT. NET 300 g (0.66 lb)', 'white', (1760, 1005, 2400, 1103), (30, 50), (.85, 1.15)),
        'badge_n': ('arialb', '60', 'white', (2520, 51, 2760, 195), (80, 130), (.8, 1.2)),
    },
    'electrolitos': {
        'name': ('tina', 'ELECTROLITOS', 'white', (1418, 246, 2720, 677), (260, 340), (.85, 1.15)),
        'citrus': ('tina', 'CITRUS PUNCH', 'red', (2200, 595, 2740, 739), (55, 95), (.8, 1.2)),
        'fig1': ('arialb', '1060mg', 'white', (1580, 605, 1900, 708), (45, 75), (.8, 1.25)),
        'fig2': ('arialb', '500mg', 'white', (1940, 605, 2200, 708), (45, 75), (.8, 1.25)),
        'sub2': ('tina', 'TAURINA', 'yellow', (1980, 677, 2150, 744), (24, 44), (.8, 1.25)),
        'rib1': ('arialb', 'SUPLEMENTO ALIMENTICIO EN POLVO', 'white', (1540, 841, 2620, 929), (36, 56), (.85, 1.15)),
        'rib2': ('arialb', 'A BASE DE ELECTROLITOS', 'white', (1680, 887, 2480, 975), (36, 56), (.85, 1.15)),
        'cont': ('arialb', 'CONT. NET 400 g (0.88 lb)', 'white', (1760, 1011, 2400, 1103), (30, 50), (.85, 1.15)),
        'badge_n': ('arialb', '50', 'white', (2540, 82, 2780, 236), (80, 130), (.8, 1.2)),
        'badge_t': ('arialb', 'PORCIONES', 'white', (2510, 185, 2800, 267), (22, 40), (.8, 1.25)),
    },
    'colageno': {
        'name': ('tina', 'COLÁGENO', 'white', (1330, 205, 2700, 657), (290, 380), (.85, 1.2)),
        'sinsabor': ('tina', 'SIN SABOR', 'white', (2260, 605, 2680, 749), (60, 110), (.8, 1.2)),
        'fig2': ('arialb', '300mg', 'white', (1700, 626, 2010, 739), (45, 80), (.8, 1.25)),
        'sub2': ('tina', 'VITAMINA C', 'yellow', (1740, 708, 1980, 790), (30, 52), (.8, 1.25)),
        'sub3': ('tina', 'BIOTINA', 'yellow', (2080, 718, 2240, 795), (30, 52), (.8, 1.25)),
        'rib1': ('arialb', 'SUPLEMENTO ALIMENTICIO EN POLVO', 'white', (1560, 821, 2580, 929), (36, 56), (.85, 1.15)),
        'cont': ('arialb', 'CONT. NET 201 g (0.44 lb)', 'white', (1760, 1011, 2400, 1103), (30, 50), (.85, 1.15)),
    },
    'colageno-berry': {
        'name': ('tina', 'COLÁGENO', 'white', (1330, 205, 2840, 677), (290, 400), (.85, 1.25)),
        'berry': ('tina', 'BERRY', 'red', (2320, 667, 2760, 841), (70, 130), (.8, 1.3)),
        'fig2': ('arialb', '300mg', 'white', (1700, 657, 2010, 759), (45, 80), (.8, 1.25)),
        'sub2': ('tina', 'VITAMINA C', 'yellow', (1740, 728, 1990, 811), (30, 52), (.8, 1.25)),
        'rib1': ('arialb', 'SUPLEMENTO ALIMENTICIO EN POLVO', 'white', (1560, 841, 2600, 954), (36, 56), (.85, 1.15)),
        'cont': ('arialb', 'CONT. NET 300 g (0.66 lb)', 'white', (1760, 1016, 2400, 1113), (30, 50), (.85, 1.15)),
    },
}


def renderer(font, text):
    if font == 'tina':
        return lambda s, sx: render_tina(text, s, sx)
    return lambda s, sx: render_arial(text, s, sx, bold=(font == 'arialb'))


def run(pids):
    out = json.load(open(os.path.join(HERE, 'ajuste.json'))) if os.path.exists(os.path.join(HERE, 'ajuste.json')) else {}
    for pid in pids:
        tg = targets(pid)
        out[pid] = {}
        for k, (font, text, cls, box, (s0, s1), (a0, a1)) in ELEMENTS[pid].items():
            r = renderer(font, text)
            b = fit(tg[cls], box, r, np.linspace(s0, s1, 9), np.linspace(a0, a1, 7))
            b = refine(tg[cls], box, r, b)
            b.update(font=font, text=text, cls=cls)
            out[pid][k] = b
            print(pid, k, {kk: (round(v, 3) if isinstance(v, float) else v) for kk, v in b.items()})
        json.dump(out, open(os.path.join(HERE, 'ajuste.json'), 'w'), indent=1)


if __name__ == '__main__' and '--logo' not in sys.argv:
    run(sys.argv[1:] or list(ELEMENTS))


LOGO_BOX = {'creatina': (1440, 20, 2080, 300), 'electrolitos': (1400, 40, 2000, 300),
            'colageno': (1440, 30, 2020, 290), 'colageno-berry': (1440, 40, 2040, 300)}


def fit_logo(pid):
    """fit the wordmark plate (black) + letters (yellow) against the yellow class: the plate must be non-yellow,
    the letters yellow (score = Dice of the predicted yellow map inside the plate)"""
    z = np.load(os.path.join(HERE, 'trazos', 'logo-masks.npz'))
    L, P = z['letters'], z['plate']
    yel = targets(pid)['yellow'].astype(np.float32)
    box = LOGO_BOX[pid]
    x0, y0, x1, y1 = box
    T = yel[y0:y1, x0:x1]
    best = None
    for s in np.linspace(400, 600, 21):
        for sx in np.linspace(.85, 1.15, 13):
            w = int(s * sx); h = int(s * L.shape[0] / L.shape[1])
            if w >= T.shape[1] or h >= T.shape[0]: continue
            l = np.asarray(Image.fromarray((L * 255).astype(np.uint8)).resize((w, h), Image.BILINEAR), np.float32) / 255
            p = np.asarray(Image.fromarray((P * 255).astype(np.uint8)).resize((w, h), Image.BILINEAR), np.float32) / 255
            ink = p * (1 - l)
            # agreement = yellow under letters + non-yellow under plate ink, normalised by plate area
            a1 = fftconvolve(T, l[::-1, ::-1], mode='valid'); a2 = fftconvolve(1 - T, ink[::-1, ::-1], mode='valid')
            sc = (a1 + a2) / p.sum()
            i = np.unravel_index(np.argmax(sc), sc.shape)
            if best is None or sc[i] > best['score']:
                best = dict(score=float(sc[i]), size=float(s), sx=float(sx), x=float(x0 + i[1]), y=float(y0 + i[0]), h=float(h))
    return best


if __name__ == '__main__' and '--logo' in sys.argv:
    r = {p: fit_logo(p) for p in ELEMENTS}
    for p, b in r.items(): print(p, {k: round(v, 3) for k, v in b.items()})
    json.dump(r, open(os.path.join(HERE, 'ajuste_logo.json'), 'w'), indent=1)
