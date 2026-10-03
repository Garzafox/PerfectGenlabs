"""Variant G · Foto real: cut the owner's real tub photos out, clean them up and normalise them.

Run (from the repo root, with a venv that has pillow, numpy, opencv-python-headless, scipy and rembg):
    python prototype/botes/g/procesar.py --cache <scratch dir for rembg masks>

What it does, per tub view (see SPECS below):
  1. rotate the source upright (the Creatina back photos were shot sideways)
  2. rembg (isnet-general-use) gives a first silhouette; we remove neighbours / hands / the frame edge with
     hand-measured occluder polygons
  3. straighten the tub axis (fit the mid-line of the left/right edges), rebuild a *clean* silhouette from smoothed
     per-row and per-column extents (a tub is convex), mirroring an edge about the axis where the photo does not show it
  4. anything inside that silhouette the photo does not show (another tub in front, a hand, the frame edge) is NOT
     invented: it is filled with a grey hatch so the page can say "no está en la foto"
  5. colour: denoise, per-channel levels from the tub's own blacks and white lettering (white balance), then a
     yellow-only HSV push toward #FCEF00, and highlight compression on the lid (shrink-wrap glare)
  6. normalise size: every tub ends up the same height on the same canvas, base on the same line
Outputs WebP files next to this script plus fotos.json (measurements and what was done to each).
"""
import argparse, json, os
import numpy as np, cv2
from PIL import Image
from scipy.ndimage import median_filter, gaussian_filter1d, label as cc_label

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))          # prototype/
NB = os.path.join(ROOT, 'assets', 'new-branding')

# canvas: every tub is placed on the same canvas with its base on the same line
CW, CH = 680, 800          # hero size (px)
TUB_W = 548                # 9 cm diameter on the canvas (all tubs are 9 cm wide)
TUB_H = 685                # silhouette height (lid top to base): 1.25 × width, which is what the two colágeno tubs
                           # measure in the line-up photo (they are the 10.5 cm tub, seen from slightly above)
BASE_Y = CH - 52           # where the lowest point of the base sits
CARD = 0.5                 # card size = half the hero canvas

# x0,y0,x1,y1 crops and occluder polygons are in the (rotated) source pixel frame
# the line between Colágeno sin sabor (in front) and Electrolitos (behind), traced on linea-completa-reference.jpg
SEAM = [(395, 340), (430, 368), (455, 385), (470, 400), (478, 418), (481, 440), (483, 586), (509, 592), (514, 700),
        (517, 860), (522, 1010)]

SPECS = [
  dict(id='electrolitos', view='frente', src='linea-completa-reference.jpg', rot=None, mask='linea',
       box=(360, 40, 960, 830), tilt=None, fit='height',
       occ=[[(0, 0), (395, 0)] + SEAM + [(0, 1010)],
            [(937, 0), (1000, 0), (1000, 900), (937, 900)]],
       note='Bote viejo (más alto). Su parte inferior izquierda está tapada por Colágeno sin sabor en la foto.'),
  dict(id='colageno', view='frente', src='linea-completa-reference.jpg', rot=None, mask='linea',
       box=(0, 330, 560, 1008), tilt=0.0,
       occ=[SEAM + [(700, 1010), (700, 300), (395, 300)]], occ_behind=True, frame_sides='b', arc_fit=True, keystone=(440, 900), shear_only=True,
       # a full keystone (sides made parallel) was tried: the lid balloons. Only the lean is removed.
       note='Bote en la esquina de una foto gran angular: la tapa se ve muy desde arriba. El borde izquierdo y la base tocan el borde de la foto.'),
  dict(id='colageno-berry', view='frente', src='linea-completa-reference.jpg', rot=None, mask='linea',
       box=(920, 320, 1400, 1008), tilt=0.0,
       occ=[[(900, 300), (941, 300), (941, 1010), (900, 1010)]], occ_behind=True, axis=1192,
       note='Recortado por el borde derecho de la foto y girado: el final del nombre queda fuera de cuadro.'),
  dict(id='creatina', view='reverso-tabla', src='creatina-tabla-reference.jpg', rot='cw', mask='tabla',
       box=(100, 110, 790, 1060), tilt=None, fit='box', axis=442,
       # the hand: fingers over the lid's top-left corner and down the left side, thumb at the bottom-left
       occ=[[(0, 0), (90, 0), (150, 128), (290, 128), (292, 166), (205, 196), (197, 335), (149, 352), (146, 800),
             (160, 860), (205, 950), (240, 990), (262, 1080), (0, 1080)]],
       note='Tomada de lado y muy de cerca, sostenida en la mano. Rotada a vertical; la mano tapa el lado izquierdo y la base.'),
  dict(id='creatina', view='reverso-instrucciones', src='creatina-instrucciones-reference.jpg', rot='cw', mask='instr',
       box=(150, 120, 790, 1080), tilt=-1.7, fit='box', axis=454,
       occ=[[(0, 0), (825, 0), (825, 222), (700, 222), (650, 210), (560, 206), (440, 208), (350, 216), (300, 226), (335, 232), (335, 300), (300, 330), (250, 345), (250, 1100), (0, 1100)]],
       note='Tomada de lado y muy de cerca, sostenida en la mano. La mano tapa todo el lado izquierdo; la base se pierde en el fondo oscuro.'),
]

# rectangular detail crops (no cut-out): (id, out name, source, box, rotation)
DETAILS = [
  ('electrolitos', 'detalle', os.path.join(NB, 'electrolitos-front-reference.jpg'), (180, 0, 1180, 1088), None),
  ('colageno', 'detalle', os.path.join(NB, 'colageno-sinsabor-front-reference.jpg'), (40, 0, 1041, 1100), None),
  ('colageno-berry', 'detalle', os.path.join(NB, 'colageno-berry-front-reference.jpg'), (30, 0, 1038, 1100), None),
  ('creatina', 'detalle', os.path.join(ROOT, 'fuentes', '_validador', 'ref', 'creatina-foto.jpg'), (0, 0, 1260, 620), None),
  ('creatina', 'parcial', os.path.join(NB, 'creatina-front-reference.jpg'), (0, 0, 405, 300), None),
]

TARGET_Y = (252, 239, 0)   # #FCEF00
K_T, W_T = 10.0, 238.0     # where the tub's own black and its white lettering land after levels


def load(path, rot):
    im = Image.open(path).convert('RGB')
    if rot == 'cw': im = im.transpose(Image.ROTATE_270)
    return np.asarray(im)


def rembg_mask(name, img, cache):
    p = os.path.join(cache, f'mask_{name}_isnet-general-use.png')
    if not os.path.exists(p):
        from rembg import remove, new_session
        remove(Image.fromarray(img), session=new_session('isnet-general-use'), only_mask=True).save(p)
    return np.asarray(Image.open(p).convert('L')).astype(np.float32) / 255


def poly_mask(shape, polys, off):
    m = np.zeros(shape, np.uint8)
    for poly in polys:
        pts = np.array([(x - off[0], y - off[1]) for x, y in poly], np.int32)
        cv2.fillPoly(m, [pts], 1)
    return m.astype(bool)


def largest(m):
    lab, n = cc_label(m)
    if n <= 1: return m
    sizes = np.bincount(lab.ravel()); sizes[0] = 0
    return lab == sizes.argmax()


def row_extents(m):
    H = m.shape[0]; L = np.full(H, np.nan); R = np.full(H, np.nan)
    for y in range(H):
        xs = np.flatnonzero(m[y])
        if len(xs): L[y], R[y] = xs[0], xs[-1] + 1
    return L, R


def fill_nan(a):
    a = a.copy(); idx = np.arange(len(a)); ok = ~np.isnan(a)
    if ok.sum() == 0: return a
    a[~ok] = np.interp(idx[~ok], idx[ok], a[ok]); return a


def smooth(a, k=9, s=2.0):
    return gaussian_filter1d(median_filter(a, size=k, mode='nearest'), s, mode='nearest')


def cover(lo, hi, n):
    """anti-aliased coverage of [lo, hi) over pixel centres 0..n-1, for each row (lo/hi arrays)."""
    x = np.arange(n)[None, :] + 0.5
    return np.clip(x - lo[:, None] + 0.5, 0, 1) * np.clip(hi[:, None] - x + 0.5, 0, 1)


def silhouette(trusted, blocked, axis_hint=None, arc_fit=False):
    """clean convex silhouette from a trusted mask; edges next to `blocked` (occluder/frame) are mirrored about the axis."""
    H, W = trusted.shape
    L, R = row_extents(trusted)
    def bad(xs, ys, d):
        out = np.zeros(len(ys), bool)
        for i, (x, y) in enumerate(zip(xs, ys)):
            if np.isnan(x): out[i] = True; continue
            xi = int(np.clip(x + d, 0, W - 1)); out[i] = blocked[y, xi] or x + d < 0 or x + d >= W
        return out
    ys = np.arange(H)
    Lb, Rb = bad(L - 3, ys, 0), bad(R + 2, ys, 0)
    both = ~Lb & ~Rb & ~np.isnan(L)
    rows = np.flatnonzero(both)
    rows = rows[(rows > rows.min() + 0.12 * (rows.max() - rows.min())) & (rows < rows.max() - 0.12 * (rows.max() - rows.min()))] if len(rows) > 20 else rows
    axis = float(np.median((L[rows] + R[rows]) / 2)) if len(rows) else W / 2
    if axis_hint is not None: axis = axis_hint
    L2, R2 = L.copy(), R.copy()
    L2[Lb & ~Rb] = 2 * axis - R[Lb & ~Rb]
    R2[Rb & ~Lb] = 2 * axis - L[Rb & ~Lb]
    # rows where both edges are blocked: hold the nearest trusted value
    L2[Lb & Rb] = np.nan; R2[Lb & Rb] = np.nan
    L2, R2 = np.where(np.isnan(L2), L2, np.fmin(L2, L)), np.where(np.isnan(R2), R2, np.fmax(R2, R))
    valid = ~np.isnan(L)
    y0, y1 = np.flatnonzero(valid)[[0, -1]]
    Ls, Rs = smooth(fill_nan(L2)), smooth(fill_nan(R2))
    rowc = cover(Ls, Rs, W); rowc[:y0] = 0; rowc[y1 + 1:] = 0
    # columns: top and bottom arcs
    T, B = row_extents(trusted.T)
    xs = np.arange(W)
    Tb = np.array([np.isnan(t) or t - 3 < 0 or blocked[int(max(t - 3, 0)), x] for x, t in zip(xs, T)])
    Bb = np.array([np.isnan(b) or b + 2 >= H or blocked[int(min(b + 2, H - 1)), x] for x, b in zip(xs, B)])
    T2, B2 = T.copy(), B.copy()
    mir = np.clip(np.round(2 * axis - xs).astype(int), 0, W - 1)
    T2[Tb] = T[mir][Tb]; B2[Bb] = B[mir][Bb]
    T2, B2 = np.fmin(T2, T), np.fmax(B2, B)          # a mirrored edge never cuts into pixels the photo shows
    for arr, bl, sign in ((T2, Tb & Tb[mir], -1), (B2, Bb & Bb[mir], 1)):
        good = ~bl & ~np.isnan(arr)
        if arc_fit and bl.any() and good.sum() > 20:
            gx = np.flatnonzero(good)
            ext = arr[gx]
            # fit the arc on the columns nearest the blocked run (the far ends of the arc are its corners)
            cx = np.flatnonzero(bl)
            near = gx[np.argsort(np.min(np.abs(gx[:, None] - cx[None, :]), 1))[:max(60, len(gx) // 2)]]
            c = np.polyfit(near, arr[near], 2)
            raw = (T if sign < 0 else B)[cx]
            fit_v = np.polyval(c, cx)
            # never cut into pixels the photo does show
            arr[bl] = np.where(np.isnan(raw), fit_v, np.minimum(fit_v, raw) if sign < 0 else np.maximum(fit_v, raw))
    colc = cover(smooth(fill_nan(T2), 7, 1.5), smooth(fill_nan(B2), 7, 1.5), H).T
    sil = rowc * colc
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25))
    opened = cv2.morphologyEx((sil > 0.5).astype(np.uint8), cv2.MORPH_OPEN, k).astype(np.float32)
    sil = np.minimum(sil, cv2.GaussianBlur(opened, (0, 0), 0.9) * 1.6)
    sil = np.clip(sil, 0, 1)
    return sil, axis, dict(rows_mirrored=int((Lb ^ Rb).sum()), rows_held=int((Lb & Rb & valid).sum()))


def tilt_of(trusted, blocked):
    H, W = trusted.shape
    L, R = row_extents(trusted)
    ok = ~np.isnan(L)
    for d, arr in ((-3, L), (2, R)):
        for y in np.flatnonzero(ok):
            x = int(np.clip(arr[y] + d, 0, W - 1))
            if blocked[y, x] or arr[y] + d < 0 or arr[y] + d >= W: ok[y] = False
    ys = np.flatnonzero(ok)
    if len(ys) < 40: return 0.0
    lo, hi = np.percentile(ys, [25, 75]); ys = ys[(ys >= lo) & (ys <= hi)]
    mid = (L[ys] + R[ys]) / 2
    a = np.polyfit(ys, mid, 1)[0]
    return float(np.degrees(np.arctan(a)))


def rotate(arr, deg, interp=cv2.INTER_CUBIC):
    H, W = arr.shape[:2]
    M = cv2.getRotationMatrix2D((W / 2, H / 2), deg, 1.0)
    return cv2.warpAffine(arr, M, (W, H), flags=interp, borderMode=cv2.BORDER_REPLICATE)


def hsv(img):
    h = cv2.cvtColor(img, cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
    return h[..., 0] * 360 / 256, h[..., 1] / 255, h[..., 2] / 255


def colour(img, region, lid_rows):
    """levels + white balance from the tub itself, then a yellow-only push to #FCEF00. Returns (img, info)."""
    den = cv2.fastNlMeansDenoisingColored(img, None, 4, 5, 7, 21)
    f = den.astype(np.float32)
    hue, s, v = hsv(den)
    reg = region > 0.9
    lab_reg = reg.copy(); lab_reg[:lid_rows] = False          # no lid glare in the white reference
    lum = f.mean(2)
    k_sel = reg & (lum <= np.percentile(lum[reg], 3))
    K = np.median(f[k_sel], 0)
    w_sel = lab_reg & (s < 0.13) & (v > 0.70)
    if w_sel.sum() < 200: w_sel = lab_reg & (s < 0.2) & (v > 0.6)
    Wr = np.median(f[w_sel], 0)
    out = (f - K) / np.maximum(Wr - K, 1) * (W_T - K_T) + K_T
    out = np.clip(out, 0, 255)
    # yellow push (HSV) weighted by "how yellow" a pixel is
    o8 = out.astype(np.uint8)
    hh = cv2.cvtColor(o8, cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
    H_, S_, V_ = hh[..., 0] * 360 / 256, hh[..., 1] / 255, hh[..., 2] / 255
    ysel = reg & (H_ > 38) & (H_ < 70) & (S_ > 0.45) & (V_ > 0.45)
    h0, s0, v0 = np.median(H_[ysel]), np.median(S_[ysel]), np.percentile(V_[ysel], 70)
    th, ts, tv = 56.9, 0.99, 0.985
    wh = np.clip(1 - (np.abs(H_ - h0) - 10) / 14, 0, 1) * np.clip((S_ - 0.22) / 0.2, 0, 1) * np.clip((V_ - 0.18) / 0.2, 0, 1)
    H2 = H_ + wh * (th - h0)
    S2 = np.clip(S_ * (1 + wh * (ts / s0 - 1)), 0, 1)
    V2 = np.clip(V_ * (1 + wh * (tv / v0 - 1)), 0, 1)
    hh2 = np.stack([H2 / 360 * 256, S2 * 255, V2 * 255], -1)
    hh2[..., 0] = np.clip(hh2[..., 0], 0, 255)
    rgb = cv2.cvtColor(np.round(hh2).astype(np.uint8), cv2.COLOR_HSV2RGB_FULL).astype(np.float32)
    # rich blacks: a gentle toe, only on dark neutral pixels
    lum2 = rgb.mean(2, keepdims=True)
    toe = np.clip((60 - lum2) / 60, 0, 1) ** 1.5
    rgb = rgb * (1 - 0.35 * toe)
    # lid: compress the shrink-wrap highlights and pull their warm tint toward neutral
    if lid_rows > 0:
        ramp = np.zeros(rgb.shape[0], np.float32); ramp[:lid_rows] = 1
        ramp = gaussian_filter1d(ramp, 6)[:, None, None]
        l = rgb.mean(2, keepdims=True)
        comp = np.where(l > 70, 70 + (l - 70) * 0.42, l)
        neutral = l + (rgb - l) * 0.35
        lid = neutral * (comp / np.maximum(l, 1)) * 0.86   # a touch darker: the lid is black plastic
        rgb = rgb * (1 - ramp) + lid * ramp
    # mild unsharp to undo the denoise softness
    rgb = np.clip(rgb, 0, 255)
    blur = cv2.GaussianBlur(rgb, (0, 0), 1.2)
    rgb = np.clip(rgb + 0.45 * (rgb - blur), 0, 255)
    res = rgb.astype(np.uint8)
    hh3 = hsv(res)
    ysel3 = ysel
    after = np.median(res[ysel3].astype(np.float32), 0) if ysel3.sum() else None
    info = dict(black_in=K.round().tolist(), white_in=Wr.round().tolist(),
                yellow_in=np.median(f[ysel], 0).round().tolist() if ysel.sum() else None,
                yellow_out=after.round().tolist() if after is not None else None,
                yellow_out_bright=np.percentile(res[ysel3].astype(np.float32), 80, axis=0).round().tolist() if ysel3.sum() else None)
    return res, info


def hatch(shape):
    H, W = shape
    yy, xx = np.mgrid[0:H, 0:W]
    lines = ((xx + yy) % 14) < 3
    base = np.zeros((H, W, 3), np.float32) + (58, 58, 54)
    base[lines] = (104, 104, 96)
    return base


def label_top(img, sil):
    hue, s, v = hsv(img)
    yel = (hue > 35) & (hue < 75) & (s > 0.4) & (v > 0.35) & (sil > 0.9)
    frac = yel.sum(1) / np.maximum((sil > 0.9).sum(1), 1)
    rows = np.flatnonzero(frac > 0.18)
    return int(rows[0]) if len(rows) else 0


def process(spec, cache, outdir, log):
    src = load(os.path.join(NB, spec['src']), spec['rot'])
    m = rembg_mask(spec['mask'], src, cache)
    x0, y0, x1, y1 = spec['box']
    img = src[y0:y1, x0:x1].copy(); mk = m[y0:y1, x0:x1].copy()
    # pad the crop so a silhouette can extend past the edge of the photo (that part becomes hatch, never pixels)
    P = 70
    img = np.pad(img, ((P, P), (P, P), (0, 0)), mode='edge'); mk = np.pad(mk, P)
    ox, oy = x0 - P, y0 - P
    occ = poly_mask(mk.shape, spec['occ'], (ox, oy)) if spec['occ'] else np.zeros(mk.shape, bool)
    # the frame edge of the source photo counts as an occluder (only on the sides listed in frame_sides)
    touch = dict(l=x0 == 0, t=y0 == 0, r=x1 >= src.shape[1], b=y1 >= src.shape[0])
    sides = spec.get('frame_sides', 'ltrb')
    frame = np.zeros(mk.shape, bool)
    if touch['l'] and 'l' in sides: frame[:, :P + 1] = True
    if touch['t'] and 't' in sides: frame[:P + 1, :] = True
    if touch['r'] and 'r' in sides: frame[:, -P - 1:] = True
    if touch['b'] and 'b' in sides: frame[-P - 1:, :] = True
    x0, y0 = ox, oy
    blocked = frame | (np.zeros_like(occ) if spec.get('occ_behind') else occ)
    trusted = largest((mk > 0.5) & ~occ)
    deg = tilt_of(trusted, blocked) if spec.get('tilt') is None else spec['tilt']
    if abs(deg) > 0.15:
        img = rotate(img, -deg)
        mk = rotate(mk, -deg, cv2.INTER_LINEAR)
        blocked = rotate(blocked.astype(np.uint8), -deg, cv2.INTER_NEAREST).astype(bool)
        frame = rotate(frame.astype(np.uint8), -deg, cv2.INTER_NEAREST).astype(bool)
        occ = rotate(occ.astype(np.uint8), -deg, cv2.INTER_NEAREST).astype(bool)
        trusted = largest((mk > 0.5) & ~occ)
        # the rotation also brings the frame border in; anything filled by BORDER_REPLICATE near the crop edge is blocked
    keyst = None
    if spec.get('keystone'):
        # wide-angle corner shot: the tub's sides lean. Fit both body edges over the given rows and remap each row
        # horizontally so the sides become parallel (like a lens "upright" correction). No pixels are invented.
        ya, yb = spec['keystone'][0] - y0, spec['keystone'][1] - y0
        L, R = row_extents(trusted)
        ys = np.arange(ya, yb)
        ys = ys[~np.isnan(L[ys])]
        cl, cr = np.polyfit(ys, L[ys], 1), np.polyfit(ys, R[ys], 1)
        Hh, Ww = trusted.shape
        yy = np.arange(Hh, dtype=np.float32)
        lft, rgt = np.polyval(cl, yy), np.polyval(cr, yy)
        mid, wid = (lft + rgt) / 2, (rgt - lft)
        mid_t, wid_t = float(np.mean(mid[ys])), float(np.mean(wid[ys]))
        xx = np.arange(Ww, dtype=np.float32)
        if spec.get('shear_only'):
            # only straighten the lean (shift each row so the tub's mid-line is vertical); widths stay as photographed
            mid = np.polyval(np.polyfit(ys, (L[ys] + R[ys]) / 2, 1), yy)
            mapx = (xx[None, :] + (mid[:, None] - mid_t)).astype(np.float32)
        else:
            mapx = (mid[:, None] + (xx[None, :] - mid_t) * (wid[:, None] / wid_t)).astype(np.float32)
        mapy = np.repeat(yy[:, None], Ww, 1).astype(np.float32)
        rm = lambda a, i=cv2.INTER_CUBIC: cv2.remap(a, mapx, mapy, i, borderMode=cv2.BORDER_REPLICATE)
        img = rm(img); mk = rm(mk.astype(np.float32), cv2.INTER_LINEAR)
        occ = rm(occ.astype(np.uint8), cv2.INTER_NEAREST).astype(bool)
        blocked = rm(blocked.astype(np.uint8), cv2.INTER_NEAREST).astype(bool)
        trusted = largest((mk > 0.5) & ~occ)
        keyst = dict(left_slope=round(float(cl[0]), 3), right_slope=round(float(cr[0]), 3), shear_only=bool(spec.get('shear_only')))
    blocked = cv2.dilate(blocked.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)
    sil, axis, how = silhouette(trusted, blocked, spec['axis'] - x0 if spec.get('axis') else None, spec.get('arc_fit', False))
    # what the photo does not show inside the silhouette
    miss = (sil > 0.5) & ~cv2.dilate(trusted.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)
    miss = cv2.morphologyEx(miss.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)).astype(bool)
    lab, n = cc_label(miss)
    keep = np.zeros_like(miss)
    for i in range(1, n + 1):
        c = lab == i
        if c.sum() > 350: keep |= c
    miss_s = cv2.GaussianBlur(keep.astype(np.float32), (0, 0), 0.8)
    lt = label_top(img, sil)
    lid_rows = max(lt - 4, 0)
    corr, cinfo = colour(img, sil * (1 - miss_s), lid_rows)
    vis = corr.astype(np.float32) * (1 - miss_s[..., None]) + hatch(sil.shape) * miss_s[..., None]
    before = img.astype(np.float32)
    # bounding box of the silhouette
    ys, xs = np.nonzero(sil > 0.5)
    by0, by1, bx0, bx1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    # 'width': the photo shows the right tub -> same 9 cm diameter as the rest (height follows from the photo)
    # 'height': Electrolitos is the old taller tub -> uniform scale until it is as tall as the 10.5 cm tubs
    # 'box': the Creatina back photos were taken ~25 cm from the lens, which stretches the tub vertically;
    #        width -> 9 cm, plus a vertical perspective correction to the same height as the rest
    fit = spec.get('fit', 'width')
    sw, sh = bx1 - bx0, by1 - by0
    if fit == 'height': sx = sy = TUB_H / sh
    elif fit == 'box': sx, sy = TUB_W / sw, TUB_H / sh
    else: sx = sy = TUB_W / sw
    sc = sx; vfix = sy / sx
    out_w = (bx1 - bx0) * sx
    # place on canvas: centred on the tub axis, base on BASE_Y
    tx = CW / 2 - (axis - bx0) * sx - bx0 * sx
    ty = BASE_Y - by1 * sy
    M = np.array([[sx, 0, tx], [0, sy, ty]], np.float32)
    def warp(a, interp=cv2.INTER_AREA if sc < 1 else cv2.INTER_CUBIC, border=0):
        return cv2.warpAffine(a, M, (CW, CH), flags=interp, borderMode=cv2.BORDER_CONSTANT, borderValue=border)
    rgb = warp(vis); alpha = np.clip(warp(sil.astype(np.float32), cv2.INTER_LINEAR), 0, 1)
    missc = np.clip(warp(miss_s, cv2.INTER_LINEAR), 0, 1)
    bef = cv2.warpAffine(before, M, (CW, CH), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    name = f"{spec['id']}-{spec['view']}"
    rgba = np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8)
    hero = Image.fromarray(rgba, 'RGBA')
    hero.save(os.path.join(outdir, f'{name}.webp'), 'WEBP', quality=84, method=6, alpha_quality=90)
    hero.resize((int(CW * CARD), int(CH * CARD)), Image.LANCZOS).save(
        os.path.join(outdir, f'{name}-card.webp'), 'WEBP', quality=84, method=6, alpha_quality=90)
    Image.fromarray(np.clip(bef, 0, 255).astype(np.uint8)).save(
        os.path.join(outdir, f'{name}-antes.webp'), 'WEBP', quality=72, method=6)
    # comparison material (scratch): source crop with the silhouette outline, and the cut-out on grey
    comp = dict(src=img, sil=sil, miss=keep)
    info = dict(name=name, id=spec['id'], view=spec['view'], source=spec['src'], rotated=spec['rot'],
                tilt_corrected_deg=round(-deg, 2), source_tub_px=[int(bx1 - bx0), int(by1 - by0)],
                scale=round(float(sc), 3), vertical_fix=round(float(vfix), 3), fit=fit, out_tub_px=[round(float(out_w)), round(float(sh * sy))],
                missing_pct=round(float(keep.sum() / max((sil > 0.5).sum(), 1) * 100), 1),
                mirrored_rows=how['rows_mirrored'], keystone=keyst, held_rows=how['rows_held'], label_top_px=lt,
                colour=cinfo, note=spec['note'])
    log.append(info)
    return comp, rgba


def detail(entry, outdir, log):
    pid, view, path, box, rot = entry
    img = load(path, rot)[box[1]:box[3], box[0]:box[2]].copy()
    region = np.ones(img.shape[:2], np.float32)
    corr, cinfo = colour(img, region, 0)
    im = Image.fromarray(corr)
    im.thumbnail((900, 900), Image.LANCZOS)
    name = f'{pid}-{view}'
    im.save(os.path.join(outdir, f'{name}.webp'), 'WEBP', quality=80, method=6)
    raw = Image.fromarray(img); raw.thumbnail((900, 900), Image.LANCZOS)
    log.append(dict(name=name, id=pid, view=view, source=os.path.relpath(path, ROOT), size=list(im.size), colour=cinfo))
    return img, corr


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache', required=True)
    ap.add_argument('--sheets', help='write comparison sheets here')
    a = ap.parse_args()
    os.makedirs(a.cache, exist_ok=True)
    log = []
    sheets = []
    for spec in SPECS:
        comp, rgba = process(spec, a.cache, HERE, log)
        sheets.append((spec, comp, rgba))
    det = [detail(e, HERE, log) for e in DETAILS]
    with open(os.path.join(HERE, 'fotos.json'), 'w') as fh:
        json.dump(dict(canvas=[CW, CH], tub_w=TUB_W, tub_h=TUB_H, base_y=BASE_Y, card_scale=CARD, items=log), fh, indent=1, ensure_ascii=False)
    if a.sheets:
        os.makedirs(a.sheets, exist_ok=True)
        for spec, comp, rgba in sheets:
            write_sheet(spec, comp, rgba, a.sheets)
        for e, (raw, corr) in zip(DETAILS, det):
            h = 600
            r = Image.fromarray(raw); r = r.resize((int(r.width * h / r.height), h))
            c = Image.fromarray(corr); c = c.resize((int(c.width * h / c.height), h))
            s = Image.new('RGB', (r.width + c.width + 30, h + 40), (30, 30, 28)); s.paste(r, (10, 30)); s.paste(c, (r.width + 20, 30))
            s.save(os.path.join(a.sheets, f'{e[0]}-{e[1]}-compare.png'))
    for it in log:
        print(it['name'], {k: it[k] for k in ('fit', 'out_tub_px', 'vertical_fix', 'tilt_corrected_deg', 'source_tub_px', 'scale', 'missing_pct', 'mirrored_rows', 'held_rows') if k in it}, it['colour'].get('yellow_in'), '->', it['colour'].get('yellow_out'), it['colour'].get('yellow_out_bright'))


def write_sheet(spec, comp, rgba, outdir):
    """source crop with outline | cut-out on mid grey | cut-out on the card colour; all at the same tub height."""
    from PIL import ImageDraw
    src, sil, miss = comp['src'], comp['sil'], comp['miss']
    H = 700
    ys, xs = np.nonzero(sil > 0.5)
    pad = 20
    y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad, sil.shape[0]); x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad, sil.shape[1])
    a = src[y0:y1, x0:x1].copy()
    edge = cv2.Canny((sil[y0:y1, x0:x1] > 0.5).astype(np.uint8) * 255, 50, 150) > 0
    edge = cv2.dilate(edge.astype(np.uint8), np.ones((2, 2), np.uint8)).astype(bool)
    a[edge] = (255, 0, 200)
    me = cv2.Canny(miss[y0:y1, x0:x1].astype(np.uint8) * 255, 50, 150) > 0
    a[me] = (0, 220, 255)
    A = Image.fromarray(a); A = A.resize((int(A.width * H / A.height), H), Image.LANCZOS)
    t = Image.fromarray(rgba, 'RGBA'); bb = t.getbbox(); t = t.crop(bb); t = t.resize((int(t.width * H / t.height), H), Image.LANCZOS)
    B1 = Image.new('RGB', t.size, (128, 128, 124)); B1.paste(t, (0, 0), t)
    B2 = Image.new('RGB', t.size, (240, 239, 232)); B2.paste(t, (0, 0), t)
    W = A.width + B1.width + B2.width + 40
    s = Image.new('RGB', (W, H + 44), (24, 24, 22))
    s.paste(A, (10, 34)); s.paste(B1, (A.width + 20, 34)); s.paste(B2, (A.width + B1.width + 30, 34))
    d = ImageDraw.Draw(s)
    d.text((10, 8), f"{spec['id']} · {spec['view']} — fuente ({spec['src']}) con contorno (magenta) y zona sin foto (cian)", fill=(230, 230, 220))
    d.text((A.width + 20, 20), 'recorte procesado (gris)', fill=(230, 230, 220))
    d.text((A.width + B1.width + 30, 20), 'sobre #f0efe8', fill=(230, 230, 220))
    s.save(os.path.join(outdir, f"{spec['id']}-{spec['view']}-compare.png"))


if __name__ == '__main__':
    main()
