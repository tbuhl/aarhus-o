"""Plan ground-floor access, using the same walls for rendering and navigation."""
import math, random
import shapely
from shapely.geometry import Point, Polygon, LineString
from shapely.ops import unary_union
from shapely.affinity import rotate

def place(p,a,u,v):
    c,s=math.cos(a),math.sin(a)
    return [round(p[0]+c*u-s*v,4),round(p[1]+u*s+v*c,4)]

def build(data):
    rng=random.Random(741)
    nav=Polygon(data['nav'][0][0],data['nav'][0][1:])
    shapely.prepare(nav)
    avoid=[Point(x,z).buffer(.54) for x,z,*_ in data['bins']+data['bollards']]
    for key in ('benches','bikes','cars'):
        for x,z,r,*extra in data[key]:
            l,w={'benches':(1.25,.56),'bikes':(1.68,1.26),'cars':((extra[0] if extra else 4.8)/2+.36,1.34)}[key]
            avoid.append(Polygon([place((x,z),r,i*l,j*w) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]))
    clear=nav.difference(unary_union(avoid))
    shapely.prepare(clear)
    rooms=[];floors=[nav]
    dock=[place((-589.31,1289.62),-.294,u,v) for u,v in [(-36.8,-36.8),(36.8,-36.8),(36.8,36.8),(-36.8,36.8)]]
    for index,(style,name,scale,tiers) in enumerate(data['blocks']+[['library','Dokk1',5.81,[[0,1,[[dock]]]]]]):
        rings=tiers[0][2][0]
        g=Polygon(rings[0],rings[1:])
        inner=g.buffer(-.39,quad_segs=2)
        ceiling=4.48 if name=='Kampanilen' else min(3.35,scale)
        library=style=='library'
        options=[]
        for j,(p,q) in enumerate(zip(rings[0],rings[0][1:]+rings[0][:1])):
            a=math.atan2(q[1]-p[1],q[0]-p[0]);L=math.dist(p,q)
            if L<1.38:continue
            for k in range(1,2*int(L)+1):
                u=L*.5+(.5*((k)//2))*(-1 if k%2==0 else 1)
                if u<.68 or L-u<.68:continue
                mid=place(p,a,u,0)
                if not inner.contains(Point(place(mid,a,0,.68))):continue
                if not library and not clear.covers(LineString([place(mid,a,0,-.6),place(mid,a,0,-1.28)]).buffer(.22)):continue
                width=min(1.16,u-.1,L-u-.1)
                options.append((L-abs(L*.5-u),[j,round(u,4),round(width,4),*mid,round(a,7)]))
                break
        if not options:raise ValueError(('No open street access',index,name))
        doors=[d for score,d in sorted(options,reverse=True)[:(4 if library or g.area>900 else 2 if g.area>90 else 1)]]
        paths=[]
        for j,u,width,x,z,a in doors:
            def at(s,t):return place((x,z),a,s,t)
            h=width-.31
            if not library:floors.append(Polygon([at(-h,-.53),at(h,-.53),at(h,.53),at(-h,.53)]))
            paths.append(LineString([at(0,-1),at(0,3.8)]).buffer(1.3))
        if not library:floors.append(inner)
        layout=inner.difference(unary_union(paths))
        a=doors[0][-1]
        local=rotate(layout,-a,origin=(0,0),use_radians=True)
        shapely.prepare(local)
        x0,z0,x1,z1=local.bounds
        slots=[]
        def sample(stride_x,stride_z,margin):
            nx=max(1,round((x1-x0)/stride_x));nz=max(1,round((z1-z0)/stride_z))
            for ix in range(nx):
                for iz in range(nz):
                    x=x0+(ix+.5)*(x1-x0)/nx;z=z0+(iz+.5)*(z1-z0)/nz
                    if not local.contains(shapely.box(x-margin,z-margin*.78,x+margin,z+margin*.78)):continue
                    p=place((0,0),a,x,z)
                    cat=4 if library else (index+iz+ix*3)%5
                    if style=='glass':cat=rng.choice([1,2,3])
                    slots.append([*p,round(a+math.pi*rng.randrange(2),6),cat])
        if not layout.is_empty:sample(6.5,5.7,1.9)
        if not slots and g.area>38 and not layout.is_empty:sample(4.4,4.2,1.55)
        if not slots and not layout.is_empty:
            p=layout.representative_point()
            slots.append([round(p.x,3),round(p.y,3),round(a,6),5])
        rooms.append(dict(doors=doors,slots=slots,ceiling=ceiling,outline=rings if library else None))
    merged=unary_union(floors)
    if merged.geom_type!='Polygon':
        print('Additional nav regions',sorted(round(q.area,2) for q in merged.geoms)[-6:])
        merged=max(merged.geoms,key=lambda q:q.area)
    for i,room in enumerate(rooms[:-1]):
        for j,u,width,x,z,a in room['doors']:
            if not merged.contains(Point(x,z)):raise ValueError(('Disconnected entrance',i))
    data['rooms']=rooms
    data['nav']=[[[[round(x,4),round(z,4)] for x,z in ring.coords[:-1]] for ring in [merged.exterior,*merged.interiors]]]
    print('Ground floors',len(rooms),'doors',sum(len(q['doors']) for q in rooms),'furniture groups',sum(len(q['slots']) for q in rooms))
