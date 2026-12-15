import * as T from 'three'
import {scene,vec} from './geometry.js'
import {contact,impacts} from './contact.js'
import {inventory,packSize,used,limit,quantity,durability,absorb} from './inventory.js'
import {equipment,labels,types,gearSlot,tier} from './equipment.js'
import {dropSites} from './loot.js'
import {el} from './ui.js'

import {recovery,supplies,supply} from './recovery.js'
import {shot,travel} from './flight.js'

// Per-item game balance. Power stays with a projectile through equipment swaps.
const balance=[
 [14,8,.22,'sidearm',.49,42],[26,9,.123,'standard',.78,54],[28,8,.102,'standard',.54,48],[24,9,.145,'standard',.75,53],
 [32,8,.091,'standard',.57,46],[16,8,.232,'precision',.8,64],[12,9,.306,'precision',.98,68],[5,9,.95,'long',1.26,93]
]
export function play({renderer,stop,world,valid,places,water,player,camera,cfg,keys,audio,canvas,playing}){
 const trace=contact(water,world.trees),decals=impacts(),equipmentView=equipment()
 const loot=dropSites(world,valid,places,equipmentView.models,trace)
 const make=(id,rounds=balance[id][0])=>({id,rounds})
 const state={vitals:{live:false,hp:100,score:0,won:false},meds:Object.fromEntries(supplies.map(o=>[o.id,0])),gear:[null,null,null],slots:[make(0),null],active:0,stock:{8:0,9:0},owned:new Set(),optic:0,aim:0,kick:0,lift:0,drift:0,near:null}
 const held=()=>state.slots[state.active],activeOptic=()=>state.active?state.optic:0
 const shots=[],tracers=[]
 const traceMat=new T.MeshBasicMaterial({color:0xffdd97,transparent:true,opacity:.77,depthWrite:false})
 for(let i=0;i<16;i++){
   const m=new T.Mesh(new T.SphereGeometry(1,6,4),traceMat)
   m.visible=false;scene.add(m);tracers.push(m)
 }
 let delay=0,loading=0,swap=0,flash=0,notice=0,fire=false,aim=false,queue=false,heldTime=0,refresh=0
 function say(msg){
   if(!el('inventory').hidden){el('invFeedback').textContent=msg;return}
   el('notice').textContent=msg;notice=1.6;el('notice').hidden=false
 }
 const care=recovery(state,cfg,say,audio)
 function heal(id){
   if(!care.use(id))return false
   loading=0;pause();return true
 }
 function pause(){
   fire=aim=queue=false;state.aim=0
   el('dot').hidden=false
 }
 function switchTo(i){
   if(!state.slots[i]){say('Find a primary on the ground');return}
   care.cancel()
   state.active=i;loading=0;swap=.23;fire=queue=false;audio.fx('equip')
 }
 function equip(id){
   if(id&&!state.owned.has(id))return
   state.optic=id
   audio.fx('equip')
   say((id?labels[id]:'Standard sight')+'  ·  primary')
 }
 function pickup(item=loot.closest(player,state.owned)){
   if(!item||item.taken)return
   const id=item.id,itemSaved=item.rounds
   if(id<8){
     loot.take(item,state.slots[1])
     state.slots[1]=make(id,itemSaved)
     switchTo(1);say(labels[id]+'  ·  '+types[id]+' / '+labels[balance[id][1]])
   }else if(id<=9){
     const n=quantity(item),qty=Math.min(n,limit(state)-used(state))
     if(!qty)return say('Backpack full · Drop items or find a larger pack')
     state.stock[id]+=qty
     if(n===qty)loot.take(item)
     else item.rounds=n-qty
     say('+'+qty+'  '+labels[id])
   }else if(id<=11){
     if(state.owned.has(id))return
     if(used(state)+8>limit(state))return say('Need 8 free space to carry a sight')
     state.owned.add(id)
     if(!state.optic)state.optic=id
     say(labels[id]+(state.optic===id?' · Primary sight':' · Stored in backpack'))
     loot.take(item)
   }else if(supply(id)){
     const o=supply(id)
     if(used(state)+o.space>limit(state))return say('Need '+o.space+' free space for '+o.name.toLowerCase())
     state.meds[id]++;loot.take(item)
     say(o.name+'   ·   '+o.info)
   }else{
     const slot=gearSlot(id),old=state.gear[slot]
     if(slot===0&&used(state)>packSize(id))return say('Too much gear for this pack')
     const next={id,durability:slot?item.durability??durability(id):null}
     if(old?.id===id&&old.durability===next.durability)return say('Already wearing this level')
     state.gear[slot]=next
     loot.take(item,old)
     say(labels[id]+' equipped')
   }
   if(id>=8)audio.fx('equip')
   refresh=0
 }
 function discard(o){
   const id=o.id
   if(care.active?.id===id)return say('Cancel healing first')
   if(id>=12&&gearSlot(id)===0&&used(state)>packSize(0))return say('Reduce load to 80 before removing the pack')
   if(!loot.leave(player,o))return say('Move to open ground to drop gear')
   if(id<=9)state.stock[id]-=o.rounds
   else if(id<12){
     state.owned.delete(id)
     if(state.optic===id)state.optic=0
   }else if(supply(id))state.meds[id]--
   else state.gear[gearSlot(id)]=null
   refresh=0;audio.fx('equip');say('Dropped '+labels[id])
 }
 const bag=inventory({renderer,models:equipmentView.models,state,player,loot,pickup,switchTo,equip,discard,canvas,heal,care,pause:stop})
 function reload(){
   const h=held(),[cap,pool]=balance[h.id]
   if(loading||h.rounds===cap)return
   if(!state.stock[pool]){say('Find '+labels[pool].toLowerCase());return}
   care.cancel()
   loading=1.1;audio.fx('equip');queue=false
 }
 function press(code){
   const b=cfg.bindings
   const med=care.binding(code)
   if(med)return heal(med)
   if(code===b.fire||code===b.jump)care.cancel()
   if(code===b.pickup)pickup()
   if(code===b.reload)reload()
   if(code===b.secondary)switchTo(0)
   if(code===b.primary)switchTo(1)
   if(code===b.fire)queue=true
   if(code===b.optic){
     const choices=[0,...state.owned]
     if(choices.length===1){say('Find a red dot or 4× scope');return}
     equip(choices[(choices.indexOf(state.optic)+1)%choices.length])
   }
 }
 canvas.addEventListener('contextmenu',e=>e.preventDefault())
 canvas.addEventListener('mousedown',e=>{
   if(!playing()||document.pointerLockElement!==canvas)return
   if(e.button===0){care.cancel();fire=queue=true}
   if(e.button===2)aim=true
 })
 window.addEventListener('mouseup',e=>{if(e.button===0)fire=false;if(e.button===2)aim=false})
 document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==canvas)pause()})
 // A short impulse moves the held mesh. Camera displacement accumulates
 // independently until a brief rest, then eases toward the input angle.
 let rest=0,vertical=0,lateral=0
 function recoil(dt){
   const f=1-Math.exp(-dt*38)
   state.lift=Math.min(.36,state.lift+vertical*f)
   state.drift=T.MathUtils.clamp(state.drift+lateral*f,-.11,.11)
   vertical*=1-f;lateral*=1-f
   rest-=dt
   if(rest<=0){
     state.lift*=Math.exp(-dt*5.7);state.drift*=Math.exp(-dt*6.6)
   }
   state.kick*=Math.exp(-dt*10)
 }
 function launch(){
   const h=held(),id=h.id,[,pool,interval,style,kick,power]=balance[id]
   if(!h.rounds){
     if(queue){
       if(state.stock[pool])reload()
       else say('Empty  ·  Find '+labels[pool].toLowerCase())
     }
     return
   }
   const path=shot(camera.position,camera.getWorldDirection(vec()),style,power)
   const m=tracers.find(m=>!m.visible)
   if(!m)return
   shots.push({...path,m})
   m.visible=true;h.rounds--;delay=interval
   flash=.045;state.kick=Math.min(1.7,state.kick+kick)
   rest=.205
   const impulse=(.022+kick*.041)*(1-.29*state.aim)
   vertical+=impulse;lateral+=(Math.random()-.5)*impulse*.63
   audio.fx('shot',kick)
 }
 let segment=null
 function newRound(){
   for(const h of state.slots)if(h)h.rounds=balance[h.id][0]
   for(const s of shots)s.m.visible=false
   shots.length=0;loading=delay=rest=vertical=lateral=state.lift=state.drift=state.kick=0
   el('roundTip').hidden=true
 }
 function fly(dt){
   for(let j=shots.length-1;j>=0;j--){
     const s=shots[j]
     if(!travel(s,dt,trace,segment,decals)){
       s.m.visible=false;shots.splice(j,1);continue
     }
     s.m.position.copy(s.p)
     s.m.lookAt(s.p.clone().add(s.velocity));s.m.scale.set(.006,.006,.185)
   }
 }
 let lastHud=''
 function display(){
   const h=held(),id=h.id,[cap,pool]=balance[id],opt=activeOptic()
   const stamp=[id,h.rounds,state.stock[pool],opt,!!loading,state.slots[1]?.id,state.near?.id,player.grounded,used(state),...state.gear.map(o=>o?.id)].join('/')
   if(stamp!==lastHud){
     lastHud=stamp
     const primary=state.slots[1]
     el('gunTitle').textContent=labels[id]
     el('mode').textContent=types[id]+'  /  '+(id>=1&&id<=4?'AUTO':'SINGLE')+'  ·  '+(opt?labels[opt]:'Standard')
     el('counter').textContent=String(h.rounds).padStart(2,'0')
     el('counter').style.color=h.rounds?'white':'#ff8463'
     el('reserve').textContent='/ '+state.stock[pool]
     el('pool').textContent=loading?'Reloading':labels[pool]
     el('pips').style.width=100*h.rounds/cap+'%'
     el('primaryName').textContent=primary?labels[primary.id]:'Empty'
     el('primarySlot').classList.toggle('selected',!!state.active)
     el('sideSlot').classList.toggle('selected',!state.active)
     el('loadout').textContent=used(state)+'/'+limit(state)+'   ·   Helmet '+(state.gear[1]?tier(state.gear[1].id):'–')+'   ·   Vest '+(state.gear[2]?tier(state.gear[2].id):'–')
     const o=state.near
     el('pickup').hidden=!o
     if(o)el('itemText').textContent=(o.id<8&&primary?'Swap  ':o.id>=12&&o.id<=20?'Wear  ':'Pick up  ')+labels[o.id]+(o.id<8?'   ·   '+types[o.id]+' / '+labels[balance[o.id][1]]:'')
   }
   el('dot').hidden=state.aim>.65
   el('reloadProgress').style.transform='scaleX('+(loading?1-loading/1.1:0)+')'
 }
 function update(dt){
   const h=held(),b=cfg.bindings
   heldTime+=dt;flash-=dt;delay=Math.max(0,delay-dt);swap=Math.max(0,swap-dt)
   recoil(dt)
   if(loading){
     loading=Math.max(0,loading-dt)
     if(!loading){
       const [cap,pool]=balance[h.id],n=Math.min(cap-h.rounds,state.stock[pool])
       h.rounds+=n;state.stock[pool]-=n;audio.fx('equip')
     }
   }
   if(care.active&&(keys.has(b.run)||b.run==='ShiftLeft'&&!Object.values(b).includes('ShiftRight')&&keys.has('ShiftRight')))care.cancel()
   care.update(dt)
   const aiming=!care.active&&(aim||keys.has(b.aim))&&!loading&&!swap
   state.aim+=((aiming?1:0)-state.aim)*(1-Math.exp(-dt*22))
   el('notice').style.visibility=el('pickup').style.visibility=state.aim>.5?'hidden':'visible'
   notice-=dt;if(notice<=0)el('notice').hidden=true
   refresh-=dt
   if(refresh<=0){state.near=loot.closest(player,state.owned);refresh=.095}
   const automatic=h.id>=1&&h.id<=4
   if(!care.active&&!loading&&!delay&&!swap&&(queue||automatic&&(fire||keys.has(b.fire))))launch()
   queue=false
   fly(dt);display()
 }
 function zoom(){return 1+state.aim*(activeOptic()===11?3:activeOptic()===10?.48:.23)}
 function viewZoom(){return 1+state.aim*(activeOptic()===11?0:activeOptic()===10?.23:.16)}
 function draw(renderer,speed,steps){
   const dip=care.active?care.dip:loading?Math.sin(loading*Math.PI/1.1):swap/.23
   equipmentView.render(renderer,camera,held().id,activeOptic(),state.aim,steps+heldTime*.22,Math.min(1,speed/4)*cfg.bob/100,state.kick,dip,flash)
 }
 return {state,bag,recovery:care,newRound,onSegment:fn=>segment=fn,absorb:(slot,n)=>absorb(state,slot,n),shots,loot,decals,press,pause,zoom,viewZoom,equipmentView,draw,update,trace}
}
