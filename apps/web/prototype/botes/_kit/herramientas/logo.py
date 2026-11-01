"""Vectorise the PERFECT GENLABS cheetah wordmark from the web asset (assets/logo-ft.png, white on transparent):
upsample the alpha 8x (bicubic), threshold, potrace. The label version is the same drawing in #FCEF00 on a black
plate; the plate is the wordmark dilated + closed (it follows the outline, as printed).
   python logo.py   -> herramientas/logo.json {w, h, letters: d, plate: d}  (units: logo px at 8x)"""
import os, json, numpy as np
from PIL import Image
from scipy import ndimage as ndi
import potrace
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', '..', '..', 'assets', 'logo-ft.png')
K = 8

def path(mask, turd=10):
    pl = potrace.Bitmap(~mask).trace(turdsize=turd, alphamax=1.0, opticurve=True, opttolerance=.2)
    out = []
    for c in pl.curves:
        p = c.start_point; d = [f'M{p.x:.1f} {p.y:.1f}']
        for s in c.segments:
            if s.is_corner: d.append(f'L{s.c.x:.1f} {s.c.y:.1f}L{s.end_point.x:.1f} {s.end_point.y:.1f}')
            else: d.append(f'C{s.c1.x:.1f} {s.c1.y:.1f} {s.c2.x:.1f} {s.c2.y:.1f} {s.end_point.x:.1f} {s.end_point.y:.1f}')
        out.append(''.join(d) + 'Z')
    return ''.join(out)

def build():
    a = np.asarray(Image.open(SRC).convert('RGBA'))[..., 3].astype(np.float32)
    a = (255 * a / a.max()).astype(np.uint8)          # the asset is white at 30 % alpha
    pad = 24
    a = np.pad(a, pad)
    im = Image.fromarray(a).resize((a.shape[1] * K, a.shape[0] * K), Image.BICUBIC)
    m = ndi.gaussian_filter(np.asarray(im, np.float32), 2.0) > 110
    plate = ndi.binary_closing(ndi.binary_dilation(m, iterations=7 * K, structure=ndi.generate_binary_structure(2, 1)), iterations=6 * K)
    plate = ndi.binary_fill_holes(plate)
    plate = ndi.gaussian_filter(plate.astype(np.float32), 3 * K) > .5
    np.savez_compressed(os.path.join(HERE, 'trazos', 'logo-masks.npz'), letters=m, plate=plate)
    res = dict(w=m.shape[1], h=m.shape[0], letters=path(m), plate=path(plate, 100))
    json.dump(res, open(os.path.join(HERE, 'logo.json'), 'w'))
    Image.fromarray(np.where(plate, np.where(m, 230, 30), 255).astype(np.uint8)).resize((m.shape[1] // 4, m.shape[0] // 4)).save(os.path.join(HERE, 'trazos', 'logo-preview.png'))
    return res

if __name__ == '__main__':
    r = build(); print(r['w'], r['h'], len(r['letters']), len(r['plate']))
