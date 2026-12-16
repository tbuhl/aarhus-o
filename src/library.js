import * as T from 'three'
import {scene,box,post,metal,opaque,flush,at,edges,Batch} from './geometry.js'
import {dockMap,dockPoint as pt,dockAngle as a,deckY as base,inner,plaza,plazaY} from './physics.js'
import {surface} from './materials.js'

const ink=0x203138,ash=0xd1ad7f,gold=0xffbc53,white=0xf7edd7
const quarter=Math.PI/2
// A fictional upper hall, with clear through routes from each terrace.
export function library(props){
 const lamp=new T.MeshBasicMaterial({color:0xfff0cc})
 const wood=surface('weathered_planks',0xffffff,.71,.24)
 wood.emissiveMap=wood.map;wood.emissive.set(0x9e886a)
 const felt=new T.MeshStandardMaterial({roughness:.96})
 const carpet=new Batch(surface('granular_concrete',0xc2bbb0,.9,.42))
 // Bake light pools and contact shadows onto the gallery floor.
 carpet.mat.onBeforeCompile=s=>{
   s.vertexShader='varying vec2 hall;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     hall=mat2(.95709,.28978,-.28978,.95709)*(position.xz-vec2(-589.31,1289.62));`)
   s.fragmentShader='varying vec2 hall;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
     vec2 q=abs(hall);
     float daylight=.42+.36*smoothstep(28.,45.,max(q.x,q.y))+.33*(1.-smoothstep(8.,23.,q.x));
     float shadows=.25+.75*smoothstep(.35,2.4,length(min(abs(q-12.),abs(q-32.))));
     shadows*=.32+.68*smoothstep(.0,1.7,length(max(vec2(0.),q-vec2(5.4,12.))));
     shadows*=.34+.66*smoothstep(.0,1.6,length(max(vec2(0.),abs(vec2(q.x,hall.y)-vec2(8.,27.))-vec2(3.1,.8))));
     float aisle=min(min(abs(q.x-18.),abs(q.x-23.)),min(abs(q.x-28.),abs(q.x-34.)));
     shadows*=.35+.65*smoothstep(.0,1.45,length(max(vec2(0.),vec2(aisle-.33,abs(q.y-21.)-4.55))));
     outgoingLight=(outgoingLight+diffuseColor.rgb*daylight*vec3(1.,.945,.84))*shadows;
     #include <opaque_fragment>`)
 }
 carpet.top([dockMap(inner)],base,5);carpet.finish()
 const slab=(x,z,y,w,h,d,color,mat=opaque,r=0)=>box(pt(x,z),base+y,w,h,d,a+r,color,mat)
 const solid=(x,z,w,d,h,r=0)=>props.push([pt(x,z),a+r,w,d,base+h,.25,true])
 function sign(x,z,h,w,text,r=0,bg='#192f38'){
   const c=document.createElement('canvas');c.width=1024;c.height=144
   const ctx=c.getContext('2d')
   ctx.fillStyle=bg;ctx.fillRect(0,0,1024,144)
   ctx.fillStyle='#ffbe56';ctx.fillRect(0,0,22,144)
   ctx.font='78px Title';ctx.fillStyle='#fff9ea';ctx.textAlign='center'
   ctx.fillText(text,512,102,938)
   const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
   const plane=new T.Mesh(new T.PlaneGeometry(w,w*.140625),new T.MeshBasicMaterial({map}))
   const [X,Z]=pt(x,z);plane.position.set(X,h,Z);plane.rotation.y=-a+r
   scene.add(plane)
 }
 // Board-formed perimeter with recessed lighting and numbered bays.
 const concrete=new Batch(surface('concrete_wall_004',0xa2adb0,.83,.44))
 concrete.mat.side=T.DoubleSide
 edges(dockMap(plaza-.16),(p,q,L,r,i)=>{
   concrete.wall(p,q,plazaY,4.52,4.52,L/3.5,2.4)
   for(let j=0;j<26;j++){
     const point=at(p,r,(j+.5)*L/26)
     box(point,4.53,L/26-.04,.19,.48,r,ink,metal)
     box(at(point,r,0,.03),.65,L/26,.8,.26,r,0x444e52)
     box(at(point,r,-L/52,.01),2.43,.16,4.38,.35,r,0x59666a,metal)
     box(at(point,r,0,.024),3.58,L/26,.16,.12,r,i%2?0x25aca8:gold)
     if(j%2===0)box(at(point,r,0,.13),4.15,1.42,.09,.19,r,white,lamp)
   }
   for(const s of [-1,1]){
     const [x,z]=at([0,0],quarter*i,s*26,-plaza+.43)
     sign(x,z,2.41,8,'DOKK1   /   0'+(i+1)+'    •    ARCADE',-quarter*i)
   }
 })
 concrete.finish()
 // Ribbed ceiling, suspended luminaires, columns and a central skylight.
 for(let i=-43;i<=43;i++){
   slab(i,0,9.33,.092,.42,88,0x997b59,wood)
   if(i%4===0)for(let j=-38;j<=38;j+=8){
     slab(i,j,9.04,.17,.13,5.4,ink,metal)
     slab(i,j,8.96,.14,.045,5.3,white,lamp)
   }
 }
 for(const x of [-32,-12,12,32])for(const z of [-32,-12,12,32]){
   post(pt(x,z),base,16.49,.54,0xc0c0b9,opaque)
   post(pt(x,z),base,base+.24,.61,ink)
   post(pt(x,z),base+3.19,base+3.33,.55,gold)
   solid(x,z,1.07,1.07,9)
 }
 slab(0,0,9,15,.39,29,ink)
 for(let i=-3;i<=3;i++)slab(i*2,0,8.76,1.94,.09,27,white,lamp)
 // Theatre steps flank a continuous ramp with the same slope as navigation.
 const ramp=new Batch(surface('weathered_planks',0xe8c89b,.71,.31))
 ramp.mat.side=T.DoubleSide;ramp.mat.emissiveMap=ramp.mat.map;ramp.mat.emissive.set(0x9e886a)
 const rect=(l,r,t,b)=>[[pt(l,t),pt(r,t),pt(r,b),pt(l,b)]]
 const height=(x,z)=>base+.02+(12-((z-pt(0,0)[1])*Math.cos(a)-(x-pt(0,0)[0])*Math.sin(a)))/6
 ramp.top(rect(-2.2,2.2,-6,12),height,3)
 for(let j=0;j<18;j++){
   const h=(j+1)/6
   for(const s of [-1,1]){
     slab(3.8*s,11.5-j,h/2,3.2,h,1,ash,wood)
     slab(3.8*s,11.96-j,h,3.2,.025,.052,0xffdb9c,lamp)
   }
 }
 ramp.finish()
 slab(0,-9,1.5,10.8,3,6,ash,wood)
 sign(0,-12.04,base+2,6,'RAMPEN   /   01',Math.PI)
 for(const s of [-1,1]){
   const side=s*2.15
   for(let j=0;j<=9;j++)post(pt(side,12-j*2),base+j/3,base+j/3+.88,.033,ink)
   const rail=new T.Mesh(new T.CylinderGeometry(.053,.053,Math.hypot(18,3),12),metal)
   const [rx,rz]=pt(side,3)
   rail.position.set(rx,base+2.38,rz)
   rail.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(18*Math.sin(a),3,-18*Math.cos(a)).normalize())
   scene.add(rail)
   const x=s*8
   slab(x,27,.56,6,1.12,1.54,ash,wood)
   slab(x,27,1.14,6.18,.09,1.62,ink)
   for(let j=-19;j<=19;j++)slab(x+j*.15,27.78,.56,.052,1.05,.08,0xb78855,wood)
   for(const l of [-1,1]){
     slab(x+l*1.35,27,1.44,.68,.44,.085,ink)
     slab(x+l*1.35,27,1.22,.065,.26,.08,ink)
   }
   solid(x,27,6.18,1.62,1.23)
   sign(x,27.1,base+3.3,6,s<0?'INFORMATION':'BORGERSERVICE')
   for(const l of [-1,1])slab(x+l*2.68,27.1,6.55,.026,5.75,.026,ink)
 }
 const spines=[0x33626e,0x974833,0xd1bd8e,0xefdcc3,0x839295,0x122933,0xb89c54]
 for(const s of [-1,1])for(const t of [-1,1]){
   for(const row of [18,23,28,34]){
     const X=s*row,Z=t*21
     solid(X,Z,.66,9.1,2.12)
     slab(X,Z,1.06,.22,2.12,9,ash,wood)
     for(const edge of [-4.5,0,4.5])slab(X,Z+edge,1.06,.74,2.11,.1,ink)
     for(let j=0;j<=5;j++){
       slab(X,Z,.09+j*.405,.68,.053,9.06,ash,wood)
       if(j<5)for(let b=0;b<44;b++){
         const k=(row*17+j*13+b*29+b*b)%97
         const h=.21+.13*(k%11)/10
         slab(X,Z-4.3+b*.2,.12+j*.405+h/2,.58,h,.182,spines[k%7],felt)
       }
     }
   }
   const X=s*25,Z=t*34
   slab(X,Z,.76,9.7,.09,1.66,ash,wood)
   solid(X,Z,9.7,1.66,.81)
   for(let i=-4;i<=4;i+=2){
     slab(X+i,Z,.38,.09,.74,1.26,ink)
     for(const j of [-1,1]){
       slab(X+i,Z+j*1.2,.43,.69,.14,.63,0x326168,felt)
       slab(X+i,Z+j*1.48,.68,.69,.57,.1,0x326168,felt)
       slab(X+i,Z+j*1.2,.21,.08,.42,.08,ink)
       solid(X+i,Z+j*1.2,.69,.63,.96)
     }
     slab(X+i,Z,1.1,.035,.61,.038,ink)
     slab(X+i,Z,1.42,1.33,.091,.11,white,lamp)
   }
   sign(s*25,t*27,base+3.24,6.4,t>0?'LÆSESAL':'BIBLIOTEK',t>0?Math.PI:0)
   for(const j of [-1,1])slab(s*25+j*2.75,t*27,6.4,.026,5.55,.026,ink)
 }
 flush()
}
