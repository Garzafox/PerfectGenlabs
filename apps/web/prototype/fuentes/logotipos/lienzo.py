# Variant C "Calco" -- step 2: put every traced letter on a common canvas.
# Canvas: 1 px = U font units, row 0 = y TOP, baseline at y 0, cap height CAP (=700).
# Each source word gets a hand-fitted cap line and baseline (linear in x, to undo the tub's curvature /
# perspective tilt); every letter is scaled so the local cap->baseline distance becomes CAP and is placed
# with its own baseline at 0. Whatever sticks out (T bars, spikes, claws) keeps its natural size = bounce.
# Round 5 (owner): the letter is also unwrapped off the cylinder and given the word's perspective scale
# (cilindro.py), so letters from the sides of a tub (A2, S2, O3, N1, C1...) get their real width and size back.
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ndi

U = 2                      # font units per canvas pixel
TOP, BOT = 1200, -760      # canvas covers y in [BOT, TOP]
CAP = 700
ROWS = (TOP - BOT) // U

# (cap(x), base(x)) per source, fitted by eye on the masks
LINES = {
    "creatina": (lambda x: 92.0, lambda x: 372.0),
    "electrolitos": (lambda x: 95 - .068 * (x - 100), lambda x: 262 - .033 * (x - 100)),
    "colageno": (lambda x: 228 + (x - 300) * 27 / 1350, lambda x: 648 + (x - 300) * 42 / 1350),
}


class G:
    """float bitmap glyph on the canvas. a[r, c]; x(font) = x0 + c*U ; y(font) = TOP - r*U"""

    def __init__(self, a, x0=0):
        self.a = a.astype(np.float32)
        self.x0 = x0

    @staticmethod
    def blank(width_units):
        return G(np.zeros((ROWS, int(width_units // U) + 1), np.float32), 0)

    def copy(self):
        return G(self.a.copy(), self.x0)

    def bbox(self, thr=.5):
        m = self.a > thr
        ys, xs = np.nonzero(m)
        return (self.x0 + xs.min() * U, TOP - ys.max() * U, self.x0 + xs.max() * U, TOP - ys.min() * U)


PERSPECTIVA = True         # round 5: undo the tub's cylinder perspective (cilindro.py); False = the old resize
SS = 4                     # supersampling per axis of the warp (sharp edges, see normalize)


def normalize(src, lm, off, pad=40):
    """lm: bool crop of a letter, off=(x0,y0) in source px -> G with baseline at y=0, left ink at x~pad.
    Scale: the local cap->baseline distance becomes CAP (times the word's perspective scale, cilindro.SCALE);
    columns are unwrapped off the cylinder (x' = R asin((x - cx)/R)), so letters from the sides of the tub get
    their real width back. The lightly smoothed mask is sampled SS x SS times per canvas px, thresholded there
    and averaged: a clean anti-aliased edge however far a letter is stretched (no resampling blur)."""
    if not PERSPECTIVA:
        return _normalize_resize(src, lm, off, pad)
    import cilindro
    capf, basef = LINES[src]
    x0s, y0s = off
    xc = x0s + lm.shape[1] / 2
    word, (px, py) = cilindro.SOURCES[src]
    photo, extra = cilindro.SCALE[word]
    s = (CAP / U) / (basef(xc) - capf(xc)) * float(extra(xc + px))      # canvas px per source px (vertical)
    a = ndi.gaussian_filter(lm.astype(np.float32), .7 if s > 1.5 else .5)
    # forward map of the source columns (continuous, pixel centres at integers) -> canvas columns
    xi = np.arange(-2, lm.shape[1] + 2, .125)
    uw = cilindro.unwrap(x0s + px + xi + .5, photo)
    cpos = s * (uw - cilindro.unwrap(x0s + px, photo)) - .5
    w = max(1, int(np.ceil(s * (cilindro.unwrap(x0s + px + lm.shape[1], photo) - cilindro.unwrap(x0s + px, photo)))))
    h = max(1, round(lm.shape[0] * s))
    sub = (np.arange(SS) + .5) / SS - .5
    cs = (np.arange(w)[:, None] + sub).ravel()
    rs = (np.arange(h)[:, None] + sub).ravel()
    X = np.interp(cs, cpos, xi)
    Y = (rs + .5) / s - .5
    YY, XX = np.meshgrid(Y, X, indexing="ij")
    hi = ndi.map_coordinates(a, [YY, XX], order=1, cval=0) > .5
    a = hi.reshape(h, SS, w, SS).mean((1, 3)).astype(np.float32)
    padc = pad // U
    canvas = np.zeros((ROWS, w + 2 * padc), np.float32)
    r0 = int(round((TOP - (basef(xc) - y0s) * s * U) / U))
    rr0, rr1 = max(0, r0), min(ROWS, r0 + h)
    canvas[rr0:rr1, padc:padc + w] = a[rr0 - r0:rr1 - r0]
    return G(canvas, 0)


def _normalize_resize(src, lm, off, pad=40):
    """round-4/5 normalisation (no perspective correction): uniform resize by the local cap height"""
    capf, basef = LINES[src]
    x0s, y0s = off
    xc = x0s + lm.shape[1] / 2
    H = basef(xc) - capf(xc)
    s = (CAP / U) / H                                 # canvas px per source px
    im = Image.fromarray((lm * 255).astype(np.uint8))
    # soften the pixel staircase before resampling (dry-brush raggedness is much larger than this)
    im = im.filter(ImageFilter.GaussianBlur(.7 if s > 1.5 else .5))
    w, h = max(1, round(lm.shape[1] * s)), max(1, round(lm.shape[0] * s))
    im = im.resize((w, h), Image.BICUBIC)
    a = np.asarray(im).astype(np.float32) / 255
    padc = pad // U
    canvas = np.zeros((ROWS, w + 2 * padc), np.float32)
    # canvas row of source row y: (TOP - (base - y)*s*U)/U
    r0 = int(round((TOP - (basef(xc) - y0s) * s * U) / U))
    rr0, rr1 = max(0, r0), min(ROWS, r0 + h)
    canvas[rr0:rr1, padc:padc + w] = a[rr0 - r0:rr1 - r0]
    return G(canvas, 0)


def gridsheet(glyphs, path, cols=6, scale=.5, ylim=(-420, 1000)):
    """debug: every glyph with a 100-unit grid, baseline + cap line in red"""
    tiles = []
    for name, g in glyphs.items():
        a = (g.a > .5).astype(np.uint8) * 255
        r0, r1 = (TOP - ylim[1]) // U, (TOP - ylim[0]) // U
        a = np.pad(a, ((0, 0), (0, 0)))[r0:r1]
        g = G(g.a[r0:r1], g.x0)
        im = Image.fromarray(a).convert("RGB")
        d = ImageDraw.Draw(im)
        for yu in range(-400, 1001, 100):
            r = (ylim[1] - yu) // U
            d.line([(0, r), (im.width, r)], fill=(255, 0, 0) if yu in (0, CAP) else (60, 60, 140))
        for xu in range(0, int(im.width * U + g.x0) + 1, 100):
            c = (xu - g.x0) / U
            d.line([(c, 0), (c, im.height)], fill=(60, 60, 140))
            if xu % 200 == 0:
                d.text((c + 2, 2), str(xu), fill=(255, 200, 0))
        d.text((4, 20), name, fill=(0, 255, 0))
        im = im.resize((int(im.width * scale), int(im.height * scale)))
        tiles.append(im)
    rows = [tiles[i:i + cols] for i in range(0, len(tiles), cols)]
    W = max(sum(t.width + 6 for t in r) for r in rows)
    Ht = max(t.height for t in tiles)
    sheet = Image.new("RGB", (W, Ht * len(rows)), (20, 20, 20))
    for j, r in enumerate(rows):
        x = 0
        for t in r:
            sheet.paste(t, (x, j * Ht)); x += t.width + 6
    sheet.save(path)
