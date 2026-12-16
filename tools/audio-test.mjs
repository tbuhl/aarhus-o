import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {mkdirSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('checks',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:850}})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const ready=()=>page.waitForSelector('#loading[hidden]',{state:'attached',timeout:90000})
 await page.goto(pathToFileURL('Aarhus-O.html').href+'#test')
 await ready()
 await page.keyboard.press('p')
 await page.locator('#audioTab').click()
 const headphones=page.locator('#pref-headphones')
 assert(await headphones.isChecked())
 for(const button of await page.locator('#directionTest button').all()){
   await button.click()
   assert((await page.locator('#feedback').textContent()).endsWith(await button.textContent()))
 }
 await page.waitForTimeout(500)
 await page.screenshot({path:'checks/audio.jpg',quality:94})
 await headphones.uncheck()
 await page.locator('#pref-stepsVolume').press('End')
 await page.locator('#pref-shotsVolume').press('Home')
 await page.locator('#pref-muted').check()
 await page.locator('#directionTest button').first().click()
 assert((await page.locator('#feedback').textContent()).includes('Unmute'))
 await page.locator('#pref-muted').uncheck()
 await page.locator('#done').click()
 // Controlled events in the test browser only. Check local retention and export.
 await page.evaluate(()=>{
   window.dispatchEvent(new ErrorEvent('error',{message:'Synthetic test file:///C:/test/private/Aarhus-O.html:100:22'}))
   const view=document.getElementById('view')
   view.dispatchEvent(new Event('webglcontextlost',{cancelable:true}))
 })
 assert(await page.locator('#errorDownload').isVisible())
 await page.evaluate(()=>document.getElementById('view').dispatchEvent(new Event('webglcontextrestored')))
 await ready()
 await page.reload();await ready()
 const cfg=await page.evaluate(()=>testWorld.cfg)
 assert(cfg.headphones===false&&cfg.stepsVolume===150&&cfg.shotsVolume===0)
 await page.keyboard.press('p')
 const download=page.waitForEvent('download')
 await page.locator('#downloadLog').click()
 const log=JSON.parse(readFileSync(await (await download).path(),'utf8'))
 assert.equal(log.length,2)
 assert.equal(log[0].build,await page.evaluate(()=>document.getElementById('buildId').textContent.split(' ').pop()))
 assert(log[0].modes.length>0&&log[0].modes.length<=8)
 assert(log[0].frameMs.length>0&&log[0].frameMs.length<=90)
 assert(!JSON.stringify(log).includes('private'))
 assert.equal(log.at(-1).type,'WebGL context lost')
 await page.locator('#reset').click()
 await page.locator('#done').click()
 await page.keyboard.press('g')
 await page.locator('#beginMatch').click()
 await page.waitForFunction(()=>testWorld.round.status.live)
 const cues=await page.evaluate(()=>{
   const {round,player,valid,audio}=testWorld,b=round.bots[0],d=3.65
   const events=[],play=audio.at
   audio.at=(type,p,strength)=>{events.push([type,p.x,p.z]);play(type,p,strength)}
   const x=player.x+Math.sin(player.h)*d,z=player.z-Math.cos(player.h)*d
   b.mesh.position.set(x,valid.floor(x,z),z)
   b.mesh.rotation.y=-player.h;b.node=-1;b.wait=.1;b.check=0;b.step=1.6
   const random=Math.random
   Math.random=()=>.5
   try{
     for(let i=0;i<180&&round.status.hp===100;i++)round.update(1/60)
   }finally{Math.random=random;audio.at=play}
   return events
 })
 console.log('Spatial events in match',cues.slice(0,6))
 const hit=cues.find(([type])=>type==='impact')
 assert(hit&&cues.some(([type,x,z])=>type==='report'&&x===hit[1]&&z===hit[2]))
 assert(cues.some(([type])=>type==='step'))
 // A fresh tab with storage blocked must still export an in-memory report.
 await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('Storage disabled')}}))
 await page.reload();await ready()
 await page.evaluate(()=>{
   for(let i=0;i<12;i++)dispatchEvent(new ErrorEvent('error',{message:'Test '+i}))
 })
 await page.keyboard.press('p')
 assert.match(await page.locator('#errorCount').textContent(),/8 recent game errors this session/)
 const session=page.waitForEvent('download')
 await page.locator('#downloadLog').click()
 const entries=JSON.parse(readFileSync(await (await session).path(),'utf8'))
 assert.equal(entries.length,8)
 assert.equal(entries[0].message,'Test 4')
 assert.deepEqual(errors,[])
 console.log('Audio panel, settings persistence, local error log export, and match sounds passed.')
}finally{await browser.close()}
