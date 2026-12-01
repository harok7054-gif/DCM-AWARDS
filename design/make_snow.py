from pathlib import Path
import numpy as np
from PIL import Image,ImageFilter,ImageDraw
rng=np.random.default_rng(31);size=1024
dst=Path(__file__).resolve().parents[1]/'dist'/'assets'
y,x=np.mgrid[0:size,0:size];xx=x/size*84-42;zz=y/size*84-42
soft=np.array(Image.fromarray(rng.integers(0,255,(32,32),dtype=np.uint8)).resize((size,size),Image.Resampling.BICUBIC),float)/255
drifts=2.7*np.sin(zz*1.7+xx*.4+soft*4)+2.4*np.sin(zz*.92-xx*.30+soft*5)+soft*4+rng.normal(0,1.55,(size,size))
xy=lambda px,pz:((px+42)*size/84,(pz+42)*size/84)
shadow=Image.new('L',(size,size));d=ImageDraw.Draw(shadow)
d.polygon([xy(*v) for v in [(-8.6,6.22),(8.6,6.22),(8.6,-6.2),(3.0,-11.5),(-14.1,-11.5),(-14.1,.5)]],fill=68)
for x0,z0,hei in [(-12,1,8),(-14,2.8,7),(-13,-5,9),(13,-4,7.3),(14,-1.9,6.7),(-19,12,6.3)]:
    p=xy(x0,z0);q=xy(x0-hei*.85,z0-hei*.54);d.line((p,q),fill=72,width=2)
    for k in range(45):
        f=rng.uniform(.2,.96); base=xy(x0-hei*.85*f,z0-hei*.54*f)
        end=xy(x0-hei*.85*f-rng.uniform(.3,2.4),z0-hei*.54*f+rng.uniform(-2,1));d.line((base,end),fill=43,width=1)
a=np.asarray(shadow.filter(ImageFilter.GaussianBlur(1.4)))/255
arr=np.clip(np.array([232,237,239])+drifts[:,:,None]-a[:,:,None]*np.array([101,80,50]),0,255).astype(np.uint8)
Image.fromarray(arr).save(dst/'snowfield.webp',quality=86,method=5)

