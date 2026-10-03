# Variant C "Calco" -- step 1: cut the real tub lettering into individual letters.
#
# Sources (binary masks of the white lettering):
#   creatina     _validador/ref/creatina-sin-corregir.png      (CREATINA, sharpest tub)
#   electrolitos _validador/ref/electrolitos-sin-corregir.png  (ECTROLITOS)
#   (the raw photo masks: the seeds below and cilindro.SOURCES are in photo coordinates. Since the validator's
#    references were perspective-corrected, ref/creatina.png and ref/electrolitos.png are in the unwrapped frame.)
#   colageno     c/trazos/colageno-berry-mask.png (COLAGENO Berry, IMG_2680.HEIC rotated, see trazos/mascara_colageno.py)
# Letters touch each other on the tub, so each letter is described by a few hand-placed "stroke seeds"
# (polylines along its strokes, in source pixel coords). Every ink pixel goes to the letter whose seeds are
# geodesically closest *through the ink* (skimage MCP), so cuts land on the thin joins.  Label "_" = discard.
import os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from skimage.graph import MCP_Geometric

HERE = os.path.dirname(os.path.abspath(__file__))
REF = os.path.join(HERE, "..", "_validador", "ref")
SOURCES = {
    "creatina": os.path.join(REF, "creatina-sin-corregir.png"),
    "electrolitos": os.path.join(REF, "electrolitos-sin-corregir.png"),
    "colageno": os.path.join(HERE, "trazos", "colageno-berry-mask.png"),
}

# letter id -> (source, [polylines])
SEEDS = {
    # ---------------- CREATINA ----------------
    "C1": ("creatina", [[(119, 84), (62, 96), (31, 165), (12, 277), (25, 352), (62, 315), (97, 256)],
                        [(128, 96), (94, 134), (94, 196)]]),
    "R1": ("creatina", [[(156, 109), (150, 227), (144, 321), (134, 446)],
                        [(144, 102), (262, 99), (337, 134), (325, 196), (250, 246), (175, 246)],
                        [(200, 302), (281, 365), (350, 427)], [(170, 320), (181, 334)]]),
    "E1": ("creatina", [[(369, 152), (437, 109), (581, 121)], [(425, 140), (387, 227), (350, 365)],
                        [(406, 209), (531, 209)], [(312, 377), (437, 340), (537, 315)],
                        [(337, 402), (325, 459)]]),
    "A1": ("creatina", [[(694, 96), (625, 227), (525, 471)], [(706, 165), (687, 340), (650, 452)],
                        [(575, 340), (690, 335)]]),
    "T1": ("creatina", [[(690, 30), (800, 25), (920, 15), (975, 10)], [(820, 40), (760, 250), (670, 495)]]),
    "I1": ("creatina", [[(900, 100), (860, 260), (810, 440)]]),
    "N1": ("creatina", [[(977, 122), (902, 300), (831, 484)], [(990, 125), (977, 281), (977, 462)],
                        [(1081, 59), (1040, 187), (999, 325)]]),
    "A2": ("creatina", [[(1137, 103), (1090, 250), (1043, 444)], [(1134, 156), (1115, 281), (1106, 416)],
                        [(1030, 344), (1102, 341)]]),
    # ---------------- ECTROLITOS ----------------
    "E2": ("electrolitos", [[(30, 90), (40, 180), (30, 230)], [(30, 100), (90, 95)], [(30, 150), (80, 145)],
                            [(20, 220), (80, 205)]]),
    "C2": ("electrolitos", [[(170, 100), (130, 130), (110, 200), (120, 265), (160, 230)]]),
    "T2": ("electrolitos", [[(186, 60), (270, 46), (338, 48)], [(250, 70), (230, 170), (194, 270)]]),
    "R2": ("electrolitos", [[(266, 110), (278, 190), (278, 306)],
                            [(310, 108), (382, 126), (362, 174), (322, 198)], [(338, 218), (406, 286)]]),
    "O2": ("electrolitos", [[(470, 100), (440, 130), (410, 200), (420, 270), (455, 230), (480, 150), (470, 100)]]),
    "L2": ("electrolitos", [[(558, 80), (528, 180), (496, 280)], [(512, 288), (580, 272)]]),
    "I2": ("electrolitos", [[(612, 76), (592, 160), (576, 224), (572, 248)]]),
    "T3": ("electrolitos", [[(600, 50), (680, 20), (740, 2)], [(650, 40), (620, 150), (595, 285)]]),
    "O3": ("electrolitos", [[(725, 60), (690, 100), (665, 180), (680, 235), (715, 190), (735, 100), (725, 60)]]),
    "S2": ("electrolitos", [[(790, 50), (760, 70), (750, 120), (775, 160), (770, 200), (750, 215), (740, 200)]]),
    # ---------------- COLAGENO (Berry) ----------------
    "O4": ("colageno", [[(360, 230), (415, 380), (370, 610), (290, 645), (245, 480), (290, 270), (360, 230)],
                        [(345, 635), (340, 660)]]),
    "L4": ("colageno", [[(560, 230), (510, 460), (460, 640), (440, 730)], [(400, 640), (520, 600), (580, 590)]]),
    "A4": ("colageno", [[(765, 250), (670, 480), (565, 750)], [(770, 330), (750, 530), (730, 770)],
                        [(670, 570), (805, 570)]]),
    "acute": ("colageno", [[(830, 110), (790, 180)]]),
    "E4": ("colageno", [[(1240, 355), (1380, 270), (1520, 260)], [(1330, 300), (1290, 500), (1220, 710), (1190, 790)],
                        [(1310, 480), (1460, 410)], [(1240, 690), (1460, 570)]]),
    "N4": ("colageno", [[(1610, 250), (1510, 550), (1440, 790)], [(1650, 250), (1640, 550), (1635, 740)],
                        [(1765, 160), (1720, 350), (1700, 530)]]),
    "_": ("colageno", [[(900, 600), (1000, 400), (1150, 330), (1170, 510), (1050, 700)],
                       [(1800, 300), (1800, 600)], [(260, 300), (240, 500)]]),
}


def load(src):
    return np.asarray(Image.open(SOURCES[src]).convert("L")) > 127


def segment():
    """returns {letter: (src, mask_crop, (x0, y0))}"""
    out = {}
    for src in SOURCES:
        m = load(src)
        names = [k for k, (s, _) in SEEDS.items() if s == src]
        cost = np.where(m, 1.0, np.inf)
        dists = []
        for k in names:
            seed = Image.new("L", (m.shape[1], m.shape[0]), 0)
            d = ImageDraw.Draw(seed)
            for pl in SEEDS[k][1]:
                d.line(pl, fill=255, width=5)
            sm = (np.asarray(seed) > 0) & m
            pts = list(zip(*np.nonzero(sm)))
            if not pts:
                raise SystemExit(f"seed of {k} misses the ink")
            mcp = MCP_Geometric(cost)
            dist, _ = mcp.find_costs(pts)
            dists.append(dist)
        D = np.stack(dists)
        lab = np.argmin(D, 0)
        reach = np.isfinite(D.min(0)) & m
        for i, k in enumerate(names):
            if k == "_":
                continue
            lm = reach & (lab == i)
            # drop tiny islands produced by the split
            cl, n = ndi.label(lm)
            if n > 1:
                sz = ndi.sum(lm, cl, range(1, n + 1))
                lm = np.isin(cl, 1 + np.flatnonzero(sz >= max(25, .01 * sz.max())))
            ys, xs = np.nonzero(lm)
            y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            out[k] = (src, lm[y0:y1, x0:x1], (int(x0), int(y0)))
    return out


def preview(seg, path):
    cols = {}
    rng = np.random.RandomState(3)
    for src in SOURCES:
        m = load(src)
        img = np.zeros(m.shape + (3,), np.uint8)
        img[m] = (60, 60, 60)
        for k, (s, lm, (x0, y0)) in seg.items():
            if s != src:
                continue
            c = rng.randint(90, 255, 3)
            sub = img[y0:y0 + lm.shape[0], x0:x0 + lm.shape[1]]
            sub[lm] = c
        im = Image.fromarray(img)
        d = ImageDraw.Draw(im)
        for k, (s, lm, (x0, y0)) in seg.items():
            if s == src:
                d.text((x0 + 3, y0 + 3), k, fill=(255, 255, 255))
        cols[src] = im
    W = max(i.width for i in cols.values())
    sheet = Image.new("RGB", (W, sum(i.height for i in cols.values())))
    y = 0
    for i in cols.values():
        sheet.paste(i, (0, y)); y += i.height
    sheet.save(path)


if __name__ == "__main__":
    import sys
    seg = segment()
    preview(seg, sys.argv[1] if len(sys.argv) > 1 else "seg.png")
    for k, (s, lm, o) in seg.items():
        print(k, s, lm.shape, o)
