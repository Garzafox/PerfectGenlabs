"""Unwrap a tub photo onto (arc length, label height) using a fitted Cam (camfit.py).
Output: RGB strip covering theta in [-pi, pi) (camera-facing = centre), rows v in [-pad, 1+pad] of the label,
plus a weight map (cos of viewing angle, 0 where the surface faces away)."""
import numpy as np, json, sys
from PIL import Image
from scipy.ndimage import map_coordinates
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from camfit import Cam, R_CM

def unwrap(img, p, res=40.0, pad=.06, Y0=None, Y1=None, r=R_CM):
    """img: HxWx3 float array. p: [Cy, Cz, yaw, pitch, roll, h]. res: px per cm of arc. Y0/Y1: label bottom/top (cm)."""
    H, W = img.shape[:2]
    cam = Cam(p, W, H)
    if Y0 is None: Y0 = 0.0
    if Y1 is None: Y1 = p[5]
    L = Y1 - Y0
    circ = 2 * np.pi * r
    nx = int(round(circ * res)); ny = int(round(L * (1 + 2 * pad) * res))
    th = (np.arange(nx) + .5) / nx * 2 * np.pi - np.pi
    v = 1 + pad - (np.arange(ny) + .5) / ny * (1 + 2 * pad)          # top row = v high
    T, V = np.meshgrid(th, v)
    P = np.stack([r * np.sin(T), Y0 + V * L, r * np.cos(T)], -1)
    xy, z = cam.project(P)
    C = np.array([0, cam.Cy, cam.Cz])
    view = C - P; view /= np.linalg.norm(view, axis=-1, keepdims=True)
    cosv = np.sin(T) * view[..., 0] + np.cos(T) * view[..., 2]
    out = np.zeros((ny, nx, 3), np.float32)
    for c in range(3):
        out[..., c] = map_coordinates(img[..., c], [xy[..., 1], xy[..., 0]], order=1, mode='constant', cval=0)
    inside = (xy[..., 0] >= 0) & (xy[..., 0] < W - 1) & (xy[..., 1] >= 0) & (xy[..., 1] < H - 1)
    w = np.where((cosv > .12) & inside, cosv, 0).astype(np.float32)
    return out, w

if __name__ == '__main__':
    src, pj, out = sys.argv[1:4]
    q = json.loads(pj)
    p = [q['Cy'], q['Cz'], q['yaw'], q['pitch'], q['roll'], q['h']]
    img = np.asarray(Image.open(src).convert('RGB'), np.float32)
    o, w = unwrap(img, p, res=float(q.get('res', 40)), Y0=q.get('Y0'), Y1=q.get('Y1'))
    Image.fromarray(np.clip(o * (w[..., None] > 0), 0, 255).astype(np.uint8)).save(out)
