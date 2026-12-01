"""Generate the game hit test and the map artwork from the same normalized polygons."""
from pathlib import Path
import json
import sys
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent
rows=json.loads((ROOT/'geometry.json').read_text())
# Keep the text (and coastline) in physical floor-tile proportions; the game uses square UVs.
W,H=720,1044
for row in rows:
    if row['id']=='seoul':row['color']='#8CA2AF'
    if row['id']=='busan':row['color']='#BF8E7C'

def js_num(n): return f'{n:.5f}'.rstrip('0').rstrip('.')
def js_pt(p): return '['+','.join(js_num(n) for n in p)+']'
js=['// North-up floor mosaic. UV origin is the north-west corner of the entire stone frame.',
    '// Geometry adapted from public-domain Natural Earth Admin 1 v4.1.0 (QGIS world map).',
    '// A district may contain several islands or an interior ring, such as Seoul inside Gyeonggi.',
    'export const districts = [']
for d in rows:js.append(f"  {{id:'{d['id']}', label:'{d['label']}', u:{js_num(d['u'])}, v:{js_num(d['v'])}}},")
js+= ['];','','// Each polygon consists of one exterior ring followed by zero or more holes.', 'export const districtShapes = {']
for d in rows:
    js.append(f"  {d['id']}: [")
    for poly in d['polygons']:
        js.append('    [')
        for ring in poly:
            js.append('      [')
            for i in range(0,len(ring),6): js.append('        '+','.join(js_pt(p) for p in ring[i:i+6])+',')
            js.append('      ],')
        js.append('    ],')
    js.append('  ],')
js+= ['};', '''
const patches = districts.flatMap(({id}) => districtShapes[id].map(rings => {
  const outer = rings[0];
  return {
    id, rings,
    west: Math.min(...outer.map(p => p[0])), east: Math.max(...outer.map(p => p[0])),
    north: Math.min(...outer.map(p => p[1])), south: Math.max(...outer.map(p => p[1]))
  };
}));

// 0 is an edge, 1 is the interior and -1 is the exterior.
function ringLocation(ring, u, v) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[j], [c, d] = ring[i];
    if (Math.abs((u-a)*(d-b)-(v-b)*(c-a)) < 1e-12 &&
        u >= Math.min(a,c) && u <= Math.max(a,c) && v >= Math.min(b,d) && v <= Math.max(b,d)) return 0;
    if ((b > v) !== (d > v) && u < a + (v-b)*(c-a)/(d-b)) inside = !inside;
  }
  return inside ? 1 : -1;
}

export function districtAtUV(u, v) {
  if (!Number.isFinite(u) || !Number.isFinite(v)) return null;
  for (const patch of patches) {
    if (u < patch.west || u > patch.east || v < patch.north || v > patch.south) continue;
    const [outer, ...holes] = patch.rings;
    if (ringLocation(outer, u, v) >= 0 && holes.every(r => ringLocation(r, u, v) < 0)) return patch.id;
  }
  return null;
}
''']
(ROOT.parents[1]/'web/district-map.js').write_text('\n'.join(js))

def shape_path(polys):
    paths=[]
    for poly in polys:
        for ring in poly:
            paths.append('M'+' '.join(f'{u*W:.4f},{v*H:.4f}' for u,v in ring)+'Z')
    return ' '.join(paths)
svg=['''<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="720" height="1044" viewBox="0 0 720 1044">
<title>9지부의 뜰 · 대한민국 지부 지도</title>
<desc>위쪽이 북쪽입니다. 보행을 위해 서울과 부산을 넓힌 아홉 지부 안내 지도입니다.</desc>
<defs>
 <linearGradient id="stone" x1="0" x2=".8" y1="0" y2="1"><stop stop-color="#e1d5bb"/><stop offset=".56" stop-color="#f1e8d5"/><stop offset="1" stop-color="#d7c9ac"/></linearGradient>
 <linearGradient id="sea" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#c1d0cc"/><stop offset=".55" stop-color="#aec2c0"/><stop offset="1" stop-color="#9ab2b5"/></linearGradient>
 <pattern id="mosaic" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M0 .5H24 M.5 0V24" fill="none" stroke="#526565" stroke-opacity=".052" stroke-width=".65"/><path d="M0 1.2H24 M1.2 0V24" fill="none" stroke="#fbf2da" stroke-opacity=".11" stroke-width=".55"/></pattern>
 <clipPath id="ocean"><path d="M31 18H689L702 31V1013L689 1026H31L18 1013V31Z"/></clipPath>''']
for d in rows:svg.append(f'<path id="shape-{d["id"]}" fill-rule="evenodd" d="{shape_path(d["polygons"])}"/>')
svg+=['''</defs>
<rect width="720" height="1044" fill="url(#stone)"/>
<rect x="4" y="4" width="712" height="1036" fill="none" stroke="#aa987a" stroke-width="1.4"/>
<path d="M29 15H691L705 29V1015L691 1029H29L15 1015V29Z" fill="#a99879"/>
<path d="M31 18H689L702 31V1013L689 1026H31L18 1013V31Z" fill="url(#sea)"/>
<g clip-path="url(#ocean)">
  <g fill="none" stroke="#eef1df" stroke-width="1" opacity=".32">''']
for x in range(65,703,105):svg.append(f'<path d="M{x+26} 12Q{x-8} 504 {x+26} 1032"/>')
for y in range(69,1025,112):svg.append(f'<path d="M12 {y}Q355 {y+20} 710 {y}"/>')
svg+=['</g>', '<g fill="none" stroke-linecap="round" stroke-linejoin="round">']
for width,color in [(11,'#9bb3b0'),(5.3,'#e1e7d9')]:
    for d in rows:svg.append(f'<use xlink:href="#shape-{d["id"]}" stroke="{color}" stroke-width="{width}"/>')
svg+=['</g>']
for d in rows:
    svg.append(f'<use xlink:href="#shape-{d["id"]}" fill="{d["color"]}" stroke="#f3ecd5" stroke-width="1.65" stroke-linejoin="round"/>')
svg+=['<rect width="720" height="1044" fill="url(#mosaic)"/>',
'''<g font-family="Noto Sans CJK KR, sans-serif" fill="#435b5b">
 <text x="52" y="71" font-weight="700" font-size="29" letter-spacing=".7">9지부의 뜰</text>
 <path d="M54 84H113" fill="none" stroke="#5e7672" stroke-width="1.8"/>
</g>
<g transform="translate(649,78)">
 <text x="0" y="-22" font-family="Noto Sans CJK KR, sans-serif" fill="#465c5e" font-size="13" font-weight="600" text-anchor="middle">북</text>
 <path d="M0 -14L6 12 0 8 -6 12Z" fill="#4d6468"/><path d="M0 -14L6 12 0 8Z" fill="#e9eadb"/>
</g>
<g text-anchor="middle" font-family="Noto Serif CJK KR, serif" font-size="17" font-weight="500" fill="#506d73" fill-opacity=".81" letter-spacing="3.2">
 <text x="74" y="480">서해</text><text x="650" y="422">동해</text><text x="515" y="864">남해</text>
</g>
<g font-family="Noto Sans CJK KR, sans-serif" font-weight="700" fill="#233638" text-anchor="middle">''']
for d in rows:
    x,y=d['u']*W,d['v']*H
    size=19 if d['id'] in ['seoul','busan','jeju'] else 25
    svg.append(f'<text x="{x:.2f}" y="{y+size*.34:.2f}" font-size="{size}" letter-spacing=".6">{escape(d["label"])}</text>')
svg+=['</g>\n</g>\n</svg>']
(ROOT.parent/'district-map.svg').write_text('\n'.join(svg))

# Rasterization is optional when editing the walkable geometry only.
if __name__ == '__main__' and '--texture' in sys.argv:
    from subprocess import run
    from tempfile import TemporaryDirectory
    from PIL import Image
    with TemporaryDirectory() as temp:
        png = Path(temp) / 'district-map.png'
        run(['inkscape', str(ROOT.parent/'district-map.svg'), '--export-width=1440',
             '--export-filename='+str(png)], check=True)
        with Image.open(png) as im:
            im.convert('RGB').resize((1024,2048),Image.Resampling.LANCZOS).save(
                ROOT.parents[1]/'web/assets/district-map.webp', quality=90,method=6)
