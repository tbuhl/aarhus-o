import * as T from 'three'
import {scene} from './geometry.js'
import {el} from './ui.js'

export const duration=600
const radii=[875,650,455,290,152,60,0]
export function clock(seconds){
 const t=Math.max(0,Math.ceil(seconds))
 return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
}
export const margin=(z,p)=>z.r-Math.hypot(p.x-z.x,p.z-z.z)
export function circle(end,t){
 const phase=Math.min(5,Math.floor(t/100)),local=t-phase*100
 const progress=Math.min(1,Math.max(0,(local-30)/70))
 // Spend more of the last phase at close quarters. The final radius
 // reaches zero at exactly 10:00, with no change to the first five rings.
 const mix=phase===5?1-(1-progress)**2:progress
 // All rings contain the final point. The center never travels faster
 // than the edge closes, so each new area is inside the previous one.
 const ring=r=>({x:end.x+(-30-end.x)*r/875,z:end.z+(130-end.z)*r/875,r})
 const next=ring(radii[phase+1])
 return {...ring(radii[phase]*(1-mix)+next.r*mix),end,next,phase:phase+1,closing:local>=30,
   change:Math.max(0,(local<30?30:100)-local),time:Math.max(0,duration-t),damage:[1,2,3,5,8,14][phase]}
}

export function boundary(){
 const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,
   uniforms:{time:{value:0}},
   vertexShader:`varying vec3 worldPos;
   void main(){
     vec4 p=modelMatrix*vec4(position,1.);
     worldPos=p.xyz;
     gl_Position=projectionMatrix*viewMatrix*p;
   }`,
   fragmentShader:`varying vec3 worldPos;
   uniform float time;
   void main(){
     float y=max(worldPos.y,0.);
     vec2 q=worldPos.xz;
     float wave=sin(q.x*.64+time)+sin(q.y*.7-time*.9);
     float streak=pow(max(0.,cos(q.x*1.6+q.y*2.+wave+y*.09-time*.78)),18.);
     float ripple=pow(.5+.5*cos(y*1.45+wave*.35-time*2.7),15.);
     float base=1.-smoothstep(.15,.55,y);
     float alpha=(.118+streak*.15+ripple*.09+.56*base)*(1.-smoothstep(5.,64.,y));
     gl_FragColor=vec4(mix(vec3(.12,.65,1.),vec3(.74,1.,1.),base+.24*streak),alpha);
   }`
 })
 const wall=new T.Mesh(new T.CylinderGeometry(1,1,70,384,1,true),material)
 wall.visible=false;wall.renderOrder=3;scene.add(wall)
 let last=''
 function hide(){
   wall.visible=false;el('zoneHud').hidden=el('storm').hidden=true
   last=''
 }
 function draw(zone,p){
   wall.visible=true
   wall.scale.set(zone.r,1,zone.r);wall.position.set(zone.x,32,zone.z)
   material.uniforms.time.value=duration-zone.time
   const gap=margin(zone,p),next=margin(zone.next,p)
   el('storm').hidden=gap>=0
   el('zoneHud').hidden=false
   const guide=gap<0?Math.ceil(-gap)+' m outside   ·   −'+zone.damage+' HP/s':
     next<0?'Next zone   ·   '+Math.ceil(-next)+' m':'Inside next zone'
   const text=clock(zone.time)+'   ·   '+(zone.closing?'Closing':'Closes in')+' '+clock(zone.change)
   if(last!==text+guide){
     last=text+guide
     el('zonePhase').textContent='Phase '+zone.phase+' / 6'
     el('zoneTimer').textContent=text
     el('zoneGuide').textContent=guide
     el('zoneGuide').style.color=gap<0?'#ffb99b':'#9ae3ff'
   }
 }
 return {draw,hide}
}

