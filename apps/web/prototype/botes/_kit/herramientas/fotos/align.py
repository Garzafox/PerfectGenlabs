import sys, json, os, numpy as np
from PIL import Image
from scipy.ndimage import zoom, median_filter
sys.path.insert(0, __file__.rsplit('/', 1)[0])
import camfit
cams = json.load(open('cams.json'))
RES = 40; HN = int(round(7.75 * RES))

def norm(k):
    """unwrapped strip -> (rgb, weight, yellow) cropped to the label rows and resampled to HN rows"""
    a = np.asarray(Image.open(f'uw_{k}.png'), np.float32); w = np.load(f'uw_{k}_w.npy')
    os.environ['SAT'] = str(cams[k]['sat'])
    y = camfit.yellow_mask(a.astype(np.uint8))
    cols = np.where(w[w.shape[0] // 2] > .35)[0]
    tops, bots = [], []
    for x in cols:
        ys = np.where(y[:, x])[0]
        if len(ys) > 5: tops.append(ys.min()); bots.append(ys.max())
    t = np.percentile(tops, 15); b = np.percentile(bots, 85)
    t0, b0 = int(np.floor(t)), int(np.ceil(b))
    sl = slice(t0, b0 + 1)
    f = HN / (b0 + 1 - t0)
    A = zoom(a[sl], (f, 1, 1), order=1); W = zoom(w[sl], (f, 1), order=1); Y = zoom(y[sl].astype(np.float32), (f, 1), order=1)
    return A[:HN], W[:HN], Y[:HN], (t, b)

def score(Ya, Wa, Yb, Wb, s):
    Yb2 = np.roll(Yb, s, 1); Wb2 = np.roll(Wb, s, 1)
    m = (Wa > .3) & (Wb2 > .3)
    if m.sum() < HN * 25: return -1, m.sum()
    a = Ya[m] - Ya[m].mean(); b = Yb2[m] - Yb2[m].mean()
    return float((a * b).sum() / np.sqrt((a * a).sum() * (b * b).sum() + 1e-9)), int(m.sum())

if __name__ == '__main__':
    a, b = sys.argv[1], sys.argv[2]
    A, Wa, Ya, ea = norm(a); B, Wb, Yb, eb = norm(b)
    print('edges', a, ea, b, eb)
    n = A.shape[1]
    sc = [(score(Ya, Wa, Yb, Wb, s), s) for s in range(n)]
    sc.sort(key=lambda t: -t[0][0])
    for (c, m), s in sc[:6]: print(f'shift {s:5d} ({s / n * 360:7.1f} deg) corr {c:.3f} overlap {m}')
