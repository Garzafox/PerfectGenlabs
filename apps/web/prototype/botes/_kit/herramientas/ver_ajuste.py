import sys, os, json, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from ajustar import renderer
pid, out = sys.argv[1], sys.argv[2]
aj = json.load(open(os.path.join(HERE, 'ajuste.json')))[pid]
a = np.asarray(Image.open(os.path.join(HERE, '..', 'referencias', f'{pid}-tira.jpg')).convert('RGB')).astype(np.float32)
o = a.copy()
for k, e in aj.items():
    m, ox, oy = renderer(e['font'], e['text'])(e['size'], e['sx'])
    x0, y0 = int(round(e['x'] - ox)), int(round(e['y'] - oy))
    sl = (slice(y0, y0 + m.shape[0]), slice(x0, x0 + m.shape[1]))
    o[sl] = o[sl] * (1 - .6 * m[..., None]) + np.array([255, 0, 80]) * .6 * m[..., None]
x0, x1 = (int(v) for v in sys.argv[3:5]) if len(sys.argv) > 4 else (1350, 2850)
Image.fromarray(o[:, x0:x1].astype(np.uint8)).resize(((x1 - x0) * 3 // 4, 1115 * 3 // 4)).save(out)
