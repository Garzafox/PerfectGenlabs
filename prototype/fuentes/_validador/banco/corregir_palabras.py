# PROTOTYPE: removes the tub's cylinder perspective from the two whole-word reference masks, with the same optics
# model as the letters (cilindro.py: horizontal unwrap x' = R asin((x-cx)/R) + the word's depth scale about its
# baseline). Reads ref/<word>-sin-corregir.png (masks traced straight off the photos), writes ref/<word>.png.
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import cilindro, lienzo
REF = os.path.join(HERE, "..", "ref")
SS = 4
for word in ("creatina", "electrolitos"):
    m = np.asarray(Image.open(os.path.join(REF, f"{word}-sin-corregir.png")).convert("L")) > 127
    _, (px, py) = cilindro.SOURCES[word]
    photo, extra = cilindro.SCALE[word]
    capf, basef = lienzo.LINES[word]
    h0, w0 = m.shape
    xi = np.arange(-2, w0 + 2, .125)
    uw = cilindro.unwrap(px + xi + .5, photo)
    cpos = uw - cilindro.unwrap(px, photo) - .5
    W = int(np.ceil(cilindro.unwrap(px + w0, photo) - cilindro.unwrap(px, photo)))
    emax = float(np.max(extra(px + np.arange(w0))))
    H = int(np.ceil(h0 * emax)) + 4
    a = ndi.gaussian_filter(m.astype(np.float32), .5)
    sub = (np.arange(SS) + .5) / SS - .5
    cs = (np.arange(W)[:, None] + sub).ravel()
    rs = (np.arange(H)[:, None] + sub).ravel()
    X = np.interp(cs, cpos, xi)                                    # source column for every output sub-column
    e = np.asarray(extra(px + X), float) * np.ones_like(X)        # depth scale of that column
    b = np.asarray(basef(X), float) * np.ones_like(X) + (H - h0)  # baseline row in the (taller) output frame
    YY = (b[None, :] - (b[None, :] - rs[:, None]) / e[None, :]) - (H - h0)
    XX = np.broadcast_to(X[None, :], YY.shape)
    hi = ndi.map_coordinates(a, [YY, XX], order=1, cval=0) > .5
    out = hi.reshape(H, SS, W, SS).mean((1, 3)) > .5
    ys, xs = np.nonzero(out); out = out[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    Image.fromarray((out * 255).astype("uint8")).save(os.path.join(REF, f"{word}.png"))
    print(word, m.shape, "->", out.shape)
