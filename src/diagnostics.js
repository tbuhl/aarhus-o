import {version} from '../package.json'
// A bounded, browser-local log. Capture only the exception and game state
// at the time of the error. No background uploads or movement history.
export function diagnostics(canvas){
 const key='aarhus-o.errors.v1',el=id=>document.getElementById(id)
 let entries=[],state=()=>({stage:'loading'}),persistent=true,fatal=false,lost=false
 try{
   const saved=JSON.parse(localStorage.getItem(key))
   if(Array.isArray(saved))entries=saved.slice(-8)
 }catch{persistent=false}
 const overlay=el('loading')
 const build='v'+version
 el('buildId').textContent='Aarhus Ø  ·  '+build
 const modes=[],times=new Uint32Array(90)
 let samples=0,last=0
 function frame(t,mode,active){
   if(modes.at(-1)?.mode!==mode){
     modes.push({second:Math.floor(t/1000),mode})
     if(modes.length>8)modes.shift()
   }
   if(active&&last)times[samples++%times.length]=Math.round((t-last)*10)
   last=active?t:0
 }
 function recent(){
   const ms=[]
   for(let i=Math.max(0,samples-times.length);i<samples;i++)ms.push(times[i%times.length]/10)
   return ms
 }
 const clean=value=>String(value).replace(/(?:file|https?):\/\/[^\s)]+?(?=:\d+:\d+\b|[)\s]|$)/gi,'[game]').slice(0,1600)
 function refresh(){
   el('errorCount').textContent=entries.length?entries.length+' recent game error'+(entries.length===1?'':'s')+(persistent?'':' this session'):'No game errors recorded'
   el('downloadLog').disabled=!entries.length
 }
 function record(type,error){
   let snapshot={}
   try{snapshot=state()}catch{}
   const message=clean(error?.stack||error?.message||error||type)
   const prior=entries.at(-1),now=new Date().toISOString()
   if(prior?.message===message&&prior.type===type&&Date.now()-Date.parse(prior.time)<10000)return
   entries.push({time:now,type,message,build,modes:modes.slice(),frameMs:recent(),...snapshot,screen:[canvas.width,canvas.height],
     browser:navigator.userAgent.match(/(?:Firefox|Edg|Chrome|Version)\/\d+/g)})
   entries=entries.slice(-8)
   try{localStorage.setItem(key,JSON.stringify(entries))}catch{persistent=false}
   refresh()
 }
 function download(){
   const link=document.createElement('a')
   link.href=URL.createObjectURL(new Blob([JSON.stringify(entries,null,2)],{type:'application/json'}))
   link.download='Aarhus-O-errors.json';link.click()
   setTimeout(()=>URL.revokeObjectURL(link.href),3000)
 }
 function show(message){
   document.exitPointerLock?.()
   overlay.hidden=false;overlay.style.zIndex='20'
   overlay.querySelector('span').textContent=message
   el('errorActions').hidden=false
 }
 function fail(type,error){
   fatal=true;record(type,error);console.error(error)
   show(type+' · '+clean(error?.message||error).slice(0,120))
 }
 window.addEventListener('error',e=>record('Game error',e.error||e.message))
 window.addEventListener('unhandledrejection',e=>record('Async error',e.reason))
 canvas.addEventListener('webglcontextlost',e=>{
   e.preventDefault();lost=true
   record('WebGL context lost',e.statusMessage)
   if(!fatal)show('Graphics interrupted. Waiting for the browser to restore WebGL…')
 })
 canvas.addEventListener('webglcontextrestored',()=>{
   lost=false
   if(!fatal){overlay.hidden=true;el('errorActions').hidden=true}
 })
 el('downloadLog').onclick=el('errorDownload').onclick=download
 el('errorReload').onclick=()=>location.reload()
 refresh()
 return {frame,watch:read=>state=read,fail,get lost(){return lost}}
}
