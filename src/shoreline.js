import * as T from 'three'
import {scene,vec,at,edges,rand,pick,box,post,Batch,opaque,tau} from './geometry.js'
import {surface,facade} from './materials.js'

// Mainland is backdrop only. The dock district uses the coastline and outlines
// from the map extracts, then a smaller set of roof silhouettes beyond the data.
export function shoreline(w){
 const ground=new Batch(surface('concrete_pavement_02',0xbab9b5),false)
 const umbra=new Batch(new T.MeshBasicMaterial({color:0x12161a,transparent:true,opacity:.46,depthWrite:false}),false)
 for(const [x,z,r,L] of w.bankCars){
   for(const pad of [-.24,.04])umbra.top([[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>at([x,z],r,u*(L*.5+pad),v*(.94+pad)))],-.083)
 }
 umbra.finish()
 const seawall=new Batch(surface('concrete_wall_007',0x8c8175),false)
 const roofs=new Batch(surface('concrete_wall_004',0x625e56),false)
 const materials=['clay','white','slate','glass'].map(s=>new Batch(facade(s)))
 const terracotta=new Batch(surface('brick_wall_09',0xa26448),false)
 for(const poly of w.shore){
   ground.top(poly,-.096,4.7)
   for(const ring of poly)edges(ring,(a,b,L,r)=>{
     seawall.wall(a,b,-3.6,-.096,-.096,L/3.5,3.5)
     if(L<2)return
     box(at(a,r,L*.5,.087),-.015,L,.21,.53,r,0x928e87)
     if(L<18||L>450)return
     for(let i=3;i<L;i+=16){
       const p=at(a,r,i,1.3)
       box(at(a,r,i,-.175),-.86,.38,1.53,.39,r,0x302e2b)
       post(p,-.12,4.48,.074,0x414347)
       box(p,4.53,.65,.16,.29,r,0xcacbc8)
     }
   })
 }
 function building(poly,height,index,detail){
   const b=materials[index],h=Math.max(height,3.5),fac=h/Math.max(1,Math.round(h/3.12))
   roofs.top(poly,h,4)
   for(const ring of poly)edges(ring,(a,end,L,r)=>{
     b.wall(a,end,-.16,h,h,Math.max(1,Math.round(L/3.09)),fac)
     if(detail&&L>5){
       box(at(a,r,L*.5),h,L,.22,.38,r,0x665f58,opaque,undefined,false)
       if(a[0]<-355&&a[0]>-790&&a[1]>-350&&a[1]<1530){
         const lintel=pick([0x827565,0xcac1b2,0x595757,0x797c81])
         box(at(a,r,L*.5,-.05),fac,L,.19,.33,r,lintel,opaque,undefined,false)
         const n=Math.round(L/3.09)
         if(index!==3)for(let y=fac;y<h-.5;y+=fac){
           for(let j=0;j<n;j++)box(at(a,r,(j+.5)*L/n,-.09),y+fac*.105,L/n*.75,.093,.23,r,lintel,opaque,undefined,false)
         }
         if(L>9&&rand()>.51){
           const tint=pick([0x71322c,0x324d43,0x333333,0xb7a990])
           box(at(a,r,L*.5,-.68),fac-.53,L*.71,.16,1.44,r,tint)
           box(at(a,r,L*.5,-1.36),fac-.66,L*.71,.24,.14,r,tint)
         }
       }
     }
   })
   if(detail&&poly.length===1&&poly[0].length===4&&index!==3&&h<24){
     let [a,b,c,d]=poly[0]
     const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
     if(len(a,b)>len(b,c))[a,b,c,d]=[b,c,d,a]
     const H=h+Math.min(3.9,len(a,b)*.24)
     const mid=(u,v)=>[(u[0]+v[0])/2,(u[1]+v[1])/2]
     const s=mid(a,b),t=mid(c,d)
     for(const tri of [[a,b,s],[c,d,t],[b,c,t],[b,t,s],[d,a,s],[d,s,t]]){
       const j=terracotta.p.length/3
       for(const p of tri)terracotta.vert(p[0],p===s||p===t?H:h,p[1],(p[0]+p[1])/4,(p===s||p===t)?1.5:0)
       terracotta.idx.push(j,j+1,j+2)
     }
   }
 }
 terracotta.mat.side=T.DoubleSide
 for(const [poly,h] of w.context)building(poly,h,pick([0,0,1,1,2,2,3]),true)
 // The distant city has a low, continuous brick and slate roofline.
 for(let row=0;row<5;row++){
   for(let z=-510;z<1870;z+=28+rand()*12){
     const x=-860-68*row+Math.max(0,-z)*.34
     const r=rand()*.41-.21,p=[x,z],L=11+rand()*8
     const ring=[[-14,-L],[14,-L],[14,L],[-14,L]].map(([u,v])=>at(p,r,u,v))
     building([ring],13+rand()*15+row*2.15,pick([0,0,1,2,3]),true)
   }
 }
 for(const g of [ground,seawall,roofs,terracotta,...materials])g.finish()
 // Low warehouses and harbour cranes on the industrial breakwater.
 for(let j=0;j<7;j++){
   const x=306+j*48,z=1350-j*42
   box([x,z],6.9,45,14.2,110,-.68,0x969da0,opaque,undefined,false)
   box([x,z],14.1,46,.57,111,-.68,0x535e65,opaque,undefined,false)
 }
 for(const [x,z] of [[314,1090],[378,1050],[442,1006],[537,931]]){
   const r=-.6,c=0x5b858e
   for(const u of [-9,9])for(const v of [-10,10])box(at([x,z],r,u,v),17,2,34,2,r,c,opaque,undefined,false)
   box([x,z],34,24,3,95,r,c,opaque,undefined,false)
   box([x,z],43,4,22,5,r,c,opaque,undefined,false)
   box(at([x,z],r,0,32),38,12,6,14,r,0xacb9bc,opaque,undefined,false)
 }
}
