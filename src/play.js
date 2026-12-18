import * as T from 'three'
import {scene,vec} from './geometry.js'
import {windows} from './windows.js'
import {contact,impacts} from './contact.js'
import {inventory,packSize,used,limit,quantity,durability,absorb} from './inventory.js'
import {equipment,labels,types,gearSlot,tier} from './equipment.js'
import {dropSites} from './loot.js'
import {el} from './ui.js'

import {recovery,supplies,supply} from './recovery.js'
import {flashTime,shotEffects} from './shotEffects.js'
import {shot,travel} from './flight.js'

// Per-item game balance. Power stays with a projectile through equipment swaps.
const balance=[
 [14,8,.22,'sidearm',.49,42],[26,9,.123,'standard',.78,54],[28,8,.102,'standard',.54,48],[24,9,.145,'standard',.75,53],
 [32,8,.091,'standard',.57,46],[16,8,.232,'precision',.8,64],[12,9,.306,'precision',.98,68],[5,9,.95,'long',1.26,93]
]
export function play({renderer,stop,world,valid,places,water,player,camera,cfg,keys,audio,canvas,playing}){
 const glass=windows(scene,audio,player)
 const trace=contact(water,world.trees),decals=impacts(),equipmentView=equipment(trace)
 const mark=decals.add,fx=shotEffects(camera)
 decals.add=wall=>{
   if(wall.pane)glass.shatter(wall)
   else mark(wall)
   fx.impact(wall.point,wall.normal,wall.pane?'glass':wall.metal?'metal':'dust')
 }
 decals.splash=point=>fx.impact(point,vec(0,1,0),'water')
 const loot=dropSites(world,valid,places,equipmentView.models,trace)
 const make=(id,rounds=balance[id][0])=>({id,rounds})
 function startingKit(){
   return {slots:[make(0),null,null],active:0,lastPrimary:1,stock:{8:0,9:0},
     owned:new Set(),optics:[0,0,0],gear:[null,null,null],meds:Object.fromEntries(supplies.map(o=>[o.id,0]))}
 }
 const state={...startingKit(),vitals:{live:false,hp:100,score:0,won:false},
   get optic(){return this.optics[this.lastPrimary]},aim:0,kick:0,lift:0,drift:0,near:null}
 let savedKit=null
 const held=()=>state.slots[state.active],activeOptic=()=>state.active?state.optic:0
 const shots=[],tracers=[]
 const traceMat=new T.MeshBasicMaterial({color:0xffdd97,transparent:true,opacity:.77,depthWrite:false})
 for(let i=0;i<16;i++){
   const m=new T.Mesh(new T.SphereGeometry(1,6,4),traceMat)
   m.visible=false;scene.add(m);tracers.push(m)
 }
 let delay=0,loading=0,swap=0,flash=0,notice=0,fire=false,aim=false,queue=false,heldTime=0,refresh=0
 let latched=false
 const toggleAim=()=>activeOptic()===11?cfg.toggleScope:cfg.toggleAds
 const wantsAim=()=>!player.swimming&&!player.crossing&&!care.active&&!loading&&!swap&&(toggleAim()?latched:aim||keys.has(cfg.bindings.aim))
 function pressAim(){
   if(toggleAim())latched=!latched&&!care.active&&!loading
   else aim=true
 }
 function runHeld(){
   const b=cfg.bindings
   return keys.has(b.run)||b.run==='ShiftLeft'&&keys.has('ShiftRight')&&!Object.values(b).includes('ShiftRight')
 }
 const lungs=state.lungs={left:5,steady:0,spent:false}
 const indicator=el('breathing')
 function steadyAim(dt,aiming){
   const scoped=aiming&&activeOptic()===11&&state.aim>.9&&player.grounded
   const pressed=runHeld()
   if(!pressed&&lungs.left>=2)lungs.spent=false
   const holding=scoped&&pressed&&!lungs.spent
   if(holding){
     lungs.left=Math.max(0,lungs.left-dt)
     if(lungs.left<1e-6){lungs.left=0;lungs.spent=true}
   }else lungs.left=Math.min(5,lungs.left+dt*.625)
   lungs.steady+=((holding?1:0)-lungs.steady)*(1-Math.exp(-dt*10))
   indicator.hidden=!scoped
   if(!scoped)return
   const label=lungs.spent?(lungs.left<2?'Recovering':'Release key'):holding?'Steady':'Hold breath'
   if(el('breathAction').textContent!==label)el('breathAction').textContent=label
   indicator.classList.toggle('empty',lungs.spent)
   el('lungFill').style.transform='scaleX('+lungs.left/5+')'
 }
 const slow=()=>wantsAim()||state.aim>.04||keys.has(cfg.bindings.focus)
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
   fire=aim=latched=queue=false;state.aim=lungs.steady=0;indicator.hidden=true
   el('dot').hidden=false
 }
 function switchTo(i){
   if(!state.slots[i]){say('Find a primary on the ground');return}
   care.cancel()
   if(i)state.lastPrimary=i
   latched=false
   state.active=i;loading=0;swap=.23;fire=queue=false;audio.fx('equip')
 }
 function swapPrimaries(){
   if(!state.slots[1]&&!state.slots[2])return
   for(const a of [state.slots,state.optics])[a[1],a[2]]=[a[2],a[1]]
   if(state.active)state.active=3-state.active
   state.lastPrimary=3-state.lastPrimary
   audio.fx('equip');say('Primary slots swapped')
 }
 function equip(id,slot=state.lastPrimary){
   if(!state.slots[slot])return say('Pick up a primary for slot '+slot+' first')
   if(id&&!state.owned.has(id))return
   if(id&&state.optics[3-slot]===id)state.optics[3-slot]=0
   latched=false
   state.optics[slot]=id
   audio.fx('equip')
   say((id?labels[id]:'Standard sight')+'  ·  '+slot+'  '+labels[state.slots[slot].id])
 }
 const destination=()=>!state.slots[1]?1:!state.slots[2]?2:state.lastPrimary
 function pickup(item=loot.closest(player,state.owned),slot=destination()){
   if(!item||item.taken)return
   const id=item.id,itemSaved=item.rounds
   if(id<8){
     if(slot!==1&&slot!==2)return
     loot.take(item,state.slots[slot])
     state.slots[slot]=make(id,itemSaved)
     if(!state.optics[slot])state.optics[slot]=[...state.owned].find(o=>!state.optics.includes(o))||0
     switchTo(slot);say(labels[id]+'  ·  '+types[id]+' / '+labels[balance[id][1]])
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
     const free=[state.lastPrimary,3-state.lastPrimary].find(i=>state.slots[i]&&!state.optics[i])
     if(free)state.optics[free]=id
     say(labels[id]+(free?' · Primary '+free:' · Stored in backpack'))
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
   const {live,zone,pacing}=state.vitals
   if(live&&zone&&pacing&&pacing.firstPickup==null){
     pacing.firstPickup=pacing.elapsed
     pacing.item=id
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
     for(const i of [1,2])if(state.optics[i]===id)state.optics[i]=0
   }else if(supply(id))state.meds[id]--
   else state.gear[gearSlot(id)]=null
   refresh=0;audio.fx('equip');say('Dropped '+labels[id])
 }
 const bag=inventory({renderer,models:equipmentView.models,state,player,loot,pickup,switchTo,swapPrimaries,equip,discard,canvas,heal,care,pause:stop})
 const training=()=>player.z>1050&&!state.vitals.live
 function reload(){
   const h=held(),[cap,pool]=balance[h.id]
   if(loading||h.rounds===cap)return
   if(!training()&&!state.stock[pool]){say('Find '+labels[pool].toLowerCase());return}
   care.cancel()
   latched=false;loading=1.1;audio.fx('reload');queue=false
 }
 function press(code){
   const b=cfg.bindings
   const med=care.binding(code)
   if(med)return heal(med)
   if(code===b.fire||code===b.jump)care.cancel()
   if(code===b.pickup){
     const item=loot.closest(player,state.owned)
     if(item?.crate)bag.toggle(true)
     else pickup(item)
   }
   if(code===b.reload)reload()
   if(code===b.sidearm)switchTo(0)
   if(code===b.secondary)switchTo(2)
   if(code===b.primary)switchTo(1)
   if(code===b.aim&&toggleAim())pressAim()
   if(code===b.fire)queue=true
   if(code===b.optic){
     const choices=[0,...state.owned]
     if(choices.length===1){say('Find a red dot or 4× scope');return}
     equip(choices[(choices.indexOf(state.optic)+1)%choices.length])
   }
 }
 canvas.addEventListener('contextmenu',e=>e.preventDefault())
 canvas.addEventListener('mousedown',e=>{
   if(!playing()||player.air||player.swimming||player.crossing||document.pointerLockElement!==canvas)return
   if(e.button===0){care.cancel();fire=queue=true}
   if(e.button===2)pressAim()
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
       if(training()||state.stock[pool])reload()
       else say('Empty  ·  Find '+labels[pool].toLowerCase())
     }
     return
   }
   const path=shot(camera.position,camera.getWorldDirection(vec()),style,power)
   const m=tracers.find(m=>!m.visible)
   if(!m)return
   shots.push({...path,m})
   m.visible=true;h.rounds--;delay=interval
   flash=flashTime;onFire?.()
   state.kick=Math.min(1.7,state.kick+kick)
   rest=.205
   const impulse=(.022+kick*.041)*(1-.29*state.aim)
   vertical+=impulse;lateral+=(Math.random()-.5)*impulse*.63
   audio.fx('shot',kick)
 }
 let segment=null,onFire=null
 function resetActions(){
   pause()
   lungs.left=5;lungs.spent=false
   glass.reset();decals.clear();fx.clear()
   for(const s of shots)s.m.visible=false
   shots.length=loading=delay=rest=vertical=lateral=state.lift=state.drift=state.kick=0
   flash=swap=notice=refresh=0;lastHud='';state.near=null
   el('notice').hidden=el('pickup').hidden=el('roundTip').hidden=true
   el('reloadProgress').style.transform='scaleX(0)'
 }
 function newRound(random,paths){
   resetActions()
   if(random){
     // Swap the complete loadout. Keep the shared state object used by the
     // HUD and inventory, but never mutate exploration items during BR.
     const kit=startingKit()
     savedKit=Object.fromEntries(Object.keys(kit).map(key=>[key,state[key]]))
     Object.assign(state,kit)
     loot.beginRound(random,paths)
   }else{
     for(const h of state.slots)if(h)h.rounds=balance[h.id][0]
   }
   care.reset()
 }
 function endRound(){
   fx.clear();flash=0
   if(savedKit){
     Object.assign(state,savedKit)
     savedKit=null
     loot.restore()
     resetActions()
   }
   care.reset()
   loot.clearCrates()
   state.near=null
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
 const rows=[1,2,0].map((slot,i)=>{
   const row=el('slots').children[i],find=q=>row.querySelector(q)
   return {slot,row,img:find('img'),title:find('strong'),mode:find('.slotInfo small'),count:find('b'),
     reserve:find('.slotCount span'),pool:find('.slotCount small'),mag:find('.mag i')}
 })
 function drawSlots(){
   for(const r of rows){
     const item=state.slots[r.slot],active=r.slot===state.active
     r.row.classList.toggle('selected',active)
     r.row.classList.toggle('empty',!item)
     r.row.setAttribute('aria-current',String(active))
     r.title.textContent=item?labels[item.id]:'Empty'
     r.img.hidden=!item
     r.count.textContent=item?String(item.rounds).padStart(2,'0'):'—'
     r.reserve.textContent=''
     r.count.style.color=active&&!item?.rounds?'#ff8463':''
     if(!item)continue
     const {id,rounds}=item
     if(r.img.dataset.item!==String(id)){
       r.img.dataset.item=id;r.img.src=bag.thumbnail(id)
     }
     if(!active)continue
     const [capacity,ammo]=balance[id],opt=state.optics[r.slot]
     r.mode.textContent=(id>=1&&id<=4?'Auto':'Single')+'  ·  '+(opt?labels[opt]:'Standard')
     r.reserve.textContent=' / '+(training()?'∞':state.stock[ammo])
     r.pool.textContent=loading?'Reloading':labels[ammo]
     r.mag.style.width=100*rounds/capacity+'%'
   }
 }
 let lastHud=''
 function display(){
   const h=held(),id=h.id,[cap,pool]=balance[id],opt=activeOptic()
   const stamp=[training(),id,h.rounds,state.stock[pool],opt,state.slots[0].rounds,state.slots[1]?.rounds,state.slots[2]?.rounds,!!loading,state.active,state.lastPrimary,state.slots[1]?.id,state.slots[2]?.id,state.near?.id,state.near?.crate?.number,state.near?.crate?.contents.length,player.grounded,used(state),...state.gear.map(o=>o?.id+':'+o?.durability)].join('/')
   if(stamp!==lastHud){
     lastHud=stamp
     const slot=destination()
     drawSlots()
     const armor=o=>!o?'–':o.durability?tier(o.id)+' ('+Math.ceil(100*o.durability/durability(o.id))+'%)':'Broken'
     el('loadout').textContent=used(state)+'/'+limit(state)+'   ·   Helmet '+armor(state.gear[1])+'   ·   Vest '+armor(state.gear[2])
     const o=state.near
     el('pickup').hidden=!o
     if(o?.crate)el('itemText').textContent='Loot crate  ·  '+o.crate.contents.length+' left'
     else if(o)el('itemText').textContent=(o.id<8?(state.slots[slot]?'Replace '+slot+' · ':'Take '+slot+' · '):o.id>=12&&o.id<=20?'Wear  ':'Pick up  ')+labels[o.id]+(o.id<8?'   ·   '+types[o.id]+' / '+labels[balance[o.id][1]]:'')
   }
   el('dot').hidden=state.aim>.65
   el('reloadProgress').style.transform='scaleX('+(loading?1-loading/1.1:0)+')'
 }
 function update(dt){
   const h=held(),b=cfg.bindings
   heldTime+=dt;flash-=dt;delay=Math.max(0,delay-dt);swap=Math.max(0,swap-dt)
   recoil(dt)
   if(loading){
     const prior=loading
     loading=Math.max(0,loading-dt)
     if(prior>.43&&loading<=.43)audio.fx('click')
     if(!loading){
       const [cap,pool]=balance[h.id],n=Math.min(cap-h.rounds,state.stock[pool])
       if(training())h.rounds=cap
       else{h.rounds+=n;state.stock[pool]-=n};audio.fx('equip')
     }
   }
   if(care.active&&runHeld())care.cancel()
   care.update(dt)
   const aiming=wantsAim()
   state.aim+=((aiming?1:0)-state.aim)*(1-Math.exp(-dt*22))
   steadyAim(dt,aiming)
   el('notice').style.visibility=el('pickup').style.visibility=state.aim>.5?'hidden':'visible'
   notice-=dt;if(notice<=0)el('notice').hidden=true
   refresh-=dt
   if(refresh<=0){state.near=loot.closest(player,state.owned);refresh=.095}
   const automatic=h.id>=1&&h.id<=4
   if(!player.swimming&&!player.crossing&&!care.active&&!loading&&!delay&&!swap&&(queue||automatic&&(fire||keys.has(b.fire))))launch()
   queue=false
   fly(dt);glass.update(dt);display()
 }
 // The scene and lens share one breathing offset. Keep the saved view
 // angle unchanged so releasing aim never accumulates drift.
 const breath={pitch:0,yaw:0}
 function sway(){
   const t=heldTime,amount=state.aim**2*(1-.83*lungs.steady)*(1+.25*Math.min(2,player.motion||0))
   breath.pitch=amount*(.00143*Math.sin(t*2.08)+.00031*Math.sin(t*3.67))
   breath.yaw=amount*(.00118*Math.cos(t*1.49)+.00028*Math.sin(t*3.31))
   return breath
 }
 function zoom(){return 1+state.aim*(activeOptic()===11?3:activeOptic()===10?.48:.23)}
 function viewZoom(){return 1+state.aim*(activeOptic()===11?0:activeOptic()===10?.23:.16)}
 function draw(renderer,speed,steps){
   const dip=Math.max(player.tuck,care.active?care.dip:swap/.23)
   equipmentView.render(renderer,camera,held().id,activeOptic(),state.aim,steps+heldTime*.22,Math.min(1,speed/4)*cfg.bob/100,state.kick,dip,flash,loading?1-loading/1.1:0,player.grounded?0:player.vy)
 }
 return {openings:glass.openings,say,state,bag,slow,sway,runHeld,recovery:care,newRound,endRound,fx,onFire:fn=>onFire=fn,onSegment:fn=>segment=fn,absorb:(slot,n)=>absorb(state,slot,n),shots,loot,decals,press,pause,zoom,viewZoom,equipmentView,draw,update,trace}
}
