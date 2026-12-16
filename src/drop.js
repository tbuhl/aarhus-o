import * as T from 'three'
import {scene,vec} from './geometry.js'
import {aircraft,parachute} from './aircraft.js'
import {el} from './ui.js'

const altitude=325,flightTime=15,autoOpen=112
const {smoothstep,clamp,lerp}=T.MathUtils
export function insertion({player:p,keys,cfg,game,audio,bots,create}){
 const group=new T.Group()
 scene.add(group);group.visible=false
 let plane,pilot,canopy,ring,route,paths,home,t,heading,site,aimX,aimZ,refresh,unfurl,elapsed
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
 function start(graph){
   if(!plane){
     plane=aircraft();pilot=create(-1);canopy=parachute(0xf19b35)
     ring=new T.Mesh(new T.RingGeometry(1.7,1.9,48),new T.MeshBasicMaterial({color:0xffcb52,side:T.DoubleSide,transparent:true,opacity:.88}))
     ring.rotation.x=-Math.PI/2
     for(const c of [0xc15a32,0x597963,0x486488,0xb9975a])fabrics.push(parachute(c))
     group.add(plane.root,pilot.mesh,canopy,ring)
   }
   paths=graph;group.visible=true
   home={x:p.x,y:p.y,z:p.z,p:p.p,h:p.h}
   const ends=[{x:-505,z:614},{x:398,z:-268}]
   if(Math.random()<.5)ends.reverse()
   const [a,b]=ends
   p.route=route={a,b}
   heading=Math.atan2(b.x-a.x,a.z-b.z)
   t=unfurl=elapsed=0;site=null
   Object.assign(p,{air:'plane',x:a.x,y:altitude,z:a.z,h:heading+.36,p:-.49,vy:0,
     crossing:null,tuck:0,crouched:false,duck:0,grounded:false})
   plane.root.rotation.y=-heading
   pilot.mesh.visible=canopy.visible=ring.visible=false
   const dx=b.x-a.x,dz=b.z-a.z
   for(const [i,bot] of bots.entries()){
     const q=bot.spawn
     // Jump near the closest point on the route, staggered across the plane.
     const u=clamp(((q.x-a.x)*dx+(q.z-a.z)*dz)/(dx*dx+dz*dz)+(Math.random()-.5)*.11,.03,.976)
     const start=along(u).clone()
     const chute=pool[i]??=fabrics[i%4].clone()
     group.add(chute)
     chute.visible=bot.mesh.visible=false
     bot.flight={exit:u*flightTime,start,chute,dive:6+Math.random()*1.7,glide:10+Math.random()*3}
     bot.mesh.position.copy(start)
   }
   el('hud').classList.add('inFlight')
   game.pause()
   update(0)
 }
 function reset(){
   if(p.air&&home)Object.assign(p,home,{vy:0,grounded:true})
   p.air=p.route=null;route=null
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
 function descent(dt){
   elapsed+=dt
   const chute=p.air==='parachute'
   if(chute)unfurl=Math.min(1,unfurl+dt*1.6)
   const open=smoothstep(unfurl,0,1)
   const target=chute?-(p.y<6?4.7:10.2):-51
   p.vy+=(target-p.vy)*(1-Math.exp(-dt*(chute?5:.38)))
   p.y=Math.max(0,p.y+p.vy*dt)
   if(!chute&&p.y<=autoOpen)jump()
   const right=key('right')-key('left'),forward=key('forward')-key('back')
   const drift=chute?0:30*Math.exp(-elapsed*.73)
   const scale=(chute?16:33)*dt/Math.max(1,Math.hypot(right,forward))
   const x=(right*Math.cos(p.h)+forward*Math.sin(p.h))*scale+drift*Math.sin(heading)*dt
   const z=(right*Math.sin(p.h)-forward*Math.cos(p.h))*scale-drift*Math.cos(heading)*dt
   if(p.y>9){
     aimX=clamp(aimX+x,-575,525);aimZ=clamp(aimZ+z,-500,770)
   }
   if((refresh-=dt)<=0||!site){
     const choice=paths.landing(aimX,aimZ,clear)
     if(choice&&(p.y>105||!site||Math.hypot(choice.x-p.x,choice.z-p.z)<Math.min(15,p.y*.84)&&
       !game.trace(vec(p.x,p.y+1,p.z),vec(choice.x,Math.max(1,p.y-7),choice.z))))site=choice
     refresh=.124
   }
   if(!site)site={x:367,z:88}
   const weight=smoothstep(p.y,100,235)
   const dx=lerp(site.x,aimX,weight)-p.x,dz=lerp(site.z,aimZ,weight)-p.z
   const s=p.y<=.08?1:1-Math.exp(-dt*(p.y<9?10:4))
   p.x+=dx*s;p.z+=dz*s
   if(p.y<108){
     // Keep the stick responsive when its projected point runs out over water.
     aimX=site.x+clamp(aimX-site.x,-5,5);aimZ=site.z+clamp(aimZ-site.z,-5,5)
   }
   p.route.site=site
   ring.visible=p.y>5;ring.position.set(site.x,.16,site.z);ring.scale.setScalar(1+p.y*.016)
   pilot.mesh.position.set(p.x,p.y,p.z);pilot.mesh.rotation.y=Math.PI-p.h
   pilot.airborne(t,open)
   canopy.visible=open>0
   canopy.position.copy(pilot.mesh.position)
   canopy.rotation.set(.03*Math.sin(t*2),-p.h,.054*Math.sin(t*1.7)-right*.085,'YXZ')
   canopy.scale.set(open,.24+.76*open,open)
   if(p.y<=0){
     Object.assign(p,{air:null,route:null,x:site.x,z:site.z,vy:0,grounded:true,p:-.09})
     pilot.mesh.visible=ring.visible=canopy.visible=false
     game.pause();keys.clear()
     el('hud').classList.remove('inFlight')
   }
 }
 function readout(){
   const plane=p.air==='plane',free=p.air==='freefall'
   el('dropTitle').textContent=plane?'Aboard  /  '+Math.ceil(flightTime-t)+' s':free?'Freefall':'Parachute'
   el('altitude').textContent=Math.ceil(p.y)+' m'
   el('altBar').style.transform='scaleX('+p.y/altitude+')'
   el('exitAction').hidden=!plane&&!free
   el('dropAction').textContent=plane?'Jump':'Deploy parachute'
   el('airGuide').textContent=plane?'Open the map to check your flight path':free?'Steer with movement keys  ·  Auto deploy at '+autoOpen+' m':
     p.y<=9?'Landing':'Steer toward open ground  ·  Assisted landing'
 }
 function update(dt){
   if(!route)return
   t+=dt
   plane.root.visible=t<flightTime+6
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
 return {start,jump,update,view,reset}
}
