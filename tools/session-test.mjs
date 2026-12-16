import {chromium} from 'playwright-core'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

mkdirSync('checks',{recursive:true})
const results={},known=new Map()
let browser
try{
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-precise-memory-info']})
 const build='offline',url=pathToFileURL('Aarhus-O.html').href
 const page=await browser.newPage({viewport:{width:1920,height:1080}})
 const cdp=await page.context().newCDPSession(page)
 const errors=[],press=k=>page.keyboard.press(k)
 page.on('pageerror',e=>{errors.push(String(e));console.error(e)})
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const start=Date.now()
 await page.goto(url+'#test',{timeout:90000})
 await page.waitForSelector('#loading[hidden]',{state:'attached',timeout:90000})
 const data=results[build]={startupMs:Date.now()-start,version:await page.locator('#buildId').textContent(),cycles:[],rounds:[]}
 console.log(build,data)
 const seed='D0C00123'
 await press('g')
 await page.locator('#royaleMode').click()
 await page.locator('#levels button').nth(2).click()
 await page.fill('#matchCode','XX')
 await press('Enter')
 assert(await page.evaluate(()=>!testWorld.round.status.live))
 await page.fill('#matchCode',seed.toLowerCase())
 await page.locator('#matchMenu section').screenshot({path:'checks/seed-'+build+'.png'})
 await press('Enter')
 await page.waitForFunction(()=>testWorld.round.status.live,null,{timeout:90000})
 async function verify(code){
   const opening=await page.evaluate(()=>{
     const {round:r,player:p,game}=testWorld
     if(p.air!=='plane'||r.bots.length!==100||game.loot.items.length<2000)throw Error('Incomplete setup')
     return {code:r.status.seed,route:[p.route.a,p.route.b],circle:r.status.zone.end,
       bots:r.bots.map(b=>[b.spawn,b.carry,b.speed,b.flight.exit,b.flight.dive,b.flight.glide,b.gear]),
       loot:game.loot.items.map(i=>[i.id,i.x,i.y,i.z,i.angle])}
   })
   assert.equal(opening.code,code)
   const hash=part=>createHash('sha256').update(JSON.stringify(part)).digest('hex').slice(0,16)
   const fingerprint={route:hash(opening.route),circle:hash(opening.circle),bots:hash(opening.bots),loot:hash(opening.loot)}
   if(known.has(code))assert.deepEqual(fingerprint,known.get(code))
   else known.set(code,fingerprint)
   if(code!==seed)for(const id of ['circle','bots','loot'])assert.notEqual(fingerprint[id],known.get(seed)[id])
 }
 await verify(seed)
 await press('g')
 assert.equal(await page.locator('#currentCode').textContent(),seed)
 await page.locator('#leaveMatch').click()
 const restart=async(code,muted)=>{
   const ms=await page.evaluate(async({code,muted})=>{
     const {round,player,teleport,places,cfg,audio}=testWorld
     cfg.muted=muted;audio.volume()
     teleport(...places[muted?3:0].slice(1))
     round.show();round.choose(true);round.select(2)
     document.getElementById('matchCode').value=code
     const t=performance.now()
     await round.start()
     if(!round.status.live||player.air!=='plane')throw Error('Start failed')
     return Math.round(performance.now()-t)
   },{code,muted})
   await verify(code)
   return ms
 }
 async function leave(){
   await page.evaluate(()=>{
     const {round,places,teleport,player:p,game,audio}=testWorld
     round.leave()
     if(p.air||p.route||round.bots.length||round.status.zone||game.loot.crates.length||audio.active)throw Error('Stale round')
     teleport(...places[0].slice(1))
   })
   await page.waitForFunction(()=>Math.abs(testWorld.camera.position.x-testWorld.player.x)<.1&&testWorld.player.grounded)
   await cdp.send('HeapProfiler.collectGarbage')
   const stats=await page.evaluate(()=>{
     const {scene,renderer,audio}=testWorld
     return {heapMB:Math.round(performance.memory.usedJSHeapSize/1e6),children:scene.children.length,...renderer.info.memory,sounds:audio.active}
   })
   assert.equal(stats.sounds,0)
   return stats
 }
 await press('g')
 await page.locator('#useCode').click()
 assert.equal(await page.inputValue('#matchCode'),seed)
 await page.locator('#beginMatch').click()
 await page.waitForFunction(()=>testWorld.round.status.live)
 await verify(seed)
 await leave()
 for(let i=0;i<10;i++){
   const ms=await restart(i%2?seed:'A0DF1234',i%2===1)
   await page.evaluate(()=>{const r=testWorld.round;r.drop.jump();r.drop.jump();r.update(.05)})
   data.cycles.push({ms,...await leave()})
 }
 console.log(build,'10 restarts',data.cycles.at(-1))
 for(let i=0;i<3;i++){
   const code=[seed,'F00DCAFE',seed][i],muted=i===1
   const ms=await restart(code,muted)
   await page.evaluate(()=>{
     const {round:r,player:p,valid,keys,teleport,world,advance}=testWorld
     const check=(ok,name)=>{if(!ok)throw Error(name+' '+JSON.stringify(p))}
     const walk=n=>{for(let j=0;j<n;j++)advance(1/60);keys.clear()}
     Object.assign(p,{x:-136,z:76})
     r.drop.jump();r.drop.jump()
     for(let j=0;j<500&&p.air;j++)r.drop.update(.1)
     check(p.rooftop&&p.grounded,'Roof')
     Object.assign(p,{x:345,z:50,h:Math.PI/2,y:14,grounded:false})
     r.drop.redeploy(1,0,15,{x:320,y:15,z:50})
     for(let j=0;j<600&&p.air;j++)r.drop.update(.025)
     check(p.swimming,'Glide')
     p.h=Math.PI/2;keys.add('KeyW');keys.add('ShiftLeft');walk(600)
     check(valid.swim.exit(),'Quay')
     dispatchEvent(new KeyboardEvent('keydown',{code:'KeyX'}));walk(90)
     check(!p.swimming&&p.grounded,'Climb')
     const [,,,x,z,a]=world.rooms.flatMap(room=>room.doors).find(d=>d[6])
     check(teleport(x-Math.sin(a),z+Math.cos(a),a*180/Math.PI,0),'Door')
     keys.add('KeyW');walk(90)
     check(valid(p.x,p.z)&&!valid.building(p.x,p.z)&&p.y===0,'Courtyard')
   })
   for(const [key,id] of [['m','map'],['i','inventory']]){
     await press(key)
     assert(await page.locator('#'+id).isVisible())
     await press('Escape')
     assert(await page.locator('#'+id).isHidden())
   }
   await page.evaluate(()=>{
     const {player,keys,advance}=testWorld
     const h=player.h;keys.add('ArrowRight');advance(1/60);keys.clear()
     if(player.h===h)throw Error('Frozen controls')
   })
   // Accelerated soak. Keep the player alive at the circle endpoint to
   // exercise late phases, without measuring match balance or win rate.
   const finish=await page.evaluate(()=>{
     const {round:r,teleport}=testWorld,end=r.status.zone.end
     teleport(end.x,end.z,30,0)
     let ticks=0,phase=0
     while(r.status.live&&ticks++<6010){
       phase=r.status.zone.phase;r.status.hp=100;r.update(.1)
     }
     for(let j=0;j<20&&r.ending;j++)r.update(.1)
     if(r.status.live||r.ending||document.getElementById('results').hidden)throw Error('Missing results')
     return {ticks,phase,place:r.status.place}
   })
   assert.equal(finish.phase,6)
   const summary={code,muted,ms,...finish,...await leave()}
   data.rounds.push(summary)
   console.log(build,i+1,summary)
 }
 // Compare within each phase. The first completed match warms the capped
 // visual effects pools, so its root count can exceed a plane-only start.
 for(const batch of [data.cycles,data.rounds]){
   const first=batch[0]
   for(const sample of batch){
     assert.equal(sample.children,first.children,'Scene roots grew across rounds')
     assert(sample.heapMB<first.heapMB+12,'Retained heap grew by 12 MB or more')
   }
 }
 assert.deepEqual(errors,[])
 await page.close()
 writeFileSync('checks/session.json',JSON.stringify({...results,codes:Object.fromEntries(known)},null,2))
 assert(new Set([...known.values()].map(item=>item.route)).size===2,'No flight direction variation')
 console.log('Offline session passed',Object.fromEntries(known))
}finally{await browser?.close()}
