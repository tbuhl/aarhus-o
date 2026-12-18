import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('checks',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 await page.goto(pathToFileURL('Aarhus-O.html').href+'#test')
 await page.waitForFunction(()=>window.testWorld,null,{timeout:90000})
 await page.evaluate(()=>{
   const {game,cfg}=testWorld,s=game.state
   cfg.sensitivity=132;cfg.bindings.pickup='KeyU'
   Object.assign(s,{active:2,lastPrimary:2,slots:[{id:0,rounds:2},{id:4,rounds:7},{id:7,rounds:1}],
     optics:[0,10,11],owned:new Set([10,11]),stock:{8:51,9:13},meds:{21:2,22:1,23:1,24:1},
     gear:[{id:14,durability:null},{id:16,durability:32},{id:20,durability:21}]})
   game.loot.take(game.loot.items[0])
   window.before=game.loot.items
 })
 const kit=()=>page.evaluate(()=>{
   const {game,cfg}=testWorld
   const {active,lastPrimary,slots,optics,owned,stock,meds,gear}=game.state
   return {active,lastPrimary,slots,optics,owned:[...owned],stock,meds,gear,key:cfg.bindings.pickup,sensitivity:cfg.sensitivity}
 })
 const previous=await kit()
 const clean={active:0,lastPrimary:1,slots:[{id:0,rounds:14},null,null],optics:[0,0,0],owned:[],
   stock:{8:0,9:0},meds:{21:0,22:0,23:0,24:0},gear:[null,null,null],key:'KeyU',sensitivity:132}
 const open=async()=>{
   await page.keyboard.press('g')
   await page.locator('#royaleMode').click()
   await page.locator('#levels button').nth(1).click()
 }
 const start=async()=>{
   await page.locator('#beginMatch').click()
   await page.waitForFunction(()=>testWorld.round.status.live)
   assert.deepEqual(await kit(),clean)
   return page.evaluate(()=>{
     const {game:g,round:r,player:p}=testWorld
     if(p.air!=='plane'||r.bots.length!==60||r.status.hp!==100||g.loot.items===before||g.loot.items.some(o=>o.returned||o.taken)||
       g.loot.crates.length||g.openings.length||g.decals.marks.count||g.recovery.active||g.recovery.boost||g.shots.length)throw Error('Dirty start')
     return r.status.seed
   })
 }
 await open()
 await page.fill('#matchCode','AA00CC11')
 let code=await start()
 for(const result of ['win','loss','exit','win','loss','exit']){
   await page.evaluate(result=>{
     const {game:g,round:r,player:p,camera,teleport,places,scene}=testWorld
     teleport(...places[0].slice(1))
     const s=g.state
     s.slots[0].rounds=1;s.gear[2]={id:20,durability:13};s.owned.add(11);s.meds[21]=s.meds[24]=1
     g.loot.take(g.loot.items[0])
     if(!g.loot.leave(p,{id:8,rounds:7}))throw Error('No drop')
     g.loot.crate(r.bots[0])
     g.decals.add({point:camera.position.clone(),normal:camera.position.clone().set(0,1,0)})
     if(g.decals.marks.count!==1)throw Error('Missing mark')
     const glass=scene.children.find(m=>m.userData.solidGlass).geometry.attributes
     for(let j=0;j<glass.position.count&&!g.openings.length;j+=4){
       const from=i=>camera.position.clone().fromBufferAttribute(glass.position,j+i)
       const point=from(0).lerp(from(2),.5)
       g.decals.add({point,normal:from(3).sub(from(0)).cross(from(1).sub(from(0))).normalize(),pane:glass.paneBase.getX(j)})
     }
     if(!g.openings.length)throw Error('Missing broken window')
     r.status.hp=25;g.recovery.use(24);g.recovery.update(3.1);g.recovery.use(21)
     if(!g.recovery.active||!g.recovery.boost)throw Error('Expected recovery')
     if(result==='exit')r.leave()
     else{
       if(result==='win')r.bots.length=0
       else r.status.hp=0
       r.update(.02)
       if(r.status.live||r.status.won!==(result==='win'))throw Error('Result failed')
     }
   },result)
   assert.deepEqual(await kit(),previous)
   assert(await page.evaluate(()=>{
     const {game:g}=testWorld
     return g.loot.items===before&&before[0].taken&&!g.loot.crates.length&&!g.recovery.active&&!g.recovery.boost&&!g.decals.marks.count&&!g.openings.length
   }))
   if(result==='exit')await open()
   else{
     assert.match(await page.locator('#beginMatch').textContent(),/Rematch.*Medium/)
     await page.locator('#matchMenu section').screenshot({path:'checks/fresh-'+result+'.png'})
   }
   const next=await start()
   assert.notEqual(code,next)
   code=next
 }
 await page.evaluate(async()=>{
   const {round:r}=testWorld
   r.leave();r.choose(false);r.select(0);await r.start()
   if(!r.status.live||r.status.royale)throw Error('Missing classic match')
   r.leave()
 })
 previous.slots.forEach((s,i)=>s.rounds=[14,32,5][i])
 assert.deepEqual(await kit(),previous)
 assert.deepEqual(errors,[])
 console.log('Six win/loss/exit cycles, rematches, storage isolation, effects, healing and classic carry-over passed.')
}finally{await browser.close()}
