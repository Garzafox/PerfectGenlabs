# PROTOTYPE: exports the reference letter bank for validar.py — every letter traced from the tub photos,
# split (segmentar.py, from variant C) and de-curved onto a common canvas (lienzo.py): baseline y=0, cap 700.
# Output: ../ref/letras/<CHAR>_<id>.png (white ink, full canvas height, U font units per px) + index.json
# Run once with a venv that has scikit-image:  <venv-c>/bin/python hacer_banco.py
import json, os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import segmentar, lienzo
OUT = os.path.join(HERE, "..", "ref", "letras"); os.makedirs(OUT, exist_ok=True)
seg = segmentar.segment()
idx = []
for k, (src, lm, off) in sorted(seg.items()):
    ch = k.rstrip("0123456789")
    g = lienzo.normalize(src, lm, off)
    m = g.a > .5
    cols = np.flatnonzero(m.any(0)); m = m[:, cols.min():cols.max() + 1]
    fn = f"{ch}_{k}.png"
    Image.fromarray((m * 255).astype("uint8")).save(os.path.join(OUT, fn))
    idx.append({"char": ch, "id": k, "source": src, "file": fn})
json.dump({"U": lienzo.U, "TOP": lienzo.TOP, "CAP": lienzo.CAP, "letters": idx}, open(os.path.join(OUT, "index.json"), "w"), indent=1)
print(len(idx), "letters:", " ".join(sorted({i['char'] + '' for i in idx})))
