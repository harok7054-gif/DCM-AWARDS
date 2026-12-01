"""Rebuild the small repeating and baked scene materials with Pillow and NumPy."""
from pathlib import Path
import math
import random
import numpy as np
from PIL import Image, ImageDraw

dst = Path(__file__).resolve().parents[1] / 'dist' / 'assets'
rng = np.random.default_rng(27)

def image_field(base, field, name, quality=87):
    arr = np.clip(np.asarray(base)[None,None,:] + field, 0, 255).astype(np.uint8)
    Image.fromarray(arr).save(dst / (name + '.webp'), quality=quality, method=5)

y, x = np.mgrid[0:512,0:512]
noise = rng.normal(0,2,(512,512))
grain = 2*np.sin(x/3+1.1*np.sin(y/54))+1.9*np.sin(x*.73+np.sin(y/41))+noise
edge = np.minimum(x%32,31-x%32)
board = (np.sin((x//32)*7.13)*2.6-15*np.exp(-edge/1.7)+3*np.exp(-((edge-3)/1.7)**2))
image_field([45,45,44],(grain+board)[:,:,None], 'charcoal')
woodgrain = 3*np.sin(x*.30+1.5*np.sin(y/66))+1.25*np.sin(x*1.4+np.sin(y/21))+noise*.9
fibers=2.6*np.sin(y*.38+.8*np.sin(x/34))+2.8*np.sin(y*.13+.2*np.sin(x/9))+noise+2*np.sin(y*.078+x*.008)
image_field([172,132,88],fibers[:,:,None], 'benchwood')
slats = -48*np.exp(-np.minimum(x%32,31-x%32)/1.6)
image_field([159,118,76],(woodgrain+slats)[:,:,None], 'oak')
snow = 2*np.sin((x+y*.36)/13+2*np.sin(y/74))+2*np.sin((x*.7+y)/47)+noise*.9
image_field([224,233,239],snow[:,:,None], 'snow')
side=1024
yy,xx=np.mgrid[0:side,0:side]; U=xx/side; V=yy/side
g=rng.normal(0,1.1,(side,side))
for kind,spots in [('backwall',[.20,.5,.80]),('sidewall',[.29,.69]),('innerwall',[.48])]:
    lamp=np.zeros_like(U)
    for k in spots:
        lamp += 19*np.exp(-((U-k)/(.058+V*.12))**2-((V-.34)/.46)**2)
    edge=(1-np.exp(-U*18))*(1-np.exp(-(1-U)*18))
    shade=-9*(1-edge)-14*np.exp(-(1-V)*26)-10*V+g+lamp+4*np.exp(-V*9)
    image_field([213,197,172],shade[:,:,None]*np.array([1,.85,.64]),kind)
boardno=np.floor(U*49); basegrain=5*np.sin(U*1170+1.4*np.sin(V*18+boardno))+2.7*np.sin(U*3100+.8*np.sin(V*31))+g
seam=np.minimum(np.mod(U*49,1),1-np.mod(U*49,1))
joint=np.abs(np.mod(V*3.9+np.mod(boardno*.63,1),1)-.5)
planks=-18*np.exp(-seam*16)-15*np.exp(-joint*95)+5*np.sin(boardno*4.8)
light=10*np.exp(-((U-.56)/.44)**2-((V-.62)/.40)**2)
# Center bench is at x=0, z=0, and its soft floor shadow follows its long axis.
shadow=-24*np.exp(-((U-.50)/.144)**4-((V-.49)/.070)**2)
border=-14*(np.exp(-U*34)+np.exp(-(1-U)*34)+np.exp(-V*34)+np.exp(-(1-V)*34))
image_field([170,131,91],(basegrain+planks+light+shadow+border)[:,:,None]*np.array([1,.82,.65]),'floor')
random.seed(27)
for idx in range(2):
    scale=2; n=512*scale
    spr=Image.new('RGBA',(n,n),(0,0,0,0)); d=ImageDraw.Draw(spr)
    def branch(px,py,ang,length,width,depth):
        bend=random.uniform(-.12,.12); ang+=bend
        vx=px+length*math.cos(ang); vy=py+length*math.sin(ang)
        c=119+random.randint(-18,18); w=max(1,round(width))
        d.line((px,py,vx,vy),fill=(c-19,c-14,c-9,255),width=w)
        if width>2.3: d.line((px-width*.23,py,vx-width*.16,vy),fill=(min(c+55,230),min(c+55,230),min(c+50,230),255),width=max(1,round(width*.28)))
        if depth<=0:return
        branch(vx,vy,ang+random.uniform(-.19,.19),length*random.uniform(.70,.83),width*.67,depth-1)
        for sign in [-1,1]:
            fraction=random.uniform(.52,.98)
            branch(px+(vx-px)*fraction,py+(vy-py)*fraction,ang+sign*random.uniform(.38,.95),length*random.uniform(.50,.73),width*.44,depth-1)
    branch(n*.5,n*.99,-math.pi/2,n*.27,n*.016,6)
    bounds=spr.getbbox()
    if bounds: spr=spr.crop((max(bounds[0]-4,0),max(bounds[1]-4,0),min(bounds[2]+4,n),min(bounds[3]+2,n)))
    spr.thumbnail((476,507),Image.Resampling.LANCZOS)
    canvas=Image.new('RGBA',(512,512));canvas.alpha_composite(spr,((512-spr.width)//2,510-spr.height))
    canvas.save(dst/('birch'+str(idx)+'.png'),optimize=True)

