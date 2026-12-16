import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {Water} from 'three/addons/objects/Water.js'
import {scene,vec,rand,tau} from './geometry.js'

const textures={}, skyName='kloofendal_38d_partly_cloudy_puresky'
export const sunDir=vec(-.295,.615,.733).normalize()
export async function lightWorld(renderer,files){
 const loader=new T.TextureLoader()
 await Promise.all(Object.entries(files).map(async ([name,asset])=>{
   const src=typeof asset==='function'?await asset():asset
   const url=URL.createObjectURL(new Blob([src],{type:name.endsWith('hdr')?'application/octet-stream':'image/jpeg'}))
   try{
    if(name.endsWith('hdr')){
      const env=await new HDRLoader().loadAsync(url)
      env.mapping=T.EquirectangularReflectionMapping;env.wrapS=T.RepeatWrapping
      scene.background=scene.environment=env
      scene.backgroundRotation.y=scene.environmentRotation.y=-1.327
      scene.backgroundIntensity=2.1;scene.environmentIntensity=.38
    }else{
      const map=await loader.loadAsync(url)
      map.wrapS=map.wrapT=T.RepeatWrapping
      if(name.includes('Diffuse')) map.colorSpace=T.SRGBColorSpace
      map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
      textures[name.replace('.jpg','')]=map
    }
   }finally{URL.revokeObjectURL(url)}
 }))
 scene.fog=new T.FogExp2(0xc5d5e0,.00108)
 const hemi=new T.HemisphereLight(0xd5e6ff,0xa9a59e,1.21)
 scene.add(hemi)
 const sun=new T.DirectionalLight(0xfff1de,4.07)
 scene.add(sun,sun.target);sun.castShadow=true
 Object.assign(sun.shadow.camera,{near:1,far:720,left:-122,right:122,top:122,bottom:-122})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.mapSize.set(4096,4096);sun.shadow.bias=-.000025;sun.shadow.normalBias=.032;sun.shadow.radius=2
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 sun.shadow.autoUpdate=false
 let center=vec(9000,0,0)
 return p=>{
   if(center.distanceTo(p)>22){
     center.copy(p);sun.target.position.copy(p);sun.position.copy(p).addScaledVector(sunDir,370)
     sun.shadow.needsUpdate=true
   }
 }
}
export function surface(id,color=0xffffff,roughness=.83,depth=.68){
 return new T.MeshStandardMaterial({color,map:textures[id+'_Diffuse'],normalMap:textures[id+'_nor_gl'],normalScale:new T.Vector2(depth,depth),roughness})
}
// Ambient occlusion at pavement level, baked from the actual footprint and street furniture layout.
export function groundShade(world){
 const c=document.createElement('canvas');c.width=c.height=4096
 const ctx=c.getContext('2d')
 ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height)
 ctx.scale(4096/1536,4096/1536);ctx.translate(768,610)
 ctx.lineJoin='round'
 const outlines=new Path2D()
 for(const [,,,tiers] of world.blocks)for(const poly of tiers[0][2])for(const ring of poly){
    ring.forEach(([x,z],i)=>i?outlines.lineTo(x,z):outlines.moveTo(x,z));outlines.closePath()
 }
 for(const [w,a] of [[46,.03],[31,.04],[21,.05],[15,.06],[10,.07],[7,.07],[4,.08],[2.5,.1],[1.5,.16],[.7,.32]]){
   ctx.lineWidth=w;ctx.strokeStyle='rgba(0,0,0,'+a+')';ctx.stroke(outlines)
 }
 for(const [x,z,r=0] of [...world.trees,...world.benches,...world.lamps,...world.bins]){
   ctx.save();ctx.translate(x,z);ctx.rotate(r);ctx.scale(1.3,.85)
   const f=ctx.createRadialGradient(0,0,.1,0,0,1.58)
   f.addColorStop(0,'rgba(0,0,0,.58)');f.addColorStop(.4,'rgba(0,0,0,.18)');f.addColorStop(1,'rgba(0,0,0,0)')
   ctx.fillStyle=f;ctx.fillRect(-2,-2,4,4);ctx.restore()
 }
 for(const [x,z,r,L,d=1.98] of [...world.yard,...world.cars]){
   ctx.save();ctx.translate(x,z);ctx.rotate(r)
   for(const [padding,alpha] of [[.72,.05],[.48,.08],[.3,.14],[.14,.28],[-.04,.45],[-.18,.32]]){
     ctx.fillStyle='rgba(0,0,0,'+alpha+')';ctx.beginPath()
     ctx.roundRect(-L/2-padding,-d/2-padding,L+2*padding,d+2*padding,.38);ctx.fill()
   }
   ctx.restore()
 }
 const ao=new T.CanvasTexture(c);ao.flipY=false
 return mat=>{
   mat.onBeforeCompile=s=>{
     s.uniforms.shade={value:ao}
     s.uniforms.grit={value:textures.granular_concrete_Diffuse}
     s.uniforms.gritNormal={value:textures.granular_concrete_nor_gl}
     s.uniforms.patchMap={value:textures.gravel_concrete_03_Diffuse}
     s.vertexShader='varying vec2 aoGround;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\naoGround=(position.xz+vec2(768.,610.))/1536.;')
     s.fragmentShader='varying vec2 aoGround;uniform sampler2D shade,grit,gritNormal,patchMap;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
     float ao=texture2D(shade,aoGround).r;
     vec3 largeScale=texture2D(map,vMapUv*0.234+vec2(.6,.4)).rgb;
     vec2 metres=aoGround*1536.;
     vec2 fineUv=mat2(.79,.613,-.613,.79)*metres*1.13;
     float fine=texture2D(grit,fineUv).g;
     float mottling=texture2D(patchMap,metres*.084).g;
     float weather=clamp(.82+.6*mottling,.76,1.15);
     float grain=clamp(.66+1.12*fine,.59,1.45);
     diffuseColor.rgb*=ao*ao*(.88+.52*largeScale)*weather*grain;`)
     .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
       vec2 smallNormal=texture2D(gritNormal,fineUv).xy*2.-1.;
       normal=normalize(normal+0.38*tbn*vec3(smallNormal,0.));`)
     .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
       roughnessFactor=clamp(roughnessFactor*.91+.23*(grain-.96)+.25*(weather-1.),.43,.97);`)
   };return mat
 }
}
const styles={
 copper:['concrete_wall_004',0xc06c53,.6,.82],
 white:['concrete_wall_004',0xfff9ef,.69,.78],
 clay:['red_brick_03',0xf3dbca,.61,.77],
 slate:['brown_brick_02',0xb7bdc2,.68,.78],
 ice:['concrete_wall_004',0xffffff,.53,.73],
 glass:['concrete_wall_004',0x727879,.91,.91],
 tower:['concrete_wall_004',0xfffdf7,.915,.9],
 hut:['weathered_planks',0xb2a193,.52,.52],
 warehouse:['concrete_wall_004',0xbab5b0,.3,.28]
}
export function facade(style){
 const [id,tint,width,height]=styles[style]
 const m=surface(id,tint,.76,.35)
 m.side=T.DoubleSide
 m.userData.panes={width,height}
 m.customProgramCacheKey=()=>style
 m.onBeforeCompile=s=>{
   s.uniforms.skyTex={value:scene.background}
   s.vertexShader='varying vec3 facadeP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfacadeP=position;')
   s.fragmentShader=`varying vec3 facadeP;
   uniform sampler2D skyTex;
   float hashRoom(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
   `+s.fragmentShader.replace('#include <map_fragment>',`
   vec2 st=vMapUv;
   vec2 f=fract(st);
   vec3 N=normalize(cross(dFdx(facadeP),dFdy(facadeP)));
   vec2 room=floor(st)+vec2(floor(dot(facadeP,N)*.25+.41),floor(atan(N.z,N.x)*10.+.31));
   float seed=hashRoom(room),other=hashRoom(room+37.);
   vec2 uv=vec2(st.x*1.36,st.y*1.14);
   vec3 surf=texture2D(map,uv).rgb;
   ${['white','ice','tower'].includes(style)?'surf=mix(surf,vec3(.98),.72);':''}
   vec2 border=vec2(${width},${height});
   bool door=st.y<1. && mod(floor(st.x),5.)==1.;
   if(door)border.y=.96;
   vec2 pane=(f-.5)/border;
   vec2 edge=(.5-abs(pane))*border;
   float fd=min(edge.x,edge.y);
   float aa=clamp(max(fwidth(st.x),fwidth(st.y))*.44,.001,.12);
   float frame=smoothstep(-aa,aa,fd);
   float glass=smoothstep(.03-aa,.03+aa,fd);
   float bar=abs(pane.x-(seed>.55?.17:-.13));
   if(door)bar=abs(pane.x);
   if(${width}>.57 || door)glass*=smoothstep(.009-aa,.009+aa,bar);
   if(door||${width}>.86)glass*=smoothstep(.009-aa,.009+aa,abs(pane.y-.31));
   vec3 wall=diffuseColor.rgb*surf;
   ${style==='copper'?`
   wall=diffuseColor.rgb*(.82+surf*.36);
   float line=abs(fract(st.y*6.+.5)-.5);
   wall*=.48+.52*smoothstep(0.,max(.046,aa*6.),line);
   wall*=.93+.13*hashRoom(vec2(floor(st.y*6.),3.));
   `:''}
   ${['white','ice','tower','glass'].includes(style)?`
   vec2 joint=abs(fract(st*vec2(2.,1.)+.5)-.5);
   float seam=smoothstep(.001,.004+aa,min(joint.x*.5,joint.y));
   wall*=1.-.33*(1.-seam)*(1.-smoothstep(.007,.03,aa));
   wall*=.96+.08*hashRoom(floor(st*vec2(2.,1.)));
   `:''}
   float lip=smoothstep(-.029,-.006,fd)*(1.-frame);
   wall*=1.-lip*.35;
   wall*=.64+.36*smoothstep(.0,.32,st.y);
   if(${width}>.85)wall*=.82+.18*smoothstep(.0,.08,min(f.y,1.-f.y));
   if(st.y<.078)wall*=.44;
   diffuseColor.rgb=mix(wall,vec3(.034,.042,.049),frame);
   vec3 V=normalize(cameraPosition-facadeP);
   vec3 R=reflect(-V,N);
   R.y+=(seed-.5)*.032;
   vec3 sky=texture2D(skyTex,equirectUv(normalize(R))-vec2(.2112,0.)).rgb;
   float skyline=.09+.19*hashRoom(vec2(floor(atan(R.x,R.z)*19.),22.));
   float horizon=smoothstep(skyline-.055,skyline+.016,R.y+facadeP.y*.006);
   float glancing=pow(1.-clamp(abs(dot(N,V)),0.,1.),4.);
   vec3 reflection=mix(vec3(.029,.044,.052)*(1.+sin(R.x*180.)*.18),min(sky,vec3(3.))*vec3(.73,.88,1.),horizon);
   float curtain=smoothstep(.23,.25,abs(pane.x+other*.25-.14))*step(.5,seed);
   float blind=step(.24+other*.25,pane.y)*step(seed,.37);
   vec3 roomCol=mix(vec3(.012,.019,.021),vec3(.16,.145,.12),curtain*(.8+.2*sin(pane.x*107.)));
   roomCol=mix(roomCol,vec3(.21,.22,.21)*(.88+.12*sin(pane.y*233.)),blind);
   if(other>.952)roomCol+=vec3(.33,.178,.065);
   roomCol*=.4+seed*.8;
   float recess=smoothstep(.03,.095,fd)*(.57+.43*smoothstep(.02,.21,edge.y));
   diffuseColor.rgb=mix(diffuseColor.rgb,roomCol*.32,glass);
   totalEmissiveRadiance+=glass*recess*(roomCol*.62+reflection*(.31+glancing*.83+other*.17));
   `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.24,glass);')
    .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,glass));')
 }
 return m
}
export function harbor(){
 const sz=512, rgba=new Uint8Array(sz*sz*4),h=new Float32Array(sz*sz)
 // Periodic wave spectrum, sampled by four moving layers of the reflection shader.
 for(let i=0;i<80;i++){
   let f=3+rand()**2*105,kx=Math.round(f*(rand()-.5)*1.3),ky=Math.round(f*(.5+rand()*.5))
   const phase=rand()*tau
   for(let z=0;z<sz;z++)for(let x=0;x<sz;x++)h[z*sz+x]+=Math.sin((kx*x+ky*z)*tau/sz+phase)/f
 }
 for(let z=0;z<sz;z++)for(let x=0;x<sz;x++){
   const j=z*sz+x
   const N=vec((h[j]-h[z*sz+(x+1)%sz])*2.4,(h[j]-h[((z+1)%sz)*sz+x])*2.4,1).normalize()
   rgba.set([128+N.x*127,128+N.y*127,128+N.z*127,255],j*4)
 }
 const normal=new T.DataTexture(rgba,sz,sz)
 normal.wrapS=normal.wrapT=T.RepeatWrapping;normal.magFilter=T.LinearFilter;normal.minFilter=T.LinearMipMapLinearFilter;normal.generateMipmaps=true;normal.needsUpdate=true
 const sea=new Water(new T.PlaneGeometry(9000,9000),{textureWidth:1664,textureHeight:960,waterNormals:normal,sunDirection:sunDir,sunColor:0xffe6c6,waterColor:0x075055,distortionScale:3.3,fog:true})
 sea.material.uniforms.size.value=11.2
 sea.material.fragmentShader=sea.material.fragmentShader.replace('float rf0 = 0.3','float rf0 = 0.16').replace('vec3( 0.1 ) + reflectionSample * 0.9','vec3(.002,.016,.024) + reflectionSample * vec3(.66,.8,.88)').replace('sunColor * diffuseLight * 0.3 + scatter','vec3(.005,.047,.052) + diffuseLight * vec3(.02,.07,.07) + scatter').replace('100.0, 2.0','425.0, 5.0')
 sea.material.fragmentShader=sea.material.fragmentShader.replace('0.001 + 1.0 / distance','0.024 + 0.64 / distance').replace('vec3(.66,.8,.88)','vec3(.36,.52,.62)')
 sea.position.y=-1.42;sea.rotation.x=-Math.PI/2;scene.add(sea)
 return sea
}

