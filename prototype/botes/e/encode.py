# Variant E · Horneado — turn the raw Cycles PNGs (bake.py) into the web assets in botes/e/.
#   python encode.py <raw dir> [turntable|hero|card|lineup|all]
# Needs pillow (with AVIF + WebP), numpy, scipy.
#  - cleans the shadow-catcher alpha (Cycles leaves a few isolated dark specks on the far ground): outside the tub
#    the alpha is median-filtered and slightly blurred; the shadow colour is pure black
#  - writes AVIF (primary) and WebP (fallback) for every image, and a manifest.json with byte sizes
import sys, os, json, glob
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = sys.argv[1]
WHAT = sys.argv[2] if len(sys.argv) > 2 else 'all'
IDS = ['creatina', 'electrolitos', 'colageno', 'colageno-berry']
MAN_PATH = os.path.join(HERE, 'manifest.json')
man = json.load(open(MAN_PATH)) if os.path.exists(MAN_PATH) else {}


def clean(im):
    a = np.asarray(im.convert('RGBA')).astype(np.float32)
    al = a[..., 3] / 255
    tub = ndi.binary_dilation(ndi.binary_fill_holes(al > 0.985), iterations=3)
    # keep only the biggest solid blobs (tubs); everything else is ground shadow
    lab, n = ndi.label(tub)
    if n:
        sizes = ndi.sum(tub, lab, range(1, n + 1))
        keep = np.isin(lab, 1 + np.where(sizes > 0.02 * sizes.max())[0])
        tub = keep
    sh = ndi.gaussian_filter(ndi.median_filter(al, size=7), 1.6)
    # the key light throws the shadow past the frame edge: fade the shadow out towards every border so no
    # rectangle shows when the transparent image sits on a page background or inside a card
    h, w = al.shape; m = 0.16 * min(w, h)
    yy, xx = np.mgrid[0:h, 0:w]
    e = np.clip(np.minimum.reduce([xx, w - 1 - xx, yy, h - 1 - yy]) / m, 0, 1)
    sh = sh * (e * e * (3 - 2 * e))
    out = a.copy()
    m = ~tub
    out[..., 3][m] = np.clip(sh[m], 0, 1) * 255
    out[..., :3][m] = 0
    return Image.fromarray(out.round().astype(np.uint8), 'RGBA')


def save(im, rel, q_avif=58, q_webp=80):
    """rel without extension, relative to botes/e/"""
    base = os.path.join(HERE, rel)
    os.makedirs(os.path.dirname(base), exist_ok=True)
    im.save(base + '.avif', quality=q_avif, speed=6)
    im.save(base + '.webp', quality=q_webp, method=6, alpha_quality=85)
    sz = {'avif': os.path.getsize(base + '.avif'), 'webp': os.path.getsize(base + '.webp')}
    man[rel] = {'w': im.width, 'h': im.height, **sz}
    return sz


def half(im, f=0.5):
    return im.resize((round(im.width * f), round(im.height * f)), Image.LANCZOS)


if WHAT in ('turntable', 'all'):
    for pid in IDS:
        files = sorted(glob.glob(os.path.join(RAW, 'tt', pid, '*.png')))
        if not files: continue
        tot = {'avif': 0, 'webp': 0}; tots = {'avif': 0, 'webp': 0}
        for f in files:
            k = os.path.splitext(os.path.basename(f))[0]
            im = clean(Image.open(f))
            s = save(im, f'tt/{pid}/{k}')                 # 720 x 900
            t = save(half(im, 0.6), f'tt/{pid}/s{k}')     # 432 x 540 (phones / small hero)
            for x in tot: tot[x] += s[x]; tots[x] += t[x]
        man[f'tt/{pid}'] = {'frames': len(files), **tot}
        man[f'tt/{pid}/s'] = {'frames': len(files), **tots}
        print(pid, 'L', tot, 'S', tots)

if WHAT in ('hero', 'all'):
    for f in sorted(glob.glob(os.path.join(RAW, 'hero', '*.png'))):
        n = os.path.splitext(os.path.basename(f))[0]
        im = clean(Image.open(f))
        print(n, save(im, f'hero/{n}', q_avif=62, q_webp=82))

if WHAT in ('card', 'all'):
    for f in sorted(glob.glob(os.path.join(RAW, 'card', '*.png'))):
        n = os.path.splitext(os.path.basename(f))[0]
        im = clean(Image.open(f))
        print(n, save(im, f'card/{n}'), save(half(im), f'card/{n}-300'))

if WHAT in ('lineup', 'all'):
    f = os.path.join(RAW, 'lineup', 'lineup.png')
    if os.path.exists(f):
        im = clean(Image.open(f))
        print('lineup', save(im, 'lineup/lineup', q_avif=60), save(half(im), 'lineup/lineup-1200'))

logs = {}
for f in glob.glob(os.path.join(RAW, 'log-*.json')):
    d = json.load(open(f)); logs[d['mode']] = {'renders': len(d['renders']), 'render_s': d['render_s'], 'wall_s': d['total_s']}
if logs: man['_bake'] = {**man.get('_bake', {}), **logs}
json.dump(man, open(MAN_PATH, 'w'), indent=1, sort_keys=True)
