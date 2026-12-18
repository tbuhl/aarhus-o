import * as T from 'three'
import {scene,vec} from './geometry.js'
import {aircraft,parachute} from './aircraft.js'
import {el} from './ui.js'

const altitude=325,flightTime=15,autoOpen=112
const {smoothstep,clamp,lerp}=T.MathUtils
export function insertion({player:p,valid,roofs,keys,cfg,game,audio,bots,create}){
 const group=new T.Group()
 scene.add(group);group.visible=false
 let plane,pilot,canopy,ring,route,paths,home,t,heading=0,site,aimX,aimZ,refresh,unfurl,elapsed
 let relaunch=false,launchHeight=0
 const pool=[],fabrics=[],cursor=vec()
 const key=k=>Number(keys.has(cfg.bindings[k]))
 const clear=({x,z})=>!game.trace(vec(x,210,z),vec(x,.35,z))
 function along(u){
   return cursor.set(lerp(route.a.x,route.b.x,u),altitude,lerp(route.a.z,route.b.z,u))
 }
 function jump(){
   if(p.air==='plane'){
     p.air='freefall';p.vy=-4;p.p=-.62
     p.h=heading;p.y-=3
     aimX=p.x;aimZ=p.z;refresh=0;elapsed=0
     pilot.mesh.visible=true
     audio.fx('exit')
   }else if(p.air==='freefall'){
     p.air='parachute';unfurl=.001
     audio.fx('canopy')
   }
 }
 function prepare(){
   if(!plane){
     t=0
     plane=aircraft();pilot=create(-1);canopy=parachute(0xf19b35)
     ring=new T.Mesh(new T.RingGeometry(1.7,1.9,48),new T.MeshBasicMaterial({color:0xffcb52,side:T.DoubleSide,transparent:true,opacity:.88}))
     ring.rotation.x=-Math.PI/2
     for(const c of [0xc15a32,0x597963,0x486488,0xb9975a])fabrics.push(parachute(c))
     group.add(plane.root,pilot.mesh,canopy,ring)
   }
 }
 function start(graph,direction,random){
   prepare()
   relaunch=false
   paths=graph;group.visible=true
   home={x:p.x,y:p.y,z:p.z,p:p.p,h:p.h}
   const ends=[{x:-505,z:614},{x:398,z:-268}]
   if(direction()<.5)ends.reverse()
   const [a,b]=ends
   p.route=route={a,b}
   heading=Math.atan2(b.x-a.x,a.z-b.z)
   t=unfurl=elapsed=0;site=null
   Object.assign(p,{swimming:false,air:'plane',x:a.x,y:altitude,z:a.z,h:heading+.36,p:-.49,vy:0,
     crossing:null,tuck:0,crouched:false,duck:0,grounded:false})
   plane.root.rotation.y=-heading
   pilot.mesh.visible=canopy.visible=ring.visible=false
   const dx=b.x-a.x,dz=b.z-a.z
   for(const [i,bot] of bots.entries()){
     const q=bot.spawn
     // Jump near the closest point on the route, staggered across the plane.
     const u=clamp(((q.x-a.x)*dx+(q.z-a.z)*dz)/(dx*dx+dz*dz)+(random()-.5)*.11,.03,.976)
     const start=along(u).clone()
     const chute=pool[i]??=fabrics[i%4].clone()
     bot.canopy=chute
     group.add(chute)
     chute.visible=bot.mesh.visible=false
     bot.flight={exit:u*flightTime,start,chute,dive:6+random()*1.7,glide:10+random()*3}
     bot.mesh.position.copy(start)
   }
   el('hud').classList.add('inFlight')
   game.pause()
   update(0)
 }
 function reset(){
   if(p.air||p.rooftop||p.crossing?.zip){
     Object.assign(p,home||p.zipBase,{vy:0,grounded:true,rooftop:false,crossing:null,tuck:0})
   }
   home=paths=null
   p.air=p.route=p.zipBase=null;route=null
   el('hud').classList.remove('inFlight')
   group.visible=false
   for(const chute of pool)chute.visible=false
 }
 function glide(bot){
   const f=bot.flight,age=t-f.exit
   if(age<0)return
   const m=bot.mesh,end=bot.spawn
   m.visible=true
   const time=age-f.dive
   if(time>=f.glide){
     m.position.copy(end);bot.landed();bot.flight=null;f.chute.visible=false
     return
   }
   const open=smoothstep(time,0,.62),first=Math.min(1,age/f.dive),last=Math.max(0,time/f.glide)
   const high=altitude-3-(altitude-3-autoOpen)*Math.pow(first,1.36)-autoOpen*last
   // Complete most of the lateral travel above the roofline.
   const h=smoothstep(age,0,f.dive+2.25)
   m.position.lerpVectors(f.start,end,h);m.position.y=high
   m.rotation.y=Math.atan2(end.x-f.start.x,end.z-f.start.z)
   bot.airborne(t,open)
   f.chute.visible=open>0
   if(open){
     f.chute.position.copy(m.position);f.chute.rotation.set(0,m.rotation.y,.049*Math.sin(age*2))
     f.chute.scale.set(open,.22+.78*open,open)
   }
 }
 // Exploration and classic rounds have no island-wide BR navigation grid.
 // Find open space locally so the first ride doesn't have to build one.
 function localLanding(x,z,clear,allowed){
   for(let radius=0;radius<=42;radius+=1.5){
     const n=1+Math.floor(radius*4)
     for(let i=0;i<n;i++){
       const a=2*Math.PI*i/n,X=x+radius*Math.cos(a),Z=z+radius*Math.sin(a)
       const q={x:X,z:Z}
       if(allowed&&!allowed(q)||!valid(X,Z)||valid.building(X,Z))continue
       if(!valid(X-.55,Z)||!valid(X+.55,Z)||!valid(X,Z-.55)||!valid(X,Z+.55))continue
       if(clear(q))return q
     }
   }
   return null
 }
 function redeploy(vx,vz,ledge,lastRoof){
   prepare()
   paths??={landing:localLanding}
   const push=Math.min(1.7,4/Math.max(.1,Math.hypot(vx,vz)))
   aimX=p.x+vx*push;aimZ=p.z+vz*push
   launchHeight=ledge;relaunch=true
   elapsed=refresh=0;unfurl=.001
   site=candidate(aimX,aimZ)
   if(!site){
     // No connected landing in this enclosed gap. Return to the lip
     // without crossing a wall to reach an unrelated street.
     site={...lastRoof,returning:true,x0:p.x,y0:p.y,z0:p.z,
       duration:Math.max(.34,Math.hypot(lastRoof.x-p.x,lastRoof.z-p.z)/4)}
   }
   Object.assign(p,{air:'parachute',rooftop:false,grounded:false,crouched:false,duck:0})
   group.visible=pilot.mesh.visible=true
   el('hud').classList.add('inFlight')
   game.pause();audio.fx('canopy')
 }
 // A nearby street on the far side of the launch building is unreachable
 // once we dip below its roofline. Check the corridor before committing.
 function corridor(q){
   const dx=q.x-p.x,dz=q.z-p.z
   const distance=Math.hypot(dx,dz)
   if(distance>Math.min(40,p.y*2.7+3))return false
   const count=Math.ceil(distance*2.5),limit=Math.min(launchHeight-1.5,p.y+.04)
   for(let i=1;i<=count;i++){
     if(roofs.height(p.x+dx*i/count,p.z+dz*i/count)>limit)return false
   }
   return true
 }
 function candidate(x,z){
   const roof=roofs.pad(x,z)
   if(roof&&roof.y<=p.y+.04&&(!relaunch||corridor(roof)))return roof
   if(roofs.height(x,z)<0&&valid.swim.open(x,z)&&(!relaunch||corridor({x,z}))){
     return {x,z,y:valid.swim.surface,water:true}
   }
   if(relaunch)return paths.landing(x,z,clear,corridor)
   return paths.landing(x,z,clear)
 }
 function land(){
   Object.assign(p,{air:null,route:null,rooftop:site.y>0,x:site.x,y:site.y||0,z:site.z,vy:0,grounded:true,p:-.09})
   if(site.water)valid.swim.enter()
   if(p.rooftop)game.say(site.returning?'No clear landing below':'Rooftop  ·  Auto parachute on drops of 5 m or more')
   pilot.mesh.visible=ring.visible=canopy.visible=false
   game.pause();keys.clear()
   el('hud').classList.remove('inFlight')
 }
 function descent(dt){
   elapsed+=dt
   if(site?.returning){
     const u=smoothstep(elapsed,0,site.duration)
     p.x=lerp(site.x0,site.x,u);p.z=lerp(site.z0,site.z,u)
     p.y=lerp(site.y0,site.y,smoothstep(u,0,.7))+.13*Math.sin(u*Math.PI)
     pilot.mesh.position.set(p.x,p.y,p.z);pilot.mesh.rotation.y=Math.PI-p.h
     pilot.airborne(t,0)
     if(u>=1)land()
     return
   }
   const chute=p.air==='parachute'
   if(chute)unfurl=Math.min(1,unfurl+dt*1.95)
   const open=smoothstep(unfurl,0,1)
   const right=key('right')-key('left'),forward=key('forward')-key('back')
   const drift=chute?0:30*Math.exp(-elapsed*.73)
   const scale=(chute?16:33)*dt/Math.max(1,Math.hypot(right,forward))
   const x=(right*Math.cos(p.h)+forward*Math.sin(p.h))*scale+drift*Math.sin(heading)*dt
   const z=(right*Math.sin(p.h)-forward*Math.cos(p.h))*scale-drift*Math.cos(heading)*dt
   if(!site||p.y-(site.y||0)>2.4){
     aimX=clamp(aimX+x,-705,630);aimZ=clamp(aimZ+z,-625,910)
   }
   if((refresh-=dt)<=0||!site){
     const choice=candidate(aimX,aimZ)
     if(choice){
       const gap=p.y-(choice.y||0),d=Math.hypot(choice.x-p.x,choice.z-p.z)
       if(!site||gap>105||d<Math.min(16,3+gap*1.5)&&
          !game.trace(vec(p.x,p.y+1,p.z),vec(choice.x,Math.max((choice.y||0)+1,p.y-4),choice.z)))site=choice
     }
     refresh=.075
   }
   if(!site)site=p.zipBase||{x:367,z:88}
   let floor=site.y||0
   const weight=smoothstep(p.y,170,235)
   const dx=lerp(site.x,aimX,weight)-p.x,dz=lerp(site.z,aimZ,weight)-p.z
   const s=Math.min(1-Math.exp(-dt*(p.y-floor<9?10:4)),relaunch?dt*Math.min(16,3.8+elapsed*11)/Math.max(.001,Math.hypot(dx,dz)):1)
   const X=p.x+dx*s,Z=p.z+dz*s
   // Stop at a taller facade. A high pad cannot pull a low glider upstairs.
   if(roofs.height(X,Z)<=p.y+.05){p.x=X;p.z=Z}
   else{
     const safe=roofs.pad(p.x,p.z)
     if(safe&&safe.y<=p.y){site=safe;floor=safe.y}
     else if(roofs.height(X,p.z)<=p.y)p.x=X
     else if(roofs.height(p.x,Z)<=p.y)p.z=Z
     aimX=p.x;aimZ=p.z
   }
   if(p.y<170){
     aimX=site.x+clamp(aimX-site.x,-4,4);aimZ=site.z+clamp(aimZ-site.z,-4,4)
   }
   const under=roofs.height(p.x,p.z)
   const gap=p.y-Math.max(floor,under)
   if(!chute&&gap<=autoOpen)jump()
   const target=chute?-(gap<6?4.7:relaunch?7.2:10.2):-51
   p.vy+=(target-p.vy)*(1-Math.exp(-dt*(chute?5:.38)))
   p.y+=p.vy*dt
   if(under>0&&p.y<=under){
     site={x:p.x,z:p.z,y:under};floor=under
   }
   if(p.route)p.route.site=site
   ring.visible=gap>5;ring.position.set(site.x,floor+.16,site.z);ring.scale.setScalar(1+gap*.016)
   pilot.mesh.position.set(p.x,p.y,p.z);pilot.mesh.rotation.y=Math.PI-p.h
   pilot.airborne(t,open)
   canopy.visible=open>0
   canopy.position.copy(pilot.mesh.position)
   canopy.rotation.set(.03*Math.sin(t*2),-p.h,.054*Math.sin(t*1.7)-right*.085,'YXZ')
   canopy.scale.set(open,.24+.76*open,open)
   if(p.y<=floor)land()
 }
 function readout(){
   const plane=p.air==='plane',free=p.air==='freefall'
   el('dropTitle').textContent=plane?'Aboard  /  '+Math.ceil(flightTime-t)+' s':free?'Freefall':'Parachute'
   el('altitude').textContent=Math.max(0,Math.ceil(p.y-(site?.y||0)))+' m'
   el('altBar').style.transform='scaleX('+p.y/altitude+')'
   el('exitAction').hidden=!plane&&!free
   el('dropAction').textContent=plane?'Jump':'Deploy parachute'
   el('airGuide').textContent=plane?'Open the map to check your flight path':free?'Steer with movement keys  ·  Auto deploy at '+autoOpen+' m':
     site?.water?'Water landing  ·  Swim to a quay':site?.y?'Rooftop landing  ·  Auto parachute from 5 m':p.y<=9?'Landing':'Steer toward a roof or open ground'
 }
 function update(dt){
   if(!route&&!p.air)return
   t+=dt
   plane.root.visible=!!route&&t<flightTime+6
   if(plane.root.visible){
     plane.root.position.copy(along(t/flightTime));plane.spin(t)
     plane.root.rotation.z=.014*Math.sin(t*.83)
   }
   for(const bot of bots)if(bot.flight)glide(bot)
   if(p.air==='plane'){
     const q=plane.root.position
     p.x=q.x;p.z=q.z
     if(t>=flightTime)jump()
   }
   if(p.air&&p.air!=='plane')descent(dt)
   if(p.air)readout()
   else if(!plane.root.visible&&!bots.some(b=>b.flight)){group.visible=false;route=null}
 }
 function view(camera){
   const aboard=p.air==='plane'
   const r=aboard?43:lerp(5.2,10.6,unfurl)
   p.p=clamp(p.p,-1.34,.31)
   const focus=vec(p.x,p.y+(aboard?0:1+unfurl*1.68),p.z)
   camera.rotation.set(p.p,-p.h,0,'YXZ')
   camera.position.copy(focus).addScaledVector(camera.getWorldDirection(cursor),-r)
   if(!aboard&&p.y<180){
     const hit=game.trace(focus,camera.position)
     if(hit)camera.position.lerpVectors(focus,hit.point,.91)
     camera.position.y=Math.max(camera.position.y,.53)
   }
 }
 return {start,jump,redeploy,update,view,reset}
}
