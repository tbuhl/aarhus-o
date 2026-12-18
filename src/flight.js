import * as T from 'three'
import {vec} from './geometry.js'

// Fictional class balance for this map. Both sides advance along the same
// continuous path, with short sweeps so a long frame cannot skip scenery.
const pace={sidearm:292,standard:466,precision:535,long:590}
export function shot(origin,dir,style,power){
 return {style,origin:origin.clone(),p:origin.clone(),velocity:dir.clone().normalize().multiplyScalar(pace[style]),age:0,power}
}
export function travel(s,dt,trace,intercept,decals){
 const end=vec()
 while(dt>0){
   const h=Math.min(dt,1/60)
   dt-=h
   // Integrate the game's linear slowdown and downward drift for this
   // time slice. The end position is independent of the display frame rate.
   const fade=Math.exp(-.32*h),step=-Math.expm1(-.32*h)/.32
   end.copy(s.p).addScaledVector(s.velocity,step)
   end.y-=12*(h-step)/.32
   s.velocity.multiplyScalar(fade)
   s.velocity.y-=12*step
   s.age+=h
   const water=s.p.y> -1.42&&end.y<= -1.42
   if(water)end.lerpVectors(s.p,end,(s.p.y+1.42)/(s.p.y-end.y))
   const wall=trace(s.p,end)
   if(intercept?.(s.p,wall?.point||end,s.power,s))return false
   if(wall){
     if(wall.point.y> -1.42)decals.add(wall)
     return false
   }
   if(water){decals?.splash?.(end);return false}
   if(end.y< -1.42||s.age>=2)return false
   s.p.copy(end)
 }
 return true
}

const ray=new T.Raycaster(),center=vec(),hits=[]
// Broad-phase first, then intersect the posed outfit triangles. Mesh ranges
// separate arms from the jacket and exclude accessories and ground shadows.
export function bodyContact(from,to,mesh,limit=Infinity){
 const p=mesh.position
 center.set(p.x,p.y+.94,p.z)
 ray.ray.origin.copy(from)
 ray.ray.direction.subVectors(to,from)
 ray.far=Math.min(limit,ray.ray.direction.length())
 if(!ray.far||from.distanceToSquared(center)>(ray.far+1.3)**2)return
 ray.ray.direction.normalize()
 if(ray.ray.distanceSqToPoint(center)>1.65)return
 mesh.updateMatrixWorld(true)
 hits.length=0
 ray.intersectObjects(mesh.getObjectByName('hips').children,true,hits)
 for(const hit of hits){
   const ranges=hit.object.userData.zones
   const zone=ranges?.find(([end])=>hit.faceIndex<end)?.[1]
   if(zone)return {zone,distance:hit.distance,point:hit.point}
 }
}
// Map-scale game curves. Sample the contact itself, independent of frame
// rate and of any position or equipment change since the shot was created.
const fadeLength={sidearm:82,standard:173,precision:248,long:332}
export function points(zone,power,path,contact){
 const d=path?.origin?path.origin.distanceTo(contact):0
 const t=Math.max(0,d-8)/(fadeLength[path?.style]||fadeLength.standard)
 const scale=.46+.54/(1+t)
 return Math.max(1,Math.round(power*scale*({head:2.45,body:1,arm:.57,leg:.69}[zone])))
}

