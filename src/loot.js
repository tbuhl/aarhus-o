import * as T from 'three'
import {gearSlot,tier} from './equipment.js'
import {scene,vec} from './geometry.js'

// Sample legal outdoor ground, then project onto the actual visible surface.
export function dropSites(world,valid,places,models,trace){
 const items=[],group=new T.Group()
 const disc=new T.RingGeometry(.19,.2,48).rotateX(-Math.PI/2)
 const beacon=new T.CylinderGeometry(.008,.015,.35,5)
 const colors=[0xffcf61,0x68ecda,0xfa974f,0x91cfff,0xc3e17b,0xb7baff,0xe89bfa,0x5fffb0].map(color=>new T.MeshBasicMaterial({color,transparent:true,opacity:.81,depthWrite:false}))
 scene.add(group)
 function show(item){
   const {id,group:g}=item
   g.clear()
   const prop=models[id].clone(),color=colors[id<8?0:id===8?1:id===9?2:id<12?3:id>=21?7:3+tier(id)]
   prop.rotation.z=id<8?Math.PI/2:0
   prop.position.set(0,id<8?.043:.052,id<8?.126:0)
   if(id>=8&&id<12)prop.scale.setScalar(1.38)
   prop.castShadow=true;prop.receiveShadow=true
   if(id>=8)prop.position.y=id>=12?(gearSlot(id)===1?.06:.01):id===10?.045:.065
   const ring=new T.Mesh(disc,color),pin=new T.Mesh(beacon,color)
   ring.position.y=.014;pin.position.y=.34
   g.add(prop,ring,pin)
 }
 function drop(x,z,id,data={}){
   if(!valid(x,z))return false
   const base=valid.floor(x,z)
   if(items.some(p=>!p.taken&&(p.x-x)**2+(p.z-z)**2<(data.returned?.25:1.38)))return false
   const hit=trace(vec(x,base+.5,z),vec(x,base-.17,z))
   if(!hit||hit.normal.y<.85||hit.point.y>base+.26)return false
   const item={...data,id,x,z,y:hit.point.y,group:new T.Group()}
   show(item);item.group.position.copy(hit.point);item.group.rotation.y=Math.random()*Math.PI
   items.push(item);return true
 }
 // Randomize the opening choices but keep all seven primaries in circulation.
 const shuffled=[1,2,3,4,5,6,7]
 for(let j=6;j>0;j--){
   const i=Math.floor(Math.random()*(j+1))
   ;[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]]
 }
 let order=0
 function cluster(x,z,yaw,near){
   const a=yaw*Math.PI/180
   const pack=[shuffled[order++%7],8,9,Math.random()<.5?10:11]
   const gear=kind=>12+kind*3+(near&&order===1?0:Math.floor(Math.random()**1.8*3))
   if(near)pack.push(pack.at(-1)===10?11:10,gear(0),gear(1),gear(2))
   else{
     const k=order%3
     pack.push(gear(k),gear((k+1)%3))
     if(order%4===0)pack.push(shuffled[(order+3)%7])
   }
   if(near)pack.push(21,22,23,24)
   else{
     const n=Math.random()
     pack.push(n<.37?21:n<.64?22:n<.77?23:24)
     if(order%3===0)pack.push(order%2?21:24)
   }
   for(let j=0;j<pack.length;j++)for(let k=0;k<15;k++){
     const side=k===0?(j%2?.63:-.63):(Math.random()-.5)*5
     const fwd=k===0?Math.floor(j/2)*1.32+(near?3.9:0):(near?2:0)+Math.random()*5.4
     if(drop(x+Math.sin(a)*fwd+Math.cos(a)*side,z-Math.cos(a)*fwd+Math.sin(a)*side,pack[j]))break
   }
 }
 for(const [,x,z,yaw] of places)cluster(x,z,yaw,true)
 const seeds=[...world.lamps,...world.benches,...world.trees,...world.bollards]
 for(let i=0;i<2400&&order<390;i++){
   const p=seeds[Math.floor(Math.random()*seeds.length)],a=Math.random()*6.28
   const x=p[0]+Math.cos(a)*3,z=p[1]+Math.sin(a)*3
   if(!valid(x,z)||items.some(o=>(o.x-x)**2+(o.z-z)**2<12.5**2))continue
   cluster(x,z,Math.random()*360,false)
 }
 // Fill open spaces even when the map has few street props nearby.
 for(let j=0;j<6200&&order<470;j++){
   const x=Math.random()*1140-604,z=Math.random()*1320-520
   if(!valid(x,z)||items.some(o=>(o.x-x)**2+(o.z-z)**2<17**2))continue
   cluster(x,z,Math.random()*6.28*180/Math.PI,false)
 }
 const nearby=[]
 let lastX=Infinity,lastZ=Infinity
 function around(p,owned,range=2.65){
   if(Math.hypot(lastX-p.x,lastZ-p.z)>3){
     lastX=p.x;lastZ=p.z;group.clear();nearby.length=0
     for(const o of items)if(!o.taken&&(p.x-o.x)**2+(p.z-o.z)**2<66**2){
       nearby.push(o);group.add(o.group)
     }
   }
   const available=[]
   for(const o of nearby){
     if(o.taken||owned.has(o.id)||Math.abs(o.y-p.y)>1.65)continue
     const dx=o.x-p.x,dz=o.z-p.z,d=Math.hypot(dx,dz)
     if(d>range)continue
     const cost=d-.68*(dx*Math.sin(p.h)-dz*Math.cos(p.h))/Math.max(.05,d)
     const end=vec(o.x,o.y+.19,o.z)
     const block=trace(vec(p.x,p.y+1.53,p.z),end)
     if(block&&block.point.distanceTo(end)>.19)continue
     available.push({item:o,cost,d})
   }
   return available.sort((a,b)=>a.cost-b.cost)
 }
 const closest=(p,owned)=>around(p,owned)[0]?.item??null
 function take(o,replacement){
   if(replacement){
     o.id=replacement.id;o.rounds=replacement.rounds;o.durability=replacement.durability;show(o)
   }else{o.taken=true;group.remove(o.group)}
 }
 function leave(p,obj){
   for(let j=0;j<42;j++){
     const a=p.h+2.4*j,d=.68+j*.045
     if(drop(p.x+Math.sin(a)*d,p.z-Math.cos(a)*d,obj.id,{...obj,returned:true})){
       lastX=Infinity;return true
     }
   }
   return false
 }
 return {items,closest,take,around,leave}
}
