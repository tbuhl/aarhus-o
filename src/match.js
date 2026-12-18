import {matchCode,stream} from './seed.js'
import * as T from 'three'
import {shot,travel,bodyContact,points} from './flight.js'
import {insertion} from './drop.js'
import {circle,clock,duration,boundary,margin} from './royale.js'
import {absorb,durability} from './inventory.js'
import {feedback} from './feedback.js'
import {runners} from './runners.js'
import {patrols} from './patrol.js'
import {routes} from './routes.js'
import {scene,vec} from './geometry.js'
import {el} from './ui.js'

const levels=[
 {count:20,name:'Easy',speed:2.08,delay:4.7,scatter:2.35,hp:100,power:12,range:25},
 {count:30,name:'Normal',speed:2.68,delay:3.64,scatter:1.75,hp:100,power:16,range:30},
 {count:40,name:'Hard',speed:3.38,delay:2.9,scatter:1.32,hp:100,power:20,range:35}
]
const royaleLevels=levels.map((l,i)=>({...l,count:[40,60,100][i],name:['Easy','Medium','Hard'][i]}))
// Only the third battle royale tier gets the faster decision loop.
Object.assign(royaleLevels[2],{expert:true,range:49,delay:2.38,scatter:1.04,speed:3.64})
function botGear(random){
 const item=id=>({id,durability:durability(id)})
 const level=()=>Math.floor(random()**1.5*3)
 return [null,item(15+level()),item(18+level())]
}
export function match({cfg,keys,rooms,player,valid,trace,audio,game,canvas,stop,resetIsland}){
 const root=new T.Group(),create=runners()
 scene.add(root)
 const bots=[],bolts=[]
 const patrol=patrols({valid,rooms,trace,player,root})
 const drop=insertion({player,valid,roofs:valid.roofs,bots,cfg,keys,game,audio,create})
 let choice=0,mode=levels[0],target=mode.count,paths,repath=0
 const avatar=create(-1),wall=boundary()
 let royale=false,islandPaths=null,stormTick=0,preparing=false
 const status=game.state.vitals,effects=feedback(trace)
 let ending=0
 let dealt=0,taken=0
 function hurt(loss,description,origin){
   status.hp=Math.max(0,status.hp-loss)
   flash=.36;taken=1.6
   el('received').textContent=description
   if(origin)audio.at('impact',origin)
   audio.fx('hurt',origin?.48:1)
 }
 function fall(meters){
   // Round away triangle noise before charging 1 HP per started 20 cm.
   const loss=Math.ceil((meters-3-.0001)*5)
   if(loss<=0)return false
   const label='Fall · '+meters.toFixed(2)+' m'
   if(!status.live){
     game.say(label+' · '+loss+' HP in matches')
     return false
   }
   game.recovery.cancel()
   hurt(loss,label+'   −'+loss+' HP')
   if(status.hp>0)return false
   finish(false,'You fell '+meters.toFixed(2)+' m.')
   return true
 }
 function receive(from,to,power,path){
   const impact=player.air?null:bodyContact(from,to,avatar.mesh)
   if(royale&&intercept(from,to,power,path,impact?.distance))return true
   if(!impact)return false
   const zone=impact.zone,slot=zone==='head'?1:zone==='body'?2:0
   const before=slot&&game.state.gear[slot]?.durability
   const raw=points(zone,power,path,impact.point),loss=game.absorb(slot,raw)
   const broken=before&&!game.state.gear[slot]?.durability
   hurt(loss,zone+'   −'+loss+' HP'+(loss<raw?'   ·   '+(raw-loss)+' blocked':'')+(broken?(slot===1?' · Helmet lost':' · Vest broken'):''),path?.origin)
   return true
 }
 let elapsed=0,flash=0,hit=0,lastText='',lastPing=0
 const panel=el('matchMenu')
 const input=el('matchCode')
 let previous
 function codes(){
   el('codes').hidden=!royale
   input.hidden=status.live
   el('currentCode').hidden=!status.live
   el('currentCode').textContent=status.seed||''
   el('useCode').hidden=status.live||!previous
   if(previous)el('useCode').textContent='Reuse '+previous.code
 }
 el('useCode').onclick=()=>{
   input.value=previous.code
   select(previous.level)
   input.select()
 }
 const picker=el('levels')
 function select(i){
   choice=i
   Array.from(picker.children).forEach((btn,j)=>btn.setAttribute('aria-pressed',j===i))
   updateStart()
 }
 function updateStart(){
   const repeat=panel.classList.contains('finished')&&status.royale&&choice===status.level-1
   el('beginMatch').textContent=!royale?'Start level '+(choice+1):input.value?'Play match code':
     repeat?'Rematch · '+royaleLevels[choice].name:'Start battle royale'
 }
 function choose(br){
   if(preparing||status.live)return
   royale=br
   codes()
   el('classicMode').setAttribute('aria-pressed',!br)
   el('royaleMode').setAttribute('aria-pressed',br)
   picker.replaceChildren()
   ;(br?royaleLevels:levels).forEach(({count,name},i)=>{
     const btn=document.createElement('button')
     btn.innerHTML='<small>LEVEL 0'+(i+1)+'</small><strong>'+name+'</strong><span>'+count+(br?' bots':' opponents')+'</span>'
     btn.onclick=()=>select(i)
     picker.append(btn)
   })
   el('matchCopy').textContent=br?
    'Start with a loaded sidearm and 100 HP. Your exploration gear stays safe. Press jump to exit the plane and again to deploy early. Auto-deploy at 112 m. Last survivor wins. At 10:00, the closest survivor to the final point wins.':
    'Opponents start on reachable ground within 200 m. Defeat them all to win. Your gear carries over and loaded rounds refresh.'
   select(choice)
 }
 input.oninput=updateStart
 el('classicMode').onclick=()=>choose(false)
 el('royaleMode').onclick=()=>choose(true)
 choose(false)
 const pos=()=>vec(player.x,player.y+1.32-.46*Math.max(player.duck,player.tuck),player.z)
 function refresh(){
   el('roundHud').hidden=!status.live
   const lock=status.live&&!royale
   el('radar').style.pointerEvents=lock?'none':'auto';el('open').hidden=lock
   el('matchTitle').textContent=status.live?'Pause match':'Game modes'
   const tag=status.live&&royale?(bots.length+1)+' alive   /   '+status.score+' kills':
     'LV '+status.level+'   ·   '+bots.length+' left'
   if(lastText!==tag)el('roundText').textContent=lastText=tag
   el('health').hidden=!status.live
   if(status.live&&el('hpNumber').textContent!==String(status.hp)){
     el('hpNumber').textContent=status.hp
     el('hpFill').style.width=status.hp+'%'
     el('health').classList.toggle('low',status.hp<=30)
   }
 }
 function clear(){
   for(const b of bots)patrol.release(b)
   drop.reset();ending=0;effects.clear();audio.silence()
   wall.hide();status.zone=null
   game.endRound()
   el('received').hidden=el('dealt').hidden=true
   taken=dealt=0
   paths=null;root.clear();bots.length=bolts.length=0;flash=hit=0
   el('damage').style.opacity=el('confirmHit').style.opacity=0
 }
 function show(end=false){
   stop();document.exitPointerLock?.();panel.hidden=false
   panel.classList.toggle('finished',end)
   panel.classList.toggle('victory',end&&status.won)
   el('results').hidden=el('resultStats').hidden=!end
   el('matchHeadline').textContent=end?(status.won?(royale?'LAST SURVIVOR':'ISLAND SECURED'):'MATCH OVER'):status.live?'MATCH PAUSED':'GAME MODES'
   if(end){
     el('resultMode').textContent=(royale?'Battle royale':'Bot match')+'   /   '+mode.name
     el('resultRank').textContent=royale?'#'+status.place+' / '+(target+1):status.won?'Victory':'Defeat'
     el('resultKills').textContent=status.score
     el('resultBest').textContent=status.score?status.longest+' m':'—'
     el('resultTime').textContent=clock(elapsed)
     el('resultHp').textContent=status.hp
     audio.fx(status.won?'victory':'defeat')
   }
   el('gameModes').hidden=picker.hidden=status.live
   if(status.live){
     el('matchCopy').textContent='Resume the round or go back to exploring the island.'
     el('beginMatch').textContent='Resume'
   }else{
     if(end&&royale)choice=status.level-1
     else if(end&&status.won)choice=Math.min(2,status.level)
     choose(royale)
     if(end)el('matchCopy').textContent=status.reason||(royale?(status.won?'You outlasted the field.':'Another survivor took you out.'):
       status.won?'All '+target+' opponents eliminated.':'You eliminated '+status.score+' of '+target+' opponents.')
   }
   codes()
   el('beginMatch').focus()
 }
 function close(){
   if(preparing)return
   panel.hidden=true;canvas.focus();canvas.requestPointerLock?.()?.catch(()=>{})
 }
 function leave(){if(preparing)return;status.live=false;clear();status.seed=null;refresh();close()}
 function busy(value){
   preparing=value;input.disabled=value
   for(const b of panel.querySelectorAll('button'))b.disabled=value
 }
 async function start(){
   if(preparing)return
   if(status.live){close();return}
   if(royale&&!input.reportValidity())return
   let seed=royale?input.value.toUpperCase()||matchCode():null
   if(royale&&!input.value)while(seed===previous?.code)seed=matchCode()
   status.seed=seed
   const random=stream(seed,'bots'),shape=stream(seed,'appearance')
   clear();stop()
   mode=(royale?royaleLevels:levels)[choice];target=mode.count
   let points,end
   if(player.swimming||player.crossing?.fromWater)resetIsland()
   if(royale){
     busy(true)
     try{
       islandPaths??=routes(valid,{x:367,y:0,z:88})
       paths=islandPaths
       await paths.prepare(n=>{el('beginMatch').textContent='Mapping island… '+Math.floor(n/1000)+'k m²'})
       if(player.z>1050)resetIsland()
       const clear=(x,z)=>!trace(vec(x,210,z),vec(x,.35,z))
       const layout=()=>paths.battle(target,player,clear,stream(seed,'circle'),stream(seed,'sites'))
       let gameMap=layout()
       if(!gameMap.connected){resetIsland();gameMap=layout()}
       if(!gameMap.connected||gameMap.points.length<target)throw Error('Missing island route')
       ;({points,end}=gameMap)
     }catch(e){
       console.error(e);islandPaths=null;clear();select(choice)
       el('matchCopy').textContent='Unable to prepare the island. Try starting a new round.'
       return
     }finally{busy(false)}
   }else{
     paths=routes(valid,player)
     points=paths.sites(target)
     if(points.length<target){
       clear()
       el('matchCopy').textContent='There is too little connected ground within 200 m here. Move to a larger open area before starting.'
       return
     }
   }
   Object.assign(status,{live:true,royale,score:0,hp:100,won:false,level:choice+1,target,origin:{x:player.x,z:player.z},
     longest:0,place:0,reason:'',zone:end?circle(end,0):null,
     pacing:royale?{elapsed:0,landed:null,firstPickup:null,firstContact:null,survivors:[target+1],tiebreak:false}:null})
   elapsed=lastPing=stormTick=visibleUntil=0;repath=.85
   for(const [i,p] of points.entries()){
     const {mesh,animate,fall,airborne,landed,muzzle,hanging,unclip}=create(i,shape)
     mesh.position.set(p.x,p.y,p.z)
     mesh.rotation.y=Math.atan2(player.x-p.x,player.z-p.z)
     root.add(mesh)
     bots.push({mesh,animate,fall,airborne,landed,muzzle,hanging,unclip,travel:'walking',search:i*.047,visibleUntil:0,carry:1+Math.floor(random()*7),gear:mode.expert?botGear(random):null,meds:2,
       memory:0,lastSeen:vec(),dodge:0,rest:0,aid:null,retry:0,step:0,node:p.k,spawn:mesh.position.clone(),goal:mesh.position.clone(),
       phase:i*3.93,life:mode.hp,turn:i%2?1:-1,speed:mode.speed*(.86+.25*random()),
       heading:random()*6.28,roam:0,pace:.12+random()*.75,enemy:null,
       wait:2.6+random()*3,check:random()*.25,seen:false,fire:0,flinch:0})
   }
   game.newRound(royale?stream(seed,'loot'):null,paths)
   if(royale){
     patrol.start(paths,status.pacing,status.level)
     drop.start(paths,stream(seed,'flight'),stream(seed,'exits'))
     previous={code:seed,level:choice}
     input.value=''
   }
   refresh();close()
 }
 function finish(won,reason='',place=won?1:bots.length+1){
   status.place=place;status.reason=reason
   if(status.pacing)status.pacing.remaining=bots.length+Number(status.hp>0)
   status.won=won;status.live=false
   if(won&&effects.recent){stop();ending=1.55;return}
   clear();refresh();show(true)
 }
 function remove(bot){
   const index=bots.indexOf(bot)
   if(index<0)return
   if(bot.travel==='riding'){
     bot.unclip()
     bot.crateSite=bot.trip.site.line.base
   }
   if(bot.travel==='gliding')bot.crateSite=bot.trip.roof.end
   patrol.release(bot)
   effects.down(bot,game.loot.crate(bot));bots.splice(index,1)
 }
 function intercept(from,to,power=42,path=null,limit=Infinity){
   const owner=path?.owner,origin=path?.origin
   if(!status.live)return false
   let first=null,zone,point
   for(const bot of bots){
     if(bot===owner||bot.flight)continue
     const result=bodyContact(from,to,bot.mesh,limit)
     if(!result)continue
     first=bot;limit=result.distance;zone=result.zone;point=result.point
   }
   if(!first)return false
   const raw=points(zone,power,path,point)
   const loss=first.gear?absorb(first,zone==='body'?2:zone==='head'?1:0,raw):raw
   first.life-=loss
   first.aid=null;first.retry=.5
   first.threat=owner||player
   effects.spray(point,from,first.mesh.position.y)
   if(!owner){
     if(status.pacing)status.pacing.firstContact??=elapsed
     hit=.16;dealt=first.life<=0?0:1.15
     if(first.life>0)audio.fx('hit')
     el('dealt').textContent=(zone==='head'?'Headshot':zone)+'   ·   '+loss+(first.life<=0?'   /   Out':'')
   }
   first.flinch=1
   if(first.life<=0){
     remove(first)
     if(!owner){
       const distance=Math.round(point.distanceTo(origin||vec(player.x,player.y+1.72,player.z)))
       status.score++;status.longest=Math.max(status.longest,distance)
       effects.kill(distance,status.score,zone==='head');audio.fx('kill')
     }
   }
   return true
 }
 function storm(dt){
   const z=status.zone=circle(status.zone.end,elapsed)
   const stats=status.pacing
   stats.elapsed=elapsed
   if(!player.air)stats.landed??=elapsed
   if(stats.survivors.length<z.phase)stats.survivors.push(bots.length+1)
   wall.draw(z,player)
   stormTick+=dt
   while(stormTick>=1){
     stormTick--
     if(margin(z,player)<0)status.hp=Math.max(0,status.hp-z.damage)
     for(let i=bots.length-1;i>=0;i--){
       const bot=bots[i]
       if(margin(z,bot.mesh.position)<0&&(bot.life-=z.damage)<=0)remove(bot)
     }
   }
   if(!status.hp){finish(false,'Caught outside the circle.');return true}
   if(!bots.length){finish(true);return true}
   if(elapsed>=duration){
     stats.tiebreak=true
     const dist=margin(z,player)
     const rank=1+bots.filter(b=>margin(z,b.mesh.position)>dist).length
     finish(rank===1,'The closest survivor to the final point wins.',rank)
     return true
   }
   return false
 }
 // A flash can be noticed between perception checks. Give either shooter
 // a short extra visibility window, still subject to the same sight lines.
 let visibleUntil=0
 game.onFire(()=>{if(status.live)visibleUntil=elapsed+.55})
 const reveal=18
 // The nearest visible rival may be the player or another independent bot.
 function findRival(b,origin,center,d){
   let best=mode.range+reveal,enemy=null
   if(!player.air&&d<(elapsed<visibleUntil?best:mode.range)&&!trace(origin,center)){best=d;enemy=player}
   if(royale){
     for(const other of bots){
       if(other===b||other.flight)continue
       const q=other.mesh.position,dx=q.x-origin.x,dz=q.z-origin.z
       const reach=elapsed<other.visibleUntil?best:Math.min(mode.range,best)
       if(dx*dx+dz*dz>=reach*reach)continue
       if(!trace(origin,vec(q.x,q.y+1.32,q.z))){best=Math.hypot(dx,dz);enemy=other}
     }
   }
   return enemy
 }
 // Recovery is limited and interrupted by a fresh hit, exposure or zone pressure.
 function recover(b,dt,rush,center){
   const p=b.mesh.position,source=b.threat
   b.retry-=dt
   if(rush||!b.meds||b.life>69||!source){b.aid=null;return false}
   if(b.retry>0)return false
   const other=source.mesh?.position
   const danger=other?vec(other.x,other.y+1.32,other.z):center
   if(!b.aid){
     b.retry=mode.expert?1.1:2.1+Math.random()*1.8
     const path=paths.shelter(b,(x,y,z)=>{
       const q=vec(x,y+1.29,z)
       return (!royale||margin(status.zone,q)>7)&&q.distanceToSquared(danger)>20&&!!trace(danger,q)
     })
     if(!path)return false
     b.aid={path,time:0,age:0};b.retry=0
   }
   const a=b.aid
   a.age+=dt
   while(a.path.length&&p.distanceToSquared(a.path.at(-1))<.0025)a.path.pop()
   if(a.age>12||!a.path.length&&(b.seen||!trace(danger,vec(p.x,p.y+1.29,p.z)))){
     b.aid=null;b.retry=1.5;return false
   }
   if(a.path.length){
     const n=a.path.at(-1)
     b.goal.set(n.x,n.y,n.z)
     b.node=b.prev=-1
   }else{
     b.goal.copy(p)
     a.time+=dt
     if(a.time>=3.8){
       b.meds--;b.life=Math.min(100,b.life+46);b.retry=9;b.wait=Math.max(.6,b.wait)
       b.aid=null
     }
   }
   return true
 }
 function update(dt){
   if(ending>0){
     effects.update(dt)
     if((ending-=dt)<=0){clear();refresh();show(true)}
     return
   }
   if(player.air&&(!status.live||!royale))drop.update(dt)
   if(!status.live)return
   effects.update(dt)
   if(!bots.length){finish(true);return}
   elapsed=royale?Math.min(duration,elapsed+dt):elapsed+dt
   if(royale)drop.update(dt)
   if(royale&&storm(dt))return
   avatar.mesh.position.set(player.x,player.y,player.z)
   avatar.mesh.rotation.y=Math.PI-player.h
   avatar.animate(dt,player.motion||0,elapsed,0,0,1.52*Math.max(player.duck,player.tuck))
   repath-=dt;flash-=dt;hit-=dt;lastPing-=dt
   el('damage').style.opacity=Math.max(0,flash*2.7)
   el('confirmHit').style.opacity=Math.min(1,Math.max(0,hit*12))
   if(!royale&&repath<=0){paths.update(false,bots);repath=.82}
   patrol.beginFrame()
   const center=pos()
   let nearest=Infinity,bearing=0
   for(const b of bots){
     if(b.flight)continue
     const p=b.mesh.position,origin=p.clone();origin.y+=1.34
     const px=center.x-p.x,pz=center.z-p.z,range=Math.hypot(px,pz)
     if(range<nearest){nearest=range;bearing=Math.atan2(-px,pz)}
     b.check-=dt;b.wait-=dt;b.fire*=Math.exp(-dt*13);b.flinch*=Math.exp(-dt*9)
     b.memory-=dt
     if(b.check<=0||b.enemy?.life<=0){
       b.enemy=findRival(b,origin,center,range)
       if(b.enemy===player&&status.pacing)status.pacing.firstContact??=elapsed
       b.check=(mode.expert?.19:royale?.38:range<mode.range?.16:.37)+Math.random()*.09
       if(b.enemy&&mode.expert){
         const q=b.enemy===player?player:b.enemy.mesh.position
         b.lastSeen.set(q.x,q.y+1.32,q.z)
         b.memory=3.5
       }
     }
     b.seen=!!b.enemy
     const opponent=b.enemy?.mesh?.position
     const tracking=mode.expert&&!b.seen&&b.memory>0&&p.distanceToSquared(b.lastSeen)>5
     const aimAt=tracking?b.lastSeen:opponent?vec(opponent.x,opponent.y+1.32,opponent.z):center
     const dx=aimAt.x-p.x,dz=aimAt.z-p.z,d=Math.hypot(dx,dz)
     let vx=0,vz=0,rush=false,roaming=false
     if(royale){
       const z=status.zone
       const outside=margin(z,p)<6
       const deadline=z.closing?z.change:z.change+70
       const due=margin(z.next,p)<3&&deadline<(mode.expert?47:30)+b.pace*65
       // Account for long detours around canals, even inside the current ring.
       const late=b.trip?.onRoof?z.time<36:paths.remaining(b)*1.32>Math.max(0,z.time-20)*b.speed
       rush=outside||late||due||z.time<15
       if(b.seen&&p.distanceToSquared(z.end)<1.2)rush=false
       roaming=!rush&&!b.seen
       if(tracking&&roaming)b.heading=Math.atan2(dx,dz)
       else if((b.roam-=dt)<=0){b.heading+=1+Math.random()*4.25;b.roam=2+Math.random()*5}
     }
     const startX=p.x,startZ=p.z
     const navigating=royale&&patrol.tick(b,dt,elapsed,status.zone,rush)
     if(b.travel==='gliding'||b.travel==='riding')continue
     const recovering=!navigating&&recover(b,dt,rush,center)
     const following=recovering||rush||!b.seen
     b.rest+=((b.aid?.time>0?1:0)-b.rest)*(1-Math.exp(-dt*7))
     if(!navigating){
       if(following){
         if(recovering||paths.next(b,roaming)){
           vx=b.goal.x-p.x;vz=b.goal.z-p.z
           const pace=recovering?1.37:roaming?(tracking?1:.32):royale?1.52:1
           const scale=Math.min(1,b.speed*pace*dt/(Math.hypot(vx,vz)||1))
           vx*=scale;vz*=scale
         }
       }else{
         if(mode.expert&&(b.dodge-=dt)<=0){b.turn*=-1;b.dodge=.52+Math.random()*1.17}
         const drift=mode.expert?b.turn*(.52+.22*Math.sin(elapsed*3+b.phase)):Math.sin(elapsed*.97+b.phase)*b.turn*.44
         const forward=d>15?.59:d<5?-.56:0
         vx=(dx*forward+dz*drift)*dt*b.speed/Math.max(.1,d)
         vz=(dz*forward-dx*drift)*dt*b.speed/Math.max(.1,d)
         b.prev=b.node=-1
       }
       let X=p.x+vx,Z=p.z+vz
       // Keep a queue on narrow paths. Sidestep only on reaching open ground.
       for(const o of bots){
         if(o===b||o.flight||Math.abs(o.mesh.position.y-p.y)>1.7)continue
         const x=X-o.mesh.position.x,z=Z-o.mesh.position.z
         if(x*x+z*z>=.77**2)continue
         if(following){
           const ahead=royale?p.distanceToSquared(status.zone.end)>o.mesh.position.distanceToSquared(status.zone.end):o.mesh.position.distanceToSquared(center)<p.distanceToSquared(center)
           if(x*vx+z*vz<0&&ahead){
             X=p.x+vx*.5;Z=p.z+vz*.5
           }
           continue
         }
         const dist=Math.max(.001,Math.hypot(x,z)),f=Math.min(.77-dist,dt*1.6)/dist
         X+=x*f;Z+=z*f
       }
       const can=(x,z)=>valid(x,z)&&Math.abs(valid.floor(x,z)-p.y)<.22
       if(can(X,Z)){p.x=X;p.z=Z}
       else if(recovering){b.aid=null;b.retry=1}
       else if(following)paths.blocked(b,bots)
       else if(can(startX+vx,startZ+vz)){p.x+=vx;p.z+=vz}
       else if(can(X,p.z))p.x=X
       else if(can(p.x,Z))p.z=Z
       else{b.turn*=-1;b.node=-1}
       p.y=valid.floor(p.x,p.z)
     }else{
       vx=p.x-startX;vz=p.z-startZ
     }
     const speed=Math.hypot(p.x-startX,p.z-startZ)/dt
     const angle=b.seen&&!recovering?Math.atan2(dx,dz):speed<.1?b.mesh.rotation.y:Math.atan2(vx,vz)
     const delta=angle-b.mesh.rotation.y
     b.mesh.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-11*dt))
     b.animate(dt,speed,elapsed,b.fire,b.flinch,b.rest)
     b.step+=speed*dt
     const stride=speed>3?1.5:.85
     if(speed>.12&&b.step>=stride){
       b.step%=stride
       if(range<34){
         const foot=p.clone();foot.y+=.24
         audio.at('step',foot,speed>3?1.36:speed<1?.73:1)
       }
     }
     if(!recovering&&b.seen&&b.wait<=0&&(opponent||lastPing<=0)&&!trace(origin,aimAt)){
       const aim=aimAt.clone().add(vec((Math.random()-.5)*mode.scatter,(Math.random()-.5)*(mode.expert?1.48:1.95)-.17,(Math.random()-.5)*mode.scatter))
       const path=shot(origin,aim.sub(origin),'standard',mode.power)
       path.owner=b;bolts.push(path)
       b.visibleUntil=elapsed+.55
       game.fx.muzzle(b.muzzle)
       b.wait=mode.delay*(.86+Math.random()*.42);b.fire=1
       if(!opponent)lastPing=.46-.082*status.level
       if(range<145)audio.at('report',origin)
     }
   }
   el('roundTip').hidden=royale
   if(!royale)el('roundTip').textContent='Nearest   '+Math.round(nearest)+' m  ·  '+['N','NE','E','SE','S','SW','W','NW'][Math.round(bearing*4/Math.PI+8)%8]
   for(let i=bolts.length-1;i>=0;i--){
     const s=bolts[i]
     if(!travel(s,dt,trace,receive,game.decals))bolts.splice(i,1)
   }
   el('dealt').hidden=(dealt-=dt)<=0
   el('received').hidden=(taken-=dt)<=0
   refresh()
   if(status.hp<=0)finish(false)
   else if(!bots.length)finish(true)
 }
 el('modeButton').onclick=()=>show()
 el('beginMatch').onclick=start;el('leaveMatch').onclick=leave
 refresh()
 return {drop,patrol,fall,update,show,close,leave,start,intercept,status,bots,bolts,select,choose,get preparing(){return preparing},get ending(){return ending>0}}
}
