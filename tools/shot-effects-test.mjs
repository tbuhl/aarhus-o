import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('checks',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:850}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(String(e));console.error(e)})
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(pathToFileURL('Aarhus-O.html').href+'#test')
 await page.waitForFunction(()=>window.testWorld,null,{timeout:90000})
 // Drive the normal animation loop at fixed times, so the browser can take
 // screenshots of an effect shorter than a screenshot operation.
 await page.evaluate(async()=>{
   const next=requestAnimationFrame,callbacks=[]
   window.requestAnimationFrame=fn=>callbacks.push(fn)
   let t=await new Promise(next)
   window.step=(frames=1,ms=1000/60)=>{
     for(let i=0;i<frames;i++){
       t+=ms
       for(const fn of callbacks.splice(0))fn(t)
     }
   }
   window.fxList=name=>testWorld.scene.getObjectByName('Shot effects').children.filter(o=>o.visible&&o.name===name)
   window.fire=()=>{testWorld.game.press(testWorld.cfg.bindings.fire);step()}
   window.heldFlash=()=>testWorld.game.equipmentView.rig.getObjectByName('Muzzle flash').visible
   step()
 })
 const snap=name=>page.screenshot({path:'checks/shot-'+name+'.jpg',quality:96})
 const player=await page.evaluate(()=>{
   const {game:g}=testWorld
   fire()
   return [heldFlash(),g.state.slots[0].rounds]
 })
 assert.deepEqual(player,[true,13])
 await snap('pistol')
 await page.evaluate(()=>{
   const {game:g}=testWorld
   step(8)
   if(heldFlash())throw Error('Flash lasted too long')
   g.state.slots[0].rounds=0;fire()
   if(heldFlash())throw Error('Empty gun flashed')
   g.state.slots[0].rounds=14
   Object.assign(g.state,{active:1,lastPrimary:1,optics:[0,0,0]})
   g.state.slots[1]={id:5,rounds:16}
   step(16);fire()
 })
 await snap('rifle')
 const data=await page.evaluate(()=>{
   const {game:g,camera,player:p,keys,cfg}=testWorld
   step(30)
   const start=camera.position.clone()
   let best
   for(let deg=0;deg<360;deg++){
     const a=deg*Math.PI/180
     const end=start.clone().add(start.clone().set(Math.sin(a),.04,-Math.cos(a)).multiplyScalar(140))
     const h=g.trace(start,end)
     if(!h||h.pane||h.metal||Math.abs(h.normal.y)>.2)continue
     const d=start.distanceTo(h.point)
     const cost=Math.abs(d-85)
     if(d>45&&(!best||cost<best.cost))best={a,d,cost}
   }
   if(!best)throw Error('Missing long sightline')
   p.h=best.a;p.p=.04
   g.state.optics[1]=11;g.state.owned.add(11)
   keys.add(cfg.bindings.aim)
   step(30)
   if(!g.equipmentView.visor.lens.visible||g.state.aim<.99)throw Error('Scope unavailable')
   g.decals.clear()
   fire()
   if(fxList('Impact plume').length||g.decals.marks.count)throw Error('Premature impact')
   return best
 })
 console.log('Sightline',data)
 await snap('scope-fire')
 const hit=await page.evaluate(()=>{
   const {game:g,camera}=testWorld
   for(let i=0;i<30&&g.shots.length;i++)step()
   if(g.shots.length||!fxList('Impact plume').length)throw Error('Missing hit')
   const pos=fxList('Impact plume')[0].position
   const dent=camera.position.clone().fromArray(g.decals.marks.instanceMatrix.array,12)
   return {distance:pos.distanceTo(camera.position),marks:g.decals.marks.count,offset:pos.distanceTo(dent)}
 })
 console.log('Impact',hit)
 assert(hit.marks===1&&hit.offset<.03&&hit.distance>45)
 await snap('contact')
 console.log('Plume at 100ms',await page.evaluate(()=>{
   step(6)
   const {game:g}=testWorld,plume=fxList('Impact plume')[0]
   const {visor:v}=g.equipmentView
   const coord=plume.position.clone().project(v.camera)
   return {scale:plume.scale.toArray(),opacity:plume.material.opacity,coord:coord.toArray(),position:plume.position.toArray()}
 }))
 await snap('impact')

 await page.evaluate(()=>{
   const {game:g,keys}=testWorld
   step(24)
   if(fxList('Impact plume').length||g.decals.marks.count!==1)throw Error('Incorrect impact duration')
   keys.clear()
 })
 await snap('settled')
 await page.evaluate(async()=>{
   const {round:r,game:g,player:p,places,teleport,valid}=testWorld
   teleport(...places[0].slice(1))
   g.state.active=0;step(15)
   r.choose(false);r.select(0);await r.start()
   for(const bot of r.bots)bot.wait=1000
   const b=r.bots[0],d=14
   b.mesh.position.set(p.x+d*Math.sin(p.h),0,p.z-d*Math.cos(p.h))
   b.mesh.rotation.y=-p.h
   p.p=-.024;b.check=0;b.wait=0;b.node=-1
   step()
   const f=fxList('Muzzle flash')[0]
   if(!f||!b.fire||!r.bolts.length)throw Error('Missing bot flash')
   if(b.muzzle(f.position.clone()).distanceTo(f.position)>.001)throw Error('Detached flash')
 })
 await snap('bot')
 await page.evaluate(()=>{
   const {round:r,game:g,player:p,camera,valid}=testWorld
   step(7)
   if(fxList('Muzzle flash').length)throw Error('Stale flash')
   const b=r.bots[0]
   let blocked,open
   const center=camera.position.clone().set(p.x,p.y+1.32,p.z)
   for(let i=0;i<360;i++){
     const x=p.x+31*Math.sin(i),z=p.z-31*Math.cos(i)
     if(!valid(x,z))continue
     const pos=center.clone().set(x,valid.floor(x,z),z)
     if(g.trace(pos.clone().add(center.clone().set(0,1.34,0)),center))blocked=pos
     else open=pos
   }
   if(!blocked||!open)throw Error('No perception test sites')
   const check=(at,expect)=>{
     b.mesh.position.copy(at);b.check=0;b.wait=1000;b.node=-1
     step()
     if((b.enemy===p)!==expect)throw Error('Unexpected sighting '+expect)
   }
   check(open,false)
   fire()
   check(blocked,false)
   check(open,true)
   step(36)
   check(open,false)
   r.leave();step()
   if(fxList('Impact plume').length||fxList('Muzzle flash').length)throw Error('Leftover effect')
 })
 await page.evaluate(()=>{
   const {game:g,teleport,player:p,places,valid,camera,keys,cfg}=testWorld
   teleport(...places[0].slice(1))
   Object.assign(g.state,{active:1,lastPrimary:1,slots:[{id:0,rounds:14},{id:2,rounds:28},null],optics:[0,10,0]})
   keys.add(cfg.bindings.aim)
   step(25)
   keys.add(cfg.bindings.fire)
   let flashes=0
   for(let j=0;j<32;j++){step();if(heldFlash())flashes++}
   if(flashes<10||flashes===32||g.state.slots[1].rounds>=25)throw Error('Missing auto pulses')
   keys.clear()
   step(35)
   g.state.active=0;g.newRound()
   if(!teleport(327,50,90,-18))throw Error('Missing shoreline')
   step(12)
   fire()
   for(let i=0;i<30&&g.shots.length;i++)step()
   const spray=fxList('Impact plume')[0]
   if(!spray||Math.abs(spray.position.y+1.42)>.08||g.decals.marks.count!==0)throw Error('Water contact failed '+JSON.stringify([camera.position,p.h,p.p,g.decals.marks.count,g.shots.length,g.state.slots[0],spray?.position,g.trace(camera.position,camera.position.clone().set(337,-1.42,50))]))
   step(4)
 })
 await snap('water')
 await page.evaluate(()=>{
   const {game:g,teleport,practice,places,camera}=testWorld
   teleport(...places[10].slice(1));step(35)
   const t=practice.targets.find(t=>t.kind===0)
   const center=t.disc.getWorldPosition(camera.position.clone())
   const n=center.clone().set(t.nx,0,t.nz)
   if(!practice.intercept(center.clone().add(n),center.clone().sub(n)))throw Error('Missed practice plate')
   if(fxList('Impact glint')[0]?.position.distanceTo(center)>.03||!fxList('Impact plume').length)throw Error('Missing plate spark')
   for(let j=0;j<100;j++){
     g.fx.impact(center,n,'metal')
     g.fx.muzzle(out=>out.copy(center))
   }
   step(1)
   if(fxList('Impact plume').length!==24||fxList('Muzzle flash').length!==24)throw Error('Effects pool overflow')
   step(30)
   if(fxList('Impact plume').length||fxList('Muzzle flash').length)throw Error('Stale pooled effects')
 })
 assert.deepEqual(errors,[])
 console.log('Viewmodel, scoped impact, bot flash, sight blockers and cleanup passed.')
}finally{await browser.close()}
