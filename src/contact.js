import * as T from 'three'
import {scene,vec} from './geometry.js'

// Index the static scene once. Large merged surfaces are indexed by face,
// repeated props by transformed bounding box. Keep dynamic foliage out.
export function contact(water,trees){
 const cells=new Map(),cell=x=>Math.floor(x/12),key=(i,j)=>i+j*4096
 const a=vec(),b=vec(),c=vec(),box=new T.Box3()
 function put(o){
   if(box.min.x>650||box.max.x< -760||box.min.z>1450||box.max.z< -600)return
   o.bounds=box.clone()
   for(let i=cell(box.min.x);i<=cell(box.max.x);i++)
     for(let j=cell(box.min.z);j<=cell(box.max.z);j++){
       const k=key(i,j)
       if(!cells.has(k))cells.set(k,[])
       cells.get(k).push(o)
     }
 }
 function corners({g,i}){
   const p=g.attributes.position,q=g.index?.array
   a.fromBufferAttribute(p,q?q[i]:i)
   b.fromBufferAttribute(p,q?q[i+1]:i+1)
   c.fromBufferAttribute(p,q?q[i+2]:i+2)
 }
 scene.updateMatrixWorld(true)
 const identity=new T.Matrix4(),matrix=new T.Matrix4()
 scene.traverse(m=>{
   if(!m.isMesh||m===water||!m.visible||(m.material.transparent&&!m.userData.solidGlass)||m.isInstancedMesh&&!m.count)return
   const g=m.geometry,metal=m.material.metalness>=.18
   if(m.isInstancedMesh||!m.matrixWorld.equals(identity)){
     if(!g.boundingBox)g.computeBoundingBox()
     for(let j=0;j<(m.isInstancedMesh?m.count:1);j++){
       if(m.isInstancedMesh){m.getMatrixAt(j,matrix);matrix.premultiply(m.matrixWorld)}
       else matrix.copy(m.matrixWorld)
       box.copy(g.boundingBox).applyMatrix4(matrix)
       if(box.getSize(a).lengthSq()>.0004)put({g,metal,matrix:matrix.clone(),instance:j})
     }
   }else{
     const n=g.index?.count??g.attributes.position.count
     for(let i=0;i<n;i+=3){
       const face={g,i,metal};corners(face)
       box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c)
       put(face)
     }
   }
 })
 const trunk=new T.CylinderGeometry(.075,.123,3.8,8)
 for(const [x,z] of trees){
   matrix.makeTranslation(x,1.9,z)
   box.setFromCenterAndSize(vec(x,1.9,z),vec(.25,3.8,.25))
   put({g:trunk,matrix:matrix.clone()})
 }
 const caster=new T.Raycaster(),ray=caster.ray,hit=vec(),normal=vec(),point=vec()
 const proxy=new T.Mesh(undefined,new T.MeshBasicMaterial({side:T.DoubleSide})),results=[]
 let visit=0
 return function trace(start,end){
   visit++
   ray.origin.copy(start);ray.direction.subVectors(end,start)
   let limit=ray.direction.length(),found=false,pane=0,metal=false
   if(!limit)return null
   ray.direction.normalize()
   const x0=cell(Math.min(start.x,end.x)),x1=cell(Math.max(start.x,end.x))
   const z0=cell(Math.min(start.z,end.z)),z1=cell(Math.max(start.z,end.z))
   for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
     const objs=cells.get(key(i,j))
     if(!objs)continue
     for(const o of objs){
       if(o.visit===visit)continue
       o.visit=visit
       if(!ray.intersectsBox(o.bounds))continue
       if(o.matrix){
         proxy.geometry=o.g;proxy.matrixWorld.copy(o.matrix)
         caster.far=limit;results.length=0;proxy.raycast(caster,results)
         for(const r of results)if(r.distance<=limit){
           const id=o.g.userData.carPane?.(o.instance,r.faceIndex)??0
           if(id<0)continue
           metal=o.metal;pane=id;limit=r.distance;point.copy(r.point)
           normal.copy(r.face.normal).applyNormalMatrix(normalMatrix.getNormalMatrix(o.matrix));found=true
         }
       }else{
         corners(o)
         if(!ray.intersectTriangle(a,b,c,false,hit))continue
         const d=hit.distanceTo(start)
         if(d>limit)continue
         const id=o.g.userData.paneAt?.(o.i,hit,a,b,c)??0
         if(id<0)continue
         metal=o.metal;pane=id;limit=d;point.copy(hit);T.Triangle.getNormal(a,b,c,normal);found=true
       }
     }
   }
   if(!found)return null
   if(normal.dot(ray.direction)>0)normal.negate()
   return {point:point.clone(),normal:normal.clone(),pane,metal}
 }
}
const normalMatrix=new T.Matrix3()

// Scuffed edges and a dark centre. Reuse a bounded pool of surface decals.
export function impacts(){
 const c=document.createElement('canvas');c.width=c.height=128
 const ctx=c.getContext('2d')
 for(let i=0;i<180;i++){
   const k=Math.random()*6.28,r=16+Math.random()**2*45
   ctx.fillStyle=i%3?'#262121b0':'#ded4b6c4'
   ctx.fillRect(64+Math.sin(k)*r,64+Math.cos(k)*r,Math.random()*5+1,Math.random()*5+1)
 }
 for(const [r,tint] of [[35,'#312c29a6'],[30,'#cebe9d'],[25,'#4e473f'],[20,'#0c0907'],[15,'#050506']]){
   ctx.beginPath()
   for(let i=0;i<37;i++){
     const a=i/37*2*Math.PI,d=r*(.84+Math.random()*.32)
     ctx.lineTo(64+d*Math.cos(a),64+d*Math.sin(a))
   }
   ctx.closePath();ctx.fillStyle=tint;ctx.fill()
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
 const marks=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,256)
 marks.frustumCulled=false;marks.count=0;marks.renderOrder=2;scene.add(marks)
 const dummy=new T.Object3D(),axis=vec(0,0,1)
 let serial=0
 return {marks,clear(){serial=marks.count=0},add({point,normal}){
   dummy.position.copy(point).addScaledVector(normal,.002)
   dummy.quaternion.setFromUnitVectors(axis,normal);dummy.rotateZ(Math.random()*6.28)
   dummy.scale.setScalar(.095+Math.random()*.048);dummy.updateMatrix()
   marks.setMatrixAt(serial++%256,dummy.matrix)
   marks.count=Math.min(256,serial);marks.instanceMatrix.needsUpdate=true
 }}
}
