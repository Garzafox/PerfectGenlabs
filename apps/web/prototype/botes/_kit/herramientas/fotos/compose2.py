"""Reference strips in LABEL coordinates (W x H = 4096 x 1115; u = 0.5 is the front design centre).
Each product: front photo F (rolled so the ribbon/CONT NET centre lands on u = .5), nutrition photo T and instructions photo I
(rolled so their panel centres land on the template positions TABLA_U / INSTR_U; the photos do not overlap, see medidas.md).
Per column the photo with the most frontal view wins (max cos of viewing angle)."""
import sys, json, os, numpy as np
from PIL import Image
from scipy.ndimage import zoom, label as cclabel
sys.path.insert(0, __file__.rsplit('/', 1)[0])
import compose as C
W, H = 4096, 1144
TABLA_U, INSTR_U = 0.19, 0.88
FRONT_CX = {'creatina': 2128, 'colageno': 1990, 'colageno-berry': 2095, 'electrolitos': 2015}   # ribbon / CONT NET centre, F photo at 0 deg

def panel_center(o, w):
    """centre column of the low-yellow (panel) run nearest the photo centre"""
    q = C.cams  # noqa
    yel = ((o[..., 0] > 120) & (o[..., 2] < .6 * o[..., 1]) & (o[..., 1] > 100)).astype(float)
    f = yel[int(H * .12):int(H * .55)].mean(0)
    f = np.convolve(f, np.ones(31) / 31, 'same')
    low = (f < .12) & (w[H // 2] > .3)
    lab, n = cclabel(low)
    best = None
    for i in range(1, n + 1):
        xs = np.where(lab == i)[0]
        if len(xs) < 250: continue
        d = abs(xs.mean() - W / 2)
        if best is None or d < best[0]: best = (d, xs.min(), xs.max())
    return best

def refine_rows(o, w):
    """stretch rows so the label's yellow top/bottom edge (median over well-seen columns) hits row 0 / H-1"""
    yel = (o[..., 0] > 110) & (o[..., 2] < .55 * o[..., 1]) & (o[..., 1] > 95)
    cols = np.where(w[H // 2] > .55)[0]
    tops, bots = [], []
    for x in cols[::3]:
        ys = np.where(yel[:, x])[0]
        if len(ys) > 20: tops.append(ys.min()); bots.append(ys.max())
    t, b = np.percentile(tops, 20), np.percentile(bots, 80)
    src = t + (np.arange(H) / (H - 1)) * (b - t)
    from scipy.ndimage import map_coordinates
    yy = np.repeat(src[:, None], o.shape[1], 1); xx = np.repeat(np.arange(o.shape[1])[None], H, 0)
    o2 = np.stack([map_coordinates(o[..., c], [yy, xx], order=1, mode='nearest') for c in range(3)], -1)
    w2 = map_coordinates(w, [yy, xx], order=1, mode='nearest')
    return o2, w2, (float(t), float(b))

VIEW = {}

def build(prod):
    ks = C.PRODUCTS[prod]
    parts = {}
    fa = (2048 - FRONT_CX[prod]) * 360 / 4096
    o, w = C.placed(ks['F'], fa); parts['F'] = (o, w)
    info = {'F': fa}
    for r, u in (('T', TABLA_U), ('I', INSTR_U)):
        o, w = C.placed(ks[r], 0.0)
        o = zoom(o, (H / o.shape[0], 1, 1), order=1)[:H]; w = zoom(w, (H / w.shape[0], 1), order=1)[:H]
        b = panel_center(o, w)
        c = (b[1] + b[2]) / 2
        ang = (u * W - c) * 360 / W
        info[r] = ang; info[r + '_panel_px'] = (int(b[1]), int(b[2]))
        s = int(round(u * W - c)); parts[r] = (np.roll(o, s, 1), np.roll(w, s, 1))
    o, w = parts['F']; parts['F'] = (zoom(o, (H / o.shape[0], 1, 1), order=1)[:H], zoom(w, (H / w.shape[0], 1), order=1)[:H])
    for r in 'FTI':
        o, w, tb = refine_rows(*parts[r]); parts[r] = (o, w); info[r + '_rows'] = tb
    ws = np.stack([parts[r][1][H // 2] for r in 'FTI'])
    owner = np.argmax(ws, 0)
    VIEW[prod] = ws.max(0).astype(np.float32)
    out = np.zeros((H, W, 3), np.float32)
    for i, r in enumerate('FTI'):
        out[:, owner == i] = parts[r][0][:, owner == i]
    return out, owner, info

if __name__ == '__main__':
    res = {}
    for prod in sys.argv[1:] or list(C.PRODUCTS):
        out, owner, info = build(prod)
        Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(f'ref_{prod}.png')
        np.save(f'owner_{prod}.npy', owner)
        np.save(f'vista_{prod}.npy', VIEW[prod])
        res[prod] = info; print(prod, info)
    json.dump(res, open('ref_angles.json', 'w'), indent=1)
