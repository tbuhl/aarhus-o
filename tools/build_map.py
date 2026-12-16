"""Compile the Aarhus Ø OpenStreetMap extract into local metres, +z south."""
from osm import *
from shapely.geometry.polygon import orient
from shapely.ops import nearest_points
from collections import defaultdict
import json, random
random.seed(13)
U=unary_union
def pieces(g):
    if g.geom_type=='Polygon':
        if g.area>.04: yield orient(g,1)
    elif hasattr(g,'geoms'):
        for sub in g.geoms:yield from pieces(sub)
def xy(c):return [round(float(c[0]),3),round(float(c[1]),3)]
def poly(p):return [[xy(q) for q in r.coords[:-1]] for r in [p.exterior,*p.interiors]]
def shape(g):return [poly(p) for p in pieces(g.simplify(.025))]
def number(t,k,d):
    try:return float(t[k].replace(' m',''))
    except:return d
islands=[Polygon(ways[k][0]) for k in ['132739715','886398314','1177804640']]
land=U(islands)
def relation(m):
    def group(role):
        ls=[LineString(ways[k][0]) for k,r in m if r==role and k in ways]
        return U(list(polygonize(ls)))
    return group('outer').difference(group('inner'))
bath=next(relation(m) for m,t in rels if t.get('name')=='Havnebadet')
data={'islands':shape(land),'bath':shape(bath)}
base=[];parts=[]
for m,t in rels:
    if 'building' in t:
        for i,p in enumerate(pieces(relation(m))):
            if land.contains(p.representative_point()):base.append((t.get('name','')+str(i),p,t))
for k,(p,t) in ways.items():
    if len(p)<4 or not ('building' in t or 'building:part' in t):continue
    for g in pieces(Polygon(p).buffer(0)):
        if not land.contains(g.representative_point()):continue
        if 'building:part' in t: parts.append((k,g,t))
        elif t.get('building') not in ['roof','carport'] and t.get('location')!='underground' and number(t,'min_height',0)<2.5:base.append((k,g,t))
buildings=[]; ice=[];solids=[]
for k,g,t in base:
    name=t.get('name','')
    iceblock=k in ['224484868','224484869','224484870','212451983']
    style='clay' if name in ['Nicolinehus','Thitshus','Kampanilen','Teaterkarreen','Hotelkarreen','Havnehusene','Kanalhusene'] or k.startswith('44673') else 'white' if t.get('building:colour')=='white' or name in ['SHiP','Z-huset','AARhus','Kanalhuset','Promenadehuset','Irmahus'] else 'glass' if name in ['Navitas','Bestseller'] or t.get('building') in ['commercial','office'] else 'slate' if g.area>280 else 'hut'
    if name=='Lighthouse':style='tower'
    if iceblock:style='ice'
    if 'P77'==name:style='warehouse'
    levels=int(number(t,'building:levels',{'Kampanilen':20,'Teatret Gruppe 38':3,'Aarhus Internationale Sejlsportscenter':3,'Z-huset':9,'SHiP':9,'P77':2,'Søsporten':2,'Irmahus':3,'Aarhus Søfartsmuseum':2,'Maskinrummet':2,'Thitshus':7}.get(name,7 if g.area>460 else 1 if g.area<250 else 3)))
    if name=='Lighthouse':levels=45
    if name=='Kampanilen':
        levels=19
        g=shapely.affinity.rotate(box(179.69,101,201.69,123),-.116,origin=(190.69,112),use_radians=True)
    solids.append(g)
    steps=defaultdict(list)
    for kid,pg,pt in parts:
        if not g.intersects(pg) or pg.intersection(g).area<pg.area*.55:continue
        if iceblock:
            ice.append([kid,poly(pg)[0],number(pt,'height',30),number(pt,'building:levels',1)*3.2,number(pt,'roof:direction',-1)])
            continue
        n=int(number(pt,'building:levels',0))
        if n>levels:steps[n].append(pg)
    if iceblock:levels=1
    scale=number(t,'height',levels*3.23)/levels
    # Merge nested parts into non-overlapping vertical stories, avoiding coincident walls.
    tiers=[[0,levels,shape(g)]]
    last=levels
    for n in sorted(steps):
        pg=U([p for j,ps in steps.items() if j>=n for p in ps]).intersection(g)
        tiers.append([last,n,shape(pg)])
        last=n
    buildings.append([style,name,round(scale,4),tiers])
for k,g,t in parts:
    if k in ['1256797499','1256797500'] and not any(i[0]==k for i in ice):
        ice.append([k,poly(g)[0],27,9,number(t,'roof:direction',-1)])
        solids.append(g)
data.update(blocks=buildings,ice=ice)
walls=U(solids).buffer(.02)
road=[];path=[];green=[];wood=[bath];bridge=[];piers=[];lines=[];lamps=[];boats=[];rails=[];streets=[];parking=[]
for k,(p,t) in ways.items():
    if len(p)<2:continue
    l=LineString(p)
    if not land.buffer(100).intersects(l):continue
    if len(p)>=4 and p[-1]==p[0]:
        g=Polygon(p).buffer(0)
        if t.get('landuse') in ['meadow','grass','village_green'] or t.get('leisure') in ['park','garden'] or t.get('natural') in ['scrub','grassland']:green.append(g)
        if t.get('amenity')=='parking' and t.get('parking') not in ['underground','multi-storey']:parking.append(g)
    if t.get('man_made')=='pier' and land.distance(l)<5 and l.length>10:
        pier=Polygon(p).buffer(0) if l.is_ring else l.buffer(1.25,cap_style='square')
        if l.is_ring:
            a,b=nearest_points(pier,land)
            if a.distance(b)>.1:pier=U([pier,LineString([a,b]).buffer(1.22,cap_style='square')])
            l=max([LineString([a,b]) for a,b in zip(p,p[1:])],key=lambda q:q.length)
        wood.append(pier);piers.append(pier)
        for side in (-1,1):
            for i in range(5,int(l.length)-1,5):
                a=l.interpolate(i);b=l.interpolate(i+.5)
                ang=math.atan2(b.y-a.y,b.x-a.x)+side*math.pi/2
                pos=Point(a.x+6.6*math.cos(ang),a.y+6.6*math.sin(ang))
                if pos.distance(land)>5 and random.random()<.78 and all(pos.distance(Point(b[:2]))>4.5 for b in boats):
                    boats.append([*xy(pos.coords[0]),round(ang,3)])
    if 'highway' not in t or 'tunnel' in t or t.get('location')=='underground' or t.get('level','0')!='0':continue
    h=t['highway']
    main=h in ['residential','service','tertiary','unclassified','living_street','tertiary_link']
    if not main and h not in ['footway','steps','cycleway','path','pedestrian']:continue
    w=number(t,'width',{'tertiary':7.4,'service':4,'residential':5.7,'unclassified':5,'living_street':4.8,'pedestrian':4,'cycleway':2.5}.get(h,1.9))
    if h=='tertiary' and t.get('oneway')=='yes':w=4.2
    if 'bridge' in t and l.centroid.x>0 and land.distance(Point(p[0]))<4 and land.distance(Point(p[-1]))<4:
        half=w*.5+(1.75 if main else .65)
        bridge.append(l.buffer(half,cap_style='square'))
        for s in [-1,1]:
            edge=l.offset_curve(s*(half-.13))
            if edge.geom_type=='LineString':rails.append([xy(q) for q in edge.coords])
    if not l.intersects(land):continue
    if main and 'name' in t:streets.append([t['name'],p])
    g=Polygon(p).buffer(0) if t.get('area')=='yes' and l.is_ring else l.buffer(w/2,quad_segs=3)
    if main:road.append(g)
    else:path.append(g)
    if not main:continue
    if w>=5.5 and t.get('oneway')!='yes' and l.length>10:
        for i in range(2,int(l.length)-2,6):lines.append([xy(l.interpolate(j).coords[0]) for j in (i,i+2.35)])
    if h in ['tertiary','residential','unclassified','living_street'] or t.get('name')=='Kystpromenaden':
        for i in range(6,int(l.length),26):
            a=l.interpolate(i);b=l.interpolate(i+.5)
            ang=math.atan2(b.y-a.y,b.x-a.x)
            pos=Point(a.x-math.sin(ang)*(w/2+.68),a.y+math.cos(ang)*(w/2+.68))
            if land.contains(pos) and walls.distance(pos)>1:lamps.append([*xy(pos.coords[0]),ang])
bridges=U(bridge); decks=U(wood)
ground=U([land,bridges,decks]).buffer(.035).buffer(-.035)
roads=U(road).intersection(ground)
paths=U(path).intersection(ground).difference(roads)
grass=U(green).intersection(land).difference(U([paths,roads,walls]))
data.update(roads=shape(roads),paths=shape(paths),grass=shape(grass),parking=shape(U(parking).intersection(land)),bridges=shape(bridges),piers=shape(U(piers)),rails=rails,lamps=lamps,boats=boats,lines=[l for l in lines if roads.contains(LineString(l))],streets=streets)
trees=[];benches=[];bins=[];rings=[];bikes=[];cafes=[]
obstacles=[];lowProps=[]
for p,t in points:
    if t.get('amenity') in ['cafe','bar','restaurant','fast_food'] and 'name' in t and land.contains(Point(p)):
        cafes.append([*p,t['name']])
    if not land.contains(Point(p)) or walls.distance(Point(p))<.32:continue
    if t.get('emergency')=='life_ring':
        a=Point(p);b=nearest_points(a,land.boundary)[1]
        ang=math.atan2(b.y-a.y,b.x-a.x)+math.pi/2
        rings.append([*p,round(ang,4)])
        obstacles.append(a.buffer(.32,quad_segs=3))
    if t.get('amenity')=='bicycle_parking':
        r=-.79 if p[0]<150 else .68
        rack=shapely.affinity.rotate(box(-1.5,-.88,1.5,.88),r,use_radians=True)
        rack=shapely.affinity.translate(rack,*p)
        if land.contains(rack) and not rack.intersects(U([walls,roads])):
            bikes.append([*p,r])
            lowProps.append(rack)
    if t.get('natural')=='tree':
        trees.append(p);obstacles.append(Point(p).buffer(.125,quad_segs=2))
    if t.get('amenity')=='bench':
        a=Point(p);b=nearest_points(a,land.boundary)[1]
        ang=math.atan2(b.y-a.y,b.x-a.x)-math.pi/2
        benches.append([*p,round(ang,4)])
        v=[.86*math.cos(ang),.86*math.sin(ang)]
        lowProps.append(LineString([(p[0]+s*v[0],p[1]+s*v[1]) for s in [-1,1]]).buffer(.28,quad_segs=2))
    if t.get('amenity')=='waste_basket':bins.append(p)
for x,z,*_ in lamps:obstacles.append(Point(x,z).buffer(.15,quad_segs=2))
for p in bins:lowProps.append(Point(p).buffer(.15,quad_segs=2))
for r in rails:obstacles.append(LineString(r).buffer(.06))
bollards=[]
for island in data['islands']:
    for ring in island:
        for a,b in zip(ring,ring[1:]+ring[:1]):
            length=math.dist(a,b)
            if length<=13:continue
            dx=(b[0]-a[0])/length;dz=(b[1]-a[1])/length
            j=6
            while j<length-2:
                pt=Point(a[0]+j*dx-.59*dz,a[1]+j*dz+.59*dx)
                bollards.append(xy(pt.coords[0]))
                j+=13
# Keep the plaza, harbour and mainland out of the parking population.
allowed=land.buffer(-2).difference(U([walls,paths,roads,grass,*obstacles,*lowProps]).buffer(.48))
shapely.prepare(allowed)
cars=[];slots=[]
for lot in pieces(U(parking).intersection(land)):
    if lot.area<45:continue
    q=lot.minimum_rotated_rectangle.exterior.coords
    start,end=max(zip(q,q[1:]),key=lambda ab:math.dist(*ab))
    angle=math.atan2(end[1]-start[1],end[0]-start[0])
    origin=lot.centroid.coords[0]
    rect=shapely.affinity.rotate(lot,-angle,origin=origin,use_radians=True)
    left,top,right,bottom=rect.bounds
    for row in range(max(1,math.floor((bottom-top+5.8)/10.9))):
        z=top+2.7+row*10.9
        for i in range(math.floor((right-left)/2.77)):
            x=left+(i+.5)*2.77
            if not rect.contains(box(x-1.13,z-2.37,x+1.13,z+2.37)):continue
            pt=shapely.affinity.rotate(Point(x,z),angle,origin=origin,use_radians=True)
            a,b=pt.coords[0];r=angle+math.pi*.5
            area=shapely.affinity.rotate(box(a-2.46,b-1.16,a+2.46,b+1.16),r,use_radians=True)
            if not allowed.contains(area):continue
            slots.append([*xy((a,b)),round(r,5)])
            if random.random()>.64:continue
            yaw=r+random.uniform(-.041,.041)+random.choice([0,math.pi])
            length=random.choice([4.02,4.35,4.52,4.73])
            cars.append([*xy((a,b)),round(yaw,5),length])
            lowProps.append(shapely.affinity.rotate(box(a-length/2,b-.96,a+length/2,b+.96),yaw,use_radians=True))
data.update(cars=cars,slots=slots,bollards=bollards)
# Dokk1 rooftop outline. Its raised loop and stairways are generated in local metres.
south=ET.parse('data/south.osm')
ns={n.get('id'):coord(n) for n in south.findall('node')}
data['dokk']={}
for e in south.findall('way'):
    key={'228359196':'cap','522107979':'glass','522107984':'lower'}.get(e.get('id'))
    if key:data['dokk'][key]=poly(Polygon([ns[n.get('ref')] for n in e.findall('nd')]).simplify(.4))
# Build non-playable scenery on the actual coast, independent of the island nav.
coast=[]
for key in ('133512314','133512343','172574258','1195564925'):
    coast.extend(ways[key][0])
shore=Polygon(coast+[(-1500,-1680),(-1650,3200)]).buffer(0).intersection(box(-1570,-1530,1800,2320)).difference(land.buffer(.4))
data['shore']=shape(shore.simplify(.35))
allWays=dict(ways)
for e in south.findall('way'):
    allWays[e.get('id')]=([ns[n.get('ref')] for n in e.findall('nd')],tags(e))
context=[]
for key,(p,t) in allWays.items():
    if 'building' not in t or len(p)<4 or t['building'] in ('roof','carport'):continue
    g=Polygon(p).buffer(0)
    if g.area<44 or not shore.contains(g.representative_point()) or g.distance(Point(-589,1290))<110:continue
    levels=number(t,'building:levels',random.choice([3,4,5,6]) if g.area>200 else 2)
    h=number(t,'height',levels*3.1)
    for bit in pieces(g.simplify(.42)):context.append([poly(bit),round(h,1)])
data['context']=context
# Populate only dry, open areas along the opposite bank. These trees and
# vehicles are scenery and do not belong in the island collision database.
facades=U([Polygon(o[0],o[1:]) for o,h in context])
openBank=shore.difference(facades).difference(Point(-589,1290).buffer(114))
space=openBank.buffer(-2)
bankTrees=[];bankCars=[]
for strip in pieces(shore):
    path=strip.exterior
    for d in range(0,int(path.length)-2,7):
        a,b=path.interpolate(d),path.interpolate(d+2)
        r=math.atan2(b.y-a.y,b.x-a.x)
        def inset(t):
            return Point(a.x-t*math.sin(r),a.y+t*math.cos(r))
        if a.x>90 or not -620<a.y<1440:continue
        if d%14==0 and random.random()<.9 and space.contains(inset(5)):
            bankTrees.append(xy(inset(5).coords[0]))
        if a.x<-425 and random.random()<.60:
            p=inset(12)
            if space.contains(p) and all(p.distance(Point(*q[:2]))>6 for q in bankCars):
                bankCars.append([*xy(p.coords[0]),round(r,4),random.choice([4.3,4.6,4.8])])
for i in range(800):
    z=random.uniform(-950,1490)
    x=random.uniform(-830,-716)+max(0,-z)*.34
    if i%2==0:
        z=random.uniform(-1230,-470)
        x=-180-(z+520)*.61-random.uniform(0,98)
    if space.contains(Point(x,z)):bankTrees.append(xy([x,z]))
data.update(bankTrees=bankTrees,bankCars=bankCars)

nav=ground.buffer(-.32,quad_segs=2).difference(U([walls,*obstacles]).buffer(.29,quad_segs=2))
zones=sorted(pieces(nav),key=lambda p:-p.area)
print('components',[(round(g.area),xy(g.centroid.coords[0])) for g in zones[:10]])
data.update(nav=shape(zones[0]),trees=trees,benches=benches,bins=bins,rings=rings,bikes=bikes,cafes=cafes)
for p in [(383,58),(410,52),(391,65),(310,22),(305,14),(465,-30),(513,-62),(70,119),(55,135),(-120,-10),(102,-480),(317,345),(11,70),(-360,400),(-560,715),(285,-165),(320,-201),(29,-160),(110,-270)]:
    a=Point(p);b=nearest_points(a,zones[0])[1]
    print(p,'to walk',round(a.distance(b),2),xy(b.coords[0]),'clearance',round(zones[0].boundary.distance(b),1))
print({k:len(v) for k,v in data.items()})
from rooms import build
build(data)
from access import compile_access
compile_access(data)
Path('data/world.json').write_text(json.dumps(data,separators=(',',':')),encoding='utf8')

