"""Pinhole-camera fit of a cylindrical tub photo, from the yellow label's edges.
World: tub axis = +Y, radius R_CM; label bottom edge at Y=0, top at Y=h. theta=0 faces +Z.
Camera at C=(0,Cy,Cz), rotation Rz(roll)Rx(pitch)Ry(yaw); looks down -Z (camera frame); f = 2795 px (iPhone 14 Pro, 24 mm-eq, 3024x4032)."""
import numpy as np, json, sys
from PIL import Image
from scipy.optimize import least_squares
from scipy.ndimage import median_filter, binary_opening, binary_closing, minimum_filter1d, maximum_filter1d, map_coordinates

F = 2795.0
R_CM = 4.5

def yellow_mask(a):
    a = a.astype(np.float32) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx = a.max(-1); mn = a.min(-1)
    s = (mx - mn) / (mx + 1e-6)
    hue = (np.degrees(np.arctan2(np.sqrt(3) * (g - b), 2 * r - g - b)) + 360) % 360
    import os; S0 = float(os.environ.get("SAT", ".45"))
    m = (mx > .22) & (s > S0) & (hue > 44) & (hue < 74)
    return binary_closing(binary_opening(m, np.ones((5, 5))), np.ones((3, 3)))

def rot(yaw, pitch, roll):
    cy, sy = np.cos(yaw), np.sin(yaw); cp, sp = np.cos(pitch), np.sin(pitch); cr, sr = np.cos(roll), np.sin(roll)
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rx = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])
    Rz = np.array([[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]])
    return Rz @ Rx @ Ry

class Cam:
    def __init__(self, p, W, H):
        self.Cy, self.Cz, self.yaw, self.pitch, self.roll = p[:5]
        self.W, self.H = W, H
        self.Rm = rot(self.yaw, self.pitch, self.roll)
    def project(self, P):
        P = np.asarray(P, float)
        q = (P - np.array([0, self.Cy, self.Cz])) @ self.Rm.T
        z = -q[..., 2]
        return np.stack([self.W / 2 + F * q[..., 0] / z, self.H / 2 - F * q[..., 1] / z], -1), z
    def circle(self, Y, n=1441, r=R_CM):
        t = np.linspace(-np.pi, np.pi, n)
        P = np.stack([r * np.sin(t), np.full_like(t, Y), r * np.cos(t)], -1)
        xy, _ = self.project(P)
        # facing: normal (sin t, 0, cos t) . (C - P) > 0
        C = np.array([0, self.Cy, self.Cz])
        face = (np.sin(t) * (C[0] - P[:, 0]) + np.cos(t) * (C[2] - P[:, 2])) > 0
        return t, xy, face

def front_arc_y(cam, Y, xs, r=R_CM):
    t, xy, face = cam.circle(Y, r=r)
    x, y = xy[face, 0], xy[face, 1]
    o = np.argsort(x)
    return np.interp(xs, x[o], y[o], left=np.nan, right=np.nan)

def silhouette(cam, h, ys, side, r=R_CM):
    Ys = np.linspace(-.5, h + .5, 120)
    ex = []
    for Y in Ys:
        t, xy, _ = cam.circle(Y, n=721, r=r)
        i = np.argmin(xy[:, 0]) if side < 0 else np.argmax(xy[:, 0])
        ex.append(xy[i])
    ex = np.array(ex); o = np.argsort(ex[:, 1])
    return np.interp(ys, ex[o, 1], ex[o, 0], left=np.nan, right=np.nan)

def edges(path, box, win=41):
    a = np.asarray(Image.open(path).convert('RGB'))
    H, W = a.shape[:2]
    x0, y0, x1, y1 = box
    m = yellow_mask(a[y0:y1, x0:x1])
    cols = np.where(m.sum(0) > .3 * m.sum(0).max())[0]
    xl, xr = cols.min(), cols.max()
    xs = np.arange(xl + 15, xr - 15)
    from scipy.ndimage import uniform_filter1d
    run = uniform_filter1d(m.astype(np.float32), 12, axis=0) > .99   # >= 12 consecutive yellow rows
    top = np.array([np.argmax(run[:, x]) - 6 for x in xs], float)
    bot = np.array([m.shape[0] - 1 - np.argmax(run[::-1, x]) + 6 for x in xs], float)
    top = minimum_filter1d(median_filter(top, 7), win); bot = maximum_filter1d(median_filter(bot, 7), win)
    rows = np.where(m.sum(1) > .3 * m.sum(1).max())[0]
    ys = np.arange(rows.min() + 20, rows.max() - 20, 4)
    left = np.array([np.argmax(m[y]) for y in ys], float)
    right = np.array([m.shape[1] - 1 - np.argmax(m[y, ::-1]) for y in ys], float)
    left = median_filter(left, win); right = median_filter(right, win)
    return dict(box=box, W=W, H=H, xs=xs + x0, top=top + y0, bot=bot + y0, ys=ys + y0, left=left + x0, right=right + x0)

def fit(e, h0=7.4):
    W, H = e['W'], e['H']
    Rpx = (np.median(e['right']) - np.median(e['left'])) / 2
    d = np.sqrt((F / Rpx) ** 2 + 1)
    xc = (np.median(e['right']) + np.median(e['left'])) / 2
    yc = (np.median(e['top']) + np.median(e['bot'])) / 2
    yaw0 = np.arctan((xc - W / 2) / F)
    pitch0 = np.arctan((yc - H / 2) / F) * -1
    sub = lambda a: a[::6]
    xs, top, bot = sub(e['xs']), sub(e['top']), sub(e['bot'])
    ys, left, right = e['ys'][::3], e['left'][::3], e['right'][::3]
    def res(p):
        cam = Cam(p, W, H); h = p[5]
        r1 = top - front_arc_y(cam, h, xs)
        r2 = bot - front_arc_y(cam, 0, xs)
        r3 = left - silhouette(cam, h, ys, -1)
        r4 = right - silhouette(cam, h, ys, +1)
        r = np.concatenate([r1, r2, r3 * 2, r4 * 2])
        return np.nan_to_num(r, nan=200.0)
    best = None
    for pitch_extra in (-.3, -.15, 0, .15):
        p0 = [h0 / 2 + d * R_CM * np.tan(-pitch0 - pitch_extra) * 0 + 2, d * R_CM, -yaw0, pitch0 + pitch_extra, 0.0, h0]
        try:
            lo = [-20, 8, -.6, -.9, -.35, 5]; hi = [30, 80, .6, .9, .35, 10]
            p0 = np.clip(p0, np.array(lo) + 1e-3, np.array(hi) - 1e-3)
            s = least_squares(res, p0, loss='soft_l1', f_scale=6.0, max_nfev=400, bounds=(lo, hi))
        except Exception as ex:
            continue
        if best is None or s.cost < best.cost: best = s
    return best

def draw(path, e, p, out):
    from PIL import ImageDraw
    im = Image.open(path).convert('RGB'); dr = ImageDraw.Draw(im)
    cam = Cam(p, e['W'], e['H']); h = p[5]
    for Y, col in ((0, (255, 0, 0)), (h, (0, 255, 0))):
        t, xy, face = cam.circle(Y)
        dr.line([tuple(q) for q in xy[face]], fill=col, width=5)
    for s in (-1, 1):
        yy = np.linspace(e['ys'].min(), e['ys'].max(), 50); xx = silhouette(cam, h, yy, s)
        ok = ~np.isnan(xx); dr.line(list(zip(xx[ok], yy[ok])), fill=(0, 128, 255), width=5)
    for x, y in zip(e['left'][::5], e['ys'][::5]): dr.ellipse([x - 3, y - 3, x + 3, y + 3], fill=(0, 255, 255))
    for x, y in zip(e['right'][::5], e['ys'][::5]): dr.ellipse([x - 3, y - 3, x + 3, y + 3], fill=(0, 255, 255))
    for x, y in zip(e['xs'][::10], e['top'][::10]): dr.ellipse([x - 4, y - 4, x + 4, y + 4], fill=(255, 0, 255))
    for x, y in zip(e['xs'][::10], e['bot'][::10]): dr.ellipse([x - 4, y - 4, x + 4, y + 4], fill=(255, 0, 255))
    x0, y0, x1, y1 = e["box"]; im = im.crop((x0 - 100, y0 - 300, x1 + 100, y1 + 150)); im.thumbnail((1400, 1400)); im.save(out)

if __name__ == '__main__':
    path = sys.argv[1]; box = tuple(map(int, sys.argv[2:6])); out = sys.argv[6]
    e = edges(path, box)
    s = fit(e)
    p = s.x
    print(json.dumps(dict(photo=path, box=box, Cy=p[0], Cz=p[1], yaw=p[2], pitch=p[3], roll=p[4], h=p[5], cost=s.cost, d=p[1] / R_CM)))
    draw(path, e, p, out)
