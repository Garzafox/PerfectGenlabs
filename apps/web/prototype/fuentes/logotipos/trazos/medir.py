# Variant "Logotipos" -- measure the letters inside each traced logo, before and after the perspective correction.
#
#   python trazos/medir.py [--png sheet.png]
#
# Each logo mask is split into its letters with stroke seeds (segmentar.py's seeds, carried from the validator
# masks into the photo and then through the word's warp; a few extra seeds for letters that are not in those
# masks) and every letter is measured on the flattened frame (cap height = 300 px):
#   H = body height: the rows whose ink is >= 25% of the letter's median row (thin claws and spikes drop out)
#   W = body width:  median ink extent (leftmost..rightmost ink) of the middle 70% of those rows
# "before" = the round-5 warp (vertical de-curving only), "after" = with cilindro.py's unwrap + depth scale.
import os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from skimage.graph import MCP_Geometric

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import logos, cilindro, segmentar

# validator / segmentar source masks -> photo px (offsets found by correlating them with the HEIC crops)
OFF = {"creatina": (1115, 1687), "electrolitos": (1109, 1240), "colageno": (605, 1612)}
CROP = {"creatina": (1040, 1600), "electrolitos": (900, 1160), "colageno": (660, 1640), "sinsabor": (1780, 2140)}
# extra seeds, photo px: letters that are not in segmentar's masks
EXTRA = {
    "electrolitos": {"L0": [[(1102, 1300), (1090, 1400), (1080, 1480)], [(1082, 1505), (1130, 1502)]]},
    "colageno": {"C": [[(760, 1850), (735, 1960), (725, 2080), (740, 2170)]],
                 "G": [[(1720, 1920), (1520, 2090), (1490, 2160), (1470, 2240)], [(1620, 2170), (1575, 2400)]],
                 "O9": [[(2385, 2180), (2400, 1960), (2450, 1860)]]},
}
WORDS = {"creatina": ["C1", "R1", "E1", "A1", "T1", "I1", "N1", "A2"],
         "electrolitos": ["L0", "E2", "C2", "T2", "R2", "O2", "L2", "I2", "T3", "O3", "S2"],
         "colageno": ["C", "O4", "L4", "A4", "acute", "G", "E4", "N4", "O9"]}


def split(m, seeds):
    """geodesic split of the ink between seed polylines (output px)"""
    cost = np.where(m, 1.0, np.inf)
    D = []
    names = list(seeds)
    for k in names:
        im = Image.new("L", (m.shape[1], m.shape[0]), 0)
        d = ImageDraw.Draw(im)
        for pl in seeds[k]:
            d.line([tuple(map(float, p)) for p in pl], fill=255, width=5)
        pts = list(zip(*np.nonzero((np.asarray(im) > 0) & m)))
        if not pts:
            raise SystemExit(f"seed {k} misses the ink")
        D.append(MCP_Geometric(cost).find_costs(pts)[0])
    D = np.stack(D)
    lab = np.argmin(D, 0)
    reach = np.isfinite(D.min(0)) & m
    return {k: reach & (lab == i) for i, k in enumerate(names)}


def measure(lm):
    c = lm.sum(1).astype(float)
    rows = np.flatnonzero(c >= .25 * np.median(c[c > 0]))
    t, b = rows.min(), rows.max() + 1
    band = lm[t + int(.15 * (b - t)):b - int(.15 * (b - t))]
    ext = [np.ptp(np.flatnonzero(r)) + 1 for r in band if r.any()]
    cols = np.flatnonzero(band.any(0))
    return b - t, int(np.median(ext)), (cols.max() + cols.min()) / 2


def seeds_for(word, fr):
    pad = getattr(fr, "pad", 0)
    cx, cy = CROP[word]
    out = {}
    src = {k: v for k, (s, v) in segmentar.SEEDS.items() if s == word and k in WORDS[word]}
    for k, pls in src.items():
        ox, oy = OFF[word]
        out[k] = [[(x + ox, y + oy) for x, y in pl] for pl in pls]
    out.update(EXTRA.get(word, {}))
    res = {}
    for k in WORDS[word]:
        res[k] = []
        for pl in out[k]:
            p = np.array(pl, float)
            c, r = fr.fwd(p[:, 0] - cx, p[:, 1] - cy)
            res[k].append(list(zip(c + pad, r)))
    return res


def run(on):
    saved = cilindro.k, dict(cilindro.SCALE)
    if not on:
        cilindro.k = lambda x, p: np.ones_like(np.asarray(x, float))
        for w in cilindro.SCALE:
            cilindro.SCALE[w] = (cilindro.SCALE[w][0], cilindro.flat(0))
    res, masks = {}, {}
    try:
        for word in WORDS:
            f, _ = getattr(logos, word)()
            fr = logos.FRAMES[word]
            parts = split(f > .5, seeds_for(word, fr))
            res[word] = {k: measure(v) for k, v in parts.items()}
            masks[word] = parts
    finally:
        cilindro.k = saved[0]
        cilindro.SCALE.update(saved[1])
    return res, masks


def sheet(masks, path):
    rng = np.random.RandomState(4)
    ims = []
    for word, parts in masks.items():
        shp = next(iter(parts.values())).shape
        img = np.zeros(shp + (3,), np.uint8)
        for k, lm in parts.items():
            img[lm] = rng.randint(90, 255, 3)
        im = Image.fromarray(img)
        d = ImageDraw.Draw(im)
        for k, lm in parts.items():
            ys, xs = np.nonzero(lm)
            d.text((xs.min(), ys.min() - 14), k, fill=(255, 255, 255))
        ims.append(im)
    W = max(i.width for i in ims)
    sh = Image.new("RGB", (W, sum(i.height for i in ims)))
    y = 0
    for i in ims:
        sh.paste(i, (0, y)); y += i.height
    sh.save(path)


if __name__ == "__main__":
    before, _ = run(False)
    after, masks = run(True)
    for word in WORDS:
        print(word)
        for k in WORDS[word]:
            hb, wb, _ = before[word][k]
            ha, wa, _ = after[word][k]
            print(f"  {k:6s} H {hb:4d} -> {ha:4d}   W {wb:4d} -> {wa:4d}   W/H {wb / hb:.2f} -> {wa / ha:.2f}")
    if "--png" in sys.argv:
        sheet(masks, sys.argv[sys.argv.index("--png") + 1])
