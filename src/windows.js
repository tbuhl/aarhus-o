import * as T from 'three'
import {vec} from './geometry.js'

// One texel per window, shared by the hit test and all the rendered views.
// A positive id means intact glass, zero means wall, -1 means an opening.
export function windows(scene,audio,player){
 let next=1
 const map={value:null},active={value:false},patched=new Set()
 const bary=vec(),openings=[]
 let street

 function patch(m,kind){
   if(patched.has(m))return
   patched.add(m)
   const previous=m.onBeforeCompile,key=m.customProgramCacheKey()
   m.customProgramCacheKey=()=>key+'-breakable-'+kind
   const car=kind==='car',upper=kind==='upper'
   m.onBeforeCompile=(s,r)=>{
     previous.call(m,s,r)
     s.uniforms.brokenGlass=map
     s.uniforms.hasBroken=active
     const varying='varying vec4 windowData;\n'
     s.vertexShader=varying+(car?'attribute float glassBase, glassPart;':'attribute vec2 paneBase;')+'\n'+
       s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
       windowData=${car?'vec4(glassPart<.5?0.:glassBase+glassPart,0.,0.,0.)':'vec4(paneBase,uv)'};`)
     // Upper floors are solid building shells. Show a dark recess there
     // instead of revealing the empty back side of the entire building.
     s.fragmentShader=varying+`uniform highp sampler2D brokenGlass;
       uniform bool hasBroken;
       `+s.fragmentShader.replace('#include <opaque_fragment>',`
       if(hasBroken ${upper?'&& glass>.5':''}){
         vec2 cellUV=windowData.zw;
         float paneID=floor(windowData.x+.5+floor(cellUV.x)+windowData.y*floor(cellUV.y));
         if(texelFetch(brokenGlass,ivec2(int(paneID)%1024,int(paneID)/1024),0).r>.5){
           ${car?'discard;':`
           vec2 roomEdge=${upper?'edge-.03':'.5-abs(fract(cellUV)-.5)'};
           float rim=min(roomEdge.x,roomEdge.y);
           float along=roomEdge.x<roomEdge.y?cellUV.y:cellUV.x;
           float segment=along*19.0+rim*3.1;
           float seed=mod(paneID,157.)+floor(segment)*3.27;
           vec3 noise3=fract(vec3(seed)*vec3(.1031,.11369,.13787));
           noise3+=dot(noise3,noise3.yzx+19.19);
           vec2 chips=fract((noise3.xx+noise3.yz)*noise3.zy);
           float apex=.09+.82*chips.y;
           float tooth=min(fract(segment)/apex,(1.-fract(segment))/(1.-apex));
           float crack=.012+.029*chips.x+.091*chips.x*chips.x*tooth;
           if(rim>crack){
             ${kind==='ground'?'discard;':'outgoingLight=vec3(.007,.012,.016)*(.53+.65*fract(cellUV.y));'}
           }else{
             outgoingLight=mix(outgoingLight,vec3(.56,.75,.81),.14+.26*chips.y+.54*step(crack-.006,rim));
             diffuseColor.a=.87;
           }`}
         }
       }
       #include <opaque_fragment>`)
   }
 }
 function walls(m,ground){
   const g=m.geometry,{uv}=g.attributes
   const {band,width,height}=m.material.userData.panes||{}
   const base=new T.BufferAttribute(new Float32Array(2*uv.count),2)
   for(let j=0;j<uv.count;j+=4){
     if(ground||band){
       const across=ground?1:uv.getX(j+2)
       uv.setXY(j,0,0);uv.setXY(j+1,0,.99999)
       uv.setXY(j+2,across,.99999);uv.setXY(j+3,across,0)
     }
     const cols=ground?1:1+Math.floor(Math.max(uv.getX(j+2),uv.getX(j+3)))
     const low=Math.floor(uv.getY(j)),high=Math.floor(Math.max(uv.getY(j+1),uv.getY(j+2)))
     for(let v=j;v<j+4;v++)base.setXY(v,next-low*cols,cols)
     next+=cols*(high-low+1)
   }
   g.setAttribute('paneBase',base)
   if(ground)street={base:base.getX(0),count:uv.count/4,position:g.attributes.position}
   g.userData.paneAt=(i,hit,a,b,c)=>{
     const idx=g.index.array,j=idx[i],k=idx[i+1],l=idx[i+2]
     T.Triangle.getBarycoord(hit,a,b,c,bary)
     const u=uv.getX(j)*bary.x+uv.getX(k)*bary.y+uv.getX(l)*bary.z
     const v=uv.getY(j)*bary.x+uv.getY(k)*bary.y+uv.getY(l)*bary.z
     if(!ground&&!band){
       const h=v<1&&Math.floor(u)%5===1?.96:height
       if(Math.abs(u-Math.floor(u)-.5)>width/2-.03||Math.abs(v-Math.floor(v)-.5)>h/2-.03)return 0
     }
     const id=base.getX(j)+(ground?0:Math.floor(u)+Math.floor(v)*base.getY(j))
     return data[id]?(ground?-1:0):id
   }
   patch(m.material,ground?'ground':band?'band':'upper')
 }
 function cars(m){
   // The cabin shell has fourteen edges per cross section. Split the two
   // ends from the side windows, retaining the roof and sill underneath.
   const g=m.geometry=m.geometry.toNonIndexed(),p=g.attributes.position
   const part=new Float32Array(p.count),base=new Float32Array(m.count)
   for(let j=0;j<5*14*6;j+=6){
     const section=Math.floor(j/84),edge=Math.floor(j/6)%14
     const id=edge<2||edge>11?0:section===0?1:section===4?2:
       edge>=5&&edge<=8?0:(edge<7?3:4)+(section===1?2:0)
     part.fill(id,j,j+6)
   }
   for(let i=0;i<m.count;i++){base[i]=next-1;next+=6}
   g.setAttribute('glassPart',new T.BufferAttribute(part,1))
   g.setAttribute('glassBase',new T.InstancedBufferAttribute(base,1))
   g.userData.carPane=(i,face)=>{
     const partId=part[3*face]
     if(!partId)return 0
     const id=base[i]+partId
     return data[id]?-1:id
   }
   patch(m.material,'car')
 }
 scene.traverse(m=>{
   if(!m.isMesh)return
   if(m.material.userData.carGlass)cars(m)
   else if(m.userData.solidGlass||m.material.userData.panes)walls(m,!!m.userData.solidGlass)
 })
 const data=new Uint8Array(1024*Math.ceil(next/1024))
 map.value=new T.DataTexture(data,1024,data.length/1024,T.RedFormat)
 map.value.needsUpdate=true

 const chip=new T.BufferGeometry()
 chip.setAttribute('position',new T.Float32BufferAttribute([-.52,0,0,.44,.28,0,.18,-1,0],3))
 const shards=new T.InstancedMesh(chip,new T.MeshBasicMaterial({color:0xc9eef8,side:T.DoubleSide,
   transparent:true,opacity:.76,depthWrite:false,forceSinglePass:true}),144)
 shards.frustumCulled=false;shards.count=0;shards.visible=false
 scene.add(shards)
 const particles=[],dummy=new T.Object3D()
 let cursor=0
 function shatter({pane,point,normal}){
   if(data[pane])return
   if(street&&pane>=street.base&&pane<street.base+street.count){
     const i=(pane-street.base)*4
     const a=vec().fromBufferAttribute(street.position,i),b=vec().fromBufferAttribute(street.position,i+2)
     const side=b.clone().sub(a);side.y=0
     const width=side.length()
     if(b.y-a.y>1.25&&width>.62)openings.push({center:a.clone().lerp(b,.5),side:side.normalize(),width,sill:a.y,top:b.y})
   }
   data[pane]=255;map.value.needsUpdate=true;active.value=true
   const x=point.x-player.x,z=point.z-player.z,d=Math.hypot(x,z,point.y-player.y)
   if(d>110)return
   audio.fx('glass',1,d,(x*Math.cos(player.h)+z*Math.sin(player.h))/Math.max(d,1))
   for(let i=0;i<24;i++){
     const v=vec(Math.random()*3-1.5,Math.random()*4-1,Math.random()*3-1.5).addScaledVector(normal,1.3)
     particles[cursor++%144]={p:point.clone(),v,life:.36+Math.random()*.48,size:.025+Math.random()*.084}
   }
 }
 function update(dt){
   if(!particles.length)return
   let count=0
   for(const o of particles){
     if((o.life-=dt)<=0)continue
     o.v.y-=12*dt;o.p.addScaledVector(o.v,dt)
     if(o.p.y<.03)continue
     dummy.position.copy(o.p);dummy.scale.setScalar(o.size*Math.min(1,o.life*6))
     dummy.rotation.set(o.life*17,o.life*21,o.size*52);dummy.updateMatrix()
     shards.setMatrixAt(count++,dummy.matrix)
   }
   shards.count=count;shards.visible=count>0;shards.instanceMatrix.needsUpdate=true
   if(!count){particles.length=0;cursor=0}
 }
 function reset(){
   openings.length=0
   data.fill(0);map.value.needsUpdate=true;active.value=false
   particles.length=cursor=shards.count=0;shards.visible=false
 }
 return {shatter,reset,update,openings}
}
