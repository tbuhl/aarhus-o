import * as T from 'three'
import {scene,vec,rand,pick,tau} from './geometry.js'
import {surface} from './materials.js'

function buffer(){
 const pos=[],uv=[],color=[],idx=[]
 function vertex(p,u,v,c){pos.push(p.x,p.y,p.z);uv.push(u,v);color.push(c.r,c.g,c.b);return pos.length/3-1}
 function build(){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   g.setAttribute('color',new T.Float32BufferAttribute(color,3))
   g.setIndex(idx);g.computeVertexNormals()
   return g
 }
 return {vertex,idx,build}
}
const up=vec(0,1,0),east=vec(1,0,0)
function unit(a,y){return vec(Math.cos(a),y,Math.sin(a)).normalize()}
function tube(g,a,b,r1,r2,sides,tone){
 const d=b.clone().sub(a),x=d.clone().cross(Math.abs(d.y/d.length())>.93?east:up).normalize(),z=d.clone().cross(x).normalize()
 const color=new T.Color(tone,tone,tone)
 for(let i=0;i<=sides;i++){
   const k=i/sides*tau,o=x.clone().multiplyScalar(Math.cos(k)).addScaledVector(z,Math.sin(k))
   const u=i/sides*Math.max(.06,r1*6)
   const j=g.vertex(a.clone().addScaledVector(o,r1),u,a.y*1.1,color)
   g.vertex(b.clone().addScaledVector(o,r2),u,a.y*1.1+d.length(),color)
   if(i)g.idx.push(j-2,j,j+1,j-2,j+1,j-1)
 }
}
function template(type){
 const wood=buffer(),simpler=buffer(),distant=buffer(),sprays=[]
 const thick=.095+rand()*.044,spread=[2.5,2.1,1.67,2.35,1.96][type]
 const limb=(a,b,r,s,n=5)=>{
   tube(wood,a,b,r,s,n,.66+Math.min(.44,a.y*.17))
   if(r>.062)tube(distant,a,b,r,s,4,.86)
   if(r>.019)tube(simpler,a,b,r,s,Math.min(n,6),.84)
 }
 let a=vec(0,0,0)
 const trunk=[a]
 for(let j=0;j<11;j++){
   const b=vec(a.x+(rand()-.5)*.136,.23+j*.613,a.z+(rand()-.5)*.15)
   limb(a,b,thick*(j===0?1.67:1.04-j*.078),thick*(1-j*.078),10)
   trunk.push(b);a=b
 }
 for(let j=0;j<19;j++){
   const k=3+Math.floor(j*.38),ang=tau*(j*.38196+rand()*.081)
   const start=trunk[k].clone().lerp(trunk[k+1],rand()*.92)
   const len=spread*(.59+rand()*.39)*Math.sqrt(1-((start.y-3.75)/3.3)**2)
   let base=start
   for(let level=0;level<4;level++){
     const l=(level+1)/4
     const tip=start.clone().addScaledVector(unit(ang+rand()*.18,0),len*l)
     tip.y+=Math.min(7.05-start.y,(.54+rand()*.29)*l+Math.sin(l*1.56)*.68)
     limb(base,tip,.05-level*.011,.037-level*.011,6)
     for(const side of [-1,1]){
       const shoot=tip.clone().addScaledVector(unit(ang+side*(.6+rand()*.82),rand()*1.23-.1),.36+rand()*.41)
       limb(tip,shoot,.015,.004,4)
       sprays.push({start:tip,end:shoot,r:.34+rand()*.32,tint:rand()})
       for(let j=0;j<3;j++){
          const b=tip.clone().lerp(shoot,.32+j*.29)
          const t=b.clone().addScaledVector(unit(ang+side*rand()*2,rand()*1.5-.31),.31)
          limb(b,t,.006,.0018,3)
       }
     }
     base=tip
   }
 }
 const green=pick([.94,1,1.02])
 function leaves(lod){
   const g=buffer()
   for(const {start,end,r,tint} of sprays){
     const shade=.52+.28*(end.y-2)/4+.24*Math.min(1,Math.hypot(end.x,end.z)/2.5)
     const count=[92,27,6][lod]
     for(let i=0;i<count;i++){
       const p=start.clone().lerp(end,.45+rand()*.69)
       const o=unit(rand()*tau,rand()*3-1.5).multiplyScalar(Math.cbrt(rand())*r)
       p.add(o)
       const length=(.078+rand()*.084)*[1,1.68,3.32][lod]
       const dir=unit(rand()*tau,rand()*2-1.23),cross=dir.clone().cross(up).normalize().applyAxisAngle(dir,rand()*2.2-1.1)
       const h=shade*(.53+rand()*.66)*(.77+tint*.38)*(.94+o.y*.42)
       const c=new T.Color((.092+tint*.082)*h,(.177+tint*.091)*green*h,(.029+rand()*.019)*h)
       const tail=p.clone().addScaledVector(dir,-.48*length)
       const head=p.clone().addScaledVector(dir,.61*length)
       const ii=g.vertex(tail,0,.5,c)
       if(lod===0){
         g.vertex(p.clone().addScaledVector(cross,.36*length),.5,1,c)
         g.vertex(head,1,.5,c)
         g.vertex(p.clone().addScaledVector(cross,-.36*length),.5,0,c)
         const fold=p.clone();fold.y+=length*.113
         g.vertex(fold,.5,.5,c.clone().multiplyScalar(1.14))
         g.idx.push(ii,ii+1,ii+4,ii+1,ii+2,ii+4,ii+2,ii+3,ii+4,ii+3,ii,ii+4)
       }else if(lod===1){
         g.vertex(p.clone().addScaledVector(cross,length*.34),.5,1,c)
         g.vertex(head,1,.5,c)
         g.vertex(p.clone().addScaledVector(cross,-length*.34),.5,0,c)
         g.idx.push(ii,ii+1,ii+2,ii,ii+2,ii+3)
       }else{
         g.vertex(head.clone().addScaledVector(cross,length*.41),1,1,c)
         g.vertex(head.clone().addScaledVector(cross,-length*.41),1,0,c)
         g.idx.push(ii,ii+1,ii+2)
       }
     }
   }
   return g.build()
 }
 return {wood:wood.build(),lighter:simpler.build(),trunk:distant.build(),leaves:[leaves(0),leaves(1),leaves(2)]}
}
export function streetTrees(w){
 const bark=surface('trident_maple_bark',0xaba39a,.91,1.1)
 bark.vertexColors=true;bark.side=T.DoubleSide
 const leaf=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x151d08})
 const locations=[...w.trees,...w.bankTrees]
 const trees=[],meshes=[],last=vec(10000,0,0)
 for(let i=0;i<5;i++){
   const tpl=template(i),levels=[]
   for(let j=0;j<3;j++){
     const pair=[new T.InstancedMesh([tpl.wood,tpl.lighter,tpl.trunk][j],bark,locations.length),new T.InstancedMesh(tpl.leaves[j],leaf,locations.length)]
     for(const m of pair){m.castShadow=j<2;m.receiveShadow=true;m.count=0;m.frustumCulled=false;scene.add(m);meshes.push(m)}
     levels.push(pair)
   }
   for(let j=i;j<locations.length;j+=5){
     const [x,z]=locations[j],bank=j>=w.trees.length
     const s=bank?1.09+rand()*.91:.73+rand()*.42,k=bank?1.34:.85+rand()*.23
     const matrix=new T.Matrix4().makeRotationY(rand()*tau).scale(vec(s*k,s,s*k)).setPosition(x,bank?-.11:0,z)
     trees.push({x,z,levels,matrix})
   }
 }
 return pos=>{
   if(last.distanceToSquared(pos)<9)return
   last.copy(pos)
   for(const m of meshes)m.count=0
   for(const {x,z,levels,matrix} of trees){
     const d=(pos.x-x)**2+(pos.z-z)**2
     if(d>1450**2)continue
     for(const m of levels[d<26**2?0:d<95**2?1:2])m.setMatrixAt(m.count++,matrix)
   }
   for(const m of meshes)m.instanceMatrix.needsUpdate=true
 }
}
