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
 const shot=async label=>{await page.waitForTimeout(300);await page.screenshot({path:'checks/'+label+'.jpg',quality:94})}
 const check=await page.evaluate(()=>{
   const {world,valid,player:p,advance,keys,teleport,cfg}=testWorld
   const press=action=>window.dispatchEvent(new KeyboardEvent('keydown',{code:cfg.bindings[action]}))
   const counts=[0,0,0],failed=[]
   let start
   for(const [i,[x,z,r,L,D,type]] of world.yard.entries()){
     let success=false
     for(const side of [1,-1]){
       const h=r+(side===1?0:Math.PI),d=D/2+.63
       const a=x-Math.sin(h)*d,b=z+Math.cos(h)*d
       if(!teleport(a,b,h*180/Math.PI,0))continue
       keys.clear();press(!type&&i%2?'jump':'vault')
       if(!p.crossing?.climb)continue
       for(let j=0;j<90;j++)advance(1/60)
       if(!p.grounded||p.y!==[2.6,1.12,1.88][type]||!valid.support(p.x,p.z,p.y))continue
       if(!type&&!start)start=[a,b,h*180/Math.PI,0]
       success=true;break
     }
     if(success)counts[type]++
     else failed.push(i)
   }
   if(!start)throw Error('Missing container')
   // Catch an edge after starting a jump out of reach, then run off the far side.
   const [x,z,yaw]=start,h=yaw*Math.PI/180
   keys.clear()
   if(!teleport(x-Math.sin(h)*1.15,z+Math.cos(h)*1.15,yaw,0))throw Error('Missing jump approach')
   press('jump')
   if(p.crossing)throw Error('Ledge too far away')
   keys.add(cfg.bindings.forward);keys.add(cfg.bindings.run)
   for(let j=0;j<100&&!p.crossing;j++)advance(1/60)
   if(!p.crossing?.climb)throw Error('Missed edge during jump')
   keys.clear()
   for(let j=0;j<90;j++)advance(1/60)
   if(p.y!==2.6)throw Error('Did not stand on container')
   keys.add(cfg.bindings.forward)
   for(let j=0;j<170;j++)advance(1/60)
   if(!p.grounded||p.y!==0||p.air)throw Error('Did not reach ground')
   keys.clear();teleport(...start)
   return {counts,failed,start}
 })
 console.log('Climb survey',check)
 assert.deepEqual(check.failed,[])
 await page.keyboard.press('x')
 await page.waitForFunction(()=>testWorld.player.y===2.6&&testWorld.player.grounded)
 await page.evaluate(()=>{testWorld.player.p=-.57;testWorld.player.h+=1.36})
 await shot('container-top')
 const started=await page.evaluate(async()=>{
   const {round,player}=testWorld
   await round.start()
   const ok=round.status.live&&round.bots.length===20&&player.y===2.6
   round.leave()
   return ok
 })
 assert(started,'Start a bot match while standing on a container')
 await page.keyboard.press('m')
 const base=await page.evaluate(()=>testWorld.valid.lines[1].base)
 const chart=page.locator('#chart'),rect=await chart.boundingBox()
 await chart.click({position:{x:(base.x+1070)/2112*rect.width,y:(base.z+640)/2112*rect.height}})
 await page.waitForSelector('#traverseHint',{timeout:3500})
 assert.equal(await page.locator('#rideKey').textContent(),'E')
 await shot('zip-station')
 await page.keyboard.press('x')
 assert(await page.evaluate(()=>!testWorld.player.crossing?.zip))
 const result=await page.evaluate(()=>{
   const {valid,player:p,advance,keys,teleport,cfg,game,camera,round}=testWorld
   const press=()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:cfg.bindings.pickup}))
   const lines=valid.lines
   if(Math.hypot(p.x-lines[1].base.x,p.z-lines[1].base.z)>1.9)throw Error('Map pin missed')
   const rides=[]
   function ride(line,up){
     press()
     if(p.crossing?.zip!==line)throw Error('Not aboard '+line.name)
     const end=up?line.top:line.base
     for(let j=0;j<550&&p.crossing;j++){
       const {x,y,z}=p
       advance(1/60)
       if(Math.hypot(p.x-x,p.y-y,p.z-z)>.25)throw Error('Ride discontinuity')
       if(valid.roofs.height(p.x,p.z)>p.y+.01)throw Error('Building collision '+line.name)
       if(j%6===0){
         const v=camera.position.clone().set(p.x,p.y+.13,p.z)
         if(game.trace(v,v.clone().setY(p.y+1.79)))throw Error('Blocked path '+line.name)
       }
     }
     if(p.rooftop!==up||!p.grounded||p.y!==end.y||p.x!==end.x||p.z!==end.z)throw Error('Ride endpoint')
   }
   for(const l of lines){
     if(!teleport(l.base.x,l.base.z,0,0))throw Error('Inaccessible base')
     keys.clear();ride(l,true)
     const original=cfg.bindings.pickup
     cfg.bindings.pickup='KeyY'
     ride(l,false)
     cfg.bindings.pickup=original
     rides.push([l.name,l.top.y])
   }
   // The plane and royale path graph have never been started.
   const l=lines.at(-1)
   ride(l,true)
   p.h=l.yaw+Math.PI;keys.add(cfg.bindings.forward)
   for(let i=0;i<180&&!p.air;i++)advance(1/60)
   keys.clear()
   if(p.air!=='parachute')throw Error('No exploration parachute')
   for(let i=0;i<350&&p.air;i++)round.update(.05)
   if(p.air||!p.grounded||p.y!==0||!valid(p.x,p.z))throw Error('Exploration landing failed '+JSON.stringify(p))
   return rides
 })
 console.log('Two-way rides and free-roam parachute',result)
 assert.equal(result.length,16)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
