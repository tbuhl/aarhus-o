import * as T from 'three'
import {scene,vec} from './geometry.js'
import {dockPoint,dockAngle,plazaY,deckY} from './physics.js'
import {el} from './ui.js'

const colors=['#ff7134','#39edcf','#ffd336','#97baff']
const names=['Disc','Slider','Pop-up','Orbit']
const points=[10,20,25,30]
function face(kind){
 const c=document.createElement('canvas');c.width=c.height=384
 const g=c.getContext('2d')
 g.translate(192,192)
 const sides=[96,4,6,8][kind]
 function shape(r,color){
   g.beginPath()
   for(let i=0;i<sides;i++)g.lineTo(Math.sin(i*2*Math.PI/sides)*r,-Math.cos(i*2*Math.PI/sides)*r)
   g.closePath();g.fillStyle=color;g.fill()
 }
 shape(200,'#121d24');shape(183,colors[kind]);shape(167,'#13222d')
 shape(143,'#f3f1df');shape(137,'#162938');shape(116,colors[kind]);shape(87,'#14222b')
 shape(61,'#fff7e2');shape(48,colors[kind])
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 return new T.MeshBasicMaterial({map,side:T.DoubleSide,toneMapped:false})
}
export function training(player,game,audio){
 const group=new T.Group(),faces=colors.map((_,i)=>face(i))
 const frame=new T.MeshStandardMaterial({color:0x283942,roughness:.36,metalness:.48})
 const bar=new T.BoxGeometry(),targets=[]
 const active=()=>player.z>1050&&!game.state.vitals.live
 let time=0,count=0,score=0,feedback=0
 scene.add(group);group.visible=false
 function add(u,v,y,r,kind,size=.69,span=2.4){
   const rig=new T.Group(),[x,z]=dockPoint(u,v)
   rig.rotation.y=r-dockAngle;rig.position.set(x,y,z);group.add(rig)
   const head=new T.Group();rig.add(head)
   const disc=new T.Mesh(new T.CircleGeometry(size,[64,4,6,8][kind]),faces[kind])
   head.add(disc)
   const stem=new T.Mesh(bar,frame);rig.add(stem)
   const rail=new T.Mesh(bar,frame);rail.position.y=.075
   rail.scale.set(kind===1||kind===3?span*2+.48:.83,.15,.42);rig.add(rail)
   const pulse=new T.Mesh(new T.RingGeometry(size*.97,size*1.05,48),new T.MeshBasicMaterial({color:0xffe6a1,transparent:true,side:T.DoubleSide,depthWrite:false}))
   head.add(pulse);pulse.visible=false
   targets.push({rig,head,disc,stem,pulse,kind,span,size,wait:0,phase:targets.length*1.71,
     nx:Math.sin(r-dockAngle),nz:Math.cos(r-dockAngle),sides:disc.geometry.parameters.segments})
 }
 // The courtyard perimeter, open-air gallery, reading hall and lower stacks.
 for(let i=0;i<4;i++){
   const r=i*Math.PI/2
   const place=(u,v,y,k,s,span)=>add(u*Math.cos(r)+v*Math.sin(r),v*Math.cos(r)-u*Math.sin(r),y,r,k,s,span)
   for(const [j,u] of [-53,-39,-22,21,39,54].entries())place(u,-70,plazaY,(j+i)%4,.86,3.8)
   place(62,-55,plazaY,i,.94,2.4)
   place(-31,-49,deckY,i,.61,2.4)
   place(1.55,-25,plazaY,i,.53,1.05)
   place(-1.6,-14,plazaY,(i+2)%4,.57,1.05)
 }
 for(const s of [-1,1]){
   const r=s===1?0:Math.PI
   add(-8*s,16*s,deckY,r,s===1?0:2)
   add(8*s,16*s,deckY,r,s===1?1:3)
   add(0,19*s,deckY,r,s===1?1:0,.67,2.45)
   add(26*s,7,deckY,-s*Math.PI/2,1)
   add(35*s,-6,deckY,-s*Math.PI/2,3)
   add(20*s,-37,deckY,r,2)
 }
 const hud=el('training')
 function tally(){
   el('practiceScore').textContent=String(score).padStart(4,'0')
   el('practiceHits').textContent=count+' HIT'+(count===1?'':'S')
 }
 function update(dt){
   const visible=active()
   if(group.visible!==visible){
     group.visible=visible;hud.hidden=!visible;el('practiceGain').hidden=true
     score=count=time=feedback=0;tally()
     for(const t of targets)t.wait=0
   }
   if(!visible)return
   time+=dt
   if((feedback-=dt)<=0)el('practiceGain').hidden=true
   for(const t of targets){
     const {head,stem,kind,disc,span,size,pulse}=t
     const f=time*(kind===1?.96:1.55)+t.phase
     const x=kind===1||kind===3?span*Math.sin(f):0
     const y=1.62+(kind===2?.94*Math.sin(f):kind===3?.65*Math.cos(f):0)
     head.position.set(x,y,0)
     stem.position.set(x,(y-size)/2,0)
     stem.scale.set(.088,Math.max(.05,y-size+.07),.1)
     t.wait=Math.max(0,t.wait-dt)
     disc.visible=t.wait<=.17
     stem.visible=disc.visible
     disc.scale.setScalar(1-t.wait/.19)
     pulse.visible=t.wait>.41
     pulse.scale.setScalar(1+(.78-t.wait)*2.65)
     pulse.material.opacity=Math.max(0,(t.wait-.41)*2.7)
   }
   group.updateMatrixWorld(true)
 }
 function intercept(from,to){
   if(!group.visible)return false
   // Test the plane and polygon directly. A triangle fan can miss an
   // exact centre hit where all the triangles share the same vertex.
   let best=null,nearest=1
   const dx=to.x-from.x,dz=to.z-from.z
   for(const t of targets){
     if(t.wait>0)continue
     const {nx,nz,rig,head,size,sides}=t
     const x=from.x-rig.position.x,z=from.z-rig.position.z
     const dot=nx*dx+nz*dz
     if(Math.abs(dot)<1e-8)continue
     const u=-(nx*x+nz*z)/dot
     if(u<0||u>nearest)continue
     const h=(x+dx*u)*nz-(z+dz*u)*nx-head.position.x
     const v=from.y+(to.y-from.y)*u-rig.position.y-head.position.y
     if(h*h+v*v>size*size)continue
     const half=Math.PI/sides
     const angle=Math.abs(Math.atan2(v,h))%(half*2)-half
     if(Math.hypot(h,v)*Math.cos(angle)>size*Math.cos(half))continue
     best=t;nearest=u
   }
   if(!best)return false
   const normal=vec(best.nx,0,best.nz)
   if(normal.x*dx+normal.z*dz>0)normal.negate()
   game.fx.impact(from.clone().lerp(to,nearest),normal,'metal')
   best.wait=.78;count++;score+=points[best.kind];tally()
   el('practiceGain').textContent=names[best.kind]+'  +'+points[best.kind]
   el('practiceGain').hidden=false;feedback=.76
   audio.fx('chime')
   return true
 }
 return {update,intercept,targets,get score(){return score}}
}
