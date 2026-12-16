import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

// Exercise an actual graphics context interruption in this disposable tab.
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:850}})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 await page.goto(pathToFileURL('Aarhus-O.html').href+'#test')
 const ready=()=>page.waitForSelector('#loading[hidden]',{state:'attached',timeout:90000})
 await ready()
 await page.keyboard.press('g')
 await page.locator('#royaleMode').click()
 await page.locator('#levels button').last().click()
 await page.fill('#matchCode','D0C00123')
 await page.keyboard.press('Enter')
 await page.waitForFunction(()=>testWorld.round.status.zone?.time<599)
 await page.evaluate(()=>{
   window.testLoss=testWorld.renderer.getContext().getExtension('WEBGL_lose_context')
   testLoss.loseContext()
 })
 await page.waitForSelector('#errorDownload',{state:'visible'})
 const paused=await page.evaluate(()=>testWorld.round.status.zone.time)
 await page.waitForTimeout(500)
 assert.equal(await page.evaluate(()=>testWorld.round.status.zone.time),paused)
 await page.evaluate(()=>testLoss.restoreContext())
 await ready()
 await page.waitForFunction(t=>testWorld.round.status.zone.time<t-.5,paused,{timeout:60000})
 const log=await page.evaluate(()=>JSON.parse(localStorage.getItem('aarhus-o.errors.v1')))
 assert.deepEqual(log.map(o=>o.type),['WebGL context lost'])
 const [entry]=log
 assert.equal(entry.seed,'D0C00123')
 assert.equal(entry.phase,1)
 assert.equal(entry.bots,100)
 assert(entry.modes.some(m=>m.mode==='match menu')&&entry.frameMs.length>0)
 assert.deepEqual(errors,[])
 console.log('Context resumed',entry.build,entry.seed,entry.modes,entry.frameMs.length)
}finally{await browser.close()}
