import {at,edges} from './geometry.js'

export const dockCentre=[-589.31,1289.62],dockAngle=-.294,deckY=6.9,plazaY=.26
export const dockPoint=(u,v)=>at(dockCentre,dockAngle,u,v)
export const dockMap=r=>[[-r,-r],[r,-r],[r,r],[-r,r]].map(([u,v])=>dockPoint(u,v))
export const stairRun=16.8,stairWidth=17,outer=53,inner=44.2,plaza=78
export const tower=[...dockPoint(48,40),343.15,0]
export const approach=[...dockPoint(-74,72),29,15]
const C=Math.cos(dockAngle),S=Math.sin(dockAngle)
function dockFloor(x,z,y){
 const a=x-dockCentre[0],b=z-dockCentre[1]
 const u=Math.abs(a*C+b*S),v=Math.abs(b*C-a*S)
 const r=Math.max(u,v),along=Math.min(u,v)
 if(r>plaza-.34)return Infinity
 if(r<37.13){
   if(r>36.44&&along>.85)return Infinity
   return plazaY
 }
 // Two floors share the same XZ footprint. A player approaching from
 // ground level stays beneath the terrace until they take the steps.
 if(r<outer+.34&&(y===undefined?r<inner+.32:y<deckY-1.6)){
   if(along<stairWidth/2+.34&&r>=outer-.3)return Infinity
   return plazaY
 }
 if(r<inner+.32)return Infinity
 if(along<=stairWidth/2-.34&&r>=outer-.36&&r<=outer+stairRun){
   return deckY-(deckY-plazaY)*Math.max(0,r-outer)/stairRun
 }
 if(r<=outer-.36)return deckY
 if(r<outer+.34||along<stairWidth/2+.34&&r<outer+stairRun)return Infinity
 return plazaY
}
export function navigation(w,bicycles,cabins,furniture){
 const indoor=new Map()
 for(const [i,room] of w.rooms.entries()){
   const rings=room.outline||w.blocks[i][3][0][2][0]
   const xs=rings[0].map(p=>p[0]),zs=rings[0].map(p=>p[1])
   const o={i,rings,room,min:Math.min(...xs),max:Math.max(...xs)}
   for(let j=Math.floor(Math.min(...zs));j<=Math.floor(Math.max(...zs));j++){
     if(!indoor.has(j))indoor.set(j,[])
     indoor.get(j).push(o)
   }
 }
 function building(x,z){
   for(const o of indoor.get(Math.floor(z))||[]){
     if(x<o.min||x>o.max)continue
     let inside=false
     for(const ring of o.rings)for(let i=0,k=ring.length-1;i<ring.length;k=i++){
       const a=ring[i],b=ring[k]
       if((a[1]>z)!==(b[1]>z)&&x<a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]))inside=!inside
     }
     if(inside)return o
   }
 }
 const rows=new Map(),props=new Map()
 for(const ring of w.nav[0])edges(ring,([x,z],[a,b])=>{
   for(let j=Math.floor(Math.min(z,b));j<=Math.floor(Math.max(z,b));j++){
     if(!rows.has(j))rows.set(j,[])
     rows.get(j).push([x,z,a,b])
   }
 })
 // XZ sections of low solids, inflated by the player's 26 cm foot radius.
 function solid([x,z],r,width,depth,height,radius=.26){
   const d=Math.hypot(width,depth)*.5+radius
   const item={x,z,c:Math.cos(r),s:Math.sin(r),w:width/2,d:depth/2,height,rr:radius*radius}
   for(let j=Math.floor(z-d);j<=Math.floor(z+d);j++){
     if(!props.has(j))props.set(j,[])
     props.get(j).push(item)
   }
 }
 for(const [x,z,r,length,d,type] of w.yard)solid([x,z],r,length,d,[2.6,1.12,1.88][type])
 for(const args of furniture)solid(...args)
 for(const p of w.bollards)solid(p,0,0,0,.39,.42)
 for(const p of w.bins)solid(p,0,0,0,.96,.51)
 for(const p of w.benches){
   const r=p[2]
   solid(p,r,1.88,.542,.498)
   solid(at(p,r,0,-.214),r,1.88,.098,.96)
 }
 for(const p of w.bikes){
   for(const u of [-.95,0,.95]){
     solid(at(p,p[2],u,0),p[2],.062,.69,.83)
   }
 }
 function cycle(p,r,y=0){
   solid(p,r,1.81,.095,y+.8)
   solid(at(p,r,-.20),r,.26,.154,y+1.055)
   solid(at(p,r,.27),r,.19,.61,y+1.10)
 }
 for(const [p,r] of bicycles)cycle(p,r)
 w.cars.forEach((p,i)=>{
   const {high,back,front,belt,wind,rear,scale}=cabins[i],r=p[2]
   solid(p,r,p[3],1.86,belt+.015)
   solid(at(p,r,(back+front)*.5*scale),r,(front-back)*scale,1.69,high+.049)
   for(const [a,b] of [[front,wind],[back,rear]]){
     for(let j=0;j<3;j++){
       const x=a+(b-a)*(j+.5)/3
       solid(at(p,r,x*scale),r,Math.abs(b-a)*scale/3,1.66,high-.065+(belt-high+.065)*(j+.5)/3)
     }
   }
 })
 edges(dockMap(outer),(a,b,L,r)=>{
   for(let t=-38;t<=38;t+=4)if(Math.abs(t)>=12){
     const p=at(a,r,L/2+t,-7)
     solid(p,r,.81,.056,1.107)
     if(t%3!==0)cycle(at(p,r,.08,-.25),r+1.57,plazaY)
   }
   for(let x=-48;x<=48;x+=8){
     if(Math.abs(x)>8)solid(at(a,r,L/2+x,2),0,0,0,deckY-1,.64)
     solid(at(a,r,L/2+x,11),0,0,0,deckY-1,.73)
   }
 })
 function floor(x,z,y){
   let h=z>1050?dockFloor(x,z,y):building(x,z)?.078:0
   for(const o of props.get(Math.floor(z))||[]){
     if(o.height<=h)continue
     const a=x-o.x,b=z-o.z
     const dx=Math.max(0,Math.abs(a*o.c+b*o.s)-o.w),dz=Math.max(0,Math.abs(b*o.c-a*o.s)-o.d)
     if(dx*dx+dz*dz<o.rr)h=o.height
   }
   return h
 }
 function valid(x,z,y,bodyHeight=1.85){
   const h=floor(x,z,y)
   if(y!==undefined&&(h>1||y>.5)&&Math.max(h,y)+bodyHeight>valid.ceiling(x,z,y))return false
   if(z>1050)return Number.isFinite(h)&&(y===undefined?h===dockFloor(x,z):h<=y+.0001)
   if(h>(y??.079)+.0001)return false
   let inside=false
   for(const [a,b,c,d] of rows.get(Math.floor(z))||[]){
     if((b>z)!==(d>z)&&x<a+(z-b)*(c-a)/(d-b))inside=!inside
   }
   return inside
 }
 valid.building=building
 valid.ceiling=(x,z,y)=>{
   const here=building(x,z)
   if(!here)return Infinity
   for(const [,,width,X,Z,r] of here.room.doors){
     if(Math.hypot(x-X,z-Z)<width+.23&&Math.abs((z-Z)*Math.cos(r)-(x-X)*Math.sin(r))<.32)return z>1050?2.71:2.55
   }
   return here.room.ceiling-.12
 }
 valid.floor=floor
 return valid
}
