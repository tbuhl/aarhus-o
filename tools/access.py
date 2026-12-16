"""Compile wet surfaces and courtyard entrances against the local game mesh."""
import sys, json, math
from pathlib import Path
sys.path.insert(0, '.deps')
from shapely import affinity, get_parts
from shapely.geometry import Polygon, Point, LineString
from shapely.ops import unary_union as union

def rings(p):
    return [[[round(x,4),round(z,4)] for x,z in r.coords[:-1]] for r in [p.exterior,*p.interiors]]

def compile_access(data):
    nav=Polygon(data['nav'][0][0],data['nav'][0][1:])
    for block,room in zip(data['blocks'],data['rooms']):
        for k,ring in enumerate(block[3][0][2][0][1:],1):
            if any(len(d)>6 and d[6]==k for d in room['doors']):continue
            yard=Polygon(ring).buffer(-.32)
            options=[]
            for j,(p,q) in enumerate(zip(ring,ring[1:]+ring[:1])):
                L=math.dist(p,q)
                if L<3.6:continue
                a=math.atan2(q[1]-p[1],q[0]-p[0])
                def at(u,v):return [p[0]+u*math.cos(a)-v*math.sin(a),p[1]+u*math.sin(a)+v*math.cos(a)]
                for i in range(3,int(L*2)-2):
                    u=i/2
                    if not yard.contains(Point(at(u,-1.2)).buffer(.55)):continue
                    lane=LineString([at(u,.89),at(u,3.8)])
                    if not nav.contains(lane.buffer(.47)):continue
                    obstacles=sum(lane.distance(Point(x,z))<2.8 for x,z,*_ in room['slots'])
                    portal=Polygon([at(u+s*.85,v) for s,v in [(-1,-.56),(1,-.56),(1,.56),(-1,.56)]])
                    options.append((L*.1-abs(L/2-u)*.12-obstacles*6,[j,u,1.16,*at(u,0),a,k],portal,lane))
            chosen=[]
            for _,door,portal,lane in sorted(options,key=lambda o:-o[0]):
                if any(d[0]==door[0] or math.dist(door[3:5],d[3:5])<12 for d in chosen):continue
                chosen.append(door)
                room['slots']=[s for s in room['slots'] if lane.distance(Point(s[:2]))>=2.8]
                nav=union([nav,portal,yard])
                if len(chosen)==2:break
            assert chosen and nav.geom_type=='Polygon',block[1]
            room['doors'].extend(chosen)
            print(block[1],k,len(chosen),'courtyard doors')
    data['nav']=[rings(nav)]
    gardens=[]
    for block,room in zip(data['blocks'],data['rooms']):
        for k,ring in enumerate(block[3][0][2][0][1:],1):
            p=Polygon(ring)
            doors=[Point(d[3:5]) for d in room['doors'] if len(d)>6 and d[6]==k]
            # Leave wide, unobstructed paths along the walls and through the middle.
            for j,(a,b) in enumerate(zip(ring,ring[1:]+ring[:1])):
                L=math.dist(a,b)
                if L<9:continue
                theta=math.atan2(b[1]-a[1],b[0]-a[0])
                for n in range(max(1,int(L/12))):
                    f=(n+.5)/max(1,int(L/12))
                    x=a[0]+(b[0]-a[0])*f+math.sin(theta)*4.5
                    z=a[1]+(b[1]-a[1])*f-math.cos(theta)*4.5
                    q=Point(x,z)
                    if not p.contains(q.buffer(3.4)) or any(q.distance(d)<6 for d in doors):continue
                    if any(math.dist([x,z],g[:2])<10 for g in gardens):continue
                    gardens.append([round(x,3),round(z,3),round(theta,6)])
    data['gardens']=gardens
    def ground(*keys):return union([Polygon(p[0],p[1:]).buffer(0) for key in keys for p in data[key]])
    def polygons(geom,min_area=0):
        return [rings(p) for p in get_parts(geom) if p.area>min_area]
    # Bridges only carry the upper walking surface. Swimmers can pass beneath.
    land=ground('islands','piers','bath')
    mainland=ground('shore')
    hulls=[affinity.rotate(affinity.scale(Point(x,z).buffer(1,quad_segs=4),4.15,1.53),a,use_radians=True)
           for x,z,a in data['boats']]
    limit=land.buffer(100,quad_segs=128)
    data['swimLimit']=polygons(limit)
    sea=limit.difference(union([land,mainland,*hulls]))
    # Keep only bodies of water adjacent to a playable bank.
    data['sea']=[rings(p) for p in get_parts(sea) if p.area>4 and p.distance(nav)<.65]
    data['lip']=polygons(land.difference(land.buffer(-.44,quad_segs=3)))
    print('Swimmable basins',len(data['sea']))

if __name__=='__main__':
    path=Path('data/world.json')
    data=json.loads(path.read_text(encoding='utf8'))
    compile_access(data)
    path.write_text(json.dumps(data,separators=(',',':')),encoding='utf8')

