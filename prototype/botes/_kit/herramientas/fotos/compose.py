"""Stitch the three unwrapped photos of a product into one 360-degree strip in label coordinates.
u = 0.5 is the front centre; theta = 360 (u - 0.5). Output W x H with H = label height (rows = label top..bottom)."""
import sys, json, os, numpy as np
from PIL import Image
from scipy.ndimage import zoom
sys.path.insert(0, __file__.rsplit('/', 1)[0])
import camfit
from unwrap import unwrap
W = 4096; H = int(round(W * 7.75 / (2 * np.pi * 4.5)))
cams = json.load(open('cams.json'))
PRODUCTS = {
  'creatina':       dict(F='2674', T='2676', I='2675'),
  'colageno':       dict(F='2677', T='2678', I='2679'),
  'colageno-berry': dict(F='2680', T='2681', I='2682'),
  'electrolitos':   dict(F='2686', T='2684', I='2685'),
}
ANG = dict(F=0.0, T=-115.0, I=140.0)
# hard partition (degrees, label frame): which photo owns which arc
PART = [('F', -62, 72), ('I', 72, 190), ('T', 190, 298)]

def label_rows(k, res):
    """label top/bottom rows in the unwrap (pad .15), from the yellow mask"""
    q = cams[k]; p = [q['Cy'], q['Cz'], q['yaw'], q['pitch'], q['roll'], q['h']]
    img = np.asarray(Image.open(f'up_{k}.jpg').convert('RGB'), np.float32)
    o, w = unwrap(img, p, res=res, pad=.15)
    os.environ['SAT'] = str(q['sat'])
    y = camfit.yellow_mask(o.astype(np.uint8))
    cols = np.where(w[w.shape[0] // 2] > .45)[0]
    frac = np.convolve(y[:, cols].mean(1), np.ones(5) / 5, mode='same')
    rr = np.where(frac > .15)[0]
    t, bb = rr.min(), rr.max()
    return o, w, t, bb


def placed(k, ang, res=W / (2 * np.pi * 4.5)):
    o, w, t, b = label_rows(k, res)
    t0 = int(np.floor(t)); b0 = int(np.ceil(b))
    f = H / (b0 + 1 - t0)
    o = zoom(o[t0:b0 + 1], (f, 1, 1), order=1)[:H]; w = zoom(w[t0:b0 + 1], (f, 1), order=1)[:H]
    n = o.shape[1]; s = int(round(ang / 360 * n))
    # unwrap is centred on theta=0 at column n/2 already; roll to the label angle
    o = np.roll(o, s, 1); w = np.roll(w, s, 1)
    if o.shape[1] != W:
        o = zoom(o, (1, W / o.shape[1], 1), order=1); w = zoom(w, (1, W / w.shape[1]), order=1)
    return o, w

def compose(prod, ang=None):
    ang = dict(ANG, **(ang or {}))
    ks = PRODUCTS[prod]
    parts = {r: placed(ks[r], ang[r]) for r in 'FTI'}
    th = (np.arange(W) + .5) / W * 360 - 180
    hard = np.zeros((H, W, 3), np.float32); owner = np.zeros(W, 'U1')
    for r, a0, a1 in PART:
        aa = ((th - a0) % 360) < ((a1 - a0) % 360)
        hard[:, aa] = parts[r][0][:, aa]; owner[aa] = r
    acc = np.zeros((H, W, 3)); ws = np.zeros((H, W))
    for r in 'FTI':
        o, w = parts[r]; ww = np.where(w > .15, w ** 3, 0); acc += o * ww[..., None]; ws += ww
    blend = acc / np.maximum(ws, 1e-6)[..., None]
    return hard, blend, parts, owner

if __name__ == '__main__':
    prod = sys.argv[1]; extra = json.loads(sys.argv[2]) if len(sys.argv) > 2 else {}
    hard, blend, parts, owner = compose(prod, extra)
    Image.fromarray(np.clip(hard, 0, 255).astype(np.uint8)).save(f'comp_{prod}.png')
    Image.fromarray(np.clip(blend, 0, 255).astype(np.uint8)).save(f'blend_{prod}.png')
    np.save(f'parts_{prod}.npy', {r: (p[0].astype(np.uint8), p[1].astype(np.float16)) for r, p in parts.items()}, allow_pickle=True)
    print(prod, hard.shape)
