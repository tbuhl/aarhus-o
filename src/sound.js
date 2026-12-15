// Wind, harbour wash and shoe impacts are synthesized locally after a user gesture.
export function sounds(cfg){
 let ctx,master,noise,wind,surf,lastStep=0,airborne=false
 const level=()=>cfg.muted||document.hidden?0:cfg.volume*.0077
 function init(){
   if(!window.AudioContext)return
   if(ctx){if(ctx.state==='suspended')ctx.resume();return}
   ctx=new AudioContext()
   master=ctx.createGain();master.gain.value=level();master.connect(ctx.destination)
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
 }
 function volume(){if(ctx)master.gain.setTargetAtTime(level(),ctx.currentTime,.065)}
 window.addEventListener('pointerdown',init)
 window.addEventListener('keydown',init)
 document.addEventListener('visibilitychange',volume)
 function update(distance,speed,near,inAir){
   if(!ctx||ctx.state!=='running')return
   const t=ctx.currentTime
   wind.setTargetAtTime(.112+.028*Math.sin(t*.92)+speed*.005,t,.32)
   surf.setTargetAtTime((.029+.011*Math.sin(t*1.76)+.007*Math.cos(t*2.7))*near,t,.21)
   if(inAir){airborne=true;lastStep=distance;return}
   if(!airborne){
     if(speed<.35||distance<lastStep){lastStep=distance;return}
     if(distance-lastStep<(speed>3?1.54:.85))return
   }else{speed=4;airborne=false}
   lastStep=distance
   for(const [delay,freq,amp,decay] of [[0,182,.76,.119],[.025,1340,.126,.089],[.081,630,.092,.13]]){
     const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),v=ctx.createGain(),start=t+delay
     n.buffer=noise;f.frequency.value=freq*(.86+.25*Math.random())
     v.gain.setValueAtTime(.001,start)
     v.gain.exponentialRampToValueAtTime(amp*(speed>3?1.28:.89),start+.008)
     v.gain.exponentialRampToValueAtTime(.001,start+decay)
     n.connect(f);f.connect(v);v.connect(master);n.start(start,Math.random()*4);n.stop(start+decay)
   }
 }
 function fx(type,strength=1){
   if(!ctx||ctx.state!=='running')return
   const layers=type==='shot'?[[0,2700,.35,.085],[0,330,.94,.18],[.067,720,.16,.29],[.16,510,.086,.32]]:[[0,1880,.12,.064],[.07,3430,.11,.053]]
   for(const [delay,freq,amp,decay] of layers){
     const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),v=ctx.createGain(),t=ctx.currentTime+delay
     n.buffer=noise;f.frequency.value=freq*(1.34-.38*strength)*(.95+Math.random()*.1)
     v.gain.setValueAtTime(.001,t);v.gain.exponentialRampToValueAtTime(amp,t+.003)
     v.gain.exponentialRampToValueAtTime(.001,t+decay)
     n.connect(f);f.connect(v);v.connect(master);n.start(t,Math.random()*4);n.stop(t+decay)
   }
 }
 return {update,volume,fx}
}
