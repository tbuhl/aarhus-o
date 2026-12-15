import * as T from 'three'
import {box,post,metal,opaque,vec,rod,rand,pick,at,tau,flush,scene} from './geometry.js'
import {bay} from './bay.js'

import {streetTrees} from './trees.js'
import {shoreline} from './shoreline.js'
function yachts(w){
 const body=new T.LatheGeometry([new T.Vector2(.03,-.52),new T.Vector2(.78,-.22),new T.Vector2(1,.27),new T.Vector2(.94,.39),new T.Vector2(.03,.41)],16)
 for(const [x,z,r] of w.boats){
   const p=(u,v=0)=>at([x,z],r,u,v),L=6.9+rand()*2.2,W=2.49+rand()*.65
   const c=pick([0x203045,0x203045,0x743c30,0x364853,0x99978c])
   box([x,z],-1.11,L/2,.99,W/2,r,0xe9e5db,opaque,body)
   box(p(-.55),-.48,L*.46,.51,W*.61,r,0xf5eee4)
   box(p(-.52),-.44,L*.395,.25,W*.631,r,0x334049,metal)
   box(p(-2.18),-.16,1.56,.14,W*.73,r,c)
   if(rand()>.15){
     const y=L*1.26+rand()*2
     post(p(.32),-.24,y,.047,0xcecdca)
     box(p(-L*.155),1.2,L*.49,.22,.21,r,c)
     for(const i of [-1,1]){
       let b=p(i*L*.446)
       rod(vec(b[0],-.78,b[1]),vec(p(.32)[0],y,p(.32)[1]),.022,0x989d99)
     }
   }
 }
}
export function details(w){
 const iron=0x323838
 for(const [x,z,r] of w.benches){
   const p=(u,v)=>at([x,z],r,u,v)
   for(let i=0;i<5;i++)box(p(0,-.224+.112*i),.47,1.88,.055,.094,r,pick([0x986842,0x895d43,0x987652]))
   for(let j of [-.68,.68]){
     box(p(j,0),.224,.09,.448,.5,r,iron,metal)
     box(p(j,-.24),.64,.06,.64,.053,r,iron,metal)
   }
   for(let i=0;i<3;i++)box(p(0,-.189),.654+.125*i,1.88,.105,.047,r,0x986842)
 }
 const bulb=new T.MeshStandardMaterial({emissive:0xffe6be,emissiveIntensity:.42})
 for(const [x,z,r] of w.lamps){
   post([x,z],0,.55,.137,iron);post([x,z],.55,5.51,.072,0x484e50)
   box(at([x,z],r,0,-.43),5.48,.077,.084,.95,r,iron,metal)
   box(at([x,z],r,0,-1),5.49,.33,.13,.69,r,iron,metal)
   box(at([x,z],r,0,-1),5.418,.27,.032,.57,r,0xece7c7,bulb)
 }
 for(const p of w.bins){
   post(p,0,.82,.22,iron);post(p,.87,.96,.25,iron);post(p,.78,.9,.16,0x141414)
 }
 yachts(w)
 bay()
 shoreline(w)
 const update=streetTrees(w)
 flush()
 return update
}

