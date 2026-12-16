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
 page.on('pageerror',e=>{errors.push(String(e));console.log('Error',String(e))})
 await page.goto(pathToFileURL('Aarhus-O.html').href+'#test')
 await page.waitForSelector('#loading[hidden]',{state:'attached',timeout:60000})
 const key=k=>page.keyboard.press(k)
 const shot=async label=>{await page.waitForTimeout(330);await page.screenshot({path:'checks/'+label+'.jpg',quality:94})}
 await page.evaluate(()=>testWorld.teleport(...testWorld.places[10].slice(1)))
 await key('g')
 await page.locator('#royaleMode').click()
 const points=[]
 for(const i of [0,1,2]){
   await page.locator('#levels button').nth(i).click()
   if(i===2)await shot('royale')
   const started=Date.now()
   await page.locator('#beginMatch').click()
   await page.waitForFunction(()=>testWorld.round.status.live,null,{timeout:90000})
   const data=await page.evaluate(()=>{
     const {round,valid,player}=testWorld,z=round.status.zone
     const {x,y,z:Z}=z.end
     return {bots:round.bots.length,armored:round.bots.filter(b=>b.gear?.[1]?.durability&&b.gear?.[2]?.durability).length,point:z.end,ok:y===0&&Z<805&&valid(x,Z)&&!valid.building(x,Z)&&player.air==='plane'&&player.y>300&&
       round.bots.every(b=>b.spawn.z<805&&valid(b.spawn.x,b.spawn.z)&&b.flight&&b.mesh.position.y>200)}
   })
   console.log('Start',Date.now()-started,data)
   assert(data.ok&&data.bots===[40,60,100][i])
   assert.equal(data.armored,i===2?100:0)
   points.push(JSON.stringify(data.point))
   if(i===2)break
   await key('g');await page.locator('#leaveMatch').click();await key('g')
 }
 assert(new Set(points).size>1)
 await shot('plane')
 await page.evaluate(()=>{for(let i=0;i<60;i++)testWorld.round.update(.1)})
 await key('Space')
 assert.equal(await page.evaluate(()=>testWorld.player.air),'freefall')
 await shot('freefall')
 await key('Space')
 await page.evaluate(()=>{for(let i=0;i<22;i++)testWorld.round.update(.1)})
 assert.equal(await page.evaluate(()=>testWorld.player.air),'parachute')
 await shot('parachute')
 await key('m')
 assert(await page.locator('#map').isVisible())
 const paused=await page.evaluate(()=>[testWorld.player.x,testWorld.player.z,testWorld.round.status.zone.time])
 await page.locator('#chart').click({position:{x:120,y:220}})
 await key('Home')
 assert.deepEqual(await page.evaluate(()=>[testWorld.player.x,testWorld.player.z,testWorld.round.status.zone.time]),paused)
 await key('m')
 const landing=await page.evaluate(()=>{
   const {player,round,valid,keys}=testWorld
   keys.add('KeyA')
   for(let i=0;i<405&&player.air;i++){
     if(i===70)keys.clear()
     round.update(.1)
   }
   for(let i=0;i<12;i++)round.update(.1)
   return {air:player.air,landed:player.swimming?valid.swim.open(player.x,player.z):player.grounded&&(player.rooftop?player.y===valid.roofs.height(player.x,player.z):valid(player.x,player.z)&&!valid.building(player.x,player.z)),
     bots:round.bots.filter(b=>!!b.flight).length,x:player.x,z:player.z}
 })
 console.log('Landing',landing)
 assert(!landing.air&&landing.landed&&landing.bots===0)
 await shot('royale-hud')
 for(let i=0;i<6;i++){
   const snapshot=await page.evaluate(i=>{
     const {round,player,teleport}=testWorld
     const z=round.status.zone
     if(!z)return null
     const {end}=z
     const distance=b=>Math.hypot(b.mesh.position.x-end.x,b.mesh.position.z-end.z)
     if(!i)teleport(end.x,end.z,30,0)
     let minHP=100,last=z.r,stable=true
     for(let j=0;j<1100&&round.status.live&&round.status.zone.time>500-i*100;j++){
       round.status.hp=100
       round.update(.1)
       minHP=Math.min(minHP,round.status.hp)
       if(!round.status.live)break
       const c=round.status.zone
       stable&&=c.r<=last+.00001&&c.r>=0
       last=c.r
     }
     return {live:round.status.live,won:round.status.won,score:round.status.score,left:round.bots.length,
       stable,minHP,near:round.bots.filter(b=>distance(b)<100).length,
       dist:Math.round(round.bots.reduce((a,b)=>a+distance(b),0)/Math.max(1,round.bots.length)),
       radius:last,remaining:round.status.zone?.time}
   },i)
   console.log('Simulation',i+1,snapshot)
   if(!snapshot)break
   assert(snapshot.stable&&snapshot.score===0)
   if(!snapshot.live){assert(snapshot.won);break}
   if(i===2){
     await page.evaluate(()=>{
       const {round,teleport,places}=testWorld,z=round.status.zone
       const landmark=places.slice(0,10).find(([,x,y])=>Math.hypot(x-z.end.x,y-z.end.z)>200)
       teleport(...landmark.slice(1))
     })
     await key('m');await shot('royale-map')
     await page.evaluate(()=>{
       const {round,teleport}=testWorld,z=round.status.zone
       teleport(z.end.x,z.end.z,30,0)
     })
     await key('m')
   }
   if(i===4)await shot('royale-circle')
 }
 assert(await page.evaluate(()=>!testWorld.round.status.live&&testWorld.round.status.won))
 await page.locator('#leaveMatch').click()
 assert(await page.evaluate(()=>!testWorld.round.status.zone&&!testWorld.round.bots.length&&document.getElementById('zoneHud').hidden))
 // Force a loss outside the zone and check that bot eliminations and storm
 // damage do not count as player kills. Restore full health for the tiebreaker.
 const results=await page.evaluate(async()=>{
   const {round,places,teleport}=testWorld
   const trials=[]
   for(const tie of [false,true]){
     await round.start()
     for(const b of round.bots)b.wait=1000
     for(let i=0;i<375;i++)round.update(.1)
     const {player:p,valid}=testWorld
     const landed=p.swimming?valid.swim.open(p.x,p.z):p.grounded&&(p.rooftop?valid.roofs.height(p.x,p.z)===p.y:valid(p.x,p.z))
     const airborne=round.bots.filter(b=>b.flight).length
     console.log('Automatic landing',p.x,p.z,p.swimming?'water':p.rooftop?'roof':'ground')
     if(p.air||!landed||airborne)throw Error('Automatic descent failed '+JSON.stringify([p.x,p.y,p.z,p.air,p.swimming,p.grounded,airborne]))
     const {end}=round.status.zone
     const far=places.slice(0,10).find(([,x,z])=>Math.hypot(x-end.x,z-end.z)>500)
     teleport(...far.slice(1))
     for(const b of round.bots)b.wait=1000
     if(!tie)round.status.hp=1
     for(let i=0;i<6000&&round.status.live;i++){
       if(tie){
         round.status.hp=100
         for(const b of round.bots)b.life=100
       }
       round.update(.1)
     }
     trials.push({place:round.status.place,reason:round.status.reason,won:round.status.won,score:round.status.score})
   }
   round.leave()
   return trials
 })
 console.log('Outside and time limit',results)
 assert(results.every(o=>!o.won&&o.place>1&&o.score===0))
 assert(results[0].reason.includes('outside')&&results[1].reason.includes('closest'))
 assert.deepEqual(errors,[])
}finally{await browser.close()}
