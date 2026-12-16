// Headphone preview using the same cue and Web Audio graph as the game.
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const js=await build({stdin:{contents:`
 import {PerspectiveCamera,Vector3} from 'three'
 import {spatialAudio} from './src/spatial.js'
 window.audioPreview={PerspectiveCamera,Vector3,spatialAudio}
`,resolveDir:process.cwd()},bundle:true,write:false,format:'iife'})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage()
 await page.addScriptTag({content:js.outputFiles[0].text})
 const {file,levels}=await page.evaluate(async()=>{
   const {PerspectiveCamera,Vector3,spatialAudio}=audioPreview
   const rate=48000,ctx=new OfflineAudioContext(2,rate*8,rate)
   const camera=new PerspectiveCamera()
   const mix=spatialAudio(ctx,ctx.destination,{volume:60,stepsVolume:100,headphones:true})
   mix.listen(camera)
   const points=[[-1,0],[0,-1],[1,0],[0,1]]
   for(const [i,[x,z]] of points.entries())for(let j=0;j<4;j++){
     ctx.suspend(.18+i*2+j*.39).then(()=>{
       const d=4-j*.57
       mix.play('step',new Vector3(x*d,-.5,z*d))
       ctx.resume()
     })
   }
   const audio=await ctx.startRendering()
   const signal=[audio.getChannelData(0),audio.getChannelData(1)]
   const levels=points.map((_,i)=>signal.map(s=>Math.sqrt(s.slice(i*2*rate,(i+1)*2*rate).reduce((a,v)=>a+v*v,0))))
   let peak=0
   for(const s of signal)for(const v of s)peak=Math.max(peak,Math.abs(v))
   const buf=new ArrayBuffer(44+audio.length*4),view=new DataView(buf)
   const text=(n,s)=>{for(let i=0;i<s.length;i++)view.setUint8(n+i,s.charCodeAt(i))}
   const u32=(n,v)=>view.setUint32(n,v,true),u16=(n,v)=>view.setUint16(n,v,true)
   text(0,'RIFF');u32(4,buf.byteLength-8);text(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,2)
   u32(24,rate);u32(28,rate*4);u16(32,4);u16(34,16);text(36,'data');u32(40,buf.byteLength-44)
   for(let i=0;i<audio.length;i++)for(let c=0;c<2;c++)view.setInt16(44+4*i+c*2,signal[c][i]*20500/peak,true)
   const url=await new Promise(resolve=>{
     const r=new FileReader()
     r.onload=()=>resolve(r.result)
     r.readAsDataURL(new Blob([buf]))
   })
   return {file:url.split(',')[1],levels}
 })
 console.log('Footstep preview, left / front / right / behind',levels)
 assert(levels[0][0]>levels[0][1]&&levels[2][1]>levels[2][0]&&levels.flat().every(v=>v>0))
 mkdirSync('checks',{recursive:true})
 writeFileSync('checks/Aarhus-O-footsteps.wav',Buffer.from(file,'base64'))
}finally{await browser.close()}
