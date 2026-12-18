// A shared flood fill gives every opponent a walkable route back to the
// player. Edges are cached separately from the distances and checked against
// the same wall, furniture and height tests as player movement.
export function routes(valid,player){
 const dock=player.z>1050
 const width=dock?202:1210,height=dock?202:1340
 const ox=dock?-690:-633,oz=dock?1189:-530
 const size=width*height
 const floor=new Float32Array(size).fill(-2),ways=new Uint8Array(size),ready=new Uint8Array(size)
 const dist=new Int32Array(size),seen=new Uint32Array(size),queue=new Int32Array(size)
 const steps=[1,width,-1,-width,1+width,width-1,-1-width,1-width]
 const x=k=>ox+k%width,z=k=>oz+Math.floor(k/width)
 const index=(X,Z)=>Math.round(X)-ox+(Math.round(Z)-oz)*width
 let walk=valid,nodes
 const retired=new Map()
 let tick=0,origin=-1,count=0,island=false
 function base(k){
   if(k<0||k>=size||k%width===0||k%width===width-1)return -1
   if(floor[k]!==-2)return floor[k]
   const X=x(k),Z=z(k)
   return floor[k]=walk(X,Z)?valid.floor(X,Z):-1
 }
 const opposite=[2,3,0,1,6,7,4,5]
 function links(k){
   if(ready[k])return ways[k]
   const X=x(k),Z=z(k),y=base(k)
   if(y<0)return 0
   let bits=0
   for(let j=0;j<8;j++){
     const n=k+steps[j],h=base(n)
     if(h<0||Math.abs(y-h)>.62)continue
     if(ready[n]){
       if(ways[n]&(1<<opposite[j]))bits|=1<<j
       continue
     }
     const dx=x(n)-X,dz=z(n)-Z
     if(!walk(X+dx*.5,Z+dz*.5)||!walk(X+dx*.25,Z+dz*.25)||!walk(X+dx*.75,Z+dz*.75))continue
     bits|=1<<j
   }
   ready[k]=1;ways[k]=bits
   return bits
 }
 // A rounded prop corner may just graze a sampled link. Retire that
 // edge for everyone and walk back to the last known clear junction.
 function blocked(bot,bots){
   const k=bot.prev,n=bot.node
   if(k==null||k<0||n<0||k===n)return
   const j=steps.indexOf(n-k)
   if(j<0)return
   if(island)for(const id of [k,n])if(!retired.has(id))retired.set(id,ways[id])
   ways[k]&=~(1<<j);ways[n]&=~(1<<opposite[j])
   bot.node=k;bot.prev=-1
   origin=-1
   update(false,bots)
 }
 // A strafe can end on either side of the nearest grid point's wall.
 // Only rejoin a graph node that can actually be walked to from here.
 function canJoin(X,Z,dx,dz){
   const n=Math.ceil(Math.hypot(dx,dz)/.1)
   for(let j=1;j<n;j++)if(!valid(X+dx*j/n,Z+dz*j/n))return false
   return true
 }
 function nearest(X,Z,y,max=4,reachable=false,joining=false){
   let best=-1,score=Infinity,home=index(X,Z)
   for(let j=-max;j<=max;j++)for(let i=-max;i<=max;i++){
     const k=home+i+j*width
     if(reachable&&seen[k]!==tick)continue
     const dx=x(k)-X,dz=z(k)-Z,v=dx*dx+dz*dz
     if(v>=score||base(k)<0||Math.abs(base(k)-y)>1.45)continue
     if(joining&&!canJoin(X,Z,dx,dz))continue
     best=k;score=v
   }
   return best
 }
 // Opponents approach climbable cargo from the ground. Keep the actual
 // player position for visibility and distance checks.
 function approach(here,reachable=false){
   const {x,z,y}=here
   const onProp=!dock&&y>1.45&&!here.rooftop&&!here.air&&valid.floor(x,z,y)===y
   return nearest(x,z,onProp?0:y,4,reachable)
 }
 function update(initial=false,bots=[]){
   const start=approach(player)
   if(start<0||(!initial&&start===origin))return
   origin=start;tick++;count=1;queue[0]=start;dist[start]=0;seen[start]=tick
   let radius=initial?238:60
   for(const b of bots)radius=Math.max(radius,b.mesh.position.distanceTo(b.goal)+Math.hypot(b.mesh.position.x-player.x,b.mesh.position.z-player.z)+70)
   const R=island?Infinity:radius*radius
   for(let i=0;i<count;i++){
     const k=queue[i]
     if((x(k)-player.x)**2+(z(k)-player.z)**2>R)continue
     const bits=links(k)
     for(let j=0;j<8;j++)if(bits&(1<<j)){
       const n=k+steps[j]
       if(seen[n]===tick)continue
       seen[n]=tick;dist[n]=dist[k]+1;queue[count++]=n
     }
   }
 }
 function sites(number){
   update(true)
   const candidates=[],points=[]
   for(let i=0;i<count;i++){
     const k=queue[i],X=x(k),Z=z(k),d=Math.hypot(X-player.x,Z-player.z)
     if(d<28||d>199.95||(!dock&&valid.building(X,Z)))continue
     if(!valid(X-.36,Z)||!valid(X+.36,Z)||!valid(X,Z-.36)||!valid(X,Z+.36))continue
     candidates.push(k)
   }
   // Sample three distance bands. Randomly rotate the sector ordering so
   // the distribution is independent of the direction the player faces.
   const phase=Math.random()*Math.PI*2
   for(let i=0;i<number;i++){
     let pick=null,score=-Infinity
     const angle=phase+i*2.399963,range=[50,113,177][i%3]
     for(let j=0;j<360&&candidates.length;j++){
       const k=candidates[Math.floor(Math.random()*candidates.length)]
       const X=x(k),Z=z(k),dx=X-player.x,dz=Z-player.z
       let sep=60
       for(const p of points)sep=Math.min(sep,Math.hypot(p.x-X,p.z-Z))
       if(sep<5)continue
       const v=sep*.68+18*Math.cos(Math.atan2(dz,dx)-angle)-.26*Math.abs(Math.hypot(dx,dz)-range)+Math.random()*9
       if(v>score){pick={x:X,y:base(k),z:Z,k};score=v}
     }
     if(!pick)break
     points.push(pick)
   }
   return points
 }
 // Cache one connected island graph for all royale rounds. Build it in
 // slices so the match menu can paint progress on the first visit.
 async function prepare(progress){
   if(island)return
   walk=valid.islandSampler()
   const start=index(367,88)
   tick++;count=1;queue[0]=start;seen[start]=tick
   let stamp=performance.now()
   for(let i=0;i<count;i++){
     const k=queue[i],bits=links(k)
     for(let j=0;j<8;j++)if(bits&(1<<j)){
       const n=k+steps[j]
       if(seen[n]===tick)continue
       seen[n]=tick;queue[count++]=n
     }
     if(i%512===0&&performance.now()-stamp>54){
       progress(i)
       await new Promise(resolve=>setTimeout(resolve,1))
       stamp=performance.now()
     }
   }
   walk=valid
   nodes=queue.slice(0,count)
   island=true
 }
 // A sparse list of outdoor sites on the same connected graph as the
 // final circle. Check overhead clearance lazily when aiming for a site.
 let pads
 function landing(X,Z,clear,allowed){
   if(!pads){
     pads=[]
     for(const k of nodes){
       if(k%3||z(k)%3||base(k)!==0||valid.building(x(k),z(k)))continue
       if(steps.every(s=>seen[k+s]===tick&&base(k+s)===0))pads.push({x:x(k),z:z(k)})
     }
   }
   let best=Infinity,spot
   for(const p of pads){
     const d=(X-p.x)**2+(Z-p.z)**2
     if(d<best&&p.clear!==false&&(!allowed||allowed(p))){best=d;spot=p}
   }
   if(!spot)return null
   spot.clear??=clear(spot)
   return spot.clear?spot:landing(X,Z,clear,allowed)
 }
 function battle(n,here,openSky,circleRandom,spawnRandom){
   // Previous rounds may have retired links and reordered the BFS queue.
   for(const [k,bits] of retired)ways[k]=bits
   retired.clear()
   if(tick>1){
     tick++
     for(const k of nodes)seen[k]=tick
   }
   // A clear patch around the last point gives room for the final steps.
   function draw(radius,random){
     for(let i=0;i<2000;i++){
       const k=nodes[Math.floor(random()*nodes.length)],X=x(k),Z=z(k)
       if(base(k)!==0||valid.building(X,Z))continue
       if(steps.every(s=>seen[k+s*radius]===tick&&base(k+s*radius)===0))return k
     }
     throw Error('No open island position found')
   }
   const end=draw(2,circleRandom)
   Object.assign(player,{x:x(end),z:z(end),y:0})
   update(true)
   const points=[]
   for(let i=0;i<10000&&points.length<n;i++){
     const k=draw(1,spawnRandom),X=x(k),Z=z(k)
     if(points.some(p=>(p.x-X)**2+(p.z-Z)**2<23**2))continue
     if(openSky&&!openSky(X,Z))continue
     points.push({k,x:X,z:Z,y:0})
   }
   return {points,end:{...player},connected:approach(here,true)>=0}
 }
 // Short searches reuse the island collision graph and return actual
 // waypoints. Never move a character directly across a wall to recover.
 function shelter(bot,hidden){
   const p=bot.mesh.position,k=nearest(p.x,p.z,p.y,2,true,true)
   if(k<0)return null
   const prev=new Map([[k,-1]]),visit=[k]
   for(let i=0;i<visit.length&&i<310;i++){
     const a=visit[i],bits=links(a)
     if((!i||i%5===0)&&hidden(x(a),base(a),z(a))){
       const path=[]
       for(let j=a;j>=0;j=prev.get(j))path.push({x:x(j),y:base(j),z:z(j)})
       return path
     }
     for(let j=0;j<8;j++)if(bits&(1<<j)){
       const n=a+steps[j]
       if(seen[n]!==tick||prev.has(n))continue
       prev.set(n,a);visit.push(n)
     }
   }
   return null
 }
 function remaining(bot){
   const p=bot.mesh.position
   const k=seen[bot.node]===tick&&!bot.trip?bot.node:nearest(p.x,p.z,p.y,3,true)
   return k<0?Infinity:dist[k]
 }
 function next(bot,patrol=false){
   const p=bot.mesh.position
   let k=bot.node
   if(seen[k]!==tick||Math.hypot(x(k)-p.x,z(k)-p.z)>1.62)k=nearest(p.x,p.z,p.y,2,true,true)
   if(k<0)return false
   if(Math.hypot(x(k)-p.x,z(k)-p.z)>.0001){
     bot.node=k;bot.goal.set(x(k),base(k),z(k));return true
   }
   const bits=links(k)
   let pick=k,cost=Infinity
   for(let j=0;j<8;j++)if(bits&(1<<j)){
     const n=k+steps[j]
     if(seen[n]!==tick||!patrol&&dist[n]>=dist[k])continue
     const v=patrol?Math.random()*.65-(x(n)-x(k))*Math.sin(bot.heading)-(z(n)-z(k))*Math.cos(bot.heading):Math.hypot(x(n)-player.x,z(n)-player.z)+Math.random()*.61
     if(v<cost){cost=v;pick=n}
   }
   bot.prev=k;bot.node=pick;bot.goal.set(x(pick),base(pick),z(pick))
   return pick!==k
 }
 // Local patrols share the same tested links (including actual doors) as
 // the evacuation field, without changing its origin or distance values.
 function pathTo(p,target){
   const start=nearest(p.x,p.z,p.y,2,true,true),end=nearest(target.x,target.z,0,2,true)
   if(start<0||end<0||Math.hypot(x(end)-target.x,z(end)-target.z)>1.82)return null
   // A* with an octile lower bound. Keep this search local even when a
   // canal puts a visually close entrance on a distant part of the graph.
   const prev=new Map([[start,-1]]),cost=new Map([[start,0]]),heap=[]
   function push(k,g){
     const dx=Math.abs(x(end)-x(k)),dz=Math.abs(z(end)-z(k))
     const f=g+10*Math.max(dx,dz)+4*Math.min(dx,dz)
     let i=heap.length
     while(i&&heap[(i-1)>>1].f>f){heap[i]=heap[(i-1)>>1];i=(i-1)>>1}
     heap[i]={k,g,f}
   }
   function pop(){
     const first=heap[0],last=heap.pop()
     if(heap.length){
       let i=0
       while(i*2+1<heap.length){
         let j=i*2+1
         if(heap[j+1]?.f<heap[j].f)j++
         if(heap[j].f>=last.f)break
         heap[i]=heap[j];i=j
       }
       heap[i]=last
     }
     return first
   }
   push(start,0)
   while(heap.length&&cost.size<4600){
     const {k,g}=pop()
     if(cost.get(k)!==g)continue
     if(k===end){
       const path=[]
       for(let n=end;n>=0;n=prev.get(n))path.push({x:x(n),y:base(n),z:z(n)})
       return path
     }
     const bits=links(k)
     for(let j=0;j<8;j++)if(bits&(1<<j)){
       const n=k+steps[j],next=g+(j<4?10:14)
       if(seen[n]!==tick||next>1350||cost.get(n)<=next)continue
       prev.set(n,k);cost.set(n,next);push(n,next)
     }
   }
   return null
 }
 // A player can stand on this connected ground node within pickup range.
 function pickupPoint(X,Z){
   const k=index(X,Z)
   if(seen[k]!==tick||base(k)!==0)return null
   return {x:x(k),z:z(k)}
 }
 return {sites,update,next,blocked,prepare,battle,remaining,shelter,landing,pickupPoint,pathTo}
}
