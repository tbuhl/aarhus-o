import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
const tag=process.argv[2]||'current'
if(!/^[a-z0-9-]+$/i.test(tag))throw Error('Use a short label')
const folder='checks/'+tag
mkdirSync(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-precise-memory-info']})
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080}})
 page.on('pageerror',console.error)
 const start=Date.now()
 await page.goto(pathToFileURL('Aarhus-O.html').href+'#test')
 await page.waitForSelector('#loading[hidden]',{state:'attached',timeout:90000})
 const stats={chrome:browser.version(),startup:Date.now()-start,views:{},starts:[]}
 stats.settings=await page.evaluate(()=>{
   const {cfg,renderer}=testWorld
   return {build:document.getElementById('buildId')?.textContent,resolution:cfg.resolution,fov:cfg.fov,headphones:cfg.headphones,
     size:[renderer.domElement.width,renderer.domElement.height]}
 })
 stats.gpu=await page.evaluate(()=>{
   const gl=testWorld.renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
   return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'Unknown'
 })
 for(const id of ['bridge','roof','water','library']){
   const summary=await page.evaluate(async id=>{
     const {teleport,player:p,valid,places,renderer,scene}=testWorld
     teleport(...places[id==='library'?11:0].slice(1))
     if(id==='roof')Object.assign(p,{x:-136,z:76,y:valid.roofs.height(-136,76),rooftop:true,h:Math.PI*1.5,p:-.31})
     if(id==='water'){Object.assign(p,{x:346.7,z:50,h:Math.PI/2,p:0});valid.swim.enter()}
     const frame=()=>new Promise(requestAnimationFrame)
     await new Promise(r=>setTimeout(r,1900))
     let last=await frame(),first=last
     const times=[]
     while(last-first<3000){
       const now=await frame()
       times.push(now-last);last=now
     }
     times.sort((a,b)=>a-b)
     return {fps:Math.round(1000*times.length/(last-first)),medianMs:+times[Math.floor(times.length*.5)].toFixed(2),p95Ms:+times[Math.floor(times.length*.95)].toFixed(2),...renderer.info.memory,children:scene.children.length}
   },id)
   stats.views[id]=summary
   await page.screenshot({path:folder+'/'+id+'.jpg',quality:92})
   console.log(id,summary)
 }
 await page.evaluate(()=>{const w=testWorld;w.teleport(...w.places[0].slice(1));w.round.choose(true);w.round.select(2)})
 for(let i=0;i<4;i++){
   const r=await page.evaluate(async()=>{
     const {round,scene,renderer}=testWorld
     const t=performance.now()
     await round.start()
     const ms=Math.round(performance.now()-t)
     if(round.bots.length!==100)throw Error('No Hard round')
     round.leave()
     return {ms,children:scene.children.length,...renderer.info.memory,heapMB:Math.round(performance.memory.usedJSHeapSize/1e6)}
   })
   stats.starts.push(r)
 }
 if(process.argv.includes('--minute')){
   await page.keyboard.press('g')
   await page.fill('#matchCode','D0C00123')
   await page.keyboard.press('Enter')
   await page.waitForFunction(()=>testWorld.round.status.live)
   stats.openingMinute=await page.evaluate(async()=>{
     const {round,player}=testWorld
     const frame=()=>new Promise(requestAnimationFrame)
     let last=await frame(),first=last,air=0
     const times=[]
     while(last-first<60000){
       if(!round.status.live)throw Error('Round ended early')
       round.status.hp=100
       if(player.air)air++
       const now=await frame()
       times.push(now-last);last=now
     }
     times.sort((a,b)=>a-b)
     const stats={frames:times.length,airFrames:air,bots:round.bots.length,fps:Math.round(1000*times.length/(last-first)),
       medianMs:+times[Math.floor(times.length*.5)].toFixed(2),p95Ms:+times[Math.floor(times.length*.95)].toFixed(2),
       under25:Math.round(10000*times.filter(t=>t<25).length/times.length)/100}
     round.leave()
     return stats
   })
 }
 console.log(stats)
 writeFileSync(folder+'/benchmark.json',JSON.stringify(stats,null,2))
}finally{await browser.close()}
