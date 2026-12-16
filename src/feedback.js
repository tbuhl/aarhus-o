import * as T from 'three'
import {vec,scene} from './geometry.js'
import {el} from './ui.js'

export function feedback(){
 const pool=[],falls=[],capacity=192
 const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
   new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.88,depthWrite:false}),capacity)
 const dummy=new T.Object3D()
 mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=4;scene.add(mesh)
 const banner=el('elimination')
 let message=0
 function spray(point,from,floor){
   const dir=point.clone().sub(from).normalize()
   for(let j=0;j<20;j++){
     if(pool.length>=capacity)pool.shift()
     const velocity=vec(Math.random()-.5,Math.random()*.91-.2,Math.random()-.5)
       .multiplyScalar(1.7).addScaledVector(dir,-.18-Math.random()*.66)
     pool.push({p:point.clone().addScaledVector(dir,-.05),velocity,floor,
       life:.17+Math.random()*.28,size:.009+Math.random()*.028,tint:new T.Color([0x791524,0xac1c22,0x621321][j%3])})
   }
 }
 function down(bot,crate){
   // The marker and inventory are immediately available. Reveal the case
   // as the fall finishes so the model never clips through the character.
   crate.visible=false
   falls.push({bot,crate,t:0})
 }
 function kill(distance,score,head){
   el('elimTitle').textContent=head?'Headshot elimination':'Elimination'
   el('elimDistance').textContent=distance+' m'
   el('elimCount').textContent=score+(score===1?' kill':' kills')
   banner.hidden=false;message=2.3
   banner.getAnimations().forEach(a=>a.cancel())
   banner.animate([{opacity:0,translate:'0 9px'},{opacity:1,translate:'0 0'}],{duration:170,easing:'ease-out'})
 }
 function update(dt){
   for(let i=falls.length-1;i>=0;i--){
     const f=falls[i];f.t+=dt
     if(f.t>=1.55){
       f.bot.mesh.removeFromParent()
       f.crate.visible=true
       falls.splice(i,1)
     }else f.bot.fall(f.t)
   }
   for(let j=pool.length-1;j>=0;j--){
     const q=pool[j]
     q.velocity.y-=dt*5.8;q.p.addScaledVector(q.velocity,dt)
     if((q.life-=dt)<=0||q.p.y<q.floor)pool.splice(j,1)
   }
   mesh.count=pool.length
   for(const [j,q] of pool.entries()){
     const r=q.size*Math.min(1,q.life*5)
     dummy.position.copy(q.p);dummy.scale.set(r,r*.85,r*1.65)
     dummy.lookAt(q.p.clone().add(q.velocity));dummy.updateMatrix()
     mesh.setMatrixAt(j,dummy.matrix);mesh.setColorAt(j,q.tint)
   }
   if(mesh.count){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
   if(message>0){
     message=Math.max(0,message-dt)
     banner.style.opacity=Math.min(1,message*3)
     banner.hidden=!message
   }
 }
 function clear(){
   falls.length=pool.length=mesh.count=message=0
   banner.hidden=true
 }
 return {clear,update,spray,kill,down,get recent(){return message>1.3}}
}
