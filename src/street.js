import * as T from 'three'
import {scene,metal,opaque,post,box,vec,rod,at,edges,dist,rand,pick,flush} from './geometry.js'

const rubber=0x202327,steel=0x858d90
const wheel=new T.TorusGeometry(.34,.023,6,24),rim=new T.TorusGeometry(.32,.012,4,24)
const ring=new T.TorusGeometry(.31,.079,10,32)
const stripe=new T.TorusGeometry(.31,.081,10,4,.28)
const tape=[0,1,2,3].map(i=>stripe.clone().rotateZ(Math.PI/2*i+.63))
export function bike(p,r,ground=0){
 const tint=pick([0x26373e,0x293133,0x783c36,0x9f9e89,0x2b4947,0x454947])
 const q=(x,y,d=0)=>{const a=at(p,r,x,d);return vec(a[0],y+ground,a[1])}
 const tube=(a,b,D=.035,c=tint)=>rod(q(...a),q(...b),D,c)
 for(let x of [-.54,.54]){
   const pt=at(p,r,x)
   box(pt,.39+ground,1,1,1,r,rubber,opaque,wheel)
   box(pt,.39+ground,1,1,1,r,steel,metal,rim, false)
   for(let j=0;j<6;j++){
     let a=Math.cos(j*.524)*.32,b=Math.sin(j*.524)*.32
     tube([x-a,.39-b],[x+a,.39+b],.0045,steel)
   }
 }
 tube([-.54,.39],[-.07,.34]);tube([-.54,.39],[-.18,.86]);tube([-.07,.34],[-.2,1.02])
 tube([-.07,.34],[.32,.81],.053);tube([-.18,.85],[.32,.87])
 tube([.54,.39],[.29,1.09]);tube([.28,1.08,-.29],[.28,1.08,.29],.026,steel)
 for(const i of [-1,1])tube([.3,1.08,i*.29],[.14,1.08,i*.29],.034,rubber)
 box(at(p,r,-.2),1.02+ground,.261,.069,.154,r,rubber)
 box(at(p,r,-.66),.79+ground,.44,.038,.16,r,tint)
 box(at(p,r,-.88),.79+ground,.036,.05,.083,r,0xeb351a)
}
function plaque(text,pt,y,r,w,h,background,foreground,font='Title'){
 const c=document.createElement('canvas');c.width=512;c.height=Math.floor(512*h/w)
 const g=c.getContext('2d')
 g.fillStyle=background;g.fillRect(0,0,c.width,c.height)
 g.textBaseline='middle';g.textAlign='center';g.fillStyle=foreground
 g.font=Math.round(c.height*.67)+'px '+font
 g.fillText(text,256,c.height*.48,469)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 const plane=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,roughness:.7,emissiveMap:map,emissive:0x474747}))
 plane.rotation.y=-r+Math.PI;plane.position.set(pt[0],y,pt[1]);scene.add(plane)
}
export function street(w){
 const bicycles=[]
 for(const [x,z,r] of w.rings){
   const a=[x,z]
   post(a,0,1.59,.065,steel)
   post(a,0,.135,.14,rubber)
   box(a,1.19,.43,.74,.1,r,0xb63c1c)
   for(let i of [-1,1]){
     const p=at(a,r,0,i*.135)
     box(p,1.17,1,1,1,r,0xf14a10,opaque,ring)
     for(const g of tape)box(p,1.17,1,1,1,r,0xfff3db,opaque,g)
   }
 }
 for(const [x,z,r] of w.bikes){
   for(let i=-1;i<2;i++){
     const a=at([x,z],r,i*.95)
     for(let q of [-1,1])post(at(a,r,0,q*.3),0,.81,.022,steel)
     box(a,.8,.046,.048,.6,r,steel,metal)
     if(rand()>.16){
       const p=at(a,r,.18),angle=r+1.57+(rand()-.5)*.24
       bike(p,angle);bicycles.push([p,angle])
     }
   }
 }
 const sides=[]
 for(const [style,name,f,tiers] of w.blocks){
   for(const poly of tiers[0][2])edges(poly[0],(a,b,L,r)=>{
     if(L<5)return
     sides.push({a,b,L,r})
   })
 }
 for(const [x,z,name] of w.cafes){
   let best=19,chosen
   for(const side of sides){
     const {a,b,L,r}=side
     if(side.taken)continue
     const u=T.MathUtils.clamp(((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/L,2.35,L-2.35)
     let distance=dist([x,z],at(a,r,u))
     if(distance<best){best=distance;chosen={u,side}}
   }
   if(!chosen)continue
   const {u,side}=chosen,{a,r}=side
   side.taken=true
   const tint=pick(['#203a3c','#392d24','#152c34','#572f26'])
   box(at(a,r,u,-.72),2.88,4.55,.14,1.44,r,tint)
   box(at(a,r,u,-1.394),2.79,4.56,.55,.13,r,tint)
   plaque(name.toUpperCase(),at(a,r,u,-1.465),2.79,r,4.42,.493,tint,'#ffefd2','Barlow')
 }
 const used=[]
 for(const [name,path] of w.streets){
   const [x,z]=path[0]
   let nearest=null,D=13
   for(const a of w.lamps){
      const d=dist([x,z],a)
      if(d<D&&!used.includes(a)){D=d;nearest=a}
   }
   if(!nearest)continue
   used.push(nearest)
   const r=nearest[2],p=at(nearest,r,0,-.16)
   box(p,2.54,1.89,.32,.073,r,0xd1d4ce)
   plaque(name,at(p,r,0,-.042),2.54,r,1.84,.28,'#1d3347','#f1f5ed','Barlow')
 }
 flush()
 return bicycles
}
