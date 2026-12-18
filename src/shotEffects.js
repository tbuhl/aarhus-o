import * as T from 'three'
import {scene,vec} from './geometry.js'
import {stream} from './seed.js'

// Paint the soft flame and grit once. Cosmetic variation never consumes
// random numbers from a match, including when a second camera draws it.
const random=stream('C01D51DE','visual effects')
function paint(flame){
 const c=document.createElement('canvas')
 c.width=c.height=256
 const g=c.getContext('2d')
 g.translate(128,128)
 function puff(x,y,w,h,angle,colors){
   g.save();g.translate(x,y);g.rotate(angle);g.scale(w,h)
   const ink=g.createRadialGradient(0,0,0,0,0,1)
   for(const [t,col] of colors)ink.addColorStop(t,col)
   g.fillStyle=ink;g.fillRect(-1,-1,2,2);g.restore()
 }
 if(flame){
   puff(0,0,127,127,0,[[0,'#fff6b0'],[.29,'#ffb132aa'],[.65,'#fe740424'],[1,'#ff580000']])
   const fire=[[0,'#ffffe4'],[.24,'#fff598'],[.55,'#ff9b1cc9'],[1,'#ff670000']]
   for(let j=0;j<15;j++){
     const a=j*2.4+random()*.35,d=20+random()*32
     puff(Math.cos(a)*d,Math.sin(a)*d,d*1.35,4+random()*13,a,fire)
   }
   for(let j=0;j<80;j++){
     const a=random()*6.28,d=24+random()*85
     puff(Math.cos(a)*d,Math.sin(a)*d,1+random()*9,1.3,a,fire)
   }
   puff(0,0,54,50,0,[[0,'#ffffff'],[.53,'#ffffe3'],[1,'#ffd43c00']])
 }else{
   // A shadowed rim stays readable against both bright concrete and glass.
   for(let j=0;j<210;j++){
     const a=random()*6.28,d=80*Math.sqrt(random()),r=9+random()*29
     const shade=d>47?'#433d36':random()<.5?'#fff5dc':'#d7c6ac'
     puff(Math.cos(a)*d,Math.sin(a)*d,r,r*.79,a,[[0,shade+'ad'],[1,shade+'00']])
   }
   for(let j=0;j<100;j++){
     const a=random()*6.28,d=45+random()*75
     g.fillStyle=random()<.5?'#534b3eb0':'#fff8ddbd'
     g.fillRect(Math.cos(a)*d,Math.sin(a)*d,1+random()*3,1+random()*3)
   }
 }
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace
 return map
}
let flameMap,dustMap
function sprite(map){
 const s=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}))
 s.renderOrder=6;s.visible=false
 return s
}
export function flashSprite(){
 const s=sprite(flameMap??=paint(true))
 s.name='Muzzle flash'
 s.material.color.setRGB(3.9,2.1,1.25)
 return s
}
export const flashTime=.074
export function flare(s,left,width){
 s.visible=left>0
 if(!s.visible)return
 const f=Math.min(1,left/flashTime)
 s.material.opacity=Math.min(1,f*1.65)
 s.scale.setScalar(width*(.61+.39*f))
}

export function shotEffects(camera){
 // Keep effects in world space with normal depth testing. The scope, main
 // camera and reflections see the same burst, with no screen-space marker.
 const root=new T.Group()
 root.name='Shot effects'
 scene.add(root)
 const flashes=[],hits=[]
 function slot(list,limit,make){
   let o=list.find(v=>v.left<=0)
   if(!o&&list.length<limit){
     o=make()
     list.push(o)
   }
   return o||list.reduce((a,b)=>a.left<b.left?a:b)
 }
 function muzzle(tip){
   const f=slot(flashes,24,()=>{
     const flame=flashSprite()
     root.add(flame)
     return {flame}
   })
   f.tip=tip;f.left=flashTime
   tip(f.flame.position)
   f.width=.46+Math.min(.56,camera.position.distanceTo(f.flame.position)*.006)
   f.flame.material.rotation=random()*6.28
   flare(f.flame,f.left,f.width)
 }
 const fragments=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
   new T.MeshBasicMaterial({color:0xffffff}),24*8)
 fragments.count=0;fragments.frustumCulled=false;fragments.name='Impact fragments'
 root.add(fragments)
 const dummy=new T.Object3D(),color=new T.Color()
 const dust=dustMap??=paint(false)
 function impact(point,normal,kind='dust'){
   const h=slot(hits,24,()=>{
     const puff=sprite(dust),spark=flashSprite()
     puff.name='Impact plume';spark.name='Impact glint'
     root.add(puff,spark)
     return {puff,spark,origin:vec(),normal:vec(),chips:Array.from({length:8},()=>vec())}
   })
   const water=kind==='water',metal=kind==='metal',glass=kind==='glass'
   h.kind=kind;h.left=h.duration=water?.38:glass?.22:metal?.26:.41
   h.origin.copy(point).addScaledVector(normal,.024)
   h.normal.copy(normal)
   // Keep a compact mark nearby, with a little more dust for distant
   // shots so it survives the scope's render texture and reticle.
   h.size=.27+Math.min(.85,camera.position.distanceTo(point)*.0068)
   h.puff.material.rotation=random()*6.28
   h.puff.material.color.setRGB(water||glass?.96:1.28,water||glass?1.5:1.2,water||glass?1.93:1.12)
   h.spark.material.rotation=random()*6.28
   h.spark.position.copy(h.origin)
   for(const v of h.chips){
     v.set(random()-.5,random()-.5,random()-.5).multiplyScalar(water?1.8:metal?5:3.85)
     v.addScaledVector(normal,.4+random()*(water?2.45:1.35)-v.dot(normal))
     if(!water)v.y+=.32
   }
   plume(h,0)
 }
 function plume(h,t){
   const {puff,spark,kind,size}=h,k=t/h.duration
   const water=kind==='water',glass=kind==='glass',metal=kind==='metal'
   puff.visible=true
   puff.position.copy(h.origin).addScaledVector(h.normal,.29*t)
   puff.position.y+=t*(water?.54:.22)
   puff.position.x+=t*t*.36
   puff.material.opacity=(glass?.37:metal?.61:.98)*(1-k*k)
   const width=size*(.46+.82*Math.sqrt(k))
   puff.scale.set(width*(water?.64:1),width*(water?1.7:.91),1)
   flare(spark,water?0:(metal?.079:glass?.047:.057)-t,size*(metal?1.08:.62))
 }
 function update(dt){
   for(const f of flashes)if(f.left>0){
     f.left-=dt
     if(f.left>0)f.tip(f.flame.position)
     else f.tip=null
     flare(f.flame,f.left,f.width)
   }
   let count=0
   for(const h of hits)if(h.left>0){
     h.left-=dt
     if(h.left<=0){h.spark.visible=h.puff.visible=false;continue}
     const t=h.duration-h.left
     plume(h,t)
     for(const [i,v] of h.chips.entries()){
       const fade=1-t/(h.duration*(.49+i*.066))
       if(fade<=0)continue
       dummy.position.copy(h.origin).addScaledVector(v,t)
       dummy.position.y-=4.9*t*t
       const hot=h.kind==='metal'
       const w=h.size*.031*fade
       dummy.scale.set(w*.64,w,hot?w*4.3:w*1.4)
       dummy.lookAt(dummy.position.x+v.x,dummy.position.y+v.y-9.8*t,dummy.position.z+v.z)
       dummy.updateMatrix()
       fragments.setMatrixAt(count,dummy.matrix)
       if(hot)color.setRGB(5,1.52,.23)
       else color.setHex(h.kind==='water'||h.kind==='glass'?0xd3f4ff:i%2?0x574e44:0xe9d9c6)
       fragments.setColorAt(count++,color)
     }
   }
   fragments.count=count
   if(count)fragments.instanceMatrix.needsUpdate=fragments.instanceColor.needsUpdate=true
 }
 function clear(){
   for(const f of flashes){f.left=0;f.tip=null;f.flame.visible=false}
   for(const h of hits){h.left=0;h.puff.visible=h.spark.visible=false}
   fragments.count=0
 }
 return {muzzle,impact,update,clear}
}
