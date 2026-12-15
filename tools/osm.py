from pathlib import Path
import xml.etree.ElementTree as ET, sys, math
sys.path.insert(0,'.deps')
from shapely.geometry import LineString,Polygon,Point,box
from shapely.ops import linemerge, unary_union, polygonize
import shapely
from pyproj import Transformer
tr=Transformer.from_crs(4326,25832,always_xy=True)
ox,oy=tr.transform(10.224,56.165)
def coord(n):
    x,y=tr.transform(float(n.get("lon")),float(n.get("lat")))
    return (round(x-ox,2),round(oy-y,2))
def tags(w):return {t.get("k"):t.get("v") for t in w.findall("tag")}
root=ET.parse("data/island.osm")
nodes={n.get('id'):coord(n) for n in root.findall('node')}
points=[(nodes[n.get('id')],tags(n)) for n in root.findall('node') if n.find('tag') is not None]
ways={w.get('id'):([nodes[n.get('ref')] for n in w.findall('nd')],tags(w)) for w in root.findall('way')}
rels=[([(n.get("ref"),n.get("role")) for n in r.findall('member') if n.get('type')=='way'],tags(r)) for r in root.findall("relation")]
if __name__=="__main__":
    print(ox,oy)
    for k,(p,t) in ways.items():
        if len(p)<2:continue
        l=LineString(p)
        if t.get('natural') in ('coastline','water') or 'building' in t and Polygon(p).area>400 and l.centroid.x>-450:
            print(k,*map(round,l.centroid.coords[0]),t.get('name',''), t.get('building',''),t.get('building:levels',''),t.get('height',''), t.get('natural',''),round(l.length),len(p))
    print('relations')
    for m,t in rels:
        if 'building' in t or 'natural' in t:print(t.get('name'),len(m),t.get('natural'),t.get('building'), t.get('building:levels'),m[:1])
    for p,t in points:
        if t.get('name') in ['Isbjerget','Lighthouse','Havnebadet','AARhus']: print(p,t)

