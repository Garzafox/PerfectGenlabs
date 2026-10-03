"""Trace the leopard layer (black ink, blue-grey rims, spots seen through the back panels) from the unwrapped photo strip.
   python trazar.py <id> [--debug]      -> herramientas/trazos/<id>.json  {ink: d, rim: d, under: d}
Needs: numpy, scipy, pillow, potracer (venv-c). Input: ../referencias/<id>-tira.jpg (4096 x 1115, label coordinates).
The vector elements drawn on top (lettering, logo, badges, panel text) come from etiquetas.py; here every non-yellow,
non-rim pixel outside the panels is ink, so slabs/ribbons/plates are traced with their real ragged outlines."""
import sys, os, json, numpy as np
from PIL import Image
from scipy import ndimage as ndi
import potrace
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from diseno import W, H, PANELS

# Regions where the photo does not show this label (another tub in front, blurred photo seams at ~70 deg from two
# photos): refilled with synthetic spots copied from this label's own clean areas (see synth_fill). (x0, y0, x1, y1)
OCCLUDED = {
    'creatina': [],
    'colageno': [],
    'colageno-berry': [],
    'electrolitos': [(1250, 230, 1440, H)],
}


def classes(a):
    """yellow / white / rim / relative luminance. Yellow is decided on chroma along the yellow-blue axis,
    f = (r + g) / 2 - b, relative to the local yellow level (92nd percentile in a ~120 px window, floored at 55 % of
    the global level so that big black slabs stay black). This holds up in the dim, shrink-wrapped Colageno photos."""
    a = a.astype(np.float32) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    lum = .3 * r + .59 * g + .11 * b
    f = (r + g) / 2 - b
    up = lambda m: np.kron(m, np.ones((4, 4)))[:f.shape[0], :f.shape[1]]
    lv0 = ndi.percentile_filter(f[::4, ::4], 92, size=31)
    lv = np.maximum(up(ndi.gaussian_filter(lv0, 6)), .55 * np.percentile(f, 90))
    yel = f / lv > .45
    ly = ndi.percentile_filter(np.where(yel, lum, 0)[::4, ::4], 90, size=31)
    ly = np.maximum(up(ndi.gaussian_filter(ly, 6)), .1)
    rel = lum / ly
    bl = (b - (r + g) / 2) / np.maximum(lum, .05)
    white = ~yel & (rel > .85)
    rim = ~yel & ~white & (rel > .52) & (bl > -.45)          # rims: low chroma, mid grey (ink is darker)
    return yel, white, rim, rel


def panel_mask(pid, grow=0):
    m = np.zeros((H, W), bool)
    yy, xx = np.mgrid[0:H, 0:W]
    for x0, y0, x1, y1, r in PANELS[pid].values():
        x0 -= grow; y0 -= grow; x1 += grow; y1 += grow
        inside = (xx >= x0) & (xx <= x1) & (yy >= y0) & (yy <= y1)
        for cx, cy in ((x0 + r, y0 + r), (x1 - r, y0 + r), (x0 + r, y1 - r), (x1 - r, y1 - r)):
            corner = (np.abs(xx - cx) <= r) & (np.abs(yy - cy) <= r) & (((xx < x0 + r) | (xx > x1 - r)) & ((yy < y0 + r) | (yy > y1 - r)))
            inside &= ~(corner & ((xx - cx) ** 2 + (yy - cy) ** 2 > r * r))
        m |= inside
    return m


def otsu(v):
    h, e = np.histogram(v, 64, (0, 1))
    c = (e[:-1] + e[1:]) / 2
    best, t = -1, .5
    for i in range(1, 63):
        w0, w1 = h[:i].sum(), h[i:].sum()
        if w0 == 0 or w1 == 0: continue
        m0 = (h[:i] * c[:i]).sum() / w0; m1 = (h[i:] * c[i:]).sum() / w1
        s = w0 * w1 * (m0 - m1) ** 2
        if s > best: best, t = s, c[i]
    return t


RIM_OFF = (7, -6)        # rim = the spot's own shape shifted up-right (measured mean offset on the clearest photo, IMG_2686)


def blob(rng, d):
    """one leopard spot of equivalent diameter d px: a rounded, irregular 'potato' (low-order Fourier radius),
    stretched 1-2.2x and rotated; small spots are rounder. Returns (mask, rim) with the rim offset copy."""
    k = np.arange(2, 7)
    amp = rng.uniform(0, 1, 5) * np.array([.30, .20, .12, .07, .05])
    ph = rng.uniform(0, 2 * np.pi, 5)
    asp = 1 + rng.uniform(0, 1.4 if d > 40 else .6)
    rot = rng.uniform(0, np.pi)
    R = d / 2
    S = int(R * asp * 1.6 + 16)
    yy, xx = np.mgrid[-S:S + 1, -S:S + 1].astype(np.float32)
    c, s_ = np.cos(rot), np.sin(rot)
    u = (xx * c + yy * s_) / np.sqrt(asp); v = (-xx * s_ + yy * c) * np.sqrt(asp)
    th = np.arctan2(v, u); rr = np.hypot(u, v)
    rad = R * (1 + sum(a_ * np.cos(kk * th + p_) for a_, kk, p_ in zip(amp, k, ph)))
    m = rr <= rad
    m = ndi.binary_opening(m, np.ones((3, 3))) if d > 20 else m
    dx, dy = RIM_OFF
    r = np.zeros_like(m)
    r[max(dy, 0):m.shape[0] + min(dy, 0), max(dx, 0):m.shape[1] + min(dx, 0)] = m[max(-dy, 0):m.shape[0] - max(dy, 0), max(-dx, 0):m.shape[1] - max(dx, 0)]
    r &= ~m
    ys, xs = np.where(m | r)
    sl = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
    return m[sl], r[sl]


def synth_fill(ink, rim, boxes, free, seed, target=.40, gap=11, rim_p=.5):
    """Fill each box with generated spots (blob()), largest first, >= gap px of yellow apart, until the box reaches
    the print's spot coverage (~40 %, measured on the clean front zones). Traced spots that straddle the box edge
    are kept whole when most of them lies outside, dropped otherwise; big connected ink (slab bleed) is clipped."""
    rng = np.random.default_rng(seed)
    for x0, y0, x1, y1 in boxes:
        box = np.zeros((H, W), bool); box[y0:y1, x0:x1] = True
        for m_ in (ink, rim):
            l2, n2 = ndi.label(m_)
            if n2:
                fin = ndi.mean(box, l2, range(1, n2 + 1)); ar = ndi.sum(m_, l2, range(1, n2 + 1))
                drop = np.isin(l2, np.where((fin > .5) | (ar > 25000))[0] + 1) & box
                drop |= np.isin(l2, np.where((fin > .5) & (ar <= 25000))[0] + 1)
                m_[drop] = False
        bh, bw = y1 - y0, x1 - x0
        P = 60
        ex = np.zeros((bh + 2 * P, bw + 2 * P), bool)
        ys0, xs0 = max(y0 - P, 0), max(x0 - P, 0)
        sub = ink[ys0:min(y1 + P, H), xs0:min(x1 + P, W)] | rim[ys0:min(y1 + P, H), xs0:min(x1 + P, W)]
        ex[ys0 - (y0 - P):ys0 - (y0 - P) + sub.shape[0], xs0 - (x0 - P):xs0 - (x0 - P) + sub.shape[1]] = sub
        blocked = ndi.binary_dilation(ex, iterations=gap)[P:P + bh, P:P + bw]
        area = ink[y0:y1, x0:x1].sum(); need = target * bh * bw
        a_big = a_mid = 0
        for d in np.sort(rng.uniform(0, 1, 9000))[::-1]:
            if area >= need: break
            dd = 12 + 150 * d ** 2.0                                  # eq. diameter 12..162 px, placed largest first
            # coverage budget per size class, from the traced fronts (eq.-diameter percentiles ~ 15 / 55 / 140 px)
            if dd > 95 and a_big > .16 * bh * bw: continue
            if 45 < dd <= 95 and a_mid > .17 * bh * bw: continue
            gap = 11 if dd > 40 else 8
            m, r = blob(rng, dd)
            if rng.random() > rim_p: r = np.zeros_like(r)
            h, w = m.shape
            for _ in range(30):
                py = int(rng.integers(-h // 3, max(bh - 2 * h // 3, -h // 3 + 1))); px = int(rng.integers(-w // 3, max(bw - 2 * w // 3, -w // 3 + 1)))
                ys = slice(max(py, 0), min(py + h, bh)); xs = slice(max(px, 0), min(px + w, bw))
                if ys.stop <= ys.start or xs.stop <= xs.start: continue
                ms = m[ys.start - py:ys.stop - py, xs.start - px:xs.stop - px]
                rs = r[ys.start - py:ys.stop - py, xs.start - px:xs.stop - px]
                if (blocked[ys, xs] & (ms | rs)).any(): continue
                g = ndi.binary_dilation(np.pad(ms | rs, gap), iterations=gap)
                gy0, gx0 = ys.start - gap, xs.start - gap
                cy0, cx0 = max(gy0, 0), max(gx0, 0)
                cy1, cx1 = min(gy0 + g.shape[0], bh), min(gx0 + g.shape[1], bw)
                blocked[cy0:cy1, cx0:cx1] |= g[cy0 - gy0:cy1 - gy0, cx0 - gx0:cx1 - gx0]
                area += ms.sum()
                if dd > 95: a_big += ms.sum()
                elif dd > 45: a_mid += ms.sum()
                ink[y0 + ys.start:y0 + ys.stop, x0 + xs.start:x0 + xs.stop] |= ms
                rim[y0 + ys.start:y0 + ys.stop, x0 + xs.start:x0 + xs.stop] |= rs
                break
    return ink, rim


def forced_ink(pid):
    """the black plates under every fitted text element and under the wordmark (always printed on black)"""
    from ajustar import renderer
    f = np.zeros((H, W), bool)
    from diseno import MANUAL
    aj = dict(json.load(open(os.path.join(HERE, 'ajuste.json'))).get(pid, {}))
    aj.update(MANUAL.get(pid, {}))
    badge = np.zeros((H, W), bool)
    for k, e in aj.items():
        if e['cls'] == 'red' and pid == 'electrolitos': continue
        m, ox, oy = renderer(e['font'], e['text'])(e['size'], e['sx'])
        x0, y0 = int(round(e['x'] - ox)), int(round(e['y'] - oy))
        mm = np.zeros((H, W), bool)
        ys = slice(max(y0, 0), min(y0 + m.shape[0], H)); xs = slice(max(x0, 0), min(x0 + m.shape[1], W))
        mm[ys, xs] = m[ys.start - y0:ys.stop - y0, xs.start - x0:xs.stop - x0] > .3
        if k.startswith('rib') or k == 'cont':                    # ribbon lines: one band per line, rounded ends
            g = ndi.binary_dilation(mm, iterations=12)
            f |= ndi.binary_closing(np.pad(g, 30), np.ones((9, 41)))[30:-30, 30:-30]
            continue
        if k.startswith('badge'):                                  # the 'N PORCIONES' badge sits on one ragged plate
            badge |= ndi.binary_dilation(mm, iterations=16)
            continue
        if k == 'name':                                           # one continuous slab behind the name
            g = ndi.binary_dilation(mm, iterations=26)
            f |= ndi.binary_closing(np.pad(g, 40), np.ones((41, 41)))[40:-40, 40:-40]
        else:
            f |= ndi.binary_dilation(mm, iterations=9)
    if badge.any():
        f |= ndi.binary_closing(np.pad(badge, 60), np.ones((61, 61)))[60:-60, 60:-60]
    lg = json.load(open(os.path.join(HERE, 'ajuste_logo.json')))[pid]
    P = np.load(os.path.join(HERE, 'trazos', 'logo-masks.npz'))['plate']
    w, h = int(lg['size'] * lg['sx']), int(lg['h'])
    p = np.asarray(Image.fromarray((P * 255).astype(np.uint8)).resize((w, h), Image.BILINEAR)) > 127
    x0, y0 = int(round(lg['x'])), int(round(lg['y']))
    f[y0:y0 + h, x0:x0 + w] |= p[:min(h, H - y0), :min(w, W - x0)]
    return f


def to_path(mask, turd=30, alpha=1.0, tol=.4):
    bm = potrace.Bitmap(~mask)
    pl = bm.trace(turdsize=turd, alphamax=alpha, opticurve=True, opttolerance=tol)
    out = []
    for c in pl.curves:
        p = c.start_point
        d = [f'M{p.x:.1f} {p.y:.1f}']
        for s in c.segments:
            if s.is_corner:
                d.append(f'L{s.c.x:.1f} {s.c.y:.1f}L{s.end_point.x:.1f} {s.end_point.y:.1f}')
            else:
                d.append(f'C{s.c1.x:.1f} {s.c1.y:.1f} {s.c2.x:.1f} {s.c2.y:.1f} {s.end_point.x:.1f} {s.end_point.y:.1f}')
        out.append(''.join(d) + 'Z')
    return ''.join(out)


def trace(pid, debug=False):
    a = np.asarray(Image.open(os.path.join(HERE, '..', 'referencias', f'{pid}-tira.jpg')).convert('RGB'))
    a = ndi.median_filter(a, size=(3, 3, 1))
    yel, white, rim, rel = classes(a)
    pan = panel_mask(pid)
    rim = rim & ndi.binary_dilation(yel, iterations=10)       # a rim always borders yellow; bluish glare on the slab is ink
    ink = ~yel & ~rim
    # spots under the translucent panels: two populations of relative luminance (panel over yellow / over black)
    under = np.zeros_like(ink)
    lab = ndi.label(pan)[0]
    for i in range(1, lab.max() + 1):
        reg = lab == i
        v = rel[reg & (rel < .75)]
        t = otsu(np.clip(v, 0, 1)) if len(v) > 500 else .35
        dark = reg & (rel < t)
        txt = reg & (rel >= .75)                                 # white text: decide from the neighbourhood
        d = ndi.uniform_filter(dark.astype(np.float32), 15)
        under |= (dark | (txt & (d > .5))) & reg
    under = ndi.binary_opening(ndi.binary_closing(under, np.ones((7, 7))), np.ones((5, 5)))
    ink &= ~pan
    # edge rows of the strip carry lid/body bleed: replicate the rows just inside the label
    for m in (ink, rim, under):
        m[:5] = m[5]; m[-5:] = m[-6]
    ink = ndi.binary_opening(ndi.binary_closing(ink, np.ones((5, 5))), np.ones((3, 3)))
    ink = ndi.binary_fill_holes(ink) | ink if False else ink
    # fill small holes (text counters, specular glints); larger enclosed yellow stays (it is real)
    holes = ndi.binary_fill_holes(ink) & ~ink
    hl, n = ndi.label(holes)
    sizes = ndi.sum(holes, hl, range(1, n + 1))
    nonyel = ndi.mean(~yel, hl, range(1, n + 1))
    inpan = ndi.maximum(pan, hl, range(1, n + 1))
    for i, (s, ny, ip) in enumerate(zip(sizes, nonyel, inpan), 1):
        if not ip and (s < 400 or (ny > .55 and s < 80000)):
            ink[hl == i] = True
    rim = ndi.binary_opening(rim & ~ink, np.ones((3, 3)))
    near = ndi.binary_dilation(ink, iterations=10)
    rim &= near & ~pan & ndi.binary_dilation(yel, iterations=10)
    rim = ndi.binary_closing(rim, np.ones((3, 3)))
    # rims are drawn under the ink: extend them into the spot so the outline has no seam
    rim_full = rim | (ndi.binary_dilation(rim, iterations=6) & ink)
    fi = forced_ink(pid)
    # Traced from the photo: only the front zone (columns the front photo saw at cos >= .7, inside x 1250..2850).
    # Everything else (grazing-angle columns, photo seams, the gaps between the back panels) gets generated spots
    # calibrated on the traced front (synth_fill / blob), because the side and back photos are too oblique or dim
    # to trace spot shapes reliably.
    v = np.load(os.path.join(HERE, 'trazos', f'{pid}-vista.npy'))
    trust = (v >= .45) & (np.arange(W) >= 1290) & (np.arange(W) <= 2760)
    boxes_bad = []
    lab_v, nv = ndi.label(~trust)
    for i in range(1, nv + 1):
        xs = np.where(lab_v == i)[0]
        boxes_bad.append((int(xs.min()), 0, int(xs.max()) + 1, H))
    boxes_bad += OCCLUDED.get(pid, [])
    ink, rim_full = synth_fill(ink, rim_full, boxes_bad, None, 7)
    rim_full &= ~ndi.binary_dilation(fi, iterations=25)         # rims belong to spots, not to the slab/plates
    # spots under the translucent panels: the photo shows them only faintly (and not at all in the dim photos), so
    # they are filled with this label's own spots at the label's coverage
    free2 = ~ndi.binary_dilation(pan, iterations=12) & ~ndi.binary_dilation(fi, iterations=40)
    free2[:, :60] = False; free2[:, -60:] = False
    for x0, y0, x1, y1 in OCCLUDED.get(pid, []): free2[:, max(0, x0 - 60):x1 + 60] = False
    boxes = []
    lab_p = ndi.label(pan)[0]
    for sl in ndi.find_objects(lab_p):
        boxes.append((sl[1].start, sl[0].start, sl[1].stop, sl[0].stop))
    tmp, _ = synth_fill(ink & ~pan, np.zeros_like(ink), boxes, None, 11, target=.40, rim_p=0)
    under = tmp & pan
    ink |= fi; rim_full &= ~fi
    # rims are thin crescents: drop grey blobs wider than ~16 px (glare on the shrink wrap read as 'rim')
    wide = ndi.binary_opening(rim_full & ~ink, np.ones((12, 12)))
    if wide.any():
        l3, n3 = ndi.label(rim_full & ~ink)
        rim_full &= ~np.isin(l3, np.unique(l3[wide]))
    # clean edges: the photo trace is soft and noisy; the print has smooth, rounded spot outlines
    ink = ndi.gaussian_filter(ink.astype(np.float32), 2.2) > .5
    rim_full = (ndi.gaussian_filter(rim_full.astype(np.float32), 1.6) > .5) & ~ink | (rim_full & ~ink)
    # drop specks
    for m in (ink, rim_full, under):
        l, n = ndi.label(m)
        s = ndi.sum(m, l, range(1, n + 1))
        m[np.isin(l, np.where(s < 60)[0] + 1)] = False
    out = {'ink': to_path(ink), 'rim': to_path(rim_full, turd=40), 'under': to_path(under & pan, turd=60)}
    os.makedirs(os.path.join(HERE, 'trazos'), exist_ok=True)
    json.dump(out, open(os.path.join(HERE, 'trazos', f'{pid}.json'), 'w'))
    if debug:
        dbg = np.zeros((H, W, 3), np.uint8); dbg[:] = (252, 239, 0)
        dbg[rim_full] = (140, 157, 175); dbg[ink] = (22, 22, 22)
        dbg[pan] = (dbg[pan] * .3 + np.array([112, 114, 116]) * .7).astype(np.uint8)
        dbg[under & pan] = (60, 60, 62)
        Image.fromarray(dbg).save(os.path.join(HERE, 'trazos', f'{pid}-debug.png'))
    return {k: len(v) for k, v in out.items()}


if __name__ == '__main__':
    ids = [a for a in sys.argv[1:] if not a.startswith('--')] or ['creatina', 'electrolitos', 'colageno', 'colageno-berry']
    for pid in ids:
        print(pid, trace(pid, '--debug' in sys.argv))
