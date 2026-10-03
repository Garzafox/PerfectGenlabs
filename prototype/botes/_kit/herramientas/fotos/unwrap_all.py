import sys, json, numpy as np
from PIL import Image
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from unwrap import unwrap
cams = json.load(open('cams.json'))
res = float(sys.argv[1]) if len(sys.argv) > 1 else 40
ks = sys.argv[2:] or list(cams)
for k in ks:
    q = cams[k]; p = [q['Cy'], q['Cz'], q['yaw'], q['pitch'], q['roll'], q['h']]
    img = np.asarray(Image.open(f'up_{k}.jpg').convert('RGB'), np.float32)
    o, w = unwrap(img, p, res=res, pad=.15)
    np.save(f'uw_{k}_w.npy', w)
    Image.fromarray(np.clip(o, 0, 255).astype(np.uint8)).save(f'uw_{k}.png')
    print(k, o.shape)
