import * as T from 'three'
import {at,box,dist,edges,flush,metal,opaque,post,rod,vec} from './geometry.js'
import {surface} from './materials.js'

// Keep the street layout stable from round to round and independent of loot.
export function streetLife(w,valid,places){
 let seed=3007
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const pick=a=>a[Math.floor(rand()*a.length)]
 const solids=[],avoid=w.rooms.flatMap(o=>o.doors.map(a=>a.slice(3,5)))
 const wheel=new T.TorusGeometry(.098,.026,7,18)
 const cone=new T.CylinderGeometry(.036,.16,.58,12)
 const stripe=new T.CylinderGeometry(.063,.089,.12,12)
 const wood=surface('weathered_planks',0xffffff,.85,.39)
 // Tapered grass blades and clusters of tiny blooms on upright stems.
 const plants=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.89,vertexColors:true})
 function tuft(flowers){
   const verts=[],colors=[]
   const tri=(a,b,c,shade)=>{
     verts.push(...a,...b,...c)
     colors.push(shade*.44,shade*.44,shade*.44,shade*.72,shade*.72,shade*.72,shade,shade,shade)
   }
   for(let i=0;i<(flowers?7:90);i++){
     const a=rand()*6.283,X=Math.cos(a),Z=Math.sin(a),s=rand()*.16
     const x=s*X,z=s*Z,h=(flowers?.37:.16)+rand()*.23
     if(flowers){
       tri([x-.003,0,z],[x+.003,0,z],[x,h,z],.35)
       for(let j=0;j<12;j++){
         const u=Math.cos(j*2.4)*.021,v=Math.sin(j*2.4)*.021,y=h-.09+j*.008
         tri([x,y-.018,z],[x+u-v*.53,y,z+v+u*.53],[x+u+v*.53,y+.014,z+v-u*.53],1+rand())
       }
     }else{
       const l=[x+Z*.013,0,z-X*.013],r=[x-Z*.013,0,z+X*.013]
       const m=[x+X*.064,h*.71,z+Z*.064],b=[m[0]-Z*.014,m[1],m[2]+X*.014]
       tri(l,r,m,.71);tri(r,b,m,1);tri(m,b,[x+X*.15,h,z+Z*.15],1.3)
     }
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   g.computeVertexNormals()
   return g
 }
 const rubber=0x202527,steel=0x889296
 const leaf=tuft(false),bloom=tuft(true)
 function road([x,z]){
   for(const poly of w.roads){
     let inside=false
     for(const ring of poly)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
       const a=ring[i],b=ring[j]
       if((a[1]>z)!==(b[1]>z)&&x<a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]))inside=!inside
     }
     if(inside)return true
   }
   return false
 }
 function place(p,r,type){
   if(road(p)||places.some(([,x,z])=>dist(p,[x,z])<7)||avoid.some(q=>dist(q,p)<4)||
      w.trees.some(q=>dist(p,q)<1.9)||w.lamps.some(q=>dist(p,q)<1.35)||
      w.benches.some(q=>dist(p,q)<2.7)||solids.some(([q])=>dist(p,q)<9))return
   for(const u of [-1,0,1])for(const v of [-.61,0,.61]){
     const q=at(p,r,u,v)
     if(!valid(...q)||valid.building(...q))return
   }
   const q=(u,v=0)=>at(p,r,u,v)
   const tile=(u,v,y,W,H,D,c,m=metal)=>box(q(u,v),y,W,H,D,r,c,m)
   const pos=(u,y,v)=>{const [x,z]=q(u,v);return vec(x,y,z)}
   if(type===0){
     const paint=pick([0x559787,0xb7c94d,0xc86d42,0x354549])
     for(const i of [-1,1]){
       box(q(i*.44),.163,1,1,1,r,rubber,opaque,wheel)
       tile(i*.44,0,.164,.101,.1,.085,steel)
       tile(i*.42,0,.303,.21,.03,.095,rubber)
       tile(.327,i*.212,1.22,.043,.041,.14,rubber,opaque)
     }
     tile(-.05,0,.154,.73,.079,.157,paint)
     tile(-.05,0,.199,.71,.023,.155,rubber)
     rod(pos(.44,.16,0),pos(.327,1.22,0),.052,paint)
     rod(pos(.327,1.22,-.22),pos(.327,1.22,.22),.031,steel)
     tile(.36,0,1.15,.057,.085,.073,rubber)
     tile(.39,0,1.15,.013,.043,.059,0xe6e1d4)
     tile(-.515,0,.282,.039,.037,.062,0xaf3227)
     rod(pos(-.16,.145,0),pos(-.21,.028,.14),.018,rubber)
     solids.push([p,r,1.07,.15,.315],[q(.37),r,.14,.12,1.23],[q(.33),r,.07,.53,1.23])
   }else if(type===1){
     const paint=pick([0x54605c,0x727870,0x566268,0x939789])
     tile(0,0,.135,.94,.27,.46,0x3c4142)
     tile(0,0,.711,.92,1.03,.453,paint)
     tile(0,0,1.239,.958,.035,.49,steel)
     for(const s of [-1,1]){
       tile(0,s*.228,.703,.009,.972,.012,rubber)
       for(let j=0;j<5;j++)tile(0,s*.232,1.03+.032*j,.77,.014,.017,0x394040)
       tile(.055,s*.241,.79,.026,.13,.025,rubber)
       tile(-.295,s*.234,.904,.119,.078,.013,0xe5b436)
       tile(-.295,s*.243,.904,.067,.017,.007,rubber)
     }
     solids.push([p,r,.94,.46,1.26])
   }else if(type===2){
     tile(0,0,.32,1.62,.57,.772,0x403930)
     for(let j=0;j<5;j++)tile(0,0,.15+j*.11,1.65,.098,.8,0xc29d7c,wood)
     tile(0,0,.62,1.68,.046,.83,0x51534f)
     tile(0,0,.64,1.54,.02,.7,0x37291d)
     const flower=pick([0xb4a1bf,0xe4ddbb,0xb77654])
     for(let j=0;j<14;j++){
       const u=(j%7-3)*.214,v=(j<7?-.14:.14)+rand()*.06
       box(q(u,v),.648,1,.65+rand()*.62,1,rand()*6,pick([0x687531,0x939c54,0x43582c]),plants,leaf,false)
       if(rand()>.36)box(q(u,v),.648,1,.76+rand()*.41,1,rand()*6,flower,plants,bloom,false)
     }
     solids.push([p,r,1.65,.81,.65])
   }else if(type===3){
     for(const u of [-.68,0,.68]){
       const a=q(u,rand()*.16)
       box(a,.068,.37,.056,.37,r+rand(),rubber)
       box(a,.38,1,1,1,r,0xe5581e,opaque,cone)
       box(a,.49,1,1,1,r,0xeee7db,opaque,stripe)
       solids.push([a,r,.23,.23,.67])
     }
   }else{
     // Paired sorting bins with colour-coded lids and small foot pedals.
     for(const s of [-1,1]){
       const u=s*.334
       tile(u,0,.555,.585,.97,.56,0x344339)
       tile(u,0,1.058,.624,.066,.595,s>0?0x527787:0x705540)
       tile(u,-.287,.80,.252,.18,.011,0xd7d9ca)
       tile(u,-.296,.806,.167,.046,.01,0x415948)
       tile(u,-.305,.16,.185,.045,.081,rubber)
       for(const j of [-1,1])tile(u+j*.251,.21,.135,.082,.211,.162,rubber)
     }
     solids.push([p,r,1.29,.62,1.092])
   }
 }
 // Offset from the actual curb towards the pavement, away from moving lanes.
 for(const poly of w.roads)for(const ring of poly){
   let area=0
   edges(ring,([x,z],[a,b])=>area+=x*b-z*a)
   const side=(area>0?-1:1)*(ring===poly[0]?1:-1)
   edges(ring,(a,b,L,r)=>{
     for(let d=3+rand()*16;d<L-2;d+=17+rand()*19){
       const type=pick([0,0,1,2,2,3,4])
       place(at(a,r,d,side*(type===3?.28:1.55+rand()*.86)),r+(side>0?0:Math.PI),type)
     }
   })
 }
 for(const [x,z,r] of w.lamps){
   if(rand()<.52)place(at([x,z],r,2.4,.74),r,pick([0,1,2,4]))
 }
 // Low timber planters around the courtyard trees.
 for(const [x,z,r] of w.gardens){
   const q=(u,v)=>at([x,z],r,u,v)
   box([x,z],.23,3.54,.46,1.94,r,0x43403a)
   for(const s of [-1,1]){
     for(let i=0;i<4;i++){
       box(q(0,s*.97),.09+i*.11,3.62,.103,.08,r,0xbf9a70,wood)
       box(q(s*1.78,0),.09+i*.11,.08,.103,1.91,r,0xb28964,wood)
     }
     box(q(0,s*.965),.5,3.68,.052,.153,r,0xb59062,wood)
   }
   for(let j=0;j<52;j++){
     const a=q(rand()*3.26-1.63,rand()*1.66-.83)
     box(a,.46,1,.6+rand(),1,r,0x73934d,plants,leaf)
     if(j%3===0)box(a,.46,1,1,1,r,pick([0xeab85a,0xe29d9a,0x9384b3]),plants,bloom)
   }
   solids.push([[x,z],r,3.64,2,.52],[[x,z],r,.26,.26,4])
 }
 flush()
 return solids
}
