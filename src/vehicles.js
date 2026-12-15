import * as T from 'three'
import {at,box,metal,opaque,rand,pick,flush,vec,rod} from './geometry.js'

// Join rounded cross sections with a consistent vertex order along the car.
function shell(sections){
 const p=[],indices=[]
 for(const [x,b,t,w,u] of sections){
   const h=t-b
   for(const [width,y] of [[0,b],[w*.88,b],[w*.986,b+h*.1],[w,b+h*.4],[u*1.03,t-h*.125],[u*.95,t-h*.04],[u*.8,t-h*.008],[0,t],[-u*.8,t-h*.008],[-u*.95,t-h*.04],[-u*1.03,t-h*.125],[-w,b+h*.4],[-w*.986,b+h*.1],[-w*.88,b]])p.push(x,y,width)
 }
 const n=14
 for(let j=1;j<sections.length;j++)for(let i=0;i<n;i++){
   const a=(j-1)*n+i,b=(j-1)*n+(i+1)%n
   indices.push(a,a+n,b,b,a+n,b+n)
 }
 for(let i=1;i<n-1;i++){
   const o=(sections.length-1)*n
   indices.push(0,i,i+1,o,o+i+1,o+i)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(indices);g.computeVertexNormals()
 return g
}
const paint=new T.MeshStandardMaterial({roughness:.27,metalness:.38,side:T.DoubleSide,envMapIntensity:1.55})
const glass=new T.MeshStandardMaterial({roughness:.12,metalness:.56,side:T.DoubleSide,envMapIntensity:1.18,color:0x708796})
const tire=new T.CylinderGeometry(.5,.5,1,24).rotateX(Math.PI/2)
const rubber=0x141619,chrome=0xc6c7c4
const paintColors=[0xd5d4cb,0xdedede,0x93989b,0x353c44,0x202428,0x445861,0x191c20,0x344358,0xe3e1dc,0x742f2a,0x71777a,0x26485c,0x39463d,0x963c32]
const wheelSpoke=Array.from({length:6},(_,i)=>new T.BoxGeometry(.37,.036,.022).rotateZ(i*Math.PI/6))
const bodies=[false,true].map(wagon=>{
 const high=wagon?1.64:1.46,back=wagon?-1.71:-1.17
 const bottom=shell([[-2.2,.35,.87,.725,.68],[-2.14,.24,.944,.843,.79],[-1.95,.19,1.005,.904,.86],[-1.42,.18,1.03,.928,.876],[.84,.18,.952,.928,.882],[1.56,.2,.9,.912,.862],[2.08,.24,.805,.85,.77],[2.2,.33,.72,.69,.66]])
 const cabin=shell([[-2.045,.92,1.004,.773,.752],[back,.944,high-.054,.872,.71],[back+.29,.962,high,.882,.722],[.27,.91,high-.018,.891,.714],[.48,.9,high-.08,.891,.715],[1.213,.882,.963,.826,.812]])
 const roof=shell([[back-.04,high-.11,high-.04,.716,.685],[back+.2,high-.044,high+.025,.737,.712],[.285,high-.066,high+.012,.73,.695],[.51,high-.132,high-.068,.71,.682]])
 return {high,back,bottom,cabin,roof}
})
export function vehicles(w){
 const cabins=[]
 for(const [x,z,r] of w.slots){
   for(const side of [-1,1])box(at([x,z],r,0,side*1.385),.016,4.91,.013,.081,r,0xd4d0be,opaque,undefined,false)
 }
 for(const [i,[x,z,r,L]] of [...w.cars,...w.bankCars].entries()){
   const ground=i<w.cars.length?.016:-.096
   const scale=L/4.4,variant=+(L>4.6||rand()<.28),color=pick(paintColors)
   const {high,back,bottom,cabin,roof}=bodies[variant]
   if(i<w.cars.length)cabins.push({back,high,scale})
   const p=(u,v)=>at([x,z],r,u*scale,v)
   const b=(u,y,v,w,h,d,c,m=opaque,g)=>box(p(u,v),y+ground,w*scale,h,d,r,c,m,g)
   const line=(u,y,v,U,Y,V,d,c)=>{const a=p(u,v),q=p(U,V);rod(vec(a[0],y+ground,a[1]),vec(q[0],Y+ground,q[1]),d,c,metal)}
   b(0,0,0,1,1,1,color,paint,bottom)
   b(0,0,0,1,1,1,0x8d9ea7,glass,cabin)
   b(0,0,0,1,1,1,color,paint,roof)
   b(0,.204,0,3.8,.118,1.65,rubber)
   for(const s of [-1,1]){
     for(const u of [-1.398,1.394]){
       const wheel=(a,size,depth,col,m)=>box(p(u,s*a),.358,size,size,depth,r,col,m,tire)
       wheel(.888,.748,.115,0x0b0c0d,opaque);wheel(.897,.68,.185,rubber,opaque)
       wheel(.989,.465,.023,chrome,metal);wheel(1.002,.412,.012,0x292b2e,metal)
       for(const g of wheelSpoke)box(p(u,1.011*s),.358,1,1,1,r,chrome,metal,g,false)
       wheel(1.02,.105,.024,0x73787b,metal)
     }
     b(0,.28,s*.92,1.99,.09,.04,0x282e34)
     b(-.67,.831,s*.922,.193,.038,.045,chrome,metal)
     b(.09,.817,s*.922,.193,.038,.045,chrome,metal)
     line(.83,.961,s*.887,.79,1.05,s*1.018,.054,rubber)
     b(.78,1.069,1.036*s,.191,.11,.162,color,paint)
     line(.42,high-.065,s*.698,1.17,.944,s*.84,.075,color)
     line(back,high-.053,s*.693,-1.994,1.001,s*.813,.121,color)
     line(-.311,high-.01,s*.713,-.276,.965,s*.904,.121,0x171b1f)
     line(-.32,.951,s*.934,-.32,.327,s*.94,.012,0x282829)
     line(-1.77,1.018,s*.87,1.06,.944,s*.88,.028,chrome)
     b(2.136,.688,.584*s,.104,.123,.414,0xedeeee,metal)
     b(2.18,.69,.58*s,.034,.047,.4,0xfffce6)
     b(-2.154,.773,.607*s,.119,.172,.399,0x921b18,paint)
     b(-2.216,.79,.566*s,.016,.051,.365,0xed4825)
     if(variant)b(-.63,high+.045,.612*s,1.92,.04,.05,0x484c50,metal)
   }
   for(const side of [-1,1]){
     if(side>0)b(2.191,.534,0,.053,.31,.818,rubber)
     b(side*2.23,.529,0,.037,.122,.512,0xe0ded4)
     b(side*2.251,.529,.222,.008,.115,.056,0x28549c)
     b(side*2.25,.528,-.015,.009,.038,.312,0x4a4b4b)
     b(side*2.175,.32,0,.056,.084,1.31,rubber)
   }
 }
 flush()
 return cabins
}
