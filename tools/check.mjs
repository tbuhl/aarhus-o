import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
mkdirSync('checks',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1440,height:850}})
page.on('console',m=>{if(m.type()!=='log')console.log(m.type(),m.text().slice(0,2000))})
page.on('pageerror',err=>console.log(err))
await page.goto(pathToFileURL('Aarhus-O.html').href+'#test',{timeout:90000})
await page.waitForSelector('#loading[hidden]',{state:'attached',timeout:90000})
console.log(await page.evaluate(()=>{let {renderer:r,player,valid,places}=testWorld;let gl=r.getContext();return [player,r.info.render,gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),places.map(([,x,z])=>valid(x,z))]}))
async function shot(name){
 await page.waitForTimeout(360);await page.screenshot({path:'checks/'+name+'.jpg',quality:92,timeout:60000})
}
await shot('start')
for(let spec of process.argv.slice(2)){
 if(spec==='settings'){await page.keyboard.press('p');await shot('settings');await page.locator('#controls').click();await shot('keys');await page.keyboard.press('p');continue}
 if(spec==='zoom'){await page.keyboard.down('z');await page.waitForTimeout(1400);await shot('zoom');await page.keyboard.up('z');continue}
 if(spec==='map'){await page.keyboard.press('m');await shot('map');await page.keyboard.press('m');continue}
 const [id,...p]=spec.split(',')
 console.log(id,await page.evaluate(([id,p])=>{let {teleport,places}=testWorld;return teleport(...(p.length?p.map(Number):places[Number(id)].slice(1)))},[id,p]))
 await shot(id)
}
}finally{await browser.close()}
