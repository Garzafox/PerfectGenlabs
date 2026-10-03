# Variant "Logotipos" -- source data: one flattened mask per product name, traced from the tub photos.
#
#   python trazos/logos.py [--dbg DIR]      (needs macOS `sips`, the HEIC originals in ~/Downloads, pillow numpy scipy)
#
# Writes trazos/logo-<name>.png (8-bit, white ink on black). Every mask is de-curved onto the same frame:
# cap line at row PAD_TOP, baseline at row PAD_TOP + CAPPX, so generar.py only has to scale it.
#   CREATINA      IMG_2674 (white fill)                                    -- traced as painted
#   ELECTROLITOS  IMG_2686 (white fill). The first E is hidden behind the neighbouring tub: it is completed with
#                 the traced second E of the same word; the half-hidden L gets its stem joined to its foot.
#   SIN SABOR     IMG_2674, the white sub-label (same hand, ~1/3 of the size: softer once scaled up).
#   COLAGENO      IMG_2680 (Berry). O L A E N + accent are white; C, G and the last O are painted as outlines with
#                 a red fill -> the G and O outlines are closed curves and are flood-filled from seeds; the C outline
#                 is broken, so it is filled from a polygon digitised along the painted outline.
# De-curving: each word gets a cap line and a baseline (hand-fitted, linear/quadratic in x). Every column is
# scaled so cap->base = CAPPX and x is re-integrated with the same local scale (letters keep their proportions).
# Perspective (round 5, ../cilindro.py): x is also unwrapped off the tub (local stretch 1/sqrt(1-u^2), u = position
# between the tub's axis and its silhouette) and each column takes the word's distance scale, so letters near the
# tub's sides get their real width/size back; one continuous warp, so touching letters and the painter's gaps stay.
# The warp is supersampled 4x4 and thresholded per sample (sharp, anti-aliased edges however much it stretches).
import os, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps
from scipy import ndimage as ndi

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import cilindro                      # the tub-perspective model (../cilindro.py)
DL = os.path.expanduser("~/Downloads")
CAPPX = 300
PAD_TOP, PAD_BOT = 200, 300          # rows above the cap line / below the baseline
SIDE = 30


def photo(n, box):
    tmp = os.path.join(tempfile.gettempdir(), f"pgl_{n}.jpg")
    if not os.path.exists(tmp):
        subprocess.run(["sips", "-s", "format", "jpeg", os.path.join(DL, f"IMG_{n}.HEIC"), "--out", tmp],
                       check=True, capture_output=True)
    return ImageOps.exif_transpose(Image.open(tmp)).convert("RGB").crop(box)


def white(im, vt=150, st=70, blur=1.2):
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(blur)).convert("HSV")).astype(int)
    m = (a[..., 2] > vt) & (a[..., 1] < st)
    m = ndi.binary_opening(m, iterations=1)
    return ndi.binary_closing(m, iterations=1)


def keep(m, ok):
    lab, n = ndi.label(m)
    sl = ndi.find_objects(lab)
    sz = ndi.sum(m, lab, range(1, n + 1))
    ids = [i + 1 for i, (s, z) in enumerate(zip(sl, sz)) if ok(s[0].start, s[0].stop, s[1].start, s[1].stop, z)]
    return np.isin(lab, ids)


def poly(shape, pts):
    im = Image.new("L", (shape[1], shape[0]), 0)
    ImageDraw.Draw(im).polygon([tuple(p) for p in pts], fill=255)
    return np.asarray(im) > 0


def outline_lines(im, t=15):
    """thin bright painted outline (pink/white line on the dark slab): local contrast against a median background"""
    r = np.asarray(im.filter(ImageFilter.GaussianBlur(1.0))).astype(float)
    v = r.max(2)
    return (v - ndi.median_filter(v, size=31)) > t


def fill_from_seeds(lines, seeds, box, close=2):
    """regions enclosed by the outline (inside box) that contain a seed (+ the outline itself around them)"""
    x0, y0, x1, y1 = box
    sub = lines[y0:y1, x0:x1]
    L = ndi.binary_closing(sub, iterations=close) | sub
    lab, n = ndi.label(~L)
    ids = {lab[y - y0, x - x0] for x, y in seeds} - {0}
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
    if ids & edge:
        raise SystemExit(f"seed region leaks out of the outline in box {box}")
    body = np.zeros(lines.shape, bool)
    body[y0:y1, x0:x1] = np.isin(lab, list(ids))
    Lf = np.zeros(lines.shape, bool)
    Lf[y0:y1, x0:x1] = L
    # the painted outline belongs to the letter: grow the body over the line it touches, then heal specks
    out = body | (ndi.binary_dilation(body, iterations=close + 3) & Lf)
    out = ndi.binary_closing(out, iterations=2)
    holes = ndi.binary_fill_holes(out) & ~out
    lab, n = ndi.label(holes)
    if n:
        sz = ndi.sum(holes, lab, range(1, n + 1))
        out |= np.isin(lab, 1 + np.flatnonzero(sz < 300))
    return ndi.binary_opening(out, iterations=1)


SS = 4                # supersampling of the warp (per axis): every output px is the coverage of SS x SS samples


class Frame:
    """the warp of one word: source (crop) px <-> flattened output px. Column x of the source keeps its
    centre line mid(x) at row PAD_TOP + CAPPX/2 and is magnified s(x) times (isotropically); output columns are
    integrated with s(x) * k(x), k = the cylinder unwrap (cilindro.k), so letters keep their proportions."""

    def __init__(self, cap, base, x0, x1, word=None, org=(0, 0)):
        self.cap, self.base, self.org = cap, base, org
        self.xs = np.arange(x0, x1, .25)
        self.photo, extra = cilindro.SCALE[word] if word else (None, None)
        self.extra = (lambda x: extra(np.asarray(x, float) + org[0])) if word else (lambda x: 1.0)
        self.k = (lambda x: cilindro.k(np.asarray(x, float) + org[0], self.photo)) if word else (lambda x: 1.0)
        s = self.s(self.xs) * self.k(self.xs)
        self.X = np.concatenate([[0], np.cumsum(s[1:] * .25)]) + SIDE    # output column of source x
        self.W = int(self.X[-1] - SIDE) + 2 * SIDE
        self.H = PAD_TOP + CAPPX + PAD_BOT

    def s(self, x):
        return CAPPX / (self.base(x) - self.cap(x)) * self.extra(x)

    def mid(self, x):
        return (self.cap(x) + self.base(x)) / 2

    def inv(self, col, row):
        """output (col, row) -> source (x, y)"""
        x = np.interp(col, self.X, self.xs, left=np.nan, right=np.nan)
        return x, self.mid(x) + (row - (PAD_TOP + CAPPX / 2)) / self.s(x)

    def fwd(self, x, y):
        """source (x, y) -> output (col, row)"""
        x, y = np.asarray(x, float), np.asarray(y, float)
        return np.interp(x, self.xs, self.X), PAD_TOP + CAPPX / 2 + (y - self.mid(x)) * self.s(x)


FRAMES = {}


def flatten(m, cap, base, x0, x1, word=None, org=(0, 0)):
    """de-curve + unwrap. Column x -> its cap(x)..base(x) span becomes CAPPX rows (times the word's perspective
    scale), x is re-integrated with the local scale times the cylinder unwrap. Sharp edges: the mask is sampled
    SS x SS times per output px from the lightly smoothed source and thresholded there (clean edge at 1/SS px),
    then averaged down to anti-aliased coverage -- no extra blur, however much a column is stretched."""
    fr = Frame(cap, base, x0, x1, word, org)
    FRAMES[word] = fr
    a = ndi.gaussian_filter(m.astype(np.float32), .8)
    sub = (np.arange(SS) + .5) / SS - .5
    oc = (np.arange(fr.W)[:, None] + sub[None, :]).ravel()          # supersampled output columns
    orow = (np.arange(fr.H)[:, None] + sub[None, :]).ravel()
    sx = np.interp(oc, fr.X, fr.xs, left=np.nan, right=np.nan)
    ok = np.isfinite(sx)
    out = np.zeros((orow.size, oc.size), bool)
    cols = np.flatnonzero(ok)
    for c0 in range(0, cols.size, 2048):
        cc = cols[c0:c0 + 2048]
        x = sx[cc]
        sy = fr.mid(x)[None, :] + (orow[:, None] - (PAD_TOP + CAPPX / 2)) / fr.s(x)[None, :]
        SX = np.broadcast_to(x[None, :], sy.shape)
        out[:, cc] = ndi.map_coordinates(a, [sy, SX], order=1, cval=0) > .5
    return out.reshape(fr.H, SS, fr.W, SS).mean((1, 3)).astype(np.float32)


def remap(pts, old, new):
    """points drawn on frame old -> the same source points on frame new (linear extrapolation past the ends)"""
    out = []
    for c, r in pts:
        e = old.X[[0, -1]]
        cc = np.clip(c, *e)
        x = np.interp(cc, old.X, old.xs)
        x += (c - cc) / (old.s(x) * old.k(x))
        y = old.mid(x) + (r - (PAD_TOP + CAPPX / 2)) / old.s(x)
        e2 = new.xs[[0, -1]]
        xc = np.clip(x, *e2)
        col = np.interp(xc, new.xs, new.X) + (x - xc) * new.s(x) * new.k(x)
        out.append((float(col), float(PAD_TOP + CAPPX / 2 + (y - new.mid(x)) * new.s(x))))
    return out


def lin(x0, y0, x1, y1):
    k = (y1 - y0) / (x1 - x0)
    return lambda x: y0 + k * (np.asarray(x, float) - x0)


# ---------------------------------------------------------------------------------------------------------
def creatina():
    im = photo(2674, (1040, 1600, 2340, 2240))
    m = white(im)
    m = keep(m, lambda y0, y1, x0, x1, z: y0 >= 80 and y1 <= 594 and x0 >= 60 and x1 <= 1232
             and not (x0 < 110 and y0 > 500) and not (x0 > 1190 and y1 < 110))
    # same cap line / baseline as base's CREATINA letters (validator mask is this photo, offset (75, 87))
    return flatten(m, lambda x: np.full_like(np.asarray(x, float), 179.0),
                   lambda x: np.full_like(np.asarray(x, float), 459.0), 60, 1240, "creatina", (1040, 1600)), m


def electrolitos():
    im = photo(2686, (900, 1160, 1980, 1660))
    m = white(im)
    m[:, :215] = white(im, vt=120, st=80)[:, :215]       # the half-hidden L sits in the neighbour tub's shadow
    m[:, :172] = False                                     # left of the L = the occluding tub
    m = keep(m, lambda y0, y1, x0, x1, z: y0 >= 40 and y0 < 370 and y1 <= 460 and x0 >= 150 and x1 <= 1015 and z > 40)
    # base's ECTROLITOS lines, moved into this crop (validator mask = this photo at offset (209, 80))
    cap = lin(309, 175, 909, 175 - .068 * 600)
    base = lin(309, 342, 909, 342 - .033 * 600)
    f = flatten(m, cap, base, 150, 1015, "electrolitos", (900, 1160))
    # the repairs below were drawn on the de-curved frame without the unwrap: carry them into this frame
    old, new = Frame(cap, base, 150, 1015), FRAMES["electrolitos"]
    rp = lambda pts: remap(pts, old, new)
    # the L: the neighbour tub hides the lower-left of its stem and the join to its foot -> continue the stem
    # parallel to its visible right edge down to the foot (same width as at its top)
    Lm = poly(f.shape, rp(L_STEM))
    Lm = ndi.binary_closing(Lm | ((f > .5) & poly(f.shape, rp([(40, 100), (150, 100), (150, 540), (40, 540)]))), iterations=3)
    f = np.maximum(f, ndi.gaussian_filter(Lm.astype(np.float32), .8))
    # the hidden first E = the traced second E of the word, set in front of the L at the E->C distance
    E = f * poly(f.shape, rp(E_POLY))
    lab, n = ndi.label(E > .5)
    sz = ndi.sum(E > .5, lab, range(1, n + 1))
    E *= ndi.binary_dilation(np.isin(lab, 1 + np.flatnonzero(sz > 150)), iterations=3)
    rows = slice(PAD_TOP + 20, PAD_TOP + CAPPX - 20)
    def right(a):
        return np.array([np.flatnonzero(r > .5).max() if (r > .5).any() else -999 for r in a[rows]])
    def left(a):
        return np.array([np.flatnonzero(r > .5).min() if (r > .5).any() else 99999 for r in a[rows]])
    Lst = f * (1 - poly(f.shape, rp(E_POLY)))
    Lst[:, int(round(rp([(200, 350)])[0][0])):] = 0
    gap = (left(Lst) - right(E)).min()
    shift = int(gap - E_GAP)          # E moves left until its bars stop E_GAP short of the L stem
    cols = np.flatnonzero((E > .02).any(0))
    c0, c1 = cols.min(), cols.max() + 1
    pad = max(0, SIDE - (c0 + shift))
    out = np.zeros((f.shape[0], f.shape[1] + pad), np.float32)
    out[:, pad:] = f
    out[:, pad + c0 + shift:pad + c1 + shift] = np.maximum(out[:, pad + c0 + shift:pad + c1 + shift], E[:, c0:c1])
    new.pad = pad                     # (letter measurements map source points into this output)
    return out, m


def colageno():
    im = photo(2680, (660, 1640, 2540, 2560))
    w = white(im)
    w = keep(w, lambda y0, y1, x0, x1, z: y0 >= 60 and y0 < 780 and x1 <= 1730 and x0 >= 170 and z > 60)
    lines = outline_lines(im)
    # G: closed white outline, red/blue fill inside
    G = fill_from_seeds(lines | white(im), G_SEEDS, G_BOX)
    # last O: outer + inner outline closed -> fill the ring only
    O = fill_from_seeds(outline_lines(im, 10) | white(im), O_SEEDS, O_BOX, close=3)
    # C: outline broken in places -> polygon digitised on the painted line (2x zoom of the photo)
    C = ndi.binary_dilation(poly(w.shape, C_POLY), iterations=2)
    # outline-only letters were drawn with a smooth pen line: smooth their filled bodies a little
    sm = lambda b: ndi.gaussian_filter(b.astype(np.float32), 2.5) > .5
    m = w | sm(G) | sm(O) | sm(C)
    m = ndi.binary_closing(m, iterations=1)
    m = ndi.binary_fill_holes(m) & ~(ndi.binary_fill_holes(m) & ~m & big_holes(m))
    # the word wraps round most of the tub, so its cap line and baseline are arcs that rise steeply towards the
    # C and the last O: fit y = a + b*sqrt(1-((x-xc)/R)^2) + c*x (tub axis xc, radius R in this crop) through
    # the top / bottom of each letter body measured on the photo
    cap = arc_fit(COL_CAP)
    base = arc_fit(COL_BASE)
    return flatten(m, cap, base, 30, 1880, "colageno", (660, 1640)), m


def sinsabor():
    """SIN SABOR: the white sub-label of the CREATINA tub (IMG_2674), painted by the same hand at ~1/3 size"""
    im = photo(2674, (1780, 2140, 2300, 2360))
    m = white(im, blur=1.0)
    m = keep(m, lambda y0, y1, x0, x1, z: y0 > 15 and z > 30 and x1 < 480)
    return flatten(m, lin(70, 80, 440, 50), lin(70, 188, 440, 153), 30, 490, "sinsabor", (1780, 2140)), m


TUB_XC, TUB_R = 930.0, 990.0
COL_CAP = [(110, 168), (270, 197), (450, 205), (700, 212), (1300, 218), (1480, 215), (1760, 152)]
COL_BASE = [(110, 566), (270, 610), (430, 617), (720, 615), (1300, 640), (1460, 655), (1760, 596)]


def arc_fit(pts):
    x, y = np.array(pts, float).T
    basis = lambda x: np.stack([np.ones_like(x), np.sqrt(np.clip(1 - ((x - TUB_XC) / TUB_R) ** 2, 0, 1)), x / 1000], -1)
    coef = np.linalg.lstsq(basis(x), y, rcond=None)[0]
    return lambda xx: basis(np.asarray(xx, float)) @ coef


def big_holes(m, min_px=400):
    holes = ndi.binary_fill_holes(m) & ~m
    lab, n = ndi.label(holes)
    if not n:
        return holes
    sz = ndi.sum(holes, lab, range(1, n + 1))
    return np.isin(lab, 1 + np.flatnonzero(sz >= min_px))


# ELECTROLITOS, flattened frame (cap row 200, baseline row 500)
L_STEM = [(76, 138), (72, 170), (69, 205), (66, 222), (64, 260), (61, 300), (59, 332), (56, 360), (55, 398),
          (52, 422), (51, 447), (49, 470), (52, 492), (51, 512), (64, 521), (80, 520), (84, 478), (86, 440),
          (82, 300), (80, 150)]
E_POLY = [(142, 100), (330, 100), (330, 250), (322, 300), (318, 380), (318, 480), (195, 480), (190, 474),
          (128, 474), (128, 330), (142, 250)]
E_GAP = 8

# seeds / polygons in the COLAGENO crop (x, y)
G_SEEDS = [(1060, 280), (860, 450), (830, 520), (810, 600), (960, 530), (915, 770)]
G_BOX = (760, 200, 1240, 820)
O_SEEDS = [(1725, 540), (1790, 220)]
O_BOX = (1680, 120, 1880, 660)
_C = [(150, 70), (200, 52), (235, 62), (262, 95), (278, 140), (284, 200), (282, 260), (276, 330), (268, 380),
      (258, 415), (242, 442), (215, 442), (200, 380), (190, 300), (185, 250), (175, 240), (150, 260), (130, 320),
      (120, 400), (110, 480), (100, 560), (95, 640), (93, 700), (98, 745), (130, 700), (170, 640), (210, 600),
      (238, 568), (220, 620), (190, 700), (160, 770), (130, 830), (100, 860), (80, 862), (55, 840), (45, 780),
      (40, 700), (38, 600), (40, 500), (48, 400), (60, 300), (80, 200), (100, 130), (125, 90)]
C_POLY = [(40 + x / 2, 140 + y / 2) for x, y in _C]


def save(a, name):
    Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8)).save(os.path.join(HERE, f"logo-{name}.png"))


if __name__ == "__main__":
    dbg = sys.argv[sys.argv.index("--dbg") + 1] if "--dbg" in sys.argv else None
    for name, fn in [("creatina", creatina), ("electrolitos", electrolitos), ("colageno", colageno),
                     ("sinsabor", sinsabor)]:
        flat, raw = fn()
        if dbg:
            os.makedirs(dbg, exist_ok=True)
            Image.fromarray((raw * 255).astype(np.uint8)).save(os.path.join(dbg, f"raw-{name}.png"))
            Image.fromarray(np.clip(flat * 255, 0, 255).astype(np.uint8)).save(os.path.join(dbg, f"flat-{name}.png"))
        save(flat, name)
        print(name, flat.shape)
