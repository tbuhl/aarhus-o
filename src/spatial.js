import {Quaternion,Vector3} from 'three'

// Bake the layers of each game cue into a single mono buffer. A crowd
// shares these samples, while each audible event keeps its own location.
function samples(ctx){
 let seed=609
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function clip(seconds,layers){
   const rate=ctx.sampleRate
   const buf=ctx.createBuffer(1,Math.ceil(seconds*rate),rate),data=buf.getChannelData(0)
   for(const [delay,hz,level,duration,end] of layers){
     const start=Math.floor(rate*delay),n=Math.floor(rate*duration)
     const alpha=1-Math.exp(-2*Math.PI*hz/rate)
     let sample=0,phase=0
     for(let i=0;i<n&&start+i<data.length;i++){
       const u=i/n
       if(end){
         phase+=2*Math.PI*(hz+(end-hz)*Math.min(1,u*3))/rate
         sample=Math.sin(phase)
       }else sample+=alpha*(random()*2-1-sample)
       data[start+i]+=sample*level*Math.min(1,i/(.002*rate))*Math.exp(-6.5*u)
     }
   }
   return buf
 }
 return {
   step:clip(.24,[[0,420,.82,.16],[0,159,.14,.12,61],[.013,3350,.23,.103],[.052,1400,.19,.16]]),
   report:clip(.62,[[0,6900,.72,.10],[0,180,.28,.19,53],[.005,590,1.05,.27],
     [.043,2800,.31,.16],[.096,910,.31,.38],[.19,720,.17,.42]]),
   impact:clip(.22,[[0,7800,.58,.082],[.008,965,.75,.19],[.018,3100,.29,.118]]),
   glass:clip(.55,[[0,6800,.48,.19],...Array.from({length:10},(_,i)=>{
     const f=1700+random()*4900
     return [i*.03*random(),f,.062,.13+.24*random(),f*.982]
   })])
 }
}

// The AudioContext listener stays at the origin looking down -Z. Converting
// world points into camera space also accounts for pitch and camera roll.
export function spatialAudio(ctx,output,cfg){
 const buffers=samples(ctx),voices=[],eye=new Vector3(),inverse=new Quaternion()
 const local=new Vector3(),testPoint=new Vector3()
 let trace
 const kinds={
   step:{range:34,near:6,volume:'stepsVolume'},
   report:{range:145,near:18,volume:'shotsVolume'},
   impact:{range:Infinity,near:Infinity,volume:'shotsVolume'},
   glass:{range:85,near:10}
 }
 function channel(){
   const input=ctx.createBiquadFilter(),pan=ctx.createPanner(),gain=ctx.createGain()
   input.type='lowpass';input.Q.value=-3
   pan.rolloffFactor=0
   input.connect(pan);pan.connect(gain);gain.connect(output)
   const v={input,pan,gain,point:new Vector3(),source:null,priority:0}
   voices.push(v)
   return v
 }
 function position(v,initial){
   local.copy(v.point)
   if(!v.preview)local.sub(eye).applyQuaternion(inverse)
   const d=local.length()
   if(d<.01)local.set(0,0,-1)
   const rear=Math.max(0,local.z/Math.max(.01,d))
   const t=ctx.currentTime
   const {pan,input}=v
   if(initial){
     const model=cfg.headphones?'HRTF':'equalpower'
     if(pan.panningModel!==model){
       try{pan.panningModel=model}catch{pan.panningModel='equalpower'}
     }
   }
   if(pan.positionX){
     pan.positionX.value=local.x;pan.positionY.value=local.y;pan.positionZ.value=local.z
   }else pan.setPosition(local.x,local.y,local.z)
   // Keep a front/back difference on regular stereo speakers as well.
   const cutoff=Math.min(ctx.sampleRate*.48,v.cutoff/(1+rear*(pan.panningModel==='HRTF'?1.5:4)))
   if(initial)input.frequency.setValueAtTime(cutoff,t)
   else if(Math.abs(cutoff-v.lastCutoff)>90)input.frequency.setTargetAtTime(cutoff,t,.012)
   v.lastCutoff=cutoff
 }
 function listen(camera,obstacles){
   eye.copy(camera.position);inverse.copy(camera.quaternion).invert();trace=obstacles
   for(const v of voices)if(v.source&&!v.preview)position(v,false)
 }
 function play(type,point,strength=1,preview=false){
   if(ctx.state==='closed'||cfg.muted||cfg.volume===0||document.hidden)return
   const {range,near,volume}=kinds[type]
   const d=preview?point.length():eye.distanceTo(point)
   if(!Number.isFinite(d)||d>=range)return
   const mix=volume?cfg[volume]/100:1
   const amount=mix*strength*Math.min(1,4*(1-d/range))/(1+d/near)
   if(!(amount>.004))return
   const priority=preview?5:type==='impact'?4:amount+(type==='report'?.12:0)
   let v=voices.find(q=>!q.source)
   if(!v&&voices.length<16)v=channel()
   if(!v){
     v=voices.reduce((a,b)=>a.priority<=b.priority?a:b)
     if(v.priority>=priority)return
     v.source.stop();v.source.disconnect()
   }
   const blocked=!preview&&type!=='impact'&&type!=='glass'&&trace?.(eye,point)
   v.point.copy(point);v.preview=preview;v.priority=priority
   v.cutoff=blocked?1150:Math.max(2600,16000/(1+d*.032))
   position(v,true)
   v.gain.gain.value=amount*(blocked?.43:1)
   const source=ctx.createBufferSource()
   v.source=source
   source.buffer=buffers[type]
   source.playbackRate.value=preview?1:.94+Math.random()*.12
   source.connect(v.input)
   source.onended=()=>{
     source.disconnect()
     if(v.source===source)v.source=null
   }
   source.start()
 }
 function demo(x,z){
   play('step',testPoint.set(x*3,0,z*3),1.25,true)
 }
 function silence(){
   for(const v of voices)if(v.source){
     v.source.stop();v.source.disconnect();v.source=null
   }
 }
 return {listen,play,demo,silence,get active(){return voices.filter(v=>v.source).length}}
}
