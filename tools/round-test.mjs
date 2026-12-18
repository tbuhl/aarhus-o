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
 page.on('pageerror',e=>errors.push(String(e)))
 await page.goto(pathToFileURL('Aarhus-O.html').href+'#test')
 await page.waitForSelector('#loading[hidden]',{state:'attached',timeout:60000})
 const shot=async label=>{await page.waitForTimeout(330);await page.screenshot({path:'checks/'+label+'.jpg',quality:94})}
 await shot('start')
 const survey=await page.evaluate(()=>{
   const {world,valid,player,game,camera,advance,keys,teleport}=testWorld
   const failed=[],blocked=[],missing=[]
   let total=0
   for(const [index,room] of world.rooms.entries()){
     let success=0
     for(const [j,u,w,x,z,a] of room.doors){
       total++
       const at=d=>[x-Math.sin(a)*d,z+Math.cos(a)*d]
       const from=at(-.98),to=at(.8)
       const pos=(p,y)=>camera.position.clone().set(p[0],y,p[1])
       if(game.trace(pos(from,1.52),pos(to,1.52)))blocked.push([index,j])
       if(!teleport(...from,180+a*180/Math.PI,0)){failed.push([index,j,'outside']);continue}
       keys.add('KeyW')
       for(let i=0;i<60;i++)advance(1/60)
       keys.clear()
       if(valid.building(player.x,player.z)?.i!==index)failed.push([index,j,'inside'])
       else{
          keys.add('KeyS')
          for(let i=0;i<76;i++)advance(1/60)
          keys.clear()
          if(valid.building(player.x,player.z))failed.push([index,j,'exit'])
          else success++
       }
     }
     if(!success)missing.push(index)
   }
   teleport(-53.6,19.08,225,0)
   return {total,failed,blocked,missing}
 })
 console.log('Doorways',JSON.stringify(survey))
 await shot('room')
 await page.keyboard.press('Home')
 await page.keyboard.press('g')
 await shot('levels')
 async function start(i){
   await page.locator('#levels button').nth(i).click()
   await page.locator('#beginMatch').click()
   await page.waitForFunction(()=>testWorld.round.status.live)
   const result=await page.evaluate(()=>{
     const {round,valid}=testWorld,{origin,level}=round.status
     const points=round.bots.map(b=>b.spawn)
     const d=points.map(p=>Math.hypot(p.x-origin.x,p.z-origin.z))
     return {level,count:d.length,min:Math.min(...d),max:Math.max(...d),
       valid:points.every(p=>valid(p.x,p.z)&&points.every(q=>q===p||p.distanceTo(q)>=5)),
       sectors:new Set(points.map(p=>Math.floor(4*Math.atan2(p.z-origin.z,p.x-origin.x)/Math.PI))).size}
   })
   console.log('Spawns',result)
   assert(result.valid&&result.sectors>=2&&result.level===i+1&&result.count===20+10*i&&result.min>=28&&result.max<=200)
 }
 await start(0)
 // The movement preview advances three game seconds before the armour
 // check. Keep other bots from hitting the player during that setup.
 await page.evaluate(()=>{for(const bot of testWorld.round.bots)bot.wait=200})
 await shot('bots')
 const moving=await page.evaluate(()=>{
   const {round}=testWorld
   for(let j=0;j<90;j++)round.update(1/30)
   return round.bots.filter(b=>b.mesh.position.distanceTo(b.spawn)>1).length
 })
 console.log('Moving',moving)
 assert(moving>=18)
 // Bring one character into the frame for visual inspection and deterministic contact checks.
 await page.evaluate(()=>{
   const {round,player,valid}=testWorld,b=round.bots[0],d=3.65
   player.p=-.16
   const x=player.x+Math.sin(player.h)*d,z=player.z-Math.cos(player.h)*d
   b.mesh.position.set(x,valid.floor(x,z),z)
   b.mesh.rotation.y=-player.h;b.node=-1;b.wait=8;b.check=0
 })
 await shot('runner')
 const result=await page.evaluate(()=>{
   const {round,camera,player,game}=testWorld,bot=round.bots[0]
   const start=bot.mesh.position.clone(),target=start.clone()
   target.y+=1.3
   camera.lookAt(target)
   game.press(testWorld.cfg.bindings.fire)
   for(let j=0;j<20;j++)game.update(1/60)
   if(bot.life>=100||bot.life<=0)throw Error('Game projectile failed to register against bot')
   game.state.gear[2]={id:18,durability:65}
   game.state.gear[1]={id:15,durability:65}
   // Keep the shooter in this return-fire scenario. Cover and healing
   // have their own test, and retreat can take longer than the sample.
   bot.meds=0;bot.wait=.4
   const random=Math.random
   Math.random=()=>.5
   try{
     for(let j=0;j<260&&round.status.hp===100;j++)round.update(1/60)
     const {hp}=round.status,moved=bot.mesh.position.distanceTo(start)
     const worn=game.state.gear.some(o=>o&&o.durability<65)
     round.status.hp=1
     for(let j=0;j<320&&round.status.live;j++)round.update(.04)
     return {hp,moved,worn,ended:!round.status.live&&!round.status.won}
   }finally{Math.random=random}
 })
 console.log('Return fire',result)
 assert(result.hp<100&&result.worn&&result.moved>.1&&result.ended)
 await start(0)
 await page.evaluate(()=>{
   const {round,player,valid,camera}=testWorld,b=round.bots[0],d=4.2
   player.p=-.16
   const x=player.x+Math.sin(player.h)*d,z=player.z-Math.cos(player.h)*d
   b.mesh.position.set(x,valid.floor(x,z),z)
   b.mesh.rotation.y=-player.h
   const end=b.mesh.position.clone();end.y+=1.13
   if(!round.intercept(camera.position,end,200))throw Error('Missing close contact')
 })
 await page.waitForTimeout(70)
 await page.screenshot({path:'checks/impact.jpg',quality:94})
 assert.equal(await page.locator('#elimDistance').textContent(),'4 m')
 await shot('elimination')
 const [gun,ammo]=await page.evaluate(()=>{
   const {game,player,round,teleport}=testWorld
   const box=game.loot.crates[0]
   if(!box||!box.root.parent)throw Error('Missing loot crate')
   for(const b of round.bots)b.wait=200
   for(let i=0;i<17;i++)round.update(.1)
   if(!box.root.children[0].visible)throw Error('Crate not visible after fall')
   const [gun,ammo]=box.contents
   game.state.stock[8]=77;game.state.stock[9]=0
   teleport(box.x-1.6*Math.sin(player.h),box.z+1.6*Math.cos(player.h),player.h*180/Math.PI,-28)
   return [gun.id,ammo.id]
 })
 await shot('field-crate')
 await page.keyboard.press('e')
 await page.waitForSelector('#groundList .crateLabel',{timeout:3500})
 await shot('crate')
 const take=code=>page.locator('#groundList [data-action="take-'+code+'"]').first().click({timeout:3000})
 await take(ammo)
 assert.equal(await page.evaluate(()=>testWorld.game.loot.crates[0].contents[1].rounds),ammo===8?29:19)
 await take(gun+'-1')
 assert(await page.evaluate(id=>testWorld.game.state.slots[1].id===id&&!testWorld.game.loot.crates[0].contents.some(o=>o.id===id),gun))
 await page.keyboard.press('Tab')
 console.log('Elimination crate access, partial ammo and pickup passed')
 const won=await page.evaluate(()=>{
   const {round}=testWorld
   for(let j=0;j<140&&round.status.live;j++){
     const end=round.bots[0].mesh.position.clone()
     end.y+=1.15
     const from=end.clone();from.z+=1
     round.intercept(from,end,100)
     round.update(.025)
   }
   return round.status
 })
 console.log('Victory',won)
 assert(won.won&&won.score===20)
 await page.waitForSelector('#matchMenu.victory:visible',{timeout:5000})
 await shot('victory')
 assert.equal(await page.evaluate(()=>testWorld.game.loot.crates.length),0)
 assert.equal(await page.locator('#resultKills').textContent(),'20')
 assert.equal(await page.locator('#beginMatch').textContent(),'Start level 2')
 for(const i of [1,2]){
   await start(i)
   await page.keyboard.press('g')
   await page.locator('#leaveMatch').click()
   assert(await page.evaluate(()=>!testWorld.round.status.live&&!testWorld.round.bots.length&&!testWorld.round.bolts.length))
   if(i===1)await page.keyboard.press('g')
 }
 assert.deepEqual(errors,[])
 assert.deepEqual(survey.failed,[])
 assert.deepEqual(survey.blocked,[])
}finally{await browser.close()}
