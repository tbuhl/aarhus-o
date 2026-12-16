// Every quarter-metre sample used by the BR graph must agree with player movement.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage()
 await page.goto(pathToFileURL('Aarhus-O.html').href+'#test')
 await page.waitForFunction(()=>window.testWorld,null,{timeout:90000})
 console.log(await page.evaluate(()=>{
   const {valid}=testWorld
   let checked=0
   const walk=valid.islandSampler()
   for(let z=-530;z<810;z+=.25)for(let x=-633;x<577;x+=.25){
     if(walk(x,z)!==valid(x,z))throw Error('Different ground at '+x+', '+z)
     checked++
   }
   return {checked}
 }))
}finally{await browser.close()}
