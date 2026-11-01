# Variant C "Calco" -- step 3: cut / move / merge traced pieces (bitmap level, font units).
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from lienzo import G, U, TOP, ROWS

SLANT = np.tan(np.radians(17))   # stroke slant of the tub lettering, used to scale pieces without changing their lean


def crop(g, poly):
    """keep only the part of g inside poly (font units, same frame as g)"""
    if poly is None:
        return g.copy()
    pts = [((x - g.x0) / U, (TOP - y) / U) for x, y in poly]
    im = Image.new("L", (g.a.shape[1], g.a.shape[0]), 0)
    ImageDraw.Draw(im).polygon(pts, fill=255)
    m = np.asarray(im).astype(np.float32) / 255
    return G(g.a * m, g.x0)


def cut(g, poly):
    """remove the part of g inside poly"""
    pts = [((x - g.x0) / U, (TOP - y) / U) for x, y in poly]
    im = Image.new("L", (g.a.shape[1], g.a.shape[0]), 0)
    ImageDraw.Draw(im).polygon(pts, fill=255)
    m = np.asarray(im).astype(np.float32) / 255
    return G(g.a * (1 - m), g.x0)


def xf(g, sx=1.0, sy=1.0, dx=0.0, dy=0.0, rot=0.0, about=None, slanted=True, flip=False):
    """affine move of a piece. Scaling happens in 'unslanted' space when slanted=True so strokes keep the
    tub's lean. about = (x, y) pivot (default: ink bbox bottom-left). rot in degrees (ccw)."""
    bx0, by0, bx1, by1 = g.bbox(.05)
    px, py = about if about is not None else (bx0, by0)
    k = SLANT if slanted else 0.0
    Sh = np.array([[1, k], [0, 1]])
    Shi = np.array([[1, -k], [0, 1]])
    th = np.radians(rot)
    Rm = np.array([[np.cos(th), -np.sin(th)], [np.sin(th), np.cos(th)]])
    Sc = np.array([[(-sx if flip else sx), 0], [0, sy]])
    A = Rm @ Sh @ Sc @ Shi
    t = np.array([px, py]) - A @ np.array([px, py]) + np.array([dx, dy])
    # output extent
    corners = np.array([[bx0, by0], [bx1, by0], [bx0, by1], [bx1, by1]], float)
    tc = corners @ A.T + t
    ox = np.floor(tc[:, 0].min() / U) * U - 4 * U
    cols = int((tc[:, 0].max() - ox) / U) + 8
    B = np.linalg.inv(A)
    tx, ty = t
    M = np.array([[B[1, 1], -B[1, 0]], [-B[0, 1], B[0, 0]]])
    off = [(TOP - B[1, 0] * (ox - tx) - B[1, 1] * (TOP - ty)) / U,
           (B[0, 0] * (ox - tx) + B[0, 1] * (TOP - ty) - g.x0) / U]
    out = ndi.affine_transform(g.a, M, offset=off, output_shape=(ROWS, cols), order=1, mode="constant")
    return G(out, ox)


def union(*gs):
    gs = [g for g in gs if g is not None]
    x0 = min(g.x0 for g in gs)
    x1 = max(g.x0 + g.a.shape[1] * U for g in gs)
    cols = int((x1 - x0) / U) + 1
    out = np.zeros((ROWS, cols), np.float32)
    for g in gs:
        c0 = int(round((g.x0 - x0) / U))
        out[:, c0:c0 + g.a.shape[1]] = np.maximum(out[:, c0:c0 + g.a.shape[1]], g.a)
    return G(out, x0)


def smooth(g, sigma=1.2):
    """heal the straight seams left by cuts/merges"""
    return G(ndi.gaussian_filter(g.a, sigma), g.x0)


def keep_main(g, min_frac=.004):
    """drop crumbs left by polygon cuts"""
    m = g.a > .5
    lab, n = ndi.label(m)
    if n <= 1:
        return g
    sz = ndi.sum(m, lab, range(1, n + 1))
    keep = np.isin(lab, 1 + np.flatnonzero(sz >= max(30, min_frac * m.sum())))
    return G(np.where(keep, g.a, np.minimum(g.a, .4)), g.x0)
