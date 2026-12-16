import * as T from 'three'
import {at,box,metal,opaque,flush} from './geometry.js'
import {surface} from './materials.js'

// The quay uses surveyed open space with fictional freight stored on it.
// Long sides and door ends occupy different parts of a shared livery atlas.
function freight(length,index){
 const W=length>7?3072:1536,H=640
 const c=document.createElement('canvas');c.width=W;c.height=H*2
 const g=c.getContext('2d')
 const [paint,ink,brand]=[
   ['#984636','#f9e4c4','VESTFRAGT'],['#28536c','#f0ece1','Ø HAVN'],
   ['#326961','#eedba3','NORDLINJE'],['#d0cfc2','#283d4f','AARHUS   04']
 ][index]
 let seed=index+419
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function rect(color,x,y,w,h){g.fillStyle=color;g.fillRect(x,y,w,h)}
 function text(s,x,y,size,color=ink){
   g.font='bold '+size+'px Arial';g.fillStyle=color;g.fillText(s,x,y)
 }
 rect(paint,0,0,W,2*H)
 text(brand,100,262,142)
 rect(ink,108,297,321,8)
 text('INTERMODAL   /   DK',108,364,31)
 text('DKØU   '+(157061+index*1843)+'   2',W-325,78,25)
 text(length>7?'42G1':'22G1',W-325,108,24)
 // Tangible folds in the highlights with salt streaks, scuffs and oxidised edges.
 const ribs=Math.round(length/.275)
 for(let i=0;i<ribs;i++){
   const w=(W-60)/ribs,x=30+w*i
   const shine=g.createLinearGradient(x,0,x+w,0)
   for(const [u,col] of [[0,'#0000'],[.12,'#0000'],[.15,'#0007'],[.26,'#0005'],[.31,'#0002'],[.68,'#0002'],[.77,'#fff3'],[.83,'#fff1'],[.86,'#0000'],[1,'#0000']])shine.addColorStop(u,col)
   rect(shine,x,28,w+1,H-56)
 }
 for(let side=0;side<2;side++){
   const x=side*307
   rect('#18221f',x+11,H+14,292,609)
   rect(paint,x+17,H+22,280,594)
   for(let j=0;j<5;j++){
     rect('#0b111538',x+27,H+49+j*112,257,69)
     rect('#ffffff33',x+27,H+115+j*112,257,3)
   }
 }
 text('DKØU',369,H+67,26);text('026  940  5',356,H+102,24)
 text('MAX GROSS',358,H+260,15);text('30 480 KG',358,H+285,16)
 text('TARE',358,H+324,16);text('2 180 KG',358,H+349,16)
 rect('#c6cbc8',90,H+472,111,98)
 for(let k=0;k<8;k++)rect('#242721',99,H+481+10*k,90,3)
 rect('#efbe49',97,H+84,94,58);text('CAUTION',103,H+109,16,'#302313');text('HIGH',112,H+130,14,'#302313')
 for(let j=0;j<W*8;j++){
   const x=W*random(),y=random()*2*H
   rect(random()>.57?'#f5eede14':'#14151515',x,y,1+random()*3,1+random()**7*61)
 }
 for(let j=0;j<W*1.6;j++){
   const y=(j%3===0?0:j%3===1?H:H*2)+(random()-.5)*random()**2*114
   rect(random()<.5?'#512c208c':'#dfad7844',W*random(),y,1+random()*7,2+random()**3*26)
 }
 // Reserve a strip of the atlas for the walkable corrugated top.
 // Side lettering and the door hardware stay on the vertical faces.
 rect(paint,624,H,W-624,H)
 for(let i=0;i<ribs;i++){
   const w=(W-660)/ribs,x=642+i*w
   const stripe=g.createLinearGradient(x,0,x+w,0)
   for(const [u,col] of [[0,'#0001'],[.11,'#0001'],[.2,'#0006'],[.29,'#0001'],[.67,'#fff1'],[.76,'#fff5'],[.85,'#0001'],[1,'#0001']])stripe.addColorStop(u,col)
   rect(stripe,x,H+41,w+1,H-82)
 }
 for(let i=0;i<4500;i++){
   const x=626+random()*(W-632),y=H+random()*H
   rect(random()<.5?'#38180433':'#fff3',x,y,1+random()*4,1+random()**8*37)
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=6
 const m=new T.MeshStandardMaterial({map,metalness:.18,roughness:.7})
 const body=new T.BoxGeometry(1,1,1),uv=body.attributes.uv
 for(let j=0;j<uv.count;j++){
   if(j>=8&&j<12){uv.setXY(j,(628+(W-632)*uv.getX(j))/W,.495*uv.getY(j)+.002);continue}
   const end=j<8
   uv.setXY(j,end?(uv.getX(j)*616+2)/W:uv.getX(j),.495*uv.getY(j)+(end?.002:.503))
 }
 return {m,body,paint:Number('0x'+paint.slice(1))}
}

export function cargo(yard){
 const styles=new Map()
 const wood=surface('weathered_planks',0xbba486,.9,.61)
 for(const [i,[x,z,r,L,D,type]] of yard.entries()){
   const p=(u,v)=>at([x,z],r,u,v)
   const part=(u,y,v,w,h,d,c,m=metal)=>box(p(u,v),y,w,h,d,r,c,m)
   if(type){
     const n=L>2?2:1,h=type===1?1.12:1.88,w=L/n
     if(n===2)part(0,h/2+.065,0,.076,h-.13,D-.026,0xc2a17d,wood)
     for(let j=0;j<n;j++){
       const a=-L/2+(j+.5)*w
       part(a,h/2+.065,0,w-.06,h-.13,D-.055,0xf5ebd6,wood)
       for(const s of [-1,1]){
         part(a,.066,s*.42,w-.01,.13,.16,0xbc986e,opaque)
         for(const y of [.18,h-.065])part(a,y,s*.586,w-.02,.11,.056,0xe6d6c3,wood)
         part(a+s*w*.32,h/2+.065,0,.044,h-.11,D,0x354241)
         part(a,h*.66,s*.603,.3,.17,.011,0xe9e3ce)
       }
     }
     continue
   }
   const index=(i*17+Math.floor(x))&3,key=index+'-'+L
   if(!styles.has(key))styles.set(key,freight(L,index))
   const {m,body,paint}=styles.get(key)
   box([x,z],1.295,L,2.59,D,r,0xffffff,m,body)
   for(const s of [-1,1]){
     for(const side of [-1,1]){
       part(s*(L/2-.055),1.295,side*1.185,.14,2.6,.129,paint)
       for(const y of [.086,2.51])part(s*(L/2-.06),y,side*1.186,.16,.17,.145,0x363b3d)
     }
     for(const y of [.06,2.53])part(0,y,s*1.207,L-.2,.116,.085,paint)
     for(const v of [-.9,-.31,.31,.9]){
       part(s*(L/2+.038),1.296,v,.068,2.38,.05,0xafb4ae)
       part(s*(L/2+.085),.97,v*.89,.052,.054,.33,0x777e7a)
       for(const y of [.26,1.9,2.33])part(s*(L/2+.053),y,v,.098,.064,.123,0x565e5e)
     }
   }
 }
 flush()
}
