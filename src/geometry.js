import * as T from 'three'
export const scene = new T.Scene()
export const vec=(x,y,z)=>new T.Vector3(x,y,z)
let seed=682
export function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
export const pick=arr=>arr[Math.floor(rand()*arr.length)]
export const tau=Math.PI*2
export const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export const angle=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0])
export const at=(a,r,x,z=0)=>[a[0]+x*Math.cos(r)-z*Math.sin(r),a[1]+x*Math.sin(r)+z*Math.cos(r)]
export function edges(r,fn,closed=true){
 for(let i=0;i<r.length-(closed?0:1);i++){
   const a=r[i],b=r[(i+1)%r.length],len=dist(a,b)
   if(len>.005)fn(a,b,len,angle(a,b),i)
 }
}
export class Batch {
 constructor(mat,cast=true){this.mat=mat;this.cast=cast;this.p=[];this.uv=[];this.idx=[]}
 vert(x,y,z,u,v){this.p.push(x,y,z);this.uv.push(u,v)}
 wall(a,b,low,h1,h2=h1,across=dist(a,b),floor=1){
   const i=this.p.length/3
   this.vert(a[0],low,a[1],0,low/floor); this.vert(a[0],h1,a[1],0,h1/floor)
   this.vert(b[0],h2,b[1],across,h2/floor);this.vert(b[0],low,b[1],across,low/floor)
   this.idx.push(i,i+1,i+2,i,i+2,i+3)
 }
 top(poly,y,scale=1){
   const pts=poly.map(r=>r.map(([x,z])=>new T.Vector2(x,z)))
   const faces=T.ShapeUtils.triangulateShape(pts[0],pts.slice(1)),i=this.p.length/3
   for(const ring of pts) for(const {x,y:z} of ring)this.vert(x,typeof y==='function'?y(x,z):y,z,x/scale,-z/scale)
   for(const [a,b,c] of faces)this.idx.push(i+a,i+c,i+b)
 }
 finish(){
   if(!this.p.length)return
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
   geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
   geo.setIndex(this.idx);geo.computeVertexNormals()
   const mesh=new T.Mesh(geo,this.mat)
   mesh.castShadow=this.cast;mesh.receiveShadow=true;scene.add(mesh)
   return mesh
 }
}
const cube=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(.5,.5,1,9)
export const opaque=new T.MeshStandardMaterial({roughness:.72})
export const metal=new T.MeshStandardMaterial({roughness:.38,metalness:.43})
export const panel=new T.MeshStandardMaterial({roughness:.18,metalness:.37,transparent:true,opacity:.61,depthWrite:false,forceSinglePass:true})
const temp=new T.Object3D(),white=new T.Color(),groups=new Map()
export function instance(g,m,c,cast=true){
 temp.updateMatrix()
 const k=g.id+'-'+m.id+'-'+Math.floor(temp.position.x/230)+'-'+Math.floor(temp.position.z/230)+'-'+cast
 if(!groups.has(k))groups.set(k,{g,m,cast,matrices:[],colors:[]})
 const group=groups.get(k)
 group.matrices.push(...temp.matrix.elements);group.colors.push(...white.set(c).toArray())
}
export function box(p,y,w,h,d,r,c,m=opaque,geo=cube,cast=true){
 temp.position.set(p[0],y,p[1]);temp.rotation.set(0,-r,0)
 temp.scale.set(w,h,d);instance(geo,m,c,cast)
}
export function post(p,lo,hi,r,c,m=metal){box(p,(lo+hi)/2,r*2,hi-lo,r*2,0,c,m,cylinder)}
const up=vec(0,1,0)
export function rod(a,b,d,c,m=metal){
 temp.position.copy(a).lerp(b,.5)
 temp.scale.set(d,a.distanceTo(b),d)
 temp.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize())
 instance(cylinder,m,c)
}
export function flush(){
 for(const {g,m,matrices,colors,cast} of groups.values()){
   const mesh=new T.InstancedMesh(g,m,colors.length/3)
   mesh.instanceMatrix.array.set(matrices)
   mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(colors),3)
   mesh.castShadow=cast;mesh.receiveShadow=true;scene.add(mesh)
 }
 groups.clear()
}

