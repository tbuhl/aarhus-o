import * as T from 'three'
import {scene,box,post,metal,at,flush} from './geometry.js'
import {surface} from './materials.js'

// World-space sheet joints stay aligned across all the triangles of a tier.
// Filter the narrow seams out in the distance to avoid shimmering in flight.
export function roofing(pale=false){
 const mat=surface(pale?'concrete_wall_004':'asphalt_02',pale?0xffffff:0xc2c5c6,pale?.52:.83,pale?.16:.53)
 mat.side=T.DoubleSide
 mat.customProgramCacheKey=()=>pale?'zinc':'felt'
 mat.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     vec2 sheets = mat2(.788,.616,-.616,.788)*vMapUv * vec2(3.55,.61);
     sheets.y+=floor(sheets.x)*.387;
     vec2 span=abs(fract(sheets+.5)-.5)*vec2(1.,5.8);
     float blur=max(.002,length(fwidth(vMapUv))*4.);
     float seam=min(span.x,span.y);
     float panelTint=fract(sin(dot(mod(floor(sheets),127.),vec2(43.2,17.73)))*427.61);
     diffuseColor.rgb*=.91+ .14*panelTint;
     diffuseColor.rgb*=1.-.39*(1.-smoothstep(.0,.014+blur,seam))*.016/(.016+blur);
     diffuseColor.rgb+=.036*(1.-smoothstep(.0,.008+blur,abs(seam-.017)))*.009/(.009+blur);
     ${pale?'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.87),.68);':''}`)
 }
 return mat
}

// Use the same indexed triangles as the visible roof. Courtyards remain open,
// and the upper envelope handles terraces and folded faces without proxy boxes.
export function rooftops(){
 const cells=new Map(),cell=x=>Math.floor(x/8),key=(i,j)=>i+4096*j
 const query=(x,z)=>cells.get(key(cell(x),cell(z)))
 for(const m of scene.children){
   if(!m.userData.roof)continue
   const a=m.geometry.attributes.position.array,indices=m.geometry.index.array
   for(let n=0;n<indices.length;n+=3){
     const i=indices[n]*3,j=indices[n+1]*3,k=indices[n+2]*3
     const x=a[i],y=a[i+1],z=a[i+2],u=a[j]-x,v=a[j+2]-z,r=a[k]-x,s=a[k+2]-z
     const det=u*s-r*v
     if(Math.abs(det)<1e-6)continue
     const tri={x,y,z,ux:s/det,uz:-r/det,vx:-v/det,vz:u/det,dy:a[j+1]-y,dv:a[k+1]-y}
     for(let X=cell(x+Math.min(0,u,r));X<=cell(x+Math.max(0,u,r));X++)
       for(let Z=cell(z+Math.min(0,v,s));Z<=cell(z+Math.max(0,v,s));Z++){
         const id=key(X,Z)
         if(!cells.has(id))cells.set(id,{X,Z,faces:[],props:[]})
         cells.get(id).faces.push(tri)
       }
   }
 }
 function height(x,z){
   const grid=query(x,z)
   if(!grid)return -Infinity
   let y=-Infinity
   for(const t of grid.faces){
     const dx=x-t.x,dz=z-t.z,u=dx*t.ux+dz*t.uz,v=dx*t.vx+dz*t.vz
     if(u>=-1e-7&&v>=-1e-7&&u+v<=1.0000001)y=Math.max(y,t.y+t.dy*u+t.dv*v)
   }
   for(const p of grid.props){
     const dx=x-p.x,dz=z-p.z
     if(Math.abs(dx*p.c+dz*p.s)<p.w&&Math.abs(dz*p.c-dx*p.s)<p.d)y=Math.max(y,p.top)
   }
   return y
 }
 // A player can lean over the lip while part of a foot still has support.
 // Only extend the current level across drops, never up a wall or onto a post.
 const sole=Array.from({length:12},(_,i)=>[.24*Math.cos(i*Math.PI/6),.24*Math.sin(i*Math.PI/6)])
 function support(x,z,level){
   const y=height(x,z)
   if(y<level-1.6){
     for(const [a,b] of sole){
       const h=height(x+a,z+b)
       if(Math.abs(h-level)<.32)return h
     }
   }
   return y
 }
 function pad(x,z){
   const y=height(x,z)
   if(y<1)return null
   for(const [a,b] of [[.65,0],[-.65,0],[0,.65],[0,-.65]]){
     if(Math.abs(height(x+a,z+b)-y)>1.35)return null
   }
   return {x,z,y}
 }
 let seed=437
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(const {X,Z} of cells.values()){
   if(random()>.24)continue
   const x=X*8+4,z=Z*8+4,y=height(x,z)
   if(y<5||![[-2,-2],[-2,2],[2,-2],[2,2],[0,2],[0,-2],[2,0],[-2,0]].every(([i,j])=>height(x+i,z+j)===y))continue
   const r=-.663+(random()<.5?0:Math.PI/2),p=[x,z],skylight=random()<.46
   const h=skylight?.37:1.04,c=0xa7afb0
   const slab=(u,v,Y,w,H,d,color)=>box(at(p,r,u,v),y+Y,w,H,d,r,color,metal)
   slab(0,0,.065,2.52,.13,1.58,0x353c40)
   slab(0,0,h/2,2.33,h-.04,1.4,c)
   if(skylight){
     slab(0,0,h-.028,2.26,.05,1.32,0x395967)
     for(const u of [-.57,0,.57])slab(u,0,h,.038,.037,1.38,0xd3dadb)
   }else{
     for(const u of [-.56,.56]){
       const q=at(p,r,u)
       post(q,y+h-.025,y+h,.48,0x30353a)
       post(q,y+h,y+h+.035,.12,c)
       for(let i=-4;i<=4;i++)slab(u,i*.097,h+.008,Math.sqrt(.93-4*(i*.097)**2),.016,.016,0x808a90)
     }
     for(const sign of [-1,1]){
       slab(0,sign*.705,.55,2.16,.63,.03,0x30393e)
       for(let i=0;i<8;i++)slab(0,sign*.74,.28+i*.08,2.18,.027,.063,0x80898a)
     }
   }
   query(x,z).props.push({x,z,top:y+h,c:Math.cos(r),s:Math.sin(r),w:1.34,d:.89})
 }
 flush()
 function post(x,z,top){
   const item={x,z,top,c:1,s:0,w:.42,d:.42}
   for(let i=cell(x-.42);i<=cell(x+.42);i++)for(let j=cell(z-.42);j<=cell(z+.42);j++){
     cells.get(key(i,j))?.props.push(item)
   }
 }
 return {height,pad,post,support}
}
