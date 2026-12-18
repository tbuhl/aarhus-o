import * as T from 'three'
import {vec,scene} from './geometry.js'
import {el} from './ui.js'

export function feedback(trace){
 const pool=[],falls=[],capacity=512
 // Build a single irregular stain and a softer, short-lived airborne spray.
 // Recycle both sets of sprites so long matches don't grow the scene.
 function texture(soft){
   const c=document.createElement('canvas');c.width=c.height=256
   const g=c.getContext('2d')
   g.translate(128,128)
   for(let i=0;i<165;i++){
     const a=Math.random()*6.283,d=110*Math.random()**1.42
     const x=Math.cos(a)*d,y=Math.sin(a)*d*.72,r=soft?9+Math.random()*23:1+Math.random()*7*(1-d/120)
     g.fillStyle='rgba(255,255,255,'+(soft?.052:.85)+')'
     if(soft){
       const grad=g.createRadialGradient(x,y,0,x,y,r)
       grad.addColorStop(0,'rgba(255,255,255,.16)');grad.addColorStop(1,'rgba(255,255,255,0)')
       g.fillStyle=grad
     }
     g.beginPath();g.ellipse(x,y,r*(soft?1:1.75),r,a,0,Math.PI*2);g.fill()
   }
   return new T.CanvasTexture(c)
 }
 const spatter=texture(false),cloud=texture(true),plane=new T.PlaneGeometry()
 const marks=[],mist=[],axis=vec(0,0,1)
 function emit(list,hit,point){
   let o=list.length>=(hit?48:18)?list.shift():null
   if(!o){
     const props={color:hit?0x630916:0xa40f1c,map:hit?spatter:cloud,transparent:true,depthWrite:false}
     o=hit?new T.Mesh(plane,new T.MeshBasicMaterial({...props,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})):new T.Sprite(new T.SpriteMaterial(props))
     scene.add(o)
   }
   o.visible=true;o.material.opacity=.92
   o.userData.life=hit?13:.38
   if(hit){
     o.position.copy(hit.point).addScaledVector(hit.normal,.004)
     o.quaternion.setFromUnitVectors(axis,hit.normal);o.rotateZ(Math.random()*6.28)
     o.scale.setScalar(.52+Math.random()*.51)
   }else{
     o.position.copy(point);o.material.rotation=Math.random()*6.28;o.scale.setScalar(.25)
   }
   list.push(o)
 }
 const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
   new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.88,depthWrite:false}),capacity)
 const dummy=new T.Object3D()
 mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=4;scene.add(mesh)
 const banner=el('elimination')
 let message=0
 function spray(point,from,floor){
   const dir=point.clone().sub(from).normalize()
   emit(mist,null,point)
   const below=point.clone().addScaledVector(dir,.12+Math.random()*.5)
   const ground=trace(below,below.clone().add(vec(0,-2.4,0)))
   const wall=trace(point,point.clone().addScaledVector(dir,2.1))
   if(ground&&ground.normal.y>.84&&!ground.pane)emit(marks,ground)
   if(wall&&Math.abs(wall.normal.y)<.2&&!wall.pane)emit(marks,wall)
   for(let j=0;j<56;j++){
     if(pool.length>=capacity)pool.shift()
     const velocity=vec(Math.random()-.5,Math.random()*.91-.2,Math.random()-.5)
       .multiplyScalar(1.6+Math.random()*2.6).addScaledVector(dir,Math.random()*2.6-1.6)
     pool.push({p:point.clone().addScaledVector(dir,-.07),velocity,floor,
       life:.24+Math.random()*.44,size:.009+Math.random()**2*.038,tint:new T.Color([0x871326,0xbd151a,0x640b14][j%3])})
   }
 }
 function down(bot,crate){
   // The marker and inventory are immediately available. Reveal the case
   // as the fall finishes so the model never clips through the character.
   crate.visible=false
   const p=bot.mesh.position
   const below=bot.crateSite&&trace(p.clone().add(vec(0,.1,0)),vec(p.x,-2,p.z))
   falls.push({bot,crate,t:0,start:p.y,floor:bot.crateSite?Math.min(p.y,below?.point.y??0):p.y})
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
   for(const o of marks)if(o.visible){o.material.opacity=Math.min(.91,(o.userData.life-=dt)*.4);o.visible=o.userData.life>0}
   for(const o of mist)if(o.visible){
     o.material.opacity=(o.userData.life-=dt)*2.1;o.visible=o.userData.life>0
     o.scale.setScalar(.3+(.38-o.userData.life)*3.1);o.position.y-=dt*.27
   }
   for(let i=falls.length-1;i>=0;i--){
     const f=falls[i];f.t+=dt
     if(f.start>f.floor)f.bot.mesh.position.y=Math.max(f.floor,f.start-4.9*f.t*f.t)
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
   for(const o of [...marks,...mist])o.visible=false
   falls.length=pool.length=mesh.count=message=0
   banner.hidden=true
 }
 return {clear,update,spray,kill,down,get recent(){return message>1.3}}
}

