import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
mkdirSync('checks',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:850}})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 await page.goto(pathToFileURL('Aarhus-O.html').href+'#test')
 await page.waitForFunction(()=>window.testWorld,null,{timeout:90000})
 await page.evaluate(async()=>{
   const next=requestAnimationFrame,callbacks=[]
   window.requestAnimationFrame=fn=>callbacks.push(fn)
   let t=await new Promise(next)
   window.paint=()=>{
     t+=1000/60
     for(const fn of callbacks.splice(0))fn(t)
   }
   const {game:g,cfg}=testWorld
   cfg.toggleScope=false
   Object.assign(g.state,{active:1,lastPrimary:1,optics:[0,11,0]})
   g.state.slots[1]={id:5,rounds:16}
   window.ticks=n=>{for(let i=0;i<n;i++)g.update(1/60)}
   paint()
 })
 const state=()=>page.evaluate(()=>({...testWorld.game.state.lungs,hidden:document.getElementById('breathing').hidden}))
 await page.keyboard.down('c')
 await page.evaluate(()=>ticks(30))
 assert(!(await state()).hidden)
 await page.keyboard.down('ShiftLeft')
 const ratio=await page.evaluate(()=>{
   const {game:g}=testWorld
   ticks(120)
   const {pitch,yaw}=g.sway()
   const s=g.state.lungs.steady
   g.state.lungs.steady=0
   const normal={...g.sway()}
   g.state.lungs.steady=s
   paint()
   return Math.hypot(pitch,yaw)/Math.hypot(normal.pitch,normal.yaw)
 })
 assert(Math.abs(ratio-.17)<.001)
 assert(Math.abs((await state()).left-3)<.03)
 await page.screenshot({path:'checks/steady.jpg',quality:94})
 await page.evaluate(()=>ticks(180))
 assert((await state()).spent)
 await page.evaluate(()=>ticks(480))
 assert((await state()).steady<.001&&(await state()).spent)
 await page.keyboard.up('ShiftLeft')
 await page.evaluate(()=>ticks(2))
 assert(!(await state()).spent)
 await page.keyboard.down('ShiftRight')
 await page.evaluate(()=>ticks(60))
 assert(Math.abs((await state()).left-4)<.001)
 await page.keyboard.up('c')
 await page.evaluate(()=>ticks(120))
 assert((await state()).hidden&&(await state()).left===5)
 await page.keyboard.up('ShiftRight')
 await page.evaluate(()=>{
   const {game:g,cfg,keys}=testWorld
   cfg.bindings.run='KeyL';cfg.toggleScope=true
   g.press(cfg.bindings.aim)
   keys.add('KeyL');ticks(90)
   if(g.state.lungs.steady<.99)throw Error('Toggle aim or remapped run')
   g.pause()
   if(!document.getElementById('breathing').hidden)throw Error('Pause')
   g.newRound();g.state.optics[1]=10
   keys.add(cfg.bindings.aim);ticks(90)
   if(g.state.lungs.left<5||g.state.lungs.steady)throw Error('Red dot drained breath')
 })
 console.log('Scope hold, fatigue, recovery, toggle, remap and red dot passed. Sway ratio',ratio)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
