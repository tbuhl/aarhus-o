import {vec} from './geometry.js'
import {rideSample} from './zip.js'
import {margin} from './royale.js'

const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
const towards=(p,q)=>Math.atan2(q.x-p.x,q.z-p.z)

// Survey the actual roof triangles from the upper terminal. Keep a return
// route on the same roof if there is no clear jump to connected ground.
function survey(line,paths,valid,trace){
 const top=line.top,roof=valid.roofs
 // The arrival is on foot between the two supports. The wider parachute
 // pad test would include the side posts on a narrow station.
 for(let i=0;i<12;i++){
   const a=i*Math.PI/6
   if(Math.abs(roof.height(top.x+.38*Math.cos(a),top.z+.38*Math.sin(a))-top.y)>.16)return null
 }
 let fallback={look:top}
 for(let i=0;i<32;i++){
   const a=towards(top,line.base)+i*2.39996323,u=Math.sin(a),v=Math.cos(a)
   const at=r=>({x:top.x+r*u,y:top.y,z:top.z+r*v})
   let d=.2
   for(;d<23;d+=.2){
     const q=at(d)
     if(Math.abs(roof.height(q.x,q.z)-top.y)>.16)break
   }
   if(d<1.6)continue
   const look=at(d-.85)
   if(roof.pad(look.x,look.z)&&distance(top,look)>distance(top,fallback.look))fallback={look}
   const lip=at(d)
   if(d>=23||top.y<5||roof.height(lip.x,lip.z)>top.y-5)continue
   const edge=at(d-.2)
   for(let r=9;r<Math.min(32,top.y*2.6);r+=3){
     const q=at(d+r),end=paths.pickupPoint(q.x,q.z)
     if(!end||valid.building(end.x,end.z)||roof.height(end.x,end.z)>0)continue
     end.y=0
     const launch=vec(edge.x,edge.y+.45,edge.z),landing=vec(end.x,.45,end.z)
     if(trace(launch,landing))continue
     launch.y+=1.2;landing.y+=1.2
     if(trace(launch,landing))continue
     return {look,edge,end}
   }
 }
 return fallback
}

export function patrols({valid,rooms,trace,player,root}){
 let paths,stats,level,available
 const sites=[],surveys=new Map()
 for(const line of valid.lines)sites.push({point:line.base,line})
 for(const room of rooms)for(const [,,,x,z,a,ring] of room.doors){
   if(z>805)continue
   const dir=ring?1:-1
   for(const depth of [3.2,2,1.4]){
     const point={x:x+dir*Math.sin(a)*depth,z:z-dir*Math.cos(a)*depth}
     if(valid(point.x,point.z)&&(ring?valid.court(point.x,point.z):valid.building(point.x,point.z))){
       sites.push({point,court:!!ring})
       break
     }
   }
 }
 function start(graph,pacing,difficulty){
   paths=graph;level=difficulty
   stats=pacing.patrols={rides:0,glides:0,roofs:0,indoors:0,courts:0,reroutes:0}
 }
 function release(b){
   const line=b.trip?.site.line
   if(line?.rider===b)line.rider=null
   if(b.travel==='gliding'){
     b.canopy.visible=false
     b.canopy.removeFromParent()
   }
 }
 function stop(b){
   release(b)
   b.trip=null;b.travel='walking';b.node=b.prev=-1
   b.goal.copy(b.mesh.position)
 }
 function divert(b){
   stats.reroutes++
   stop(b);b.search=1.5;b.heading+=Math.PI*.78;b.roam=2
 }
 function plan(b,site){
   const p=b.mesh.position,path=paths.pathTo(p,site.point)
   if(!path||path.length>127)return false
   const dest=path[0]
   if(!site.line&&!(site.court?valid.court(dest.x,dest.z):valid.building(dest.x,dest.z)))return false
   const line=site.line
   if(line&&!surveys.has(line))surveys.set(line,survey(line,paths,valid,trace))
   if(line&&!surveys.get(line))return false
   b.trip={path,site,roof:surveys.get(line),age:0,wait:0}
   b.node=b.prev=-1
   b.previousSite=site
   return true
 }
 function search(b,zone){
   const p=b.mesh.position
   let best=Infinity,choice
   for(const site of sites){
     if(site===b.previousSite||site.line?.rider||margin(zone,site.point)<18)continue
     const d=distance(p,site.point)
     if((d<2&&!site.line)||d>(site.line?47+5*level:site.court?46:23))continue
     const score=d*(site.line?.29:site.court?.52:1)*(.78+Math.random()*.44)
     if(score<best){best=score;choice=site}
   }
   if(choice&&!plan(b,choice))b.previousSite=choice
 }
 function board(b,down){
   const t=b.trip,zip=t.site.line,p=b.mesh.position
   if(zip.rider||player.crossing?.zip===zip)return false
   zip.rider=b
   t.ride={zip,down,x0:p.x,z0:p.z,time:0,duration:.72+zip.length/10.5}
   b.travel='riding';b.mesh.rotation.y=towards(p,down?zip.base:zip.top)
   stats.rides++
   return true
 }
 function move(b,target,dt,speed,roof=false){
   const p=b.mesh.position,d=distance(p,target)
   const f=Math.min(1,speed*dt/(d||1)),x=p.x+(target.x-p.x)*f,z=p.z+(target.z-p.z)*f
   if(!roof){
     const n=Math.max(1,Math.ceil(d*f/.18))
     for(let j=1;j<=n;j++)if(!valid(p.x+(x-p.x)*j/n,p.z+(z-p.z)*j/n))return false
   }
   if(d>.001)b.mesh.rotation.y=towards(p,target)
   p.set(x,roof?valid.roofs.height(x,z):valid.floor(x,z),z)
   return true
 }
 // Reconsider ground movement if a bot keeps bumping a prop or pacing
 // in the same doorway. Don't interrupt an intentional fight or heal.
 function progress(b,dt,zone){
   const p=b.mesh.position
   if(b.seen||b.aid||b.trip?.onRoof||b.travel!=='walking'||distance(p,zone.end)<1.5){
     b.anchor=null;return
   }
   if(!b.anchor||distance(p,b.anchor)>1.35){
     b.anchor={x:p.x,z:p.z,time:0}
   }else if((b.anchor.time+=dt)>6){
     divert(b);b.anchor=null
   }
 }
 function tick(b,dt,time,zone,rush){
   progress(b,dt,zone)
   const p=b.mesh.position
   b.search-=dt
   if(!b.trip&&b.life>69&&available&&b.search<=0&&!rush&&!b.seen&&!b.aid&&zone.time>55){
     available=false
     b.search=6+Math.random()*7
     search(b,zone)
   }
   const t=b.trip
   if(!t)return false
   const line=t.site.line
   if(b.travel==='riding'){
     const {point,t:f}=rideSample(t.ride,dt)
     p.copy(point);b.hanging(time)
     if(f===1){
       release(b);b.landed()
       if(t.ride.down)stop(b)
       else{
         stats.roofs++;t.roofTime=0;b.travel='walking'
         t.onRoof=true;t.pause=2+level*1.1
       }
     }
     return true
   }
   if(b.travel==='gliding'){
     const g=t.glide,u=Math.min(1,(g.time+=dt)/g.duration)
     p.lerpVectors(t.roof.edge,t.roof.end,u)
     // Step clear before dropping below the parapet.
     p.y+=Math.min(.9,u*6)*(1-u)
     const open=Math.min(1,g.time*3.4)
     b.airborne(time,open)
     b.canopy.position.copy(p);b.canopy.rotation.set(0,b.mesh.rotation.y,.04*Math.sin(time*2))
     b.canopy.scale.set(open,.22+.78*open,open)
     if(u===1){stats.glides++;stop(b);b.landed()}
     return true
   }
   if(t.onRoof){
     t.roofTime+=dt
     if(!t.atLook&&distance(p,t.roof.look)<.01)t.atLook=true
     if(t.atLook)t.pause-=dt
     if(rush||t.roofTime>12||t.atLook&&t.pause<=0&&!b.seen)t.leaving=true
     const target=t.leaving?t.roof.edge||line.top:t.roof.look
     if(distance(p,target)>.01){
       move(b,target,dt,b.speed,true)
     }else if(t.leaving){
       if(!t.roof.end){
         if(!board(b,true))b.travel='waiting'
       }else{
         b.travel='gliding';b.mesh.rotation.y=towards(p,t.roof.end)
         t.glide={time:0,duration:Math.max(1.6,p.y/6,distance(p,t.roof.end)/9)}
         root.add(b.canopy);b.canopy.visible=true
         b.canopy.position.copy(p);b.canopy.scale.setScalar(.01)
       }
     }
     return true
   }
   if(rush||b.seen||b.life<=69){stop(b);return false}
   t.age+=dt
   if(t.age>50){divert(b);return false}
   while(t.path.length&&distance(p,t.path.at(-1))<.001)t.path.pop()
   if(t.path.length){
     if(!move(b,t.path.at(-1),dt,b.speed*1.18)){divert(b);return false}
     return true
   }
   if(!line){
     if(t.site.court)stats.courts++
     else stats.indoors++
     stop(b);b.search=5
     return true
   }
   if(!board(b,false)){
     b.travel='waiting'
     if((t.wait+=dt)>3.6)divert(b)
   }
   return true
 }
 return {start,sites,plan,tick,release,beginFrame(){available=true}}
}
