"""Derive the 9-branch walkable map from the packaged Natural Earth Admin 1 layer.

Input: QGIS resources/data/world_map.gpkg, based on Natural Earth 1:10m 4.1.0.
Run /usr/bin/python3 derive_geometry.py from this directory (GDAL/OGR with GEOS).
"""
from pathlib import Path
import json
from osgeo import ogr, osr

ogr.UseExceptions()
ROOT = Path(__file__).resolve().parent
W, H = 720, 1044
LAYERS = [
    ('gyeonggi','경기',['Gyeonggi','Incheon'],(981,1908),'#ABB981'),
    ('chungcheong','충청',['South Chungcheong','North Chungcheong','Daejeon','Sejong'],(980,1840),'#D7B977'),
    ('honam','호남',['North Jeolla','South Jeolla','Gwangju'],(955,1703),'#7FA796'),
    ('busan','부산',['Busan'],(1139,1700),'#A77670'),
    ('gangwon','강원',['Gangwon'],(1070,1968),'#8EADBA'),
    ('jeju','제주',['Jeju'],(914,1488),'#BC945F'),
    ('gyeongnam','경남',['South Gyeongsang','Ulsan'],(1062,1704),'#CD9C83'),
    ('seoul','서울',['Seoul'],(953,1952),'#788C9B'),
    ('daegyeong','대경',['North Gyeongsang','Daegu'],(1113,1816),'#B6A0B0')]

def crs(epsg):
    s=osr.SpatialReference(); s.ImportFromEPSG(epsg)
    s.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    return s

def polygon_parts(g):
    if g.GetGeometryName()=='POLYGON':
        yield g
    else:
        for c in g:
            if c.GetGeometryName() in ('POLYGON','MULTIPOLYGON','GEOMETRYCOLLECTION'):
                yield from polygon_parts(c)

def merged(parts):
    m=ogr.Geometry(ogr.wkbMultiPolygon)
    for feat in parts:
        for poly in polygon_parts(feat): m.AddGeometry(poly)
    return m.UnionCascaded()

def norm(x,y):
    return [round((360+(x-1021000)*.00160)/W,5),round((88+(2070000-y)*.00146)/H,5)]

db=ogr.Open('/usr/share/qgis/resources/data/world_map.gpkg')
layer=db.GetLayerByName('states_provinces'); layer.SetAttributeFilter("iso_a2='KR'")
proj=osr.CoordinateTransformation(crs(4326),crs(5179))
by_name={}
for f in layer:
    geom=f.GetGeometryRef().Clone();geom.Transform(proj); by_name[f['name']]=geom
assert set(by_name)=={n for _,_,ns,*_ in LAYERS for n in ns}
original={code:merged(by_name[n] for n in names) for code,_,names,*_ in LAYERS}
land=merged(original.values())
# Seoul and Busan need at least a character-width approach on this small floor.
# Their inlaid polygons grow only onto land, replacing the corresponding area in adjacent districts.
seoul=original['seoul'].Buffer(12500,6).Intersection(land)
busan=original['busan'].Buffer(19200,6).Intersection(land)
data=[]
for code,name,_,xy,col in LAYERS:
    if code=='seoul': geom=seoul
    elif code=='busan': geom=busan
    else: geom=original[code].Difference(seoul).Difference(busan)
    parts=[]
    for p in polygon_parts(geom):
        area=p.GetArea();xmin,xmax,ymin,ymax=p.GetEnvelope()
        if area<30e6:continue
        if (xmin+xmax)/2<839000 or (xmin+xmax)/2>1210000:continue
        rings=[]
        for r in p:
            pts=[]
            for x,y,*_ in r.GetPoints():
                v=norm(x,y)
                if not pts or pts[-1]!=v:pts.append(v)
            if pts[0]==pts[-1]:pts.pop()
            if len(pts)>2:rings.append(pts)
        if rings:parts.append(rings)
    xy=norm(xy[0]*1000,xy[1]*1000)
    data.append({'id':code,'label':name,'u':xy[0],'v':xy[1],'color':col,'polygons':parts})
(ROOT/'geometry.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
print([(d['id'],len(d['polygons']),sum(len(r) for p in d['polygons'] for r in p)) for d in data])
