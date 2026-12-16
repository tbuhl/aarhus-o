import {spatialAudio} from './spatial.js'

// Wind, harbour wash and shoe impacts are synthesized locally after a user gesture.
export function sounds(cfg){
 let ctx,master,spatial,noise,wind,surf,motor,lastStep=0,airborne=false
 const active=new Set()
 const level=()=>cfg.muted||document.hidden?0:cfg.volume*.0077
 function init(){
   if(!window.AudioContext)return
   if(ctx){if(ctx.state==='suspended')ctx.resume();return}
   ctx=new AudioContext()
   master=ctx.createGain();master.gain.value=level()
   const limiter=ctx.createDynamicsCompressor()
   limiter.threshold.value=-14;limiter.ratio.value=5;limiter.attack.value=.003;limiter.release.value=.19
   master.connect(limiter);limiter.connect(ctx.destination)
   spatial=spatialAudio(ctx,master,cfg)
   noise=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate)
   const values=noise.getChannelData(0)
   for(let j=0;j<values.length;j++)values[j]=Math.random()*2-1
   function layer(freq,gain){
     const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),v=ctx.createGain()
     n.buffer=noise;n.loop=true;f.frequency.value=freq;v.gain.value=gain
     n.connect(f);f.connect(v);v.connect(master);n.start(0,Math.random()*4)
     return v.gain
   }
   wind=layer(290,.11);surf=layer(1670,.035)
   motor=ctx.createGain();motor.gain.value=0;motor.connect(master)
   for(const f of [58,59.7,116,172]){
     const osc=ctx.createOscillator();osc.frequency.value=f;osc.connect(motor);osc.start()
   }
 }
 function volume(){if(ctx)master.gain.setTargetAtTime(level(),ctx.currentTime,.065)}
 window.addEventListener('pointerdown',init)
 window.addEventListener('keydown',init)
 document.addEventListener('visibilitychange',volume)
 // Short envelopes with independent pitch and pan. The noise buffer,
 // harbour beds and master limiter are shared by all voices.
 function voice(t,hz,amp,length,pan,tail=0,kind='sine'){
   const src=tail?ctx.createOscillator():ctx.createBufferSource()
   const gain=ctx.createGain(),stereo=ctx.createStereoPanner()
   stereo.pan.value=Math.max(-1,Math.min(1,pan))
   if(tail){
     src.type=kind
     src.frequency.setValueAtTime(hz,t)
     src.frequency.exponentialRampToValueAtTime(tail,t+length)
     src.connect(gain);src.start(t)
   }else{
     const filter=ctx.createBiquadFilter()
     filter.type='lowpass';filter.frequency.value=hz*(.93+.14*Math.random())
     src.buffer=noise;src.connect(filter);filter.connect(gain)
     src.start(t,Math.random()*3)
   }
   active.add(src)
   src.onended=()=>{active.delete(src);src.disconnect()}
   gain.gain.setValueAtTime(.0001,t)
   gain.gain.exponentialRampToValueAtTime(Math.max(.0002,amp),t+.004)
   gain.gain.exponentialRampToValueAtTime(.0001,t+length)
   gain.connect(stereo);stereo.connect(master);src.stop(t+length+.01)
 }
 let alternate=1
 function update(distance,speed,near,inAir,indoors,air){
   if(!ctx||ctx.state!=='running')return
   const t=ctx.currentTime
   motor.gain.setTargetAtTime(air==='plane'?.046:air==='zip'?.017:0,t,.16)
   wind.setTargetAtTime(air?(air==='freefall'?1.04:.46):(.086+.024*Math.sin(t*.92)+speed*.005)*(indoors?.27:1),t,.32)
   surf.setTargetAtTime((.027+.009*Math.sin(t*1.76)+.007*Math.cos(t*2.7))*near*(indoors?.16:1),t,.21)
   if(inAir){airborne=true;lastStep=distance;return}
   const landed=airborne
   if(!landed){
     if(speed<.35||distance<lastStep){lastStep=distance;return}
     if(distance-lastStep<(speed>3?1.54:.85))return
   }
   lastStep=distance;airborne=false;alternate*=-1
   const amp=(landed?1.55:speed>3?1.1:.78)*(.92+Math.random()*.16)
   const pan=.13*alternate
   voice(t,landed?134:158,.093*amp,.15,pan,56)
   voice(t,indoors?490:265,.66*amp,.16,pan)
   voice(t+.03,indoors?2100:1320,.136*amp,.1,pan)
   voice(t+.066,indoors?960:680,.122*amp,.18,pan)
   if(landed)voice(t+.046,380,.76,.26,-pan)
   if(indoors)voice(t+.103,640,.14,.23,-pan)
 }
 function fx(type,strength=1,distance=0,pan=0){
   if(!ctx||ctx.state!=='running'||cfg.muted||document.hidden)return
   const t=ctx.currentTime
   const amp=1/(1+distance*.082)
   if(type==='chime'){
     voice(t,880,.13,.19,0,878);voice(t+.065,1320,.092,.31,0,1316)
     return
   }
   if(type==='splash'||type==='stroke'){
     const a=type==='splash'?.65:.16
     voice(t,410,a,.41,0);voice(t+.048,2200,a*.48,.6,pan)
     for(let i=0;i<5;i++)voice(t+.037*i,210+Math.random()*240,a*.075,.13,Math.random()-.5,680+Math.random()*370)
     return
   }
   if(type==='clip'){
     voice(t,2350,.33,.13,0);voice(t+.035,770,.096,.21,0,410,'triangle')
     voice(t+.055,3200,.24,.1,0)
     return
   }
   if(type==='exit'||type==='canopy'){
     voice(t,550,.85,.58,0);voice(t+.035,2400,.25,.6,0)
     if(type==='canopy')voice(t,118,.2,.39,0,43)
     return
   }
   if(type==='stride'){
     voice(t,350,.48*amp,.143,pan)
     voice(t+.029,1560,.09*amp,.12,pan)
   }else if(type==='shot'){
     const color=(1.15-.27*strength)*(.96+Math.random()*.08)
     voice(t,4700*color/(1+distance*.023),.46*amp,.074,pan)
     voice(t,165*color,.233*amp,.18,pan,48)
     voice(t+.006,450,.94*amp,.24,pan)
     voice(t+.059,1570,.21*amp,.19,pan*.56)
     voice(t+.119,740,.2*amp,.43,-.45-pan*.34)
     voice(t+.194,567,.124*amp,.51,.5+pan*.25)
   }else if(type==='victory'||type==='defeat'){
     const notes=type==='victory'?[293.66,440,587.33,739.99,880]:[329.63,293.66,220]
     notes.forEach((f,i)=>{
       const start=t+i*.105
       voice(start,f,.105,1.3,i%2?.28:-.28,f,'triangle')
       voice(start,f*.5,.087,1.6,0,f*.5)
     })
   }else if(type==='kill'||type==='hit'){
     voice(t,1800,.18,.078,0)
     voice(t,740,.084,.085,0,320)
     if(type==='kill'){
       voice(t+.04,493.88,.085,.29,-.15,493.88)
       voice(t+.127,739.99,.1,.46,.15,739.99)
     }
   }else if(type==='hurt'){
     voice(t,375,.74*strength,.24,0)
     voice(t,124,.19*strength,.27,0,42)
   }else if(type==='reload'){
     voice(t,1990,.21,.08,.23)
     voice(t+.11,810,.25,.115,.22)
     voice(t+.25,970,.16,.28,-.22)
   }else if(type==='click'){
     voice(t,620,.46,.137,.25)
     voice(t+.021,4200,.2,.08,.22)
     voice(t+.097,1120,.055,.09,.19,610,'triangle')
   }else{
     voice(t,1880,.12,.064,.13)
     voice(t+.07,3430,.11,.053,.18)
   }
 }
 function at(type,point,strength){
   if(ctx?.state==='running')spatial?.play(type,point,strength)
 }
 function demo(x,z){
   init()
   if(!spatial)return 'Audio unavailable in this browser.'
   if(cfg.muted||!cfg.volume||!cfg.stepsVolume)return 'Unmute and raise master and footstep volume to test.'
   spatial.demo(x,z)
 }
 function silence(){
   airborne=false
   spatial?.silence()
   for(const src of active){src.stop();src.disconnect()}
   active.clear()
   if(motor)motor.gain.setTargetAtTime(0,ctx.currentTime,.04)
 }
 return {update,volume,fx,at,demo,silence,get active(){return active.size+(spatial?.active||0)},listen:(camera,trace)=>spatial?.listen(camera,trace)}
}
