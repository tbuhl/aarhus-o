import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {buildSync} from 'esbuild'
import {Vector3} from 'three'

// Bundle with the same loaders as the browser so this also works in a
// CommonJS checkout without changing how the offline game is packaged.
const flight=buildSync({entryPoints:['src/flight.js'],bundle:true,format:'esm',platform:'node',write:false})
const {shot,travel,points}=await import('data:text/javascript;base64,'+Buffer.from(flight.outputFiles[0].contents).toString('base64'))
for(const style of ['sidearm','standard','precision','long']){
 const path=shot(new Vector3(),new Vector3(1,0,0),style,100)
 path.p.x=145
 const values=[0,8,50,150,300].map(x=>points('body',100,path,new Vector3(x,0,0)))
 assert(values[0]===100&&values[1]===100&&values[2]<100&&values[2]>values[3]&&values[3]>values[4])
 let first
 for(const fps of [20,30,60,90,144]){
   const s=shot(new Vector3(0,10,0),new Vector3(1,0,0),style,10)
   for(let j=0;j<fps;j++)travel(s,1/fps,()=>null)
   if(!first)first=s.p
   assert(s.p.distanceTo(first)<1e-6&&s.p.y<10)
 }
 const s=shot(new Vector3(),new Vector3(1,0,0),style,10)
 let stopped=false
 const hit={point:new Vector3(1,0,0)}
 assert(!travel(s,.08,()=>hit,(_,end)=>{assert(end===hit.point);return false},{add:o=>{stopped=o===hit}}))
 assert(stopped)
}
console.log('Frame consistency and scenery interception passed')

mkdirSync('checks',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:850}})
 const errors=[]
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 page.on('pageerror',e=>errors.push(String(e)))
 await page.goto(pathToFileURL('Aarhus-O.html').href+'#test')
 await page.waitForSelector('#loading[hidden]',{state:'attached',timeout:60000})
 const key=code=>page.keyboard.press(code)
 const click=action=>page.locator('[data-action="'+action+'"]').click({timeout:4000})
 const ss=label=>page.screenshot({path:'checks/'+label+'.jpg',quality:94})
 for(const id of [21,22,23,24]){
   await page.evaluate(id=>{
     const {game,teleport}=testWorld
     const o=game.loot.items.find(o=>o.id===id&&!o.taken)
     if(!teleport(o.x,o.z,43,-35))throw Error('Missing ground item')
   },id)
   await key('e')
 }
 assert.deepEqual(await page.evaluate(()=>Object.values(testWorld.game.state.meds)),[1,1,1,1])
 await key('Home')
 await key('Tab')
 assert.equal(await page.locator('#capacity').textContent(),'28 / 80')
 await click('drop-21')
 await click('take-21')
 await key('Tab')
 await key('g')
 await page.locator('#beginMatch').click()
 await page.waitForFunction(()=>testWorld.round.status.live)
 const checks=await page.evaluate(()=>{
   const {round,game,player,camera}=testWorld
   const bot=round.bots[0],p=bot.mesh.position.clone()
   bot.mesh.rotation.y=0
   bot.mesh.position.set(0,0,0)
   bot.animate(1,0,0,0,0)
   const scale=bot.mesh.getObjectByName('hips').scale
   const samples=[[0,1.6],[0,1.075],[.235,1.23],[.145,.31]]
   const dealt=[],received=[]
   for(const [x,y] of samples){
     const a=p.clone().set(x*scale.x,y*scale.y+.034,1),b=a.clone();b.z=-1
     if(!round.intercept(a,b,10))throw Error('No contact at '+x+' '+y)
     dealt.push(document.getElementById('dealt').textContent)
   }
   bot.mesh.position.copy(p)
   for(const b of round.bots)b.wait=300
   player.h=Math.PI
   game.state.gear[1]={id:15,durability:65}
   game.state.gear[2]={id:18,durability:65}
   for(const [x,y] of samples){
     const pos=camera.position.clone().set(player.x+x,player.y+y*1.062+.034,player.z+1)
     round.bolts.push({p:pos,velocity:p.clone().set(0,0,-200),power:10,age:0})
     round.update(.01)
     received.push(document.getElementById('received').textContent)
   }
   player.h=43*Math.PI/180
   round.status.hp=33
   return {dealt,received,gear:game.state.gear}
 })
 console.log(checks)
 assert.deepEqual(checks.dealt.map(s=>s.split(' ')[0]),['Headshot','body','arm','leg'])
 assert.deepEqual(checks.received.map(s=>s.split(' ')[0]),['head','body','arm','leg'])
 assert.deepEqual(checks.gear.slice(1).map(o=>o.durability),[40,55])
 const finish=async seconds=>page.evaluate(seconds=>{
   const {game,round}=testWorld
   for(let i=0;i<seconds*60+2;i++)game.update(1/60)
   return round.status.hp
 },seconds)
 await key('4')
 await key('4')
 assert(await page.evaluate(()=>!testWorld.game.recovery.active&&testWorld.game.state.meds[21]===1))
 await key('4')
 assert.equal(await finish(2.5),45)
 await key('5')
 assert.equal(await finish(4.5),75)
 await key('7')
 assert.equal(await finish(3),75)
 assert.equal(await finish(3),78)
 await key('Tab')
 await click('heal-23')
 assert(await page.locator('#inventory').isHidden())
 assert.equal(await finish(6),100)
 assert.deepEqual(await page.evaluate(()=>Object.values(testWorld.game.state.meds)),[0,0,0,0])
 await page.evaluate(()=>{
   const {round,game}=testWorld
   round.status.hp=58
   Object.assign(game.state.meds,{21:3,22:2,23:1,24:1})
 })
 await key('Tab')
 await ss('supplies')
 await click('heal-22')
 await page.waitForTimeout(680)
 await ss('healing')
 const vital=await page.evaluate(()=>{
   const health=document.querySelector('#health').getBoundingClientRect()
   const boost=document.querySelector('#boostFill').getBoundingClientRect().width/document.querySelector('#boost .meter').getBoundingClientRect().width
   return [Math.abs(health.x+health.width/2-innerWidth/2),innerHeight-health.bottom,boost,Math.abs(testWorld.game.recovery.boost/40-boost)]
 })
 console.log('Centered health and active boost',vital)
 assert(vital[0]<1&&vital[1]<85&&vital[2]>.5&&vital[2]<1&&vital[3]<.002)
 await key('b')
 assert(await page.evaluate(()=>!testWorld.game.recovery.active&&testWorld.game.state.meds[22]===2))
 assert.deepEqual(errors,[])
 console.log('Both sets of hit zones, armor, healing items, inventory, hotkeys and cancellation OK.')
}finally{await browser.close()}

