import {ride} from './zip.js'
import {MathUtils} from 'three'

// Only a broken lower pane can authorize crossing the wall strip in the
// navigation polygons. Check the sill, frame, approach and both landing sides.
export function traversal(p,valid,game,audio){
 function windowPath(jumping){
   const dx=Math.sin(p.h),dz=-Math.cos(p.h)
   let best=null,range=jumping?2.45:1.55
   for(const {center,side,width,sill,top} of game.openings){
     const x=center.x-p.x,z=center.z-p.z
     if(x*x+z*z>9)continue
     const sign=Math.sign(x*side.z-z*side.x)
     const nx=side.z*sign,nz=-side.x*sign,d=x*nx+z*nz
     const facing=nx*dx+nz*dz
     if(facing<.57||d<.18||d>range||p.y>sill+1.21||sill>p.y+1)continue
     const across=(dx*side.x+dz*side.z)*d/facing-(x*side.x+z*side.z)
     if(Math.abs(across)>width/2-.055)continue
     const edge=width/2-.3
     const offset=MathUtils.clamp(across,-edge,edge)
     const X=center.x+side.x*offset,Z=center.z+side.z*offset
     const end=jumping?1.32:.93
     let reach=0
     for(let t=.08;t<d+end+.01;t+=.065){
       const f=Math.min(1,t/Math.max(.01,d-.31))
       const a=p.x+nx*t+side.x*(offset+x*side.x+z*side.z)*f
       const b=p.z+nz*t+side.z*(offset+x*side.x+z*side.z)*f
       if(Math.abs(t-d)<.39)continue
       if(!valid(a,b))break
       if(t>d+.5)reach=t-d
     }
     if(!reach)continue
     const a=X+reach*nx,b=Z+reach*nz
     if(!valid(a,b)||!!valid.building(p.x,p.z)===!!valid.building(a,b))continue
     best={x:a,z:b,y:valid.floor(a,b),high:Math.min(top-1.29,Math.max(p.y,sill+(jumping?.37:.16))),
       opening:{X,Z,nx,nz,d,reach},span:d+reach}
     range=d
   }
   return best
 }
 // Wide surfaces are destinations, not gaps to clear. Find the first
 // accessible ledge, then check support, head clearance and the approach.
 function mantle(jumping,midair=false){
   const dx=Math.sin(p.h),dz=-Math.cos(p.h)
   const range=midair?.73:jumping?.94:1.23
   let edge=0,high=p.y
   for(let j=1;j<=48;j++){
     const span=j*.06,x=p.x+dx*span,z=p.z+dz*span,y=valid.floor(x,z,p.y)
     if(!Number.isFinite(y)||y-p.y>2.65||!valid(x,z,Math.max(y,p.y),1.35))return
     if(y>p.y+.16){
       if(!edge)edge=span
       high=Math.max(high,y)
     }else if(edge||span>range)return
     if(!edge||y!==high||!valid.support(x,z,y))continue
     // A normal jump still clears small props. Vault can also pull up
     // onto shorter crates and car bonnets.
     if(jumping&&y-p.y<=1.17)return
     if(y-p.y<.53)return
     for(let t=0;t<=span+.04;t+=.06){
       if(valid.ceiling(p.x+dx*t,p.z+dz*t,p.y)<high+1.97)return
     }
     return {x,z,y,edge,span,climb:true,high:y+.12}
   }
 }
 function obstacle(){
   const dx=Math.sin(p.h),dz=-Math.cos(p.h)
   let high=p.y,found=false,clear=0
   for(let i=1;i<=63;i++){
     const span=i*.065,x=p.x+dx*span,z=p.z+dz*span,y=valid.floor(x,z,p.y)
     if(!Number.isFinite(y)||y-p.y>1.42||!valid(x,z,y,1.22)||y<p.y-.98)return
     if(y>p.y+.11){
       high=Math.max(high,y);found=true;clear=0
     }else if(found){
       if(++clear>=3){
         for(let t=0;t<=span;t+=.08)if(valid.ceiling(p.x+dx*t,p.z+dz*t,p.y)<high+1.36)return
         return {x,z,y,high:high+.13,span}
       }
     }else if(span>1.16)return
   }
 }
 function begin(jumping,midair=false){
   if(p.crossing||p.air||(!midair&&!p.grounded))return false
   if(p.rooftop)return false
   const plan=windowPath(jumping)||mantle(jumping,midair)||(!jumping&&obstacle())
   if(!plan)return false
   game.pause();game.recovery.cancel()
   p.crossing={...plan,jumping,time:0,duration:plan.climb?.48+.18*(plan.y-p.y)+.08*plan.span:(jumping?.29:.44)+plan.span*.132,x0:p.x,z0:p.z,y0:p.y}
   p.grounded=false;p.vy=0
   audio.fx('stride',1,0,0)
   return true
 }
 function update(dt){
   const o=p.crossing
   if(o.zip){ride(p,dt,audio);return}
   const t=Math.min(1,(o.time+=dt)/o.duration)
   if(o.climb){
     // Move into reach, lift against the edge, then shift weight onto the top.
     const reach=Math.max(0,o.edge-.065)/o.span
     const f=reach*MathUtils.smoothstep(t,0,.35)+(1-reach)*MathUtils.smoothstep(t,.68,1)
     const lift=.48*MathUtils.smoothstep(t,0,.34)+.52*MathUtils.smoothstep(t,.32,.69)
     p.x=MathUtils.lerp(o.x0,o.x,f);p.z=MathUtils.lerp(o.z0,o.z,f)
     p.y=MathUtils.lerp(o.y0,o.high,lift)-.12*MathUtils.smoothstep(t,.84,1)
     p.tuck=MathUtils.smoothstep(t,0,.36)*(1-MathUtils.smoothstep(t,.68,1))
     if(t===1)Object.assign(p,{x:o.x,z:o.z,y:o.y,crossing:null,grounded:true,tuck:0})
     return
   }
   const f=t*t*(3-2*t)
   // Reach clearance earlier when starting right against a sill.
   const up=o.opening?Math.min(.32,.68*o.opening.d/o.span):.23
   const down=o.opening?Math.min(.32,.68*o.opening.reach/o.span):.20
   const rise=MathUtils.smoothstep(t,0,up),fall=MathUtils.smoothstep(t,1-down,1)
   if(o.opening){
     const {X,Z,d,nx,nz,reach}=o.opening
     const u=Math.min(1,f*o.span/Math.max(.01,d-.31))
     p.x=MathUtils.lerp(o.x0,X-nx*d,u)+nx*f*(d+reach)
     p.z=MathUtils.lerp(o.z0,Z-nz*d,u)+nz*f*(d+reach)
   }else{
     p.x=MathUtils.lerp(o.x0,o.x,f);p.z=MathUtils.lerp(o.z0,o.z,f)
   }
   p.y=MathUtils.lerp(MathUtils.lerp(o.y0,o.high,rise),o.y,fall)
   p.tuck=rise*(1-fall)
   if(t===1){
     Object.assign(p,{x:o.x,z:o.z,y:o.y,crossing:null,grounded:true,tuck:0})
   }
 }
 return {begin,update,windowPath,mantle}
}
