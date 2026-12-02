"""Render docs/images/upt-concert-guide.png from the gallery's current world geometry.

Run from any directory: python docs/build/render_upt_concert_guide.py
Use --gallery or DCM_GALLERY_ROOT for a separate checkout, and --output to change the destination.
Requires Node.js, Pillow, and Noto Sans/Serif CJK (DCM_FONT_DIR can point to the TTC files).
"""
import argparse
import json
import math
import os
import subprocess
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps


HERE = Path(__file__).resolve().parent
S = 3  # Supersample in logical drawing units, then downsample to a 3200 × 1800 PNG.
PAPER, BOARD, INK, MUTED = '#faf8f1', '#f3f3e9', '#203e34', '#51645a'
BRICK, TRAIL, PALE, RULE = '#a04831', '#769181', '#f7ebd3', '#bdc6b7'
FONTS = Path(os.environ.get('DCM_FONT_DIR', '/usr/share/fonts/opentype/noto'))
LEFT, RIGHT = (48, 231, 784, 779), (816, 231, 1552, 779)

READ_WORLD = """
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const load = filename => import(pathToFileURL(join(process.argv[1], 'web', filename)).href);
const {uptStage:stage, concertChairs:chairs, concertApproach:approach} = await load('venue-layout.js');
const {bounds:hall, gazebo:tower, trailPoints, bridge, creekZ, creekHalf, placeLabels:labels} = await load('layout.js');
const {uptPerformers:band} = await load('upt-stage.js');
const {makeWorld} = await load('world.js');
const {faces} = makeWorld([]);
const river = Array.from({length:33}, (_,i)=>{const x=i*3-48; return [x,creekZ(x),creekHalf(x)];});
const stones = faces.filter(f=>f.mat==='plain' && Math.abs(f.c[1]+.033)<.00001).map(f=>f.pts.map(([x,,z])=>[x,z]));
const ground = faces.find(f=>f.mat==='uptFanPaving'), sign = faces.find(f=>f.mat==='concertWaymark');
const floor = {x:ground.c[0],z:ground.c[2],width:ground.w,depth:ground.h};
const s=Math.sin(stage.yaw), c=Math.cos(stage.yaw);
const pierPoints=faces.filter(f=>f.mat==='uptMasonry'&&f.c[1]>.42).flatMap(f=>f.pts)
  .map(([x,,z])=>[c*(x-stage.x)-s*(z-stage.z),s*(x-stage.x)+c*(z-stage.z)]);
const piers=[-1,1].map(side=>{
  const group=pierPoints.filter(([u])=>Math.sign(u)===side), us=group.map(p=>p[0]), vs=group.map(p=>p[1]);
  return [Math.min(...us),Math.min(...vs),Math.max(...us),Math.max(...vs)];
});
console.log(JSON.stringify({stage,chairs,approach,hall,tower,trail:trailPoints(),bridge,river,band,labels,
  stones,floor,piers,sign:[sign.c[0],sign.c[2]]}));
"""


@lru_cache(maxsize=48)
def font(size, family, weight):
    return ImageFont.truetype(str(FONTS / f'Noto{family}CJK-{weight}.ttc'), round(S * size), index=1)


def px(point):
    return tuple(round(v * S) for v in point)


class Plate:
    def __init__(self, color=PAPER):
        self.im = Image.new('RGB', (1600*S, 900*S), color)
        self.d = ImageDraw.Draw(self.im)

    def line(self, pts, color, width=1):
        self.d.line([px(p) for p in pts], fill=color, width=max(1, round(S*width)), joint='curve')

    def poly(self, pts, color, edge=None, width=1):
        self.d.polygon([px(p) for p in pts], fill=color)
        if edge:
            self.line([*pts, pts[0]], edge, width)

    def box(self, bounds, color=None, edge=None, width=1):
        self.d.rectangle(px(bounds), fill=color, outline=edge, width=max(1, round(S*width)))

    def dot(self, p, radius, color, edge=None, width=1):
        x, y = p
        self.d.ellipse(px((x-radius, y-radius, x+radius, y+radius)), fill=color,
                       outline=edge, width=max(1, round(S*width)))

    def label(self, p, value, size=18, color=INK, bold=False, anchor='lm', serif=False, halo=None):
        face = font(size, 'Serif' if serif else 'Sans', 'Bold' if bold else 'Regular')
        self.d.text(px(p), value, anchor=anchor, font=face, fill=color, language='ko',
                    stroke_width=round(S*2.5) if halo else 0, stroke_fill=halo)

    def paste_area(self, layer, bounds):
        box = px(bounds)
        self.im.paste(layer.im.crop(box), box[:2])
        self.box(bounds, edge=RULE)


def arrow(g, start, end, color, size=8, shaft=0):
    dx, dy = end[0]-start[0], end[1]-start[1]
    length = math.hypot(dx, dy)
    dx, dy = dx/length, dy/length
    x, y = end
    if shaft:
        g.line([start, end], color, shaft)
    g.poly([end, (x-size*dx-size*.48*dy, y-size*dy+size*.48*dx),
            (x-size*dx+size*.48*dy, y-size*dy-size*.48*dx)], color)


def ribbon(g, project, points, half, color, loop=False):
    left, right = [], []
    for i, (x, z) in enumerate(points):
        prev = points[(i-1) % len(points)] if loop or i else points[0]
        nxt = points[(i+1) % len(points)] if loop or i+1 < len(points) else points[-1]
        dx, dz = nxt[0]-prev[0], nxt[1]-prev[1]
        k = half/math.hypot(dx, dz)
        left.append(project(x-dz*k, z+dx*k))
        right.append(project(x+dz*k, z-dx*k))
    for i in range(len(points) if loop else len(points)-1):
        j = (i+1) % len(points)
        g.poly([left[i], left[j], right[j], right[i]], color)


def compass(g, x, y, top):
    g.label((x, y), top, 16, MUTED, bold=True, anchor='mm')
    g.poly([(x, y+11), (x-5, y+29), (x, y+25)], INK)
    g.poly([(x, y+11), (x+5, y+29), (x, y+25)], '#98aa9b')


def scale_bar(g, x, y, length, metres):
    g.line([(x, y), (x+length, y)], INK, 2)
    for end in [x, x+length]:
        g.line([(end, y-5), (end, y+4)], INK, 1.4)
    g.label((x+length/2, y-17), f'{metres} m', 15, MUTED, anchor='mm')


def front_corners(stage):
    s, c = math.sin(stage['yaw']), math.cos(stage['yaw'])
    def world(u, v):
        return stage['x']+c*u+s*v, stage['z']-s*u+c*v
    return world


def stage_plot(g, project, d, scale, icons=False):
    stage = d['stage']
    place = front_corners(stage)
    xy = lambda u, v: project(*place(u, v))
    w, h = stage['width']/2, stage['depth']/2
    corners = [xy(-w,-h), xy(w,-h), xy(w,h), xy(-w,h)]
    g.poly(corners, '#d7b79a' if icons else '#bd7b59', '#764e3e', 1.4)
    if icons:
        for u in [-3.65, -2.85, -2.05, -1.25, -.45, .35, 1.15, 1.95, 2.75, 3.55]:
            g.line([xy(u,-h+.12), xy(u,h-.12)], '#c19879', .65)
        for u1,v1,u2,v2 in d['piers']:
            g.poly([xy(u1,v1), xy(u2,v1), xy(u2,v2), xy(u1,v2)], '#a5664c', '#81523d')
    g.line([xy(-w,h), xy(w,h)], '#876044', 2 if icons else 1)
    for singer in d['band']:
        x, y = xy(singer['x'], singer['z'])
        if not icons:
            g.dot((x,y), 1.65, '#f8e8c8')
            continue
        # Coat, hair and guitar are pictograms anchored at each modeled performer's feet.
        g.poly([(x-4.8,y-1.5),(x-10,y+1.9),(x-13,y+9.6),(x-9.8,y+11.4),
                (x+9.8,y+11.4),(x+13,y+9.6),(x+10,y+1.9),(x+4.8,y-1.5)],
               '#'+singer['coat'], '#615142', .95)
        g.dot((x,y-4.2),7.5,'#'+singer['hair'])
        g.dot((x,y-3.3),5.4,'#'+singer['skin'])
        g.poly([(x-6.6,y-4.3),(x-5.5,y-9.4),(x+1,y-10.8),(x+5.8,y-8.4),
                (x+6.2,y-5.0),(x+2,y-6.9),(x-3,y-5.2)],'#'+singer['hair'])
        g.line([(x-3.4,y+8.8),(x+3.4,y+8.8)], '#'+singer['trim'], 1.1)
        if singer.get('instrument') == 'guitar':
            g.dot((x-2,y+8.1), 5.9, '#eaba76', '#6c4d33')
            g.dot((x+1.8,y+6.1), 4.4, '#eaba76')
            g.dot((x+.9,y+6.8), 1.5, '#714a30')
            g.line([(x+3.3,y+5.6),(x+12.2,y-.8)], '#6c4d33', 2.6)


def chairs(g, project, d, scale, close=False):
    for chair in d['chairs']:
        p, r = project(chair['x'], chair['z']), chair['width']*scale/2
        g.dot(p, r, '#a16b48', '#6a4a37', 1.4 if close else .65)
        if close:
            g.dot(p, r*.77, '#b57e53', '#e7c69a', .95)
            g.dot(p, r*.47, '#b57e53', '#92633f', .75)


def fan_image(gallery):
    with Image.open(gallery/'web/assets/upt-fan-paving.webp') as src:
        rgba = src.convert('RGBA')
    toned = ImageOps.colorize(ImageOps.autocontrast(rgba.convert('L'), cutoff=2), '#d4c4aa', '#f5e8cf')
    toned.putalpha(rgba.getchannel('A'))
    return toned


def paving(g, fan, d, project, scale, rotation):
    floor=d['floor']
    img = fan.resize(px((floor['width']*scale,floor['depth']*scale)), Image.Resampling.LANCZOS)
    if rotation:
        img = img.rotate(rotation, Image.Resampling.BICUBIC, expand=True)
    x, y = px(project(floor['x'],floor['z']))
    g.im.paste(img, (x-img.width//2,y-img.height//2), img)


def park(g, d, fan):
    scale = 11.3
    P = lambda x,z: (521+scale*x, 471+scale*z)
    labels, tower, bridge, bounds = d['labels'], d['tower'], d['bridge'], d['hall']
    for x in range(-40,26,5):
        for z in range(-20,30,5):
            a,b = P(x,z)
            g.line([(a-2,b),(a+2,b)], '#dce1d3', .7)
            g.line([(a,b-2),(a,b+2)], '#dce1d3', .7)
    north = [P(x,z-h) for x,z,h in d['river']]
    south = [P(x,z+h) for x,z,h in reversed(d['river'])]
    g.poly(north+south, '#cddfd9')
    g.line(north, '#9cb7ae', 1.25); g.line(south, '#9cb7ae', 1.25)
    for stone in d['stones']:
        g.poly([P(*corner) for corner in stone],'#e1dfcc','#c5c8b5',.6)
    trail = d['trail']
    ribbon(g,P,trail,1.4,'#d5dbcb',True); ribbon(g,P,trail,1.16,'#c4d2c0',True)
    g.line([P(*point) for point in trail+[trail[0]]], TRAIL, 1.8)
    h = bounds
    corners = [P(h['left'],h['back']), P(h['right'],h['back']), P(h['right'],h['front']), P(h['left'],h['front'])]
    g.poly(corners, '#fbf6e8', '#627c6b', 2.5)
    g.line([P(-h['door'],h['front']), P(h['door'],h['front'])], '#fbf6e8', 3)
    g.line([P(-h['door'],h['front']-.28),P(h['door'],h['front']-.28)], '#c0c8b7', 1.4)
    for side in [-1,1]:
        g.line([P(side*(h['right']-1),h['back']+.85),P(side*(h['right']-1),h['front']-.85)], '#dce0cd', 1)
    g.label(P(0,-.2), labels['hall'], 19, INK, True, 'mm')
    x,z,r=tower['x'],tower['z'],tower['half']
    corners=[P(x-r,z-r),P(x+r,z-r),P(x+r,z+r),P(x-r,z+r)]
    g.poly(corners,'#c6b28f','#6b715c',1.8)
    for point in corners:
        g.line([point,P(x,z)],'#8c8268',1)
        g.dot(point,1.6,'#5d6757')
    bridge_x, a, b = bridge['x'], bridge['start'], bridge['end']
    r=bridge['half']
    g.poly([P(bridge_x-r,a),P(bridge_x+r,a),P(bridge_x+r,b),P(bridge_x-r,b)], '#ccb390', '#8a785f', 1.25)
    for i in range(1,13):
        v=a+(b-a)*i/13
        g.line([P(bridge_x-r,v),P(bridge_x+r,v)], '#ac9576', .65)
    route=d['approach']
    ribbon(g,P,route,.83,'#d4b295')
    st=d['stage']; world=front_corners(st)
    paving(g,fan,d,P,scale,math.degrees(st['yaw']))
    stage_plot(g,P,d,scale); chairs(g,P,d,scale)
    path=[P(*point) for point in route]
    g.line(path,BRICK,2.7)
    g.dot(path[0],4.8,PAPER,BRICK,1.9)
    arrow(g,path[2],path[3],BRICK,8.5)
    arrow(g,path[-2],path[-1],BRICK,8)
    sx,sy=P(*d['sign'])
    g.box((sx-9,sy-4.6,sx+9,sy+4.6),'#586b54')
    arrow(g,(sx+5,sy),(sx-5,sy),'#fff3d7',4.3,1.05)
    compass(g,84,263,'북')
    g.label((80,409),labels['upt'],24,BRICK,True)
    stage_tip=P(*world(st['width']/2,-st['depth']/2))
    g.line([(83,430),(stage_tip[0]-12,430),stage_tip],BRICK,1.3)
    g.dot(stage_tip,2.5,BRICK)
    g.label((518,270),labels['loop'],17,MUTED,True,'mm',halo=BOARD)
    g.line([(518,286),P(0,min(z for _,z in trail))],TRAIL,1.25)
    g.label((264,619),labels['gazebo'],17,INK,True,'rm',halo=BOARD)
    g.line([(270,619),(279,619),P(x-tower['half'],z+.45)], '#75836f', 1.15)
    g.label((645,681),labels['river'],16,'#416a61',True,'mm')
    g.line([P(bridge_x-r,b),(489,727),(478,727)], '#8a785f', 1.1)
    g.label((470,726),labels['creek'],16,MUTED,True,'rm',halo=BOARD)
    return scale


def audience(g, d, fan):
    scale, cx, cy = 46.5,1184,355
    st=d['stage']; s,c=math.sin(st['yaw']),math.cos(st['yaw'])
    def P(x,z):
        dx,dz=x-st['x'],z-st['z']
        return cx+scale*(c*dx-s*dz),cy+scale*(s*dx+c*dz)
    def local(u,v):
        return cx+scale*u,cy+scale*v
    route=d['approach']
    ribbon(g,P,route,.83,'#e8dfcb')
    paving(g,fan,d,P,scale,0)
    stage_plot(g,P,d,scale,True)
    chairs(g,P,d,scale,True)
    g.line([P(*point) for point in route],BRICK,2)
    for i in range(22):
        start=6.84-i*.203
        if start<2.44: break
        g.line([local(0,start),local(0,start-.098)],BRICK,2)
    arrow(g,local(0,2.70),local(0,2.36),BRICK,9)
    compass(g,1511,263,'서')
    g.label((848,309),'찬양 무대',20,INK,True)
    stage_tip=local(-st['width']/2,-st['depth']/2+.32)
    g.line([(851,331),(stage_tip[0]-17,331),stage_tip],'#847661',1.25)
    leader=next(p for p in d['band'] if p.get('instrument')=='guitar')
    lx,ly=local(leader['x'],leader['z'])
    g.label((lx,265),'기타 리더',18,INK,True,'mm')
    g.line([(lx,285),(lx,ly-17)],'#796b52',1.15)
    rows={i:sorted([ch for ch in d['chairs'] if ch['row']==i],key=lambda ch:P(ch['x'],ch['z'])[0]) for i in [1,2]}
    for row, prefix, ch, tx, ty in [(1,'앞줄',rows[1][-1],1412,452),(2,'뒷줄',rows[2][-3],1405,646)]:
        x,y=P(ch['x'],ch['z']); r=ch['width']*scale/2
        g.line([(x+r+2,y),(tx-16,ty),(tx-5,ty)],'#937d61',1.35)
        g.label((tx,ty-1),f'{prefix} {len(rows[row])}석',19,INK,True,halo=BOARD)
    g.line([local(.05,7.06),(cx+25,738),(cx+44,738)],BRICK,1.2)
    g.label((cx+52,737),'중앙 통로',19,BRICK,True,halo=BOARD)
    return scale


def main():
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument('--gallery',type=Path,default=Path(os.environ.get('DCM_GALLERY_ROOT', HERE.parents[1]/'gallery')))
    args.add_argument('--output',type=Path,default=HERE.parent/'images/upt-concert-guide.png')
    cfg=args.parse_args()
    gallery=cfg.gallery.resolve()
    d=json.loads(subprocess.check_output(['node','--input-type=module','-e',READ_WORLD,str(gallery)], text=True))
    fan=fan_image(gallery)
    out=Plate()
    out.label((48,68),'UPT 공연장 관람 안내',50,INK,True,serif=True)
    out.label((1552,75),'DCM 어워즈 미술관',20,MUTED,True,'rm')
    out.line([(48,117),(1552,117)],INK,1.6)
    out.label((48,159),'공원에서 찾아가기',31,INK,True,serif=True)
    out.label((816,159),'객석에서 무대 보기',31,INK,True,serif=True)
    out.label((48,201),'감람나무 망대 앞 표지를 따라 망대 북쪽을 돌아가세요.',19,MUTED)
    out.label((816,201),'동쪽 입구에서 들어가면 서쪽 무대가 정면에 보입니다.',19,MUTED)
    panel=Plate(BOARD); left_scale=park(panel,d,fan); out.paste_area(panel,LEFT)
    panel=Plate('#f5f2e9'); right_scale=audience(panel,d,fan); out.paste_area(panel,RIGHT)
    y=825
    out.line([(49,y),(92,y)],BRICK,3); arrow(out,(73,y),(92,y),BRICK,8)
    out.label((103,y),'공연장 가는 길',18,INK,True)
    out.line([(266,y),(302,y)],'#c4d2c0',10); out.line([(266,y),(302,y)],TRAIL,1.8)
    out.label((315,y),'둘레길',18,INK,True)
    scale_bar(out,LEFT[2]-10*left_scale,y+4,10*left_scale,10)
    out.label((816,y),'총 20석',18,INK,True)
    out.line([(894,y-8),(894,y+8)],RULE,1)
    out.label((909,y),'의자 옆에서 ‘앉기’ 또는 F 키를 누르세요.',18,INK)
    scale_bar(out,RIGHT[2]-2*right_scale,y+4,2*right_scale,2)
    cfg.output.parent.mkdir(parents=True,exist_ok=True)
    out.im.resize((3200,1800),Image.Resampling.LANCZOS).save(cfg.output,dpi=(300,300),optimize=True)


if __name__=='__main__':
    main()
