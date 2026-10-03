# Variant "Logotipos" -- step 3b: the product names as single glyphs.
# trazos/logos.py traced each full name from the tub photos and de-curved it onto a common frame
# (cap line row 200, baseline row 500 -> 300 px cap). Here each mask is put on the font canvas
# (cap 700 / baseline 0, 2 units per px) exactly like the single traced letters, so logos and letters
# share size, baseline and bounce.
import os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from lienzo import G, U, TOP, ROWS, CAP

HERE = os.path.dirname(os.path.abspath(__file__))
SRC_CAP_ROW, SRC_BASE_ROW = 200, 500

# glyph name -> (mask, letters it replaces). Lowercase maps to the capitals in cmap, so these also fire for
# "Creatina", "creatina", "Colágeno"...
LOGOS = {
    "C_R_E_A_T_I_N_A": ("creatina", ["C", "R", "E", "A", "T", "I", "N", "A"]),
    "E_L_E_C_T_R_O_L_I_T_O_S": ("electrolitos", ["E", "L", "E", "C", "T", "R", "O", "L", "I", "T", "O", "S"]),
    "C_O_L_Aacute_G_E_N_O": ("colageno", ["C", "O", "L", "Aacute", "G", "E", "N", "O"]),
    "C_O_L_A_G_E_N_O": ("colageno-sin-acento", ["C", "O", "L", "A", "G", "E", "N", "O"]),
    "S_I_N_space_S_A_B_O_R": ("sinsabor", ["S", "I", "N", "space", "S", "A", "B", "O", "R"]),
}


def load_mask(name):
    if name == "colageno-sin-acento":
        a = load_mask("colageno")
        # the accent is the only ink entirely above the cap line: drop it (COLAGENO typed without the accent)
        lab, n = ndi.label(a > .5)
        cap_row = (TOP - CAP) // U
        for i, sl in enumerate(ndi.find_objects(lab)):
            if sl[0].stop < cap_row + 15:
                a = np.where(ndi.binary_dilation(lab == i + 1, iterations=3), 0, a)
        return a
    a = np.asarray(Image.open(os.path.join(HERE, "trazos", f"logo-{name}.png")).convert("L")).astype(np.float32) / 255
    s = (CAP / U) / (SRC_BASE_ROW - SRC_CAP_ROW)          # canvas px per source px
    h, w = a.shape
    im = Image.fromarray((a * 255).astype(np.uint8)).resize((int(round(w * s)), int(round(h * s))), Image.BICUBIC)
    b = np.asarray(im).astype(np.float32) / 255
    r0 = int(round(TOP / U - SRC_BASE_ROW * s))            # canvas row of source row 0 (baseline -> TOP/U)
    out = np.zeros((ROWS, b.shape[1]), np.float32)
    rr0, rr1 = max(0, r0), min(ROWS, r0 + b.shape[0])
    out[rr0:rr1] = b[rr0 - r0:rr1 - r0]
    return out


def build():
    return {name: G(load_mask(src), 0) for name, (src, _) in LOGOS.items()}
