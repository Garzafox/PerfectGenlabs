"""Front crops of each product at a common scale: the tub (lid top to base, from the fitted camera) is cropped and
scaled to 1000 px tall (Electrolitos: scaled so its diameter matches the others, its photographed tub is the older,
taller one). Writes referencias/<id>-frente.jpg + referencias/frentes.json (tub box in the crop)."""
import sys, json, numpy as np
from PIL import Image
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from camfit import Cam
OUT = sys.argv[1]
cams = json.load(open('cams.json'))
# photo, label-bottom..lid-top stack in that photo's units (side views, medidas.md), base gap
SRC = {'creatina': ('2674', 9.75, .63), 'colageno': ('2677', 9.55, .59), 'colageno-berry': ('2680', 9.6, .59),
       'electrolitos': ('2686', 11.0, .70)}
TUB_H = 1000; DIAM = TUB_H * 9 / 10.5
res = {}
for pid, (k, ytop, g) in SRC.items():
    q = cams[k]; p = [q['Cy'], q['Cz'], q['yaw'], q['pitch'], q['roll'], q['h']]
    im = Image.open(f'up_{k}.jpg').convert('RGB')
    cam = Cam(p, im.width, im.height)
    pts = []
    for Y in np.linspace(-g, ytop, 40):
        t, xy, _ = cam.circle(Y, n=721); pts.append(xy)
    pts = np.concatenate(pts)
    x0, x1 = pts[:, 0].min(), pts[:, 0].max(); y0, y1 = pts[:, 1].min(), pts[:, 1].max()
    s = (DIAM / (x1 - x0)) if pid == 'electrolitos' else (TUB_H / (y1 - y0))
    m = 90 / s
    crop = im.crop((int(x0 - m), int(y0 - m), int(x1 + m), int(y1 + m)))
    crop = crop.resize((int(crop.width * s), int(crop.height * s)), Image.LANCZOS)
    crop.save(f'{OUT}/{pid}-frente.jpg', quality=92)
    # label band at the tub axis (front arc, label bottom Y=0 / top Y=h)
    ax = cam.project(np.array([[0, 0, 4.5], [0, q['h'], 4.5]]))[0]
    lab_y = [round((ax[1, 1] - int(y0 - m)) * s), round((ax[0, 1] - int(y0 - m)) * s)]
    res[pid] = dict(label_y=lab_y, photo=f'IMG_{k}', tub_box=[round((x0 - int(x0 - m)) * s), round((y0 - int(y0 - m)) * s),
                    round((x1 - int(x0 - m)) * s), round((y1 - int(y0 - m)) * s)], size=crop.size,
                    note='matched by diameter (older, taller tub in the photo)' if pid == 'electrolitos' else 'matched by tub height')
    print(pid, res[pid])
json.dump(res, open(f'{OUT}/frentes.json', 'w'), indent=1)
