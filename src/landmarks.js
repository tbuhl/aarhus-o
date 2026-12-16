import {roofing} from './roofs.js'
import * as T from 'three'
import {Batch,scene,at,box,post,rod,vec,edges,metal,opaque,flush} from './geometry.js'
import {facade,surface} from './materials.js'

function clockFace(p,r,h){
 const frame=0x32353a,glass=new T.MeshStandardMaterial({color:0x9caeb8,metalness:.51,roughness:.19,envMapIntensity:1.55,side:T.DoubleSide})
 const clock=new T.Group();clock.position.set(p[0],h,p[1]);clock.rotation.y=Math.PI-r
 scene.add(clock)
 function part(geometry,material,x,y,z){
   const m=new T.Mesh(geometry,material);m.position.set(x,y,z);clock.add(m);return m
 }
 const dark=new T.MeshStandardMaterial({color:frame,metalness:.36,roughness:.39})
 const black=new T.MeshStandardMaterial({color:0x101212})
 const face=new T.CircleGeometry(4.86,8,Math.PI/8)
 part(face,glass,0,0,0)
 part(new T.RingGeometry(4.86,4.95,8,1,Math.PI/8),dark,0,0,.03)
 for(let j of [-1,1]){
    part(new T.BoxGeometry(8.97,.062,.1),dark,0,j*1.58,.054)
    part(new T.BoxGeometry(.061,8.98,.1),dark,j*1.83,0,.054)
 }
 part(new T.CylinderGeometry(.27,.27,.54,24).rotateX(Math.PI/2),black,0,0,.34)
 const hand=(L,W,z)=>part(new T.BoxGeometry(W,L+.92,.12).translate(0,L*.5-.46,0),black,0,0,z)
 const hour=hand(2.6,.24,.31),minute=hand(3.92,.17,.48)
 let last=-1
 const formatter=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Copenhagen',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
 clock.userData.update=()=>{
    const now=Math.floor(Date.now()/60000)
    if(now===last)return
    last=now
    const [h,m]=formatter.format(new Date()).split(':').map(Number)
    hour.rotation.z=-(h+m/60)*Math.PI/6;minute.rotation.z=-m*Math.PI/30
 }
 clock.userData.update()
 return clock.userData.update
}
function kampanilen(){
 const center=[190.69,112],rot=.6694
 const skin=new Batch(facade('copper')),shop=new Batch(facade('glass'))
 const copper=0x99533f,lip=0x613a31
 const cap=new Batch(roofing())
 // An octagon joins two squares with a 45 degree change of orientation.
 function section(i){
   const t=T.MathUtils.clamp((i-6)/6,0,1)
   const a=11*Math.SQRT2*(1-t)+9.5*t,b=.001*(1-t)+9.499*t
   return [[-b,-a],[b,-a],[a,-b],[a,b],[b,a],[-b,a],[-a,b],[-a,-b]].map(([x,z])=>at(center,rot,x,z))
 }
 const height=i=>i===0?0:4.48+(i-1)*3.18
 const updates=[]
 for(let i=1;i<19;i++){
   const bottom=section(i),top=section(i+1),y=height(i),high=height(i+1)
   for(let j=0;j<8;j++){
     const a=bottom[j],b=bottom[(j+1)%8],d=top[j],c=top[(j+1)%8]
     const len=Math.hypot(a[0]-b[0],a[1]-b[1]),end=Math.hypot(c[0]-d[0],c[1]-d[1])
     if(Math.max(len,end)<.01)continue
     const m=i?skin:shop,k=m.p.length/3,across=Math.max(1,Math.round((len+end)/6.7))
     const ratio=across/Math.max(len,end)
     const lo=(across-len*ratio)/2,hi=(across-end*ratio)/2
     m.vert(a[0],y,a[1],lo,i);m.vert(d[0],high,d[1],hi,i+1)
     m.vert(c[0],high,c[1],across-hi,i+1);m.vert(b[0],y,b[1],across-lo,i)
     m.idx.push(k,k+1,k+2,k,k+2,k+3)
     if(end<.1)continue
     const r=Math.atan2(c[1]-d[1],c[0]-d[0]),mid=at(d,r,end/2)
     box(mid,high-.12,end,.24,.16,r,copper,metal)
     box(mid,high,end,.036,.19,r,lip)
     if(i===18){
       box(mid,high+.11,end,.23,.22,r,lip)
       updates.push(clockFace(at(mid,r,0,-.17),r,height(15)+1.55))
     }
     if(i===0)for(let f=.3;f<end;f+=1.55)box(at(d,r,f,-.068),2.2,.09,4.4,.15,r,lip,metal)
     if(i>0&&len>13&&Math.abs(len-end)<.05){
        const x=i%2?1.95:end-1.95
        const pt=at(d,r,x,-.095)
        box(pt,y+1.54,3.54,2.77,.16,r,0x263336,metal)
        box(at(pt,r,0,-.102),y+.63,3.55,1.02,.054,r,0x5c747b,metal)
        box(at(pt,r,0,-.12),y+1.15,3.56,.048,.077,r,0xb6b8ae,metal)
     }
   }
 }
 cap.top([section(19)],height(19),4)
 box(center,height(19)+1.28,5,2.56,6,rot,copper,metal)
 cap.finish().userData.roof=true;skin.finish();shop.finish()
 return ()=>updates.forEach(f=>f())
}
import {dokk1} from './dokk.js'
export function landmarks(w){
 const update=kampanilen()
 dokk1(w)
 flush()
 return update
}
