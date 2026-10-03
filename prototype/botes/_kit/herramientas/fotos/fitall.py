import sys, json, os, numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, __file__.rsplit('/', 1)[0])
import camfit
from scipy.ndimage import label as cc

def auto_box(path, sat):
    os.environ['SAT'] = str(sat)
    a = np.asarray(Image.open(path).convert('RGB').reduce(8))
    m = camfit.yellow_mask(a)
    lab, n = cc(m)
    if n == 0: return None
    sizes = np.bincount(lab.ravel())[1:]
    k = np.argmax(sizes) + 1
    ys, xs = np.where(lab == k)
    # rows: contiguous band around the biggest component
    return [int(xs.min() * 8 - 8), int(ys.min() * 8 - 16), int(xs.max() * 8 + 16), int(ys.max() * 8 + 24)]

PH = {  # photo: (sat threshold, optional manual box)
 '2674': (.45, [950, 1330, 2450, 2800]), '2675': (.45, [850, 1250, 2720, 3530]), '2676': (.45, [560, 1250, 2620, 3760]),
 '2677': (.22, [500, 1130, 2030, 2680]), '2678': (.22, [480, 980, 2220, 2960]), '2679': (.18, [500, 1120, 2180, 3300]),
 '2680': (.45, [580, 1180, 2480, 3220]), '2681': (.2, [330, 700, 2450, 3200]), '2682': (.3, [550, 940, 2360, 3400]),
 '2683': (.35, [760, 60, 2460, 2260]), '2684': (.35, [150, 540, 2530, 3470]), '2685': (.35, [500, 940, 2420, 3500]), '2686': (.45, [880, 840, 2020, 2060])}
if __name__ == '__main__':
    which = sys.argv[1:] or list(PH)
    res = json.load(open('cams.json')) if os.path.exists('cams.json') else {}
    for k in which:
        sat, box = PH[k]
        path = f'up_{k}.jpg'
        if box is None: box = auto_box(path, sat)
        os.environ['SAT'] = str(sat)
        e = camfit.edges(path, box)
        s = camfit.fit(e)
        p = s.x
        res[k] = dict(box=box, sat=sat, Cy=p[0], Cz=p[1], yaw=p[2], pitch=p[3], roll=p[4], h=p[5], cost=s.cost / len(s.fun))
        camfit.draw(path, e, p, f'fit_{k}.jpg')
        print(k, json.dumps(res[k]))
        json.dump(res, open('cams.json', 'w'), indent=1)
