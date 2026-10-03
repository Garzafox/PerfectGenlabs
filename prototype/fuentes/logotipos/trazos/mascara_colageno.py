# mask of the white brush letters of COLAGENO (Berry tub) -> colageno-berry-mask.png  (variant C source data)
# Input = IMG_2680.HEIC converted and cropped/rotated upright:
#   sips -s format jpeg ~/Downloads/IMG_2680.HEIC --out 2680.jpg
#   python: Image.open('2680.jpg').crop((1612, 470, 2419, 2419)).rotate(-90, expand=True).save('col2680.png')
#   python mascara_colageno.py col2680.png colageno-berry-mask.png
# (the red-filled C, G and final O are outline-only and are not used; the white O L A E N + the accent are)
from PIL import Image, ImageFilter
import numpy as np, sys
from scipy import ndimage as ndi
c=Image.open(sys.argv[1]).convert('RGB').filter(ImageFilter.GaussianBlur(1.6))
a=np.asarray(c.convert('HSV')).astype(int)
v=a[...,2]; s=a[...,1]
white=(v>150)&(s<70)
white=ndi.binary_opening(white,iterations=2)
white=ndi.binary_closing(white,iterations=2)
holes=ndi.binary_fill_holes(white)&~white
hl,hn=ndi.label(holes)
hs=ndi.sum(holes,hl,range(1,hn+1))
out=white|np.isin(hl,1+np.flatnonzero(hs<400))
lab,n=ndi.label(out)
sizes=ndi.sum(out,lab,range(1,n+1))
out=np.isin(lab,1+np.flatnonzero(sizes>600))
Image.fromarray((out*255).astype('uint8')).save(sys.argv[2])
