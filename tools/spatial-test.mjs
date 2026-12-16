import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import assert from 'node:assert/strict'

// Render the real mix to two channels, with no speakers or user input needed.
const js=await build({stdin:{contents:`
 import {PerspectiveCamera,Vector3} from 'three'
 import {spatialAudio} from './src/spatial.js'
 window.audioTest={PerspectiveCamera,Vector3,spatialAudio}
`,resolveDir:process.cwd()},bundle:true,write:false,format:'iife'})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage()
 await page.addScriptTag({content:js.outputFiles[0].text})
 const report=await page.evaluate(async()=>{
   const {PerspectiveCamera,Vector3,spatialAudio}=audioTest
   const cfg={volume:60,stepsVolume:100,shotsVolume:100,headphones:true}
   async function render(locations,turn=0,wall=false,opts={}){
     const ctx=new OfflineAudioContext(2,33600,48000)
     const camera=new PerspectiveCamera()
     camera.position.set(123,1.72,-227)
     const audio=spatialAudio(ctx,ctx.destination,{...cfg,...opts})
     audio.listen(camera,()=>wall)
     const saved=Math.random;Math.random=()=>.5
     try{
       for(const [x,z,type='step'] of locations){
         audio.play(type,new Vector3(x,0,z).add(camera.position))
       }
     }finally{Math.random=saved}
     camera.rotation.y=turn;audio.listen(camera)
     const b=await ctx.startRendering()
     return [0,1].map(i=>Math.sqrt(b.getChannelData(i).reduce((sum,f)=>sum+f*f,0)))
   }
   const data={}
   for(const type of ['step','report','impact','glass']){
     data[type]=[await render([[-5,0,type]]),await render([[5,0,type]]),await render([[5,0,type]],Math.PI)]
   }
   data.front=await render([[0,-5]])
   data.back=await render([[0,5]])
   data.far=await render([[0,-29]])
   data.wall=await render([[0,-5]],0,true)
   data.both=await render([[-5,0],[5,0]])
   data.speakers=await render([[5,0]],0,false,{headphones:false})
   data.mute=await render([[-5,0]],0,false,{muted:true})
   data.stepsOff=await render([[-5,0]],0,false,{stepsVolume:0})
   data.shotsOff=await render([[-5,0,'report'],[5,0,'impact']],0,false,{shotsVolume:0})
   data.busy=await render([...Array(100).fill([-20,0]),[4,0,'impact']])
   return data
 })
 console.log('Stereo energy',JSON.stringify(report,(_,x)=>typeof x==='number'?+x.toFixed(3):x))
 const left=([l,r])=>l>r*1.35,right=([l,r])=>r>l*1.35
 for(const type of ['step','report','impact','glass']){
   const [l,r,turned]=report[type]
   assert(left(l)&&right(r)&&left(turned),type+' did not follow camera')
 }
 assert(report.front[0]>report.wall[0]*2)
 assert(report.front[0]>report.far[0]*3)
 assert(Math.abs(report.front[0]-report.back[0])>.01)
 assert(report.both.every(n=>n>report.front[0]*.7))
 assert(right(report.speakers))
 for(const k of ['mute','stepsOff','shotsOff'])assert.deepEqual(report[k],[0,0])
 assert(report.busy[1]>report.step[0][1])
}finally{await browser.close()}
