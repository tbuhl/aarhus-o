import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
mkdirSync('checks',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:850}})
 const errors=[]
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 page.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())})
 page.on('pageerror',e=>errors.push(String(e)))
 await page.goto(pathToFileURL('Aarhus-O.html').href+'#test')
 await page.waitForSelector('#loading[hidden]',{state:'attached',timeout:60000})
 const shot=async label=>{await page.waitForTimeout(360);await page.screenshot({path:'checks/'+label+'.jpg',quality:94})}
 const check=await page.evaluate(()=>{
   const {game,player,valid}=testWorld
   const {items}=game.loot
   return [game.state.slots,items.length,[...new Set(items.map(o=>o.id))].sort((a,b)=>a-b),items.every(o=>valid(o.x,o.z)),items.slice(0,5).map(o=>[o.id,Math.hypot(o.x-player.x,o.z-player.z)])]
 })
 console.log(check)
 assert.deepEqual(check[0],[{id:0,rounds:14},null,null])
 assert.deepEqual(check[2],Array.from({length:24},(_,i)=>i+1))
 assert(check[1]>2000)
 assert(check[3])
 await page.evaluate(()=>{testWorld.player.p=-1.05})
 await page.keyboard.press('b')
 await page.waitForFunction(()=>testWorld.game.decals.marks.count===1,null,{timeout:2000})
 await shot('mark')
 assert(await page.evaluate(()=>testWorld.game.state.slots[0].rounds===13))
 async function collect(id){
   const actual=await page.evaluate(id=>{
     const {game,player,teleport}=testWorld
     const o=game.loot.items.find(o=>o.id===id&&!o.taken)
     if(!teleport(o.x,o.z,43,-35))throw Error('pickup teleport')
     return game.loot.closest(player,game.state.owned)?.id
   },id)
   assert.equal(actual,id)
   await page.keyboard.press('e')
 }
 await collect(8);await collect(9)
 await page.keyboard.press('r')
 await page.waitForFunction(()=>testWorld.game.state.slots[0].rounds===14,null,{timeout:3000})
 assert.deepEqual(await page.evaluate(()=>testWorld.game.state.stock),{8:31,9:22})
 // Verify impact projection on narrow instanced props, not just terrain.
 const surfaces=await page.evaluate(()=>{
   const {game,world,camera}=testWorld
   const down=(x,z)=>game.trace(camera.position.clone().set(x,2,z),camera.position.clone().set(x,-.1,z))
   const seat=world.benches.map(([x,z])=>down(x,z)).find(h=>h&&Math.abs(h.point.y-.4975)<.004)
   const bin=world.bins.map(([x,z])=>down(x,z)).find(h=>h&&Math.abs(h.point.y-.96)<.004)
   const car=world.cars.map(([x,z])=>down(x,z)).find(h=>h&&h.point.y>1.3&&h.point.y<1.8)
   return [seat,bin,car].map(h=>h&&[h.point.y,h.normal.y])
 })
 console.log('Seat, bin and car contacts',surfaces)
 assert(surfaces.every(h=>h&&h[1]>.8))
 await collect(10);await collect(11)
 await collect(1)
 await collect(8)
 assert.equal(await page.evaluate(()=>testWorld.game.state.stock[8]),42)
 await collect(12);await collect(15);await collect(18)
 assert.deepEqual(await page.evaluate(()=>testWorld.game.state.gear.map(o=>o.id)),[12,15,18])
 await collect(8)
 await page.keyboard.press('Tab')
 const action=k=>page.locator('[data-action="'+k+'"]').first().click({timeout:2600})
 await action('drop-12')
 assert(await page.evaluate(()=>testWorld.game.state.gear[0]?.id===12))
 await action('sight-10-1')
 assert.equal(await page.evaluate(()=>testWorld.game.state.optic),0)
 await action('sight-11-1')
 assert.equal(await page.evaluate(()=>testWorld.game.state.optic),11)
 await action('drop-15')
 assert(await page.evaluate(()=>!testWorld.game.state.gear[1]))
 await action('take-15')
 assert(await page.evaluate(()=>testWorld.game.state.gear[1]?.id===15))
 await page.keyboard.press('Tab')
 await collect(13);await collect(16);await collect(19)
 await collect(14);await collect(17);await collect(20)
 assert.deepEqual(await page.evaluate(()=>testWorld.game.state.gear.map(o=>o.id)),[14,17,20])
 assert.deepEqual(await page.evaluate(()=>{
   const {game}=testWorld
   return [game.absorb(1,20),game.absorb(2,20),game.state.gear[2].durability]
 }),[9,9,230])
 await page.keyboard.press('i')
 await page.locator('#trial').focus()
 await page.keyboard.press('End')
 assert((await page.locator('#trialResult').innerText()).includes('absorbs 55'))
 assert.equal(await page.evaluate(()=>testWorld.game.state.gear[1].durability),210)
 await page.locator('#invTitle').click()
 await shot('inventory')
 assert(await page.evaluate(()=>new Set(Array.from(document.querySelectorAll('#inventory img'),img=>img.src)).size>=9))
 await page.keyboard.press('Escape')
 await page.keyboard.press('Home')
 await page.evaluate(()=>testWorld.player.p=.025)
 await shot('primary')
 await page.keyboard.down('c');await shot('scope')
 assert(await page.evaluate(()=>{
   const {game,camera}=testWorld
   const {lens,camera:optic}=game.equipmentView.visor
   const magnification=.0338/(.103*Math.tan(27*Math.PI/180))*Math.tan(camera.fov*Math.PI/360)/Math.tan(optic.fov*Math.PI/360)
   return lens.parent&&lens.material.uniforms.blend.value>.99&&Math.abs(magnification-4)<.05
 }))
 await page.keyboard.press('q');await page.keyboard.press('q')
 await shot('red-dot')
 assert(await page.evaluate(()=>testWorld.game.equipmentView.visor.dot.visible&&testWorld.game.state.optic===10))
 await page.keyboard.up('c')
 await page.evaluate(()=>{testWorld.player.p=-.93})
 await page.keyboard.down('b');await page.waitForTimeout(620);await page.keyboard.up('b')
 const auto=await page.evaluate(()=>[testWorld.game.state.slots[1].rounds,testWorld.game.decals.marks.count,testWorld.game.state.lift])
 console.log('After burst',auto);assert(auto[0]<24&&auto[1]>2&&auto[2]>.065)
 for(let i=2;i<=7;i++){
   await collect(i)
   assert.equal(await page.evaluate(()=>testWorld.game.state.slots[2].id),i)
   assert.equal(await page.evaluate(()=>testWorld.game.state.slots[1].id),1)
   if(i===2){
     await page.keyboard.press('Tab')
     await action('slot-0')
     await action('sight-10-2')
     await action('sight-11-1')
     assert.deepEqual(await page.evaluate(()=>[testWorld.game.state.active,...testWorld.game.state.optics]),[0,0,11,10])
     await action('sight-10-1')
     await action('sight-11-2')
     await action('slot-2')
     await action('swap-primaries')
     assert.deepEqual(await page.evaluate(()=>{const s=testWorld.game.state;return [s.active,s.slots[2].rounds,s.optics]}),[1,auto[0],[0,11,10]])
     await action('slot-2')
     await shot('three-slots')
     await action('swap-primaries')
     await action('slot-2')
     await page.keyboard.press('Tab')
     for(const key of ['3','1','2']){
       await page.keyboard.press(key)
       await page.waitForFunction(k=>document.querySelector('#slots .selected')?.dataset.slot===k,key,{timeout:3000})
       assert.equal(await page.locator('#slots .selected').count(),1)
       assert.equal(await page.locator('#slots img:visible').count(),3)
       assert.deepEqual(await page.locator('#slots strong').allTextContents(),['AK','M4','GLOCK 9'])
     }
     await shot('weapon-hud')
   }
 }
 await page.keyboard.press('Home')
 await page.waitForTimeout(320)
 await page.mouse.click(700,300)
 await page.waitForFunction(()=>!!document.pointerLockElement,null,{timeout:2500})
 await page.mouse.down({button:'right'});await page.waitForTimeout(310)
 assert(await page.evaluate(()=>testWorld.game.state.aim>.9))
 await page.mouse.down();await page.waitForTimeout(1150);await page.mouse.up()
 await page.mouse.up({button:'right'})
 assert.equal(await page.evaluate(()=>testWorld.game.state.slots[2].rounds),4)
 await page.keyboard.press('3')
 assert.equal(await page.evaluate(()=>testWorld.game.state.active),0)
 await page.keyboard.press('1')
 assert.equal(await page.evaluate(()=>testWorld.game.state.active),1)
 await page.keyboard.press('2')
 assert.equal(await page.evaluate(()=>testWorld.game.state.active),2)
 const flight=await page.evaluate(()=>{
   const {game,camera}=testWorld
   camera.rotation.set(.45,0,0)
   for(let i=0;i<80;i++)game.update(1/60)
   game.press(testWorld.cfg.bindings.fire)
   game.update(1/60)
   const projectile=game.shots.at(-1),start=projectile.p.clone(),vy=projectile.velocity.y
   game.update(1/60)
   return [projectile.p.distanceTo(start),projectile.velocity.y<vy]
 })
 assert(flight[0]>0&&flight[1])
 await page.keyboard.press('Tab')
 assert(await page.locator('#inventory').isVisible())
 await page.keyboard.press('Tab')
 await page.waitForFunction(()=>!!document.pointerLockElement,null,{timeout:3500})
 await page.keyboard.press('m')
 await page.keyboard.press('b')
 assert.equal(await page.evaluate(()=>testWorld.game.state.slots[2].rounds),3)
 assert.deepEqual(errors,[])
 console.log('Ground gear, ammo, pickups, reload, automatic and single fire, optics, pointer lock, impact marks and menus passed.')
}finally{await browser.close()}
