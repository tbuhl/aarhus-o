import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1600,height:900}})
 const errors=[]
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())})
 await page.goto(pathToFileURL('Aarhus-O.html').href+'#test')
 await page.waitForSelector('#loading[hidden]',{state:'attached',timeout:60000})
 const report=await page.evaluate(()=>{
   const {keys,player,advance,valid,places,teleport}=testWorld
   const walk=(n,run=false)=>{
     keys.add('KeyW')
     if(run)keys.add('ShiftLeft')
     const x=player.x,z=player.z
     let speed=0
     for(let i=0;i<60*n;i++){
       speed=advance(1/60)
       if(!valid(player.x,player.z)&&!valid.swim.entry(player.x,player.z)&&!player.swimming)throw Error('Left walkable surface')
     }
     keys.clear()
     return {speed,distance:Math.hypot(x-player.x,z-player.z),pos:{...player}}
   }
   const walking=walk(2),running=walk(5.5,true)
   teleport(513,-62,90,0)
   const edge=walk(10,true)
   const outside=[[-850,250],[-648,561],[560,-75],[510.21,-83.86],[300,-1500],[730,104]].map(([x,z])=>valid(x,z))
   teleport(...places[0].slice(1))
   return {walking,running,edge,outside,lighthouse:valid(491,-75)&&valid.building(491,-75)?.i===70}
 })
 console.log(report)
 assert(Math.abs(report.walking.speed-1.88)<.01)
 assert(Math.abs(report.running.speed-5.95)<.01)
 assert(report.running.pos.x>389&&report.running.pos.z<65)
 assert(report.edge.speed>3&&report.edge.pos.swimming&&report.edge.pos.x>529)
 assert(!report.outside.includes(true))
 assert(report.lighthouse)
 await page.keyboard.down('w')
 await page.waitForTimeout(600)
 await page.keyboard.up('w')
 assert(await page.evaluate(()=>testWorld.player.x>367.2))
 await page.keyboard.press('Home')
 await page.keyboard.press('ArrowLeft')
 await page.keyboard.press('h')
 assert(await page.locator('#hud').isHidden())
 await page.keyboard.press('h')
 for(let i=0;i<12;i++){
   await page.keyboard.press('m')
   await page.locator('#options button').nth(i).click()
   assert(await page.evaluate(i=>{
     const {player,places,valid}=testWorld
     return valid(player.x,player.z)&&player.x===places[i][1]&&player.z===places[i][2]
   },i))
 }
 await page.keyboard.press('Home')
 assert(await page.evaluate(()=>testWorld.world.cars.length>100&&testWorld.world.cars.every(([x,z])=>!testWorld.valid(x,z))))
 const cover=await page.evaluate(()=>{
   const {game,world,valid,camera}=testWorld
   return world.yard.map(([x,z,r,L,d,type])=>{
     const side=s=>camera.position.clone().set(x-s*Math.sin(r),1,z+s*Math.cos(r))
     const h=game.trace(side(d/2+.5),side(-d/2-.5))
     return !valid(x,z)&&Math.abs(valid.floor(x,z)-[2.6,1.12,1.88][type])<.01&&!!h
   })
 })
 console.log('Cargo collision',cover.filter(Boolean).length,cover.length)
 assert(cover.length>90&&cover.every(Boolean))
 const jump=await page.evaluate(()=>{
    const {advance,player,keys}=testWorld
    const press=()=>{window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}));keys.clear()}
    press()
    let peak=0
    for(let i=0;i<67;i++){if(i===17)press();advance(1/60);peak=Math.max(peak,player.y)}
    return [peak,player.y,player.vy]
 })
 assert(jump[0]>1.18&&jump[0]<1.21&&jump[1]===0&&jump[2]===0)
 const stance=await page.evaluate(()=>{
   const {keys,player,advance}=testWorld
   const press=()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'ControlLeft'}))
   press();keys.add('KeyW');keys.add('ShiftLeft')
   let speed
   for(let i=0;i<60;i++)speed=advance(1/60)
   const crouch=player.duck
   keys.clear();press()
   for(let i=0;i<60;i++)advance(1/60)
   return [crouch,speed,player.duck]
 })
 console.log('Crouch, movement and stand',stance)
 assert(stance[0]>.99&&stance[1]>1&&stance[1]<=1.2&&stance[2]<.01)
 const traversal=await page.evaluate(()=>{
   const {keys,player,advance,world,valid,teleport,places}=testWorld
   function sprint(n){
     keys.add('KeyW');keys.add('ShiftLeft')
     for(let i=0;i<n;i++)advance(1/60)
     keys.clear()
   }
   function place(p,yaw){
     if(!teleport(...p,yaw,0))throw Error('Invalid test start '+p)
   }
   let bench
   for(const [x,z,r] of world.benches){
     const c=Math.cos(r),s=Math.sin(r)
     const point=v=>[x-s*v,z+c*v]
     if(!Array.from({length:86},(_,i)=>(i-40)/10).every(v=>valid(...point(v),Math.abs(v)<.6?1:0)))continue
     const yaw=180+r*180/Math.PI,offset=()=>(player.z-z)*c-(player.x-x)*s
     place(point(-4),yaw);sprint(42)
     const blocked=offset()
     window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyX'}))
     if(!player.crossing)throw Error('Missing bench vault')
     for(let i=0;i<60;i++)advance(1/60)
     if(!player.grounded||offset()<.54)throw Error('Bench vault landing')
     place(point(-4),yaw);sprint(15)
     window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}))
     sprint(62)
     bench={blocked,cleared:offset(),seat:valid.floor(...point(.20)),back:valid.floor(x,z),landing:player.y}
     break
   }
   const a=-.294,c=Math.cos(a),s=Math.sin(a)
   const wp=(u,v)=>[-589.31+u*c-v*s,1289.62+u*s+v*c]
   const stairs=[]
   for(let j=0;j<4;j++){
     const angle=j*Math.PI/2
     place(wp(72*Math.sin(angle),-72*Math.cos(angle)),180+(a+angle)*180/Math.PI)
     sprint(244)
     const top=player.y
     player.h+=Math.PI;sprint(256)
     stairs.push([top,player.y])
   }
   // Pass between two columns to the shadowed space directly below the loop.
   place(wp(20,-56),180+a*180/Math.PI)
   sprint(88)
   const under=[player.y,valid.floor(player.x,player.z),valid.floor(player.x,player.z,player.y)]
   // Complete the circuit at a running pace without teleporting between sides.
   place(wp(-48,-48),90+a*180/Math.PI)
   for(let j=0;j<4;j++){
     sprint(j===0?972:968)
     player.h+=Math.PI/2
     if(player.y!==6.9||!player.grounded)throw Error('Lost outer deck on side '+j)
   }
   const start=wp(-48,-48),loopError=Math.hypot(player.x-start[0],player.z-start[1])
   teleport(...places[0].slice(1))
   return {bench,stairs,loopError,under}
 })
 console.log(traversal)
 const {bench,stairs,loopError}=traversal
 assert(bench.blocked<-.48&&bench.cleared>2&&bench.landing===0)
 assert(bench.seat===.498&&bench.back===.96)
 assert(stairs.every(([top,bottom])=>top===6.9&&bottom===.26))
 assert(loopError<1)
 assert.deepEqual(traversal.under,[.26,6.9,.26])
 await page.keyboard.press('p')
 assert(await page.locator('#settings').isVisible())
 await page.locator('#pref-sensitivity').focus()
 await page.keyboard.press('End')
 await page.locator('#pref-invert').click()
 await page.locator('#controls').click()
 await page.locator('#bind-jump').click()
 await page.keyboard.press('j')
 await page.locator('#bind-left').click()
 await page.keyboard.press('d')
 await page.locator('#bind-map').click()
 await page.keyboard.press('Escape')
 await page.locator('#done').click()
 await page.reload()
 await page.waitForSelector('#loading[hidden]',{state:'attached',timeout:60000})
 const cfg=await page.evaluate(()=>testWorld.cfg)
 assert(cfg.bindings.jump==='KeyJ'&&cfg.bindings.left==='KeyD'&&cfg.bindings.right==='KeyA'&&cfg.bindings.map==='KeyM')
 assert(cfg.sensitivity===300&&cfg.invert)
 await page.keyboard.press('j')
 await page.waitForFunction(()=>testWorld.player.y>.3,null,{timeout:4000})
 await page.waitForFunction(()=>testWorld.player.y===0,null,{timeout:4000})
 await page.locator('#gear').click()
 await page.locator('#reset').click()
 await page.locator('#done').click()
 assert(await page.evaluate(()=>testWorld.cfg.bindings.jump==='Space'&&testWorld.cfg.sensitivity===100&&!testWorld.cfg.invert))
 console.log('Jump peak, duplicate jump prevention, controls, storage, defaults and vehicle collision masks passed.')
 await page.mouse.click(815,457)
 await page.waitForTimeout(300)
 console.log('Mouse captured',await page.evaluate(()=>!!document.pointerLockElement))
 const fps=await page.evaluate(()=>new Promise(r=>{
   const start=performance.now();let n=0
   function tick(t){if(t-start>=1500)r(1000*n/(t-start));else{n++;requestAnimationFrame(tick)}}
   requestAnimationFrame(tick)
 }))
 console.log('FPS while stationary at 1600x900',fps)
 assert.deepEqual(errors,[])
 console.log('Movement, coast, map, gestures and offline startup passed.')
}finally{await browser.close()}
