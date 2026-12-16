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
 page.on('pageerror',e=>{errors.push(String(e));console.log(String(e))})
 await page.goto(pathToFileURL('Aarhus-O.html').href+'#test')
 await page.waitForSelector('#loading[hidden]',{state:'attached',timeout:60000})
 const key=k=>page.keyboard.press(k)
 const shot=label=>page.screenshot({path:'checks/'+label+'.jpg',quality:94})
 const lock=()=>page.waitForFunction(()=>document.pointerLockElement===document.getElementById('view'),null,{timeout:3000})
 await page.mouse.click(700,300);await lock()
 for(const code of ['m','Escape','m']){
   await key('m')
   await page.waitForFunction(()=>!document.pointerLockElement)
   await key(code);await lock()
   console.log('Mouse restored',code)
 }
 for(const code of ['Escape','i','Tab']){
   await key('i')
   await page.waitForFunction(()=>!document.pointerLockElement&&!document.getElementById('inventory').hidden)
   await key(code);await lock()
   console.log('Inventory mouse restored',code)
 }
 await key('p')
 await page.locator('#pref-toggleAds').check()
 await page.locator('#pref-toggleScope').check()
 await key('p');await lock()
 await page.keyboard.down('Shift');await page.keyboard.down('w')
 await page.waitForFunction(()=>testWorld.player.motion>4)
 await key('c');await page.waitForTimeout(300)
 assert(await page.evaluate(()=>testWorld.game.state.aim>.9&&testWorld.player.motion<=1.89))
 await key('c');await page.waitForFunction(()=>testWorld.player.motion>4)
 await key('Space');await page.waitForTimeout(210)
 assert(await page.evaluate(()=>!testWorld.player.grounded&&testWorld.player.motion===0))
 await page.keyboard.up('Shift');await page.keyboard.up('w')
 await page.waitForFunction(()=>testWorld.player.grounded)
 await key('Home')
 await page.evaluate(()=>{
   const {game}=testWorld
   game.state.slots[1]={id:2,rounds:9}
   game.state.owned.add(11);game.state.optics[1]=11;game.state.stock[8]=30
 })
 await key('1');await page.waitForTimeout(310)
 await page.mouse.click(700,300,{button:'right'});await page.waitForTimeout(290)
 assert(await page.evaluate(()=>testWorld.game.state.aim>.9))
 await page.keyboard.down('Shift');await page.keyboard.down('w')
 await page.waitForTimeout(300)
 assert(await page.evaluate(()=>testWorld.player.motion<=1.89))
 await page.keyboard.up('Shift');await page.keyboard.up('w')
 await page.mouse.click(700,300,{button:'right'});await page.waitForTimeout(280)
 assert(await page.evaluate(()=>testWorld.game.state.aim<.1))
 await key('r');await page.waitForTimeout(410);await shot('reloading')
 await page.waitForFunction(()=>testWorld.game.state.slots[1].rounds===28)
 await key('g')
 await page.locator('#beginMatch').click()
 await page.waitForFunction(()=>testWorld.round.status.live)
 const healTest=await page.evaluate(()=>{
   const {round,game,player,camera}=testWorld
   const eye=camera.position.clone().set(player.x,player.y+1.32,player.z)
   const bot=round.bots.find(b=>{
     const top=b.mesh.position.clone();top.y+=1.29
     return game.trace(eye,top)
   })
   if(!bot)throw Error('Missing covered test location')
   for(const b of round.bots)b.wait=900
   bot.life=44;bot.threat=player
   for(let j=0;j<175;j++)round.update(1/60)
   const mid={life:bot.life,rest:bot.rest,meds:bot.meds}
   for(let j=0;j<85;j++)round.update(1/60)
   const after={life:bot.life,meds:bot.meds}
   const x=player.x+Math.sin(player.h)*3,z=player.z-Math.cos(player.h)*3
   bot.mesh.position.set(x,0,z)
   bot.life=42;bot.retry=0;bot.aid=null;bot.check=0;bot.node=-1
   let exposed=false
   for(let j=0;j<300;j++){
     round.update(1/60)
     const top=bot.mesh.position.clone();top.y+=1.29
     if(bot.aid?.time>0&&!game.trace(eye,top))exposed=true
   }
   return {mid,after,exposed}
 })
 console.log('Bot recovery',healTest)
 assert(healTest.mid.life===44&&healTest.mid.rest>.8&&healTest.mid.meds===2)
 assert(healTest.after.life===90&&healTest.after.meds===1&&!healTest.exposed)
 assert.deepEqual(errors,[])
 console.log('Aim, sprint, jumping and reload passed')
}finally{await browser.close()}
