import * as T from 'three'
import {shot,travel,bodyContact,points} from './flight.js'
import {runners} from './runners.js'
import {routes} from './routes.js'
import {scene,vec} from './geometry.js'
import {el} from './ui.js'

const levels=[
 {count:20,name:'Easy',speed:2.08,delay:4.7,scatter:2.35,hp:100,power:12,range:25},
 {count:30,name:'Normal',speed:2.68,delay:3.64,scatter:1.75,hp:100,power:16,range:30},
 {count:40,name:'Hard',speed:3.38,delay:2.9,scatter:1.32,hp:100,power:20,range:35}
]
export function match({player,valid,trace,audio,game,canvas,stop}){
 const root=new T.Group(),create=runners()
 scene.add(root)
 const bots=[],bolts=[]
 let choice=0,mode=levels[0],target=mode.count,paths,repath=0
 const avatar=create(-1)
 const status=game.state.vitals
 let dealt=0,taken=0
 function receive(from,to,power){
   const impact=bodyContact(from,to,avatar.mesh)
   if(!impact)return false
   const zone=impact.zone,slot=zone==='head'?1:zone==='body'?2:0
   const raw=points(zone,power),loss=game.absorb(slot,raw)
   status.hp=Math.max(0,status.hp-loss)
   flash=.36;taken=1.6
   el('received').textContent=zone+'   −'+loss+' HP'+(loss<raw?'   ·   '+(raw-loss)+' blocked':'')
   audio.fx('shot',.32)
   return true
 }
 let elapsed=0,flash=0,hit=0,lastText='',lastPing=0
 const panel=el('matchMenu')
 const picker=el('levels')
 function select(i){
   choice=i
   Array.from(picker.children).forEach((btn,j)=>btn.setAttribute('aria-pressed',j===i))
   el('beginMatch').textContent='Start level '+(i+1)
 }
 levels.forEach(({count,name},i)=>{
   const btn=document.createElement('button')
   btn.innerHTML='<small>LEVEL 0'+(i+1)+'</small><strong>'+name+'</strong><span>'+count+' opponents</span>'
   btn.onclick=()=>select(i)
   picker.append(btn)
 })
 select(0)
 const pos=()=>vec(player.x,player.y+1.32,player.z)
 function refresh(){
   el('roundHud').hidden=!status.live
   el('radar').style.pointerEvents=status.live?'none':'auto';el('open').hidden=status.live
   el('matchTitle').textContent=status.live?'Pause match':'Bot match'
   const tag='LV '+status.level+'   ·   '+status.hp+' HP   /   '+bots.length+' left'
   if(lastText!==tag){el('roundText').textContent=lastText=tag;el('hpFill').style.width=status.hp+'%'}
 }
 function clear(){
   game.recovery.reset()
   el('received').hidden=el('dealt').hidden=true
   taken=dealt=0
   paths=null;root.clear();bots.length=bolts.length=0;flash=hit=0
   el('damage').style.opacity=el('confirmHit').style.opacity=0
 }
 function show(end=false){
   stop();document.exitPointerLock?.();panel.hidden=false
   el('matchHeadline').textContent=end?(status.won?'ISLAND CLEAR':'MATCH OVER'):status.live?'MATCH PAUSED':'BOT MATCH'
   picker.hidden=status.live
   el('matchCopy').textContent=end?'You defeated '+status.score+' of '+target+' opponents in '+Math.round(elapsed)+' seconds.':status.live?'Resume the round or go back to exploring the island.':'Opponents start on reachable ground within 200 m. Defeat them all to win. Your gear carries over and loaded rounds refresh.'
   if(status.live)el('beginMatch').textContent='Resume'
   else select(end&&status.won?Math.min(2,status.level):choice)
   el('beginMatch').focus()
 }
 function close(){
   panel.hidden=true;canvas.focus();canvas.requestPointerLock?.()?.catch(()=>{})
 }
 function leave(){status.live=false;clear();refresh();close()}
 function start(){
   if(status.live){close();return}
   clear();stop()
   mode=levels[choice];target=mode.count
   paths=routes(valid,player)
   const points=paths.sites(target)
   if(points.length<target){
     clear()
     el('matchCopy').textContent='There is too little connected ground within 200 m here. Move to a larger open area before starting.'
     return
   }
   Object.assign(status,{live:true,score:0,hp:100,won:false,level:choice+1,target,origin:{x:player.x,z:player.z}})
   elapsed=lastPing=0;repath=.85
   for(const [i,p] of points.entries()){
     const {mesh,animate}=create(i)
     mesh.position.set(p.x,p.y,p.z)
     mesh.rotation.y=Math.atan2(player.x-p.x,player.z-p.z)
     root.add(mesh)
     bots.push({mesh,animate,node:p.k,spawn:mesh.position.clone(),goal:mesh.position.clone(),
       phase:i*3.93,life:mode.hp,turn:i%2?1:-1,speed:mode.speed*(.86+.25*Math.random()),
       wait:2.6+Math.random()*3,check:Math.random()*.25,seen:false,fire:0,flinch:0,walking:0})
   }
   game.newRound();refresh();close()
 }
 function finish(won){
   status.won=won;status.live=false;clear();refresh();show(true)
 }
 function intercept(from,to,power=42){
   if(!status.live)return false
   let first=null,limit=Infinity,zone
   for(const bot of bots){
     const result=bodyContact(from,to,bot.mesh,limit)
     if(!result)continue
     first=bot;limit=result.distance;zone=result.zone
   }
   if(!first)return false
   const loss=points(zone,power)
   hit=.16;first.life-=loss;dealt=1.15
   el('dealt').textContent=(zone==='head'?'Headshot':zone)+'   ·   '+loss+(first.life<=0?'   /   Out':'')
   first.flinch=1
   if(first.life<=0){
     root.remove(first.mesh);bots.splice(bots.indexOf(first),1)
     status.score++;audio.fx('equip')
   }
   return true
 }
 function update(dt){
   if(!status.live)return
   if(status.score===target){finish(true);return}
   avatar.mesh.position.set(player.x,player.y,player.z)
   avatar.mesh.rotation.y=Math.PI-player.h
   avatar.animate(dt,player.motion||0,elapsed,0,0)
   elapsed+=dt;repath-=dt;flash-=dt;hit-=dt;lastPing-=dt
   el('damage').style.opacity=Math.max(0,flash*2.7)
   el('confirmHit').style.opacity=Math.min(1,Math.max(0,hit*12))
   if(repath<=0){paths.update(false,bots);repath=.82}
   const center=pos()
   let nearest=Infinity,bearing=0
   for(const b of bots){
     const p=b.mesh.position,origin=p.clone();origin.y+=1.34
     const dx=center.x-p.x,dz=center.z-p.z,d=Math.hypot(dx,dz)
     if(d<nearest){nearest=d;bearing=Math.atan2(-dx,dz)}
     b.check-=dt;b.wait-=dt;b.fire*=Math.exp(-dt*13);b.flinch*=Math.exp(-dt*9)
     if(b.check<=0){
       b.seen=d<mode.range&&!trace(origin,center)
       b.check=d<mode.range?.16:.37
     }
     let vx=0,vz=0
     if(!b.seen){
       if(paths.next(b)){
         vx=b.goal.x-p.x;vz=b.goal.z-p.z
         const scale=Math.min(1,b.speed*dt/(Math.hypot(vx,vz)||1))
         vx*=scale;vz*=scale
       }
     }else{
       const drift=Math.sin(elapsed*.97+b.phase)*b.turn*.44,forward=d>15?.59:d<5?-.56:0
       vx=(dx*forward+dz*drift)*dt*b.speed/Math.max(.1,d)
       vz=(dz*forward-dx*drift)*dt*b.speed/Math.max(.1,d)
       b.prev=b.node=-1
     }
     const startX=p.x,startZ=p.z
     let X=p.x+vx,Z=p.z+vz
     // Keep a queue on narrow paths. Sidestep only on reaching open ground.
     for(const o of bots){
       if(o===b)continue
       const x=X-o.mesh.position.x,z=Z-o.mesh.position.z
       if(x*x+z*z>=.77**2)continue
       if(!b.seen){
         if(x*vx+z*vz<0&&o.mesh.position.distanceToSquared(center)<p.distanceToSquared(center)){
           X=p.x+vx*.5;Z=p.z+vz*.5
         }
         continue
       }
       const dist=Math.max(.001,Math.hypot(x,z)),f=Math.min(.77-dist,dt*1.6)/dist
       X+=x*f;Z+=z*f
     }
     const can=(x,z)=>valid(x,z)&&Math.abs(valid.floor(x,z)-p.y)<.22
     if(can(X,Z)){p.x=X;p.z=Z}
     else if(!b.seen)paths.blocked(b,bots)
     else if(can(startX+vx,startZ+vz)){p.x+=vx;p.z+=vz}
     else if(can(X,p.z))p.x=X
     else if(can(p.x,Z))p.z=Z
     else{b.turn*=-1;b.node=-1}
     p.y=valid.floor(p.x,p.z)
     const speed=Math.hypot(p.x-startX,p.z-startZ)/dt
     const angle=b.seen||speed<.1?Math.atan2(dx,dz):Math.atan2(vx,vz)
     const delta=angle-b.mesh.rotation.y
     b.mesh.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-11*dt))
     b.animate(dt,speed,elapsed,b.fire,b.flinch)
     if(b.seen&&b.wait<=0&&lastPing<=0&&!trace(origin,center)){
       const aim=center.clone().add(vec((Math.random()-.5)*mode.scatter,(Math.random()-.5)*1.95-.17,(Math.random()-.5)*mode.scatter))
       bolts.push(shot(origin,aim.sub(origin),'standard',mode.power))
       b.wait=mode.delay*(.86+Math.random()*.42);b.fire=1;lastPing=.46-.082*status.level;audio.fx('equip')
     }
   }
   el('roundTip').hidden=false
   el('roundTip').textContent='Nearest   '+Math.round(nearest)+' m  ·  '+['N','NE','E','SE','S','SW','W','NW'][Math.round(bearing*4/Math.PI+8)%8]
   for(let i=bolts.length-1;i>=0;i--){
     if(!travel(bolts[i],dt,trace,receive,game.decals))bolts.splice(i,1)
   }
   el('dealt').hidden=(dealt-=dt)<=0
   el('received').hidden=(taken-=dt)<=0
   refresh()
   if(status.hp<=0)finish(false)
 }
 el('modeButton').onclick=()=>show()
 el('beginMatch').onclick=start;el('leaveMatch').onclick=leave
 refresh()
 return {update,show,close,leave,start,intercept,status,bots,bolts,select}
}
