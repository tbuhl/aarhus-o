import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage()
 const errors=[]
 page.on('pageerror',e=>{errors.push(String(e));console.log(e)})
 await page.goto(pathToFileURL('Aarhus-O.html').href+'#test')
 await page.waitForFunction(()=>window.testWorld,null,{timeout:90000})
 const data=await page.evaluate(async()=>{
   const {round:r,player,valid}=testWorld
   r.choose(true);r.select(2)
   document.getElementById('matchCode').value='D0C00123'
   await r.start()
   const b=r.bots[0],p=b.mesh.position,nav=r.patrol
   const zone=r.status.zone
   const drives=[]
   function run(site,from){
     p.set(from.x,0,from.z)
     b.flight=null;b.seen=false;b.life=100
     b.mesh.visible=true
     if(!nav.plan(b,site))return 'no path'
     const kinds=new Set()
     for(let i=0;i<1400&&b.trip;i++){
       nav.tick(b,.05,i*.05,zone,false)
       kinds.add(b.travel)
       if(!Number.isFinite(p.y))throw Error('Invalid height')
       if(b.travel==='walking'){
         if(p.y>2){
           if(Math.abs(valid.roofs.height(p.x,p.z)-p.y)>.01)throw Error('Unsupported roof')
         }else{
           if(!valid(p.x,p.z))throw Error('Invalid ground')
           if(valid.building(p.x,p.z))kinds.add('interior')
           if(valid.court(p.x,p.z))kinds.add('court')
         }
       }
     }
     if(b.trip||!valid(p.x,p.z)||p.y>.1)throw Error('Did not return to ground '+site.line?.name)
     return [...kinds].join(',')
   }
   for(const site of nav.sites.filter(s=>s.line)){
     const name=site.line.name
     drives.push([name,run(site,site.point)])
   }
   const nic=valid.lines[6].base
   const courts=nav.sites.filter(s=>s.court)
   const yard=courts.filter(s=>valid.court(s.point.x,s.point.z)==='Nicolinehus')
   const site=nav.sites.find(s=>s.line===valid.lines[6])
   const yards=yard.map(s=>run(s,nic))
   // Walk back from inside the yard to the cable and glide out again.
   const returnTrip=run(site,p.clone())
   const rival=r.bots[1]
   function enqueue(bot){
     bot.mesh.position.set(Math.round(nic.x),0,Math.round(nic.z))
     bot.flight=null;bot.seen=false;bot.life=100
     if(!nav.plan(bot,site))throw Error('Missing approach')
   }
   enqueue(rival)
   player.crossing={zip:site.line}
   nav.tick(rival,.05,0,zone,false)
   if(rival.travel!=='waiting'||site.line.rider)throw Error('Ignored player on line')
   player.crossing=null
   nav.tick(rival,.05,0,zone,true)
   if(rival.trip)throw Error('Ignored zone pressure')
   enqueue(b);enqueue(rival)
   nav.tick(b,.05,0,zone,false);nav.tick(rival,.05,0,zone,false)
   if(b.travel!=='riding'||rival.travel!=='waiting')throw Error('Concurrent boarding')
   for(let i=0;i<80&&rival.trip;i++)nav.tick(rival,.05,i*.05,zone,false)
   if(rival.trip||site.line.rider!==b)throw Error('Blocked route did not divert')
   const stats=r.status.pacing.patrols
   r.leave()
   if(site.line.rider)throw Error('Stale reservation')
   return {drives,yards,returnTrip,stats}
 })
 console.log(data)
 assert.equal(data.drives.length,16)
 assert(data.drives.every(([,kinds])=>kinds==='walking,riding,gliding'))
 assert(data.yards.includes('walking,interior,court'))
 assert(data.returnTrip.includes('interior')&&data.returnTrip.includes('gliding'))
 assert.equal(data.stats.glides,17)
 assert(data.stats.reroutes>0)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
