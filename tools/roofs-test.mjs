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
 await page.waitForSelector('#loading[hidden]',{state:'attached',timeout:90000})
 const shot=async label=>{await page.waitForTimeout(360);await page.screenshot({path:'checks/'+label+'.jpg',quality:94})}
 const n=await page.evaluate(()=>{
   const {world,valid,teleport}=testWorld
   const props=world.streetProps
   for(const [p] of props)if(valid(...p))throw Error('Missing street collision')
   for(const [[x,z],r,w] of props){
     if(w===1.65&&teleport(x-3*Math.sin(r),z+3*Math.cos(r),r*180/Math.PI,-14))break
   }
   return props.length
 })
 console.log('Street colliders',n)
 assert(n>50)
 await shot('street-life')
 await page.keyboard.press('g')
 await page.locator('#royaleMode').click()
 await page.locator('#beginMatch').click()
 await page.waitForFunction(()=>testWorld.round.status.live,null,{timeout:90000})
 const check=await page.evaluate(()=>{
   const {round,player:p,valid,advance,keys}=testWorld,r=valid.roofs
   // Pick a tier facing a second, lower platform overlooking a clear street.
   function find(){
     for(let x=-144;x<142;x++)for(let z=-20;z<140;z++){
       const y=r.height(x,z)
       if(y<12||!r.pad(x,z))continue
       for(let i=0;i<8;i++){
         const h=i*Math.PI/4,q=d=>[x+Math.sin(h)*d,z-Math.cos(h)*d]
         const lower=r.height(...q(7))
         if(lower<5||y-lower<=3||y-lower>=5||!r.pad(...q(7)))continue
         if(![1,2].every(d=>r.height(...q(d))===y)||![3,4,5,6,8,9].every(d=>r.height(...q(d))===lower))continue
         if(![10,11,12,13,14,15,16,17].every(d=>r.height(...q(d))<0&&valid(...q(d))))continue
         return {x,z,y,lower,h}
       }
     }
   }
   const site=find()
   if(!site)throw Error('Missing test site')
   for(const b of round.bots)b.wait=1000
   p.x=site.x;p.z=site.z
   round.drop.jump();round.drop.jump()
   for(let i=0;i<450&&p.air;i++)round.update(.1)
   if(!p.rooftop||!p.grounded||p.y!==site.y)throw Error('First landing '+JSON.stringify([site,p]))
   p.h=site.h;p.p=-.31
   p.vy=4.84;p.grounded=false
   let peak=0
   for(let i=0;i<90;i++){advance(1/60);peak=Math.max(peak,p.y-site.y)}
   if(peak<1.17||!p.grounded||p.y!==site.y)throw Error('Roof jump failed')
   return site
 })
 console.log('Roof',check)
 await shot('rooftop')
 // Stop with the front of the foot beyond the visible edge. Releasing
 // movement, looking around and jumping in place must all preserve support.
 const stop=await page.evaluate(()=>{
   const {player:p,valid,advance,keys}=testWorld,r=valid.roofs
   const {x,y,z,h}=p
   keys.add('KeyW')
   for(let j=0;j<180&&r.height(p.x,p.z)===y;j++)advance(1/60)
   keys.clear()
   if(r.height(p.x,p.z)===y||p.air||!p.grounded)throw Error('Missing lip support')
   const X=p.x,Z=p.z
   for(let j=0;j<120;j++){p.h+=.02;advance(1/60)}
   window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}))
   keys.clear()
   for(let j=0;j<90;j++)advance(1/60)
   const result={grounded:p.grounded,glide:!!p.air,drift:Math.hypot(X-p.x,Z-p.z),rise:p.y-y}
   Object.assign(p,{x,y,z,h})
   return result
 })
 console.log('Stop and jump on lip',stop)
 assert(stop.grounded&&!stop.glide&&stop.drift<.01&&Math.abs(stop.rise)<.01)
 for(let i=0;i<2;i++){
   const result=await page.evaluate(()=>{
     const {player:p,round,valid,advance,keys}=testWorld
     const y=p.y,hp=round.status.hp
     keys.add('KeyW')
     for(let j=0;j<230&&!p.air;j++){
       advance(1/60)
       if(p.grounded&&p.y<y-.35)break
     }
     if(p.y>y-.35||valid.roofs.height(p.x,p.z)>=y-1.6)throw Error('Deployed before clearing the roof')
     keys.clear()
     const glide=p.air==='parachute'
     for(let j=0;j<180&&p.air;j++)round.update(.05)
     return {x:p.x,y:p.y,z:p.z,glide,loss:hp-round.status.hp,roof:p.rooftop,ok:p.grounded&&!p.air&&(p.rooftop?p.y===valid.roofs.height(p.x,p.z):valid(p.x,p.z))}
   })
   console.log('Descent',i,result)
   assert.equal(result.glide,i===1)
   assert.equal(result.loss,i===0?Math.ceil((check.y-check.lower-3)*5):0)
   assert(result.ok&&result.roof===(i===0))
   assert.equal(result.y,i===0?check.lower:0)
 }
 // An enclosed gap at this block used to drag the pilot several metres
 // sideways through a wall to reach a pad on the other side.
 const edge=await page.evaluate(()=>{
   const {player:p,round,valid,advance,keys}=testWorld
   const x=45,z=-97,y=valid.roofs.height(x,z)
   Object.assign(p,{x,z,y,h:Math.PI/2,vy:0,grounded:true,rooftop:true})
   keys.add('KeyW')
   for(let j=0;j<40&&!p.air;j++)advance(.025)
   keys.clear()
   if(!p.air)throw Error('Missing courtyard glide')
   let peak=0
   for(let j=0;j<200&&p.air;j++){
     const {x,z}=p
     round.drop.update(.06)
     peak=Math.max(peak,Math.hypot(p.x-x,p.z-z))
   }
   return {peak,landed:p.grounded&&p.rooftop&&p.y===valid.roofs.height(p.x,p.z)}
 })
 console.log('Enclosed courtyard',edge)
 assert(edge.peak<1&&edge.landed)
 // Start directly above the same open street at controlled heights.
 const trials=await page.evaluate(()=>{
   const {player:p,round,valid,advance,keys,teleport}=testWorld,r=valid.roofs
   function jump(y,hz,hp=100){
     if(!teleport(-149,75,-90,0))throw Error('Missing street landing')
     Object.assign(p,{y,rooftop:true})
     round.status.hp=hp
     window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}))
     if(p.grounded)throw Error('Jump key ignored')
     keys.clear()
     for(let i=0;i<2*hz&&!p.air;i++)advance(1/hz)
     const glide=p.air==='parachute'
     for(let i=0;i<100&&p.air;i++)round.drop.update(.05)
     return {y,hz,glide,loss:hp-round.status.hp,landed:p.grounded&&!p.air&&!p.rooftop&&p.y===0}
   }
   const results=[]
   for(const hz of [20,60,144]){
     for(const y of [2.6,3,3.01,4,4.99,5,5.01])results.push(jump(y,hz))
   }
   // Cross a short gap with the street below and a terrace 4 m down.
   // The street passes underfoot before the player reaches the terrace.
   const support=r.support
   try{
     teleport(-149,75,-90,0)
     Object.assign(p,{y:14,rooftop:true})
     r.support=x=>x<-150.65?10:x>=-149.2?14:-Infinity
     round.status.hp=100
     window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}))
     keys.add('KeyW')
     for(let i=0;i<120&&!p.air;i++)advance(1/60)
     keys.clear()
     if(p.air||!p.grounded||!p.rooftop||p.y!==10||round.status.hp!==95)throw Error('Gap landing '+JSON.stringify(p))
   }finally{r.support=support}
   jump(4,60,3)
   if(round.status.live||round.status.hp!==0||!round.status.reason.includes('fell'))throw Error('Missing fall defeat')
   return results
 })
 for(const t of trials){
   assert.equal(t.glide,t.y>=5,JSON.stringify(t))
   assert.equal(t.loss,t.y>=5?0:Math.max(0,Math.ceil((t.y-3)*5)),JSON.stringify(t))
   assert(t.landed,JSON.stringify(t))
 }
 console.log('Fall thresholds',trials.length,'passes, gap crossing and fall defeat')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
