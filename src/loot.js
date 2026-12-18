import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {gearSlot,tier} from './equipment.js'
import {scene,vec} from './geometry.js'

// Share the moulded case and metal latch geometry between all drops.
function caseModel(){
 const parts=[]
 function panel(x,y,z,w,h,d,color){
   const g=new T.BoxGeometry(w,h,d).translate(x,y,z)
   const colors=new Float32Array(g.attributes.position.count*3),c=new T.Color(color)
   for(let i=0;i<colors.length;i+=3)c.toArray(colors,i)
   g.setAttribute('color',new T.BufferAttribute(colors,3));parts.push(g)
 }
 const charcoal=0x20292b,steel=0x869090,amber=0xe9952c
 panel(0,.176,0,.81,.296,.51,0x535e55)
 panel(0,.324,0,.84,.026,.55,charcoal)
 panel(0,.385,0,.826,.094,.529,0x6a7160)
 for(const s of [-1,1]){
   panel(s*.365,.231,0,.065,.422,.56,charcoal)
   panel(s*.229,.353,0,.067,.201,.566,steel)
   panel(s*.229,.342,0,.044,.077,.575,charcoal)
   panel(s*.223,.444,0,.089,.014,.493,amber)
   panel(0,.215,s*.269,.214,.054,.03,charcoal)
   for(let j=0;j<3;j++)panel(s*.107,.119+j*.032,0,.024,.021,.522,0x9ca08a)
 }
 panel(0,.44,0,.232,.021,.081,0xffcb61);panel(0,.44,0,.081,.021,.232,0xffcb61)
 const mesh=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,metalness:.26,roughness:.6}))
 mesh.receiveShadow=true
 return mesh
}

// Project valid outdoor sites onto the visible surface.
export function dropSites(world,valid,places,models,trace){
 const group=new T.Group(),exploration={items:[],cells:new Map()}
 let {items,cells}=exploration
 const cell=(x,z)=>Math.floor(x/18)+4096*Math.floor(z/18)
 function occupied(x,z,r2){
   const key=cell(x,z)
   for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
     const bucket=cells.get(key+dz*4096+dx)
     if(bucket)for(const o of bucket)if(!o.taken&&(o.x-x)**2+(o.z-z)**2<r2)return true
   }
   return false
 }
 // Leave room to interact with entrances, climb from the harbour and
 // ride either direction without the loot prompt competing for the key.
 const entrances=world.rooms.flatMap(room=>room.doors.map(([,,w,x,z])=>({x,z,r2:(w+.85)**2})))
 for(const {base} of valid.lines)entrances.push({...base,r2:4.7**2})
 const exclusion=new Map()
 for(const e of entrances){
   const k=cell(e.x,e.z)
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
     const id=k+4096*i+j
     if(!exclusion.has(id))exclusion.set(id,[])
     exclusion.get(id).push(e)
   }
 }
 function clearance(x,z){
   if(exclusion.get(cell(x,z))?.some(e=>(e.x-x)**2+(e.z-z)**2<e.r2))return false
   return !valid.building(x,z)&&valid(x-.65,z)&&valid(x+.65,z)&&valid(x,z-.65)&&valid(x,z+.65)
 }
 const disc=new T.RingGeometry(.19,.2,48).rotateX(-Math.PI/2)
 const beacon=new T.CylinderGeometry(.008,.015,.35,5)
 const colors=[0xffcf61,0x68ecda,0xfa974f,0x91cfff,0xc3e17b,0xb7baff,0xe89bfa,0x5fffb0].map(color=>new T.MeshBasicMaterial({color,transparent:true,opacity:.81,depthWrite:false}))
 scene.add(group)
 function show(item){
   const {id}=item,g=item.group??=new T.Group()
   g.position.set(item.x,item.y,item.z);g.rotation.y=item.angle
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
 function drop(x,z,id,data={},random=Math.random,paths){
   if(!valid(x,z))return false
   const base=valid.floor(x,z)
   if(occupied(x,z,data.returned?.25:1.38))return false
   const stand=paths?.pickupPoint(x,z)
   if(paths&&(!stand||!clearance(x,z)))return false
   const hit=trace(vec(x,base+.5,z),vec(x,base-.17,z))
   if(!hit||hit.normal.y<.85||hit.point.y>base+.26)return false
   if(stand){
     const end=vec(x,hit.point.y+.19,z)
     const block=trace(vec(stand.x,1.53,stand.z),end)
     if(block&&block.point.distanceTo(end)>.19)return false
   }
   const item={...data,id,x,z,y:hit.point.y,angle:random()*Math.PI}
   const key=cell(x,z)
   if(!cells.has(key))cells.set(key,[])
   cells.get(key).push(item)
   items.push(item);return true
 }
 function populate(random,paths){
   // Randomize the opening choices but keep all seven primaries in circulation.
   const shuffled=[1,2,3,4,5,6,7]
   for(let j=6;j>0;j--){
     const i=Math.floor(random()*(j+1))
     ;[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]]
   }
   let order=0
   function cluster(x,z,yaw,near){
     let a=yaw*Math.PI/180
     const pack=[shuffled[order++%7],8,9,random()<.5?10:11]
     const gear=kind=>12+kind*3+(near&&order===1?0:Math.floor(random()**1.8*3))
     if(near)pack.push(pack.at(-1)===10?11:10,gear(0),gear(1),gear(2))
     else{
       const k=order%3
       pack.push(gear(k),gear((k+1)%3))
       if(order%4===0)pack.push(shuffled[(order+3)%7])
     }
     if(near)pack.push(21,22,23,24)
     else{
       const n=random()
       pack.push(n<.37?21:n<.64?22:n<.77?23:24)
       if(order%3===0)pack.push(order%2?21:24)
     }
     // At a landmark or zip exit, rotate the cluster until its primary
     // can be reached along a clear walking line from the approach.
     let first=0
     if(paths&&near){
       for(let k=0;k<64;k++){
         const angle=a+k*2.39996323,d=5+(k%4)*1.15
         const dx=Math.sin(angle)*d,dz=-Math.cos(angle)*d
         let open=true
         for(let t=.08;t<d;t+=.08)if(!valid(x+dx*t/d,z+dz*t/d)){open=false;break}
         if(open&&drop(x+dx,z+dz,pack[0],{},random,paths)){
           a=angle;first=1;break
         }
       }
     }
     for(let j=first;j<pack.length;j++)for(let k=0;k<15;k++){
       const side=k===0?(j%2?.63:-.63):(random()-.5)*5
       const fwd=k===0?Math.floor(j/2)*1.32+(near?3.9:0):(near?2:0)+random()*5.4
       if(drop(x+Math.sin(a)*fwd+Math.cos(a)*side,z-Math.cos(a)*fwd+Math.sin(a)*side,pack[j],{},random,paths))break
     }
   }
   for(const [,x,z,yaw] of places)if(!paths||z<805)cluster(x,z,yaw,true)
   // Supply the street end of each roof route. Randomize the direction
   // of the cluster and keep the boarding circle clear.
   if(paths)for(const {base} of valid.lines)cluster(base.x,base.z,random()*360,true)
   const seeds=[...world.lamps,...world.benches,...world.trees,...world.bollards]
   for(let i=0;i<2400&&order<390;i++){
     const p=seeds[Math.floor(random()*seeds.length)],a=random()*6.28
     const x=p[0]+Math.cos(a)*3,z=p[1]+Math.sin(a)*3
     if(!valid(x,z)||occupied(x,z,12.5**2))continue
     cluster(x,z,random()*360,false)
   }
   // Fill open spaces even when the map has few street props nearby.
   for(let j=0;j<6200&&order<470;j++){
     const x=random()*1140-604,z=random()*1320-520
     if(!valid(x,z)||occupied(x,z,17**2))continue
     cluster(x,z,random()*6.28*180/Math.PI,false)
   }
 }
 populate(Math.random)
 const crates=[],caseMesh=caseModel(),crateRing=new T.RingGeometry(.54,.56,56).rotateX(-Math.PI/2)
 function crate(bot){
   const {x,y,z}=bot.crateSite||bot.mesh.position
   const floor=trace(vec(x,y+.4,z),vec(x,y-.18,z))
   const root=new T.Group(),marker=new T.Mesh(crateRing,colors[0]),pin=new T.Mesh(beacon,colors[0])
   marker.position.y=.024;pin.position.y=.78;pin.scale.y=1.48
   const model=caseMesh.clone()
   root.add(model,marker,pin)
   root.position.set(x,floor?.point.y??y,z);root.rotation.y=bot.mesh.rotation.y+.36
   const box={x,y,z,root,number:crates.length+1,contents:[]}
   const add=o=>box.contents.push({...o,x,y,z,crate:box})
   const id=bot.carry
   add({id});add({id:[1,3,6,7].includes(id)?9:8})
   if(bot.meds>0)add({id:22})
   if(bot.meds>1)add({id:24})
   if(Math.random()<.54)add({id:Math.random()<.68?10:11})
   for(const item of bot.gear||[])if(item?.durability)add(item)
   crates.push(box);scene.add(root)
   return model
 }
 function clearCrates(){
   for(const box of crates)box.root.removeFromParent()
   crates.length=0
 }
 const nearby=[]
 let lastX=Infinity,lastZ=Infinity
 function around(p,owned,range=2.65){
   if(Math.hypot(lastX-p.x,lastZ-p.z)>3){
     lastX=p.x;lastZ=p.z;group.clear();nearby.length=0
     for(const o of items)if(!o.taken&&(p.x-o.x)**2+(p.z-o.z)**2<66**2){
       if(!o.group)show(o)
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
   for(const box of crates){
     const d=Math.hypot(box.x-p.x,box.z-p.z)
     if(!box.contents.length||d>range||Math.abs(box.y-p.y)>1.65)continue
     const end=vec(box.x,box.y+.31,box.z)
     const block=trace(vec(p.x,p.y+1.4,p.z),end)
     if(block&&block.point.distanceTo(end)>.19)continue
     for(const item of box.contents)available.push({item,d,cost:d-8})
   }
   return available.sort((a,b)=>a.cost-b.cost)
 }
 const closest=(p,owned)=>around(p,owned)[0]?.item??null
 function take(o,replacement){
   if(o.crate){
     const {contents,root}=o.crate
     if(replacement)Object.assign(o,{rounds:undefined,durability:undefined},replacement)
     else{
       o.taken=true;contents.splice(contents.indexOf(o),1)
       if(!contents.length)root.removeFromParent()
     }
     return
   }
   if(replacement){
     o.id=replacement.id;o.rounds=replacement.rounds;o.durability=replacement.durability;show(o)
   }else{o.taken=true;o.group?.removeFromParent()}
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
 function use(layout){
   items=layout.items;cells=layout.cells
   lastX=Infinity;nearby.length=0;group.clear()
 }
 function beginRound(random,paths){
   use({items:[],cells:new Map()})
   populate(random,paths)
 }
 function restore(){
   if(items!==exploration.items)use(exploration)
 }
 return {get items(){return items},beginRound,restore,closest,take,around,leave,crate,crates,clearCrates}
}
