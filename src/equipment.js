import {flashSprite,flashTime,flare} from './shotEffects.js'
import {supplies} from './recovery.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {gloves} from './hands.js'
import {optics} from './optics.js'
import {sunDir} from './materials.js'
import {scene,vec} from './geometry.js'

// Original game props. Each template is a single vertex-coloured mesh shared
// by the ground copies and the first-person overlay.
const finish=new T.MeshStandardMaterial({vertexColors:true,metalness:.42,roughness:.48})
const black=0x151719,iron=0x303338,edge=0x515353,brass=0xe6b552,chalk=0xbbc5c6
// Fine powder coat, rubbed edges and sparse scratches. Local coordinates
// keep the surface grain attached while the equipment moves.
finish.onBeforeCompile=s=>{
 s.vertexShader='varying vec3 localP;varying vec3 localN;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalP=position;localN=normal;')
 s.fragmentShader=`varying vec3 localP;varying vec3 localN;
 float grain(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 st=(localP.xy+localP.zz*vec2(.73,.43))*2300.;
   float nearDetail=1.-smoothstep(1.7,6.,length(fwidth(st)));
   float grit=grain(floor(st))-.5;
   float lines=grain(floor(st*vec2(.012,1.3)));
   float wear=1.-max(max(abs(localN.x),abs(localN.y)),abs(localN.z));
   float scuff=smoothstep(.988,1.,lines)*(.1+grain(floor(st*.26)));
   diffuseColor.rgb*=1.+nearDetail*(.21*grit+.09*(lines-.5));
   diffuseColor.rgb+=vec3(.7,.74,.77)*nearDetail*(.039*scuff+.13*wear*(.55+grit));
   float broad=grain(floor(st*.058));
   float abrasion=pow(max(0.,cos(st.x*.002+st.y*.078+lines*3.)),14.);
   diffuseColor.rgb*=.92+.14*broad;
   diffuseColor.rgb+=vec3(.049,.046,.039)*smoothstep(.072,.29,wear)*(.43+abrasion*.61);
   if(vColor.r>vColor.g*1.72&&vColor.g>.03){
     float swirl=sin(localP.z*54.+localP.x*45.)+1.6*sin(localP.z*17.-localP.y*26.);
     float wood=sin(localP.y*1720.+swirl*5.+sin(localP.y*390.+swirl)*2.);
     diffuseColor.rgb*=.72+.21*wood+.17*lines+.12*sin(localP.y*210.+swirl);
   }
   vec2 sc=vec2(localP.z+localP.x*.32,localP.y+localP.x*.49)*1100.;
   float streak=grain(floor(sc*vec2(.042,2.4)));
   float burnish=grain(floor(sc*.037));
   float bare=smoothstep(.047,.285,wear)*(.2+.8*burnish);
   float scratches=smoothstep(.977,.999,streak)*smoothstep(.2,.8,broad);
   diffuseColor.rgb*=.8+.16*burnish+.15*streak;
   diffuseColor.rgb+=vec3(.16,.15,.13)*(bare+.7*scratches*nearDetail);
   float coat=step(vColor.r*1.35,vColor.g)+step(vColor.g*1.38,vColor.r);
   if(vColor.b>vColor.r*3.2){
      vec2 uv=vec2(localP.x,localP.y)/.034;
      diffuseColor.rgb=mix(vec3(.006,.019,.025),vec3(.046,.145,.16),smoothstep(.2,1.3,uv.y-.38*uv.x));
   }
 `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=clamp(.48+.19*(burnish-.5)+grit*.17*nearDetail-.28*bare+.09*coat,.22,.78);
   if(vColor.b>vColor.r*3.2)roughnessFactor=.09;`).replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
   metalnessFactor=clamp(.62+bare*.49-coat*.49,.04,.96);
   if(vColor.b>vColor.r*3.2)metalnessFactor=.29;
 `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   normal=normalize(normal+vec3(grit,streak-.5,lines-.5)*nearDetail*.089);
 `)
}
export const labels=['GLOCK 9','AK','M4','SCAR','BERYL','MINI-14','SLR','KAR-89','Light ammo','Heavy ammo','Red dot','4× scope']
export const gearNames=['Backpack','Helmet','Vest']
export const gearSlot=id=>Math.floor((id-12)/3)
export const tier=id=>id%3+1
for(const name of gearNames)for(let i=1;i<=3;i++)labels.push(name+' · Lv. '+i)
labels.push(...supplies.map(o=>o.name))
export const types=['Sidearm','AR','AR','AR','AR','DMR','DMR','Sniper']
export function equipment(trace){
 function model(id){
   const parts=[]
   function part(g,color,x,y,z,rx=0,ry=0,rz=0){
     if(g.index)g=g.toNonIndexed()
     g.deleteAttribute('uv')
     const col=new T.Color(color),attr=new Float32Array(g.attributes.position.count*3)
     for(let i=0;i<attr.length;i+=3)col.toArray(attr,i)
     g.setAttribute('color',new T.BufferAttribute(attr,3))
     // Shape the broad painted shells with a chamfered shoulder and softer corners.
     if(id<8&&g.parameters?.depth>.16&&g.parameters.height>.036){
       const pos=g.attributes.position,h=g.parameters.height
       for(let i=0;i<pos.count;i++){
         const v=pos.getY(i)/h
         pos.setX(i,pos.getX(i)*(1-.18*T.MathUtils.smoothstep(v,.24,.5)-.085*T.MathUtils.smoothstep(-v,.3,.5)))
       }
       pos.needsUpdate=true
     }
     g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);parts.push(g)
   }
   function block(c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
     const soft=id>=12
     part(new RoundedBoxGeometry(w,h,d,soft||d>.08?2:1,Math.min(soft?.056:.007,(soft?.37:.19)*Math.min(w,h,d))),c,x,y,z,rx,ry,rz)
   }
   function tube(c,x,y,z,r,len){
     part(new T.CylinderGeometry(r,r,len,48),c,x,y,z,Math.PI/2)
   }
   if(id<8){
     const paint=[0x303438,0x6a4836,0x363f39,0x97805b,0x384043,0x776b56,0x343536,0x71492f][id]
     const length=[.205,.64,.56,.63,.54,.67,.72,.84][id]
     if(id===0){
       for(const s of [-1,1]){
         block(iron,s*.021,.017,-.09,.002,.003,.201)
         block(edge,s*.019,.0285,-.091,.002,.001,.194)
         block(black,s*.023,-.027,-.066,.003,.008,.065)
       }
       block(iron,0,-.024,-.077,.046,.039,.192)
       block(black,0,-.082,.002,.046,.134,.058,-.19)
       block(paint,0,.01,-.09,.043,.039,.213)
       block(black,0,.009,.017,.034,.029,.005)
       for(let j=0;j<5;j++)block(iron,0,.001+.003*j,.0198,.028,.0014,.001)
       for(let j=0;j<4;j++)block(iron,0,.009,-.149+j*.006,.044,.024,.002,-.19)
       block(iron,0,.03,-.084,.018,.002,.147)
       block(edge,0,.031,-.084,.001,.001,.145)
       block(iron,0,-.013,-.092,.047,.003,.14)
       block(brass,-.022,.008,-.088,.001,.003,.012)
       for(let j=0;j<7;j++)block(black,0,.01,-.006-j*.005,.044,.026,.002,-.16)
       block(edge,0,.03,.004,.039,.006,.02)
       for(const s of [-1,1]){
         block(black,s*.014,.035,.005,.012,.009,.012)
         block(chalk,s*.014,.036,.012,.004,.004,.002)
         block(iron,s*.021,-.021,-.01,.006,.008,.036)
       }
       block(black,0,.035,-.171,.008,.012,.01)
       block(brass,0,.036,-.165,.004,.006,.002)
       tube(black,0,.01,-.196,.012,.018)
     }else{
       const trim=id===3?0x695a45:0x282e31
       for(const s of [-1,1]){
         block(trim,s*.037,.002,-.04,.008,.061,.215)
         block(iron,s*.041,.019,-.05,.004,.014,.175)
         block(black,s*.043,.019,-.052,.002,.008,.166)
         block(edge,s*.044,.021,-.085,.002,.002,.085)
         for(let j=0;j<4;j++){
           const z=.037-j*.056
           part(new T.CylinderGeometry(.005,.005,.006,12),black,s*.042,-.011,z,0,0,Math.PI/2)
           part(new T.CylinderGeometry(.003,.003,.007,6),edge,s*.042,-.011,z,0,0,Math.PI/2)
         }
       }
       const fore=length*(id===7?.49:.64)
       block(paint,0,-.005,-.026,.076,.092,.31)
       block(iron,0,.025,-.054,.069,.056,.321)
       block(black,0,-.106,.013,.046,.13,.057,-.22)
       block(paint,0,-.025,.244,.065,.09,.3,.087)
       block(black,0,-.04,.39,.072,.126,.024)
       block(black,0,.043,-.104,.044,.027,.41)
       for(let j=0;j<24;j++)block(iron,0,.059,.084-.016*j,.05,.009,.009)
       block(paint,0,-.006,-(.17+fore)*.5,.071,.082,fore-.16)
       tube(iron,0,.007,-(length+fore)*.5,.018,length-fore+.047)
       tube(black,0,.007,-length,.024,.062)
       for(let j=0;j<3;j++)tube(edge,0,.007,-length+.012*j,.025,.003)
       if(id!==7){
         block(iron,0,-.093,-.117,.047,id<5?.155:.098,.085,id===1?.26:.12)
         for(let j=0;j<3;j++)block(black,0,-.1,-.143+j*.022,.049,.079,.007,.13)
       }else{
         block(paint,0,-.044,-.172,.067,.067,.45)
         block(black,0,-.069,-.067,.056,.036,.1)
       }
       for(const s of [-1,1]){
         for(let j=0;j<6;j++)block(black,.035*s,.004,-.211-j*(fore-.23)/6,.005,.018,.018)
         for(let j=0;j<3;j++)block(edge,s*.038,-.012,.042-.067*j,.005,.011,.011)
         block(iron,.021*s,.068,.036,.009,.019,.02)
         block(chalk,.021*s,.071,.047,.004,.004,.002)
       }
       block(black,0,.05,-fore,.009,.053,.015)
       block(brass,0,.071,-fore+.009,.005,.007,.002)
       block(black,0,.009,.131,.054,.047,.017)
       block(brass,0,-.003,.14,.028,.004,.003)
     }
   }else if(id<=9){
     const tint=id===8?0x47968a:0xbf7438
     block(iron,0,0,0,.18,.091,.121)
     block(tint,0,.022,0,.184,.064,.125)
     block(chalk,0,.022,0,.034,.066,.128)
     for(let j=0;j<3;j++)block(black,-.055+j*.048,.056,0,.024,.004,.076)
   }else if(id===10){
     for(const side of [-1,1]){
       block(iron,side*.032,-.005,0,.009,.038,.052)
       for(let j=0;j<3;j++)block(edge,side*.035,-.008+j*.006,.019,.006,.003,.005)
       for(const y of [-.018,.023]){
         tube(black,side*.026,y,.019,.0047,.006)
         tube(edge,side*.026,y,.022,.002,.001)
       }
     }
     block(black,0,-.023,0,.068,.018,.077)
     for(let s of [-1,1])block(iron,.026*s,.004,0,.012,.055,.035)
     block(iron,0,.031,0,.063,.012,.035)
     block(0x282e31,0,-.017,.026,.007,.004,.015)
   }else if(id===11){
     tube(iron,0,0,0,.029,.188)
     for(const s of [-1,1]){
       tube(black,0,0,.093*s,.044,.076)
       tube(0x216d82,0,0,.131*s,.034,.003)
       for(let i=0;i<5;i++){
         const rim=new T.TorusGeometry(.0346+i*.0017,.00089,6,72)
         part(rim,[iron,black,black,iron,black][i],0,0,s*.132)
       }
       for(let j=0;j<48;j++){
         const a=j*Math.PI/24
         block(iron,.041*Math.cos(a),.041*Math.sin(a),s*.109,.009,.004,.039,0,0,a)
       }
       for(let i=0;i<5;i++)tube(edge,0,0,s*(.062+i*.006),.045,.002)
     }
     for(const s of [-1,1]){
       part(new T.CylinderGeometry(.025,.025,.02,36),iron,s*.042,0,.01,0,0,Math.PI/2)
       for(let i=0;i<4;i++)part(new T.CylinderGeometry(.0255,.0255,.0015,36),black,s*(.037+i*.004),0,.01,0,0,Math.PI/2)
     }
     part(new T.CylinderGeometry(.024,.024,.021,36),iron,0,.042,0)
     block(black,0,.031,0,.045,.045,.047)
     block(black,0,-.029,0,.06,.025,.105)
   }else if(id<=20){
     const level=tier(id),kind=gearSlot(id)
     const cloth=[0,0x69705b,0x425968,0x8c704e][level],binding=0x282e2e
     const accent=[0,0xc0c6b7,0x6bbbe1,0xffcb70][level]
     if(kind===1){
       part(new T.SphereGeometry(.154,32,14,0,Math.PI*2,0,1.63).scale(1,1,1.145),cloth,0,0,0)
       for(const y of [0,.013,.046])part(new T.TorusGeometry(y===.046?.147:.154,y===0?.008:.004,6,36).scale(1,1.145,1),binding,0,y,0,Math.PI/2)
       for(const s of [-1,1]){
         block(binding,.147*s,.028,0,.022,.032,.144)
         if(level>1)block(cloth,.144*s,-.013,.018,.02,.061,.084)
         for(let j=0;j<3;j++)block(edge,s*.158,.028,-.044+j*.044,.006,.014,.025)
       }
       if(level===3)block(0x273337,0,.01,-.146,.212,.086,.051,-.23)
       block(accent,0,.151,0,.04,.008,.075)
     }else if(kind===0){
       const depth=.345+level*.045,h=.135+level*.018
       block(cloth,0,h*.5,0,.306,h,depth)
       block(binding,0,h-.038,0,.308,.011,depth+.003)
       block(binding,0,h-.027,0,.308,.005,depth+.003)
       block(binding,0,.065,-depth*.51,.113,.029,.063)
       block(cloth,0,h-.007,-.131,.291,.102,.136)
       block(binding,0,h-.002,.061,.227,.098,.225)
       block(cloth,0,h+.011,.061,.231,.106,.227)
       for(let j=0;j<3;j++)block(binding,0,h+.065,.023+j*.038,.17,.008,.015)
       for(const s of [-1,1]){
         block(cloth,.149*s,.069,.032,.074,.129,.232)
         block(binding,.149*s,.076,.009,.08,.134,.027)
         block(binding,s*.088,h+.04,-.114,.029,.012,.124)
         block(iron,s*.088,h+.051,-.095,.046,.023,.042)
       }
       for(let j=0;j<level;j++)block(accent,(j-(level-1)/2)*.027,h+.045,-.125,.016,.009,.045)
     }else{
       block(cloth,0,.047,.03,.35,.094,.291)
       block(cloth,0,.052,-.093,.261,.094,.178)
       for(const s of [-1,1]){
         block(binding,s*.113,.058,-.174,.079,.053,.172,0,-s*.16)
         block(cloth,s*.114,.076,-.206,.071,.032,.11,0,-s*.16)
         block(iron,s*.109,.088,-.171,.079,.013,.031)
         block(binding,s*.181,.04,.074,.068,.07,.159)
         block(cloth,s*.183,.049,.074,.069,.071,.092)
       }
       for(let j=0;j<4;j++)block(binding,0,.102,-.123+j*.038,.226,.007,.015)
       for(let j=-1;j<=1;j++){
         block(cloth,j*.09,.114,.082,.084,.067,.145)
         block(binding,j*.09,.137,.05,.083,.027,.067)
         block(cloth,j*.09,.149,.047,.063,.01,.054)
       }
       for(let j=0;j<level;j++)block(accent,(j-(level-1)/2)*.029,.11,-.081,.018,.012,.038)
     }
   }else if(id===24){
     const ring=(y,r,h,c)=>part(new T.CylinderGeometry(r,r,h,32),c,0,y,0)
     ring(.104,.061,.177,0x186986)
     for(const y of [.014,.195])ring(y,.056,.016,0xb7c7c9)
     for(const y of [.04,.052,.154])ring(y,.062,.007,0x60ddbc)
     block(0x465964,0,.207,.007,.024,.004,.046)
     for(const z of [-1,1])block(0xffcb61,0,.105,z*.061,.025,.077,.005,0,0,-.43)
   }else{
     const kit=id===23,roll=id===21
     const w=roll?.167:kit?.32:.256,d=w*.71,h=kit?.139:.088
     const fabric=roll?0xd4cbb9:kit?0x215752:0x9d5033
     block(fabric,0,h*.5,0,w,h,d)
     block(roll?0x52847a:0x202c2e,0,h*.47,0,w+.003,.014,d+.003)
     for(const s of [-1,1])block(roll?0x52847a:0x2d3b39,s*w*.345,h*.5,0,.024,h+.004,d+.005)
     if(!roll)block(0x2f3431,0,h*.48,-d*.54,.117,.024,.041)
     const mark=roll?0x237464:0xf9f6e8
     block(mark,0,h+.002,0,.36*w,.006,.104*w)
     block(mark,0,h+.0025,0,.104*w,.006,.36*w)
   }
   const result=new T.Mesh(mergeGeometries(parts),id>=12&&id<24?canvasCloth:finish)
   for(const g of parts)g.dispose()
   return result
 }
 const canvasCloth=new T.MeshStandardMaterial({vertexColors:true,metalness:.035,roughness:.89,side:T.DoubleSide})
 canvasCloth.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 textile;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntextile=position;')
   s.fragmentShader='varying vec3 textile;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     vec2 st=(textile.xy+textile.zz*vec2(.65,.38))*382.;
     float weave=cos(st.x*3.14)*sin(st.y*3.14);
     float n=fract(sin(dot(floor(st),vec2(12.9898,78.233)))*43758.5);
     diffuseColor.rgb*=1.+(.16*weave+.17*(n-.5))*(1.-smoothstep(.2,1.8,length(fwidth(st))));`)
 }
 const right=gloves(false),left=gloves(true)
 const models=Array.from({length:labels.length},(_,i)=>model(i))
 const overlay=new T.Scene(),eye=new T.PerspectiveCamera(54,1,.009,3),rig=new T.Group()
 overlay.environment=scene.environment;overlay.environmentIntensity=.58
 const sun=new T.DirectionalLight(0xffefd9,3.8),fill=new T.HemisphereLight(0xd3e4ff,0xb49b77,.97)
 sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-.57,right:.57,top:.57,bottom:-.57,near:.5,far:4})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.00053;sun.shadow.bias=-.00009
 sun.target.position.set(.03,-.13,-.54)
 overlay.add(rig,sun,sun.target,fill)
 const inverse=new T.Quaternion(),environment=new T.Quaternion().setFromEuler(scene.environmentRotation),sky=vec(),probe=vec(9999,9999,9999)
 let sunlight=1,exposure=1
 const flash=flashSprite()
 const glint=new T.PointLight(0xffb664,.2,.9)
 const visor=optics()
 let shown=''
 function render(renderer,camera,id,optic,aim,phase,pace,kick,dip,burst,reload,air){

   if(shown!==id+':'+optic){
     shown=id+':'+optic;rig.clear()
     rig.add(models[id].clone(),right,left)
     if(id){
       if(optic){
         const scope=models[optic].clone();scope.position.set(0,optic===11?.117:.104,-.066);rig.add(scope)
         scope.add(optic===11?visor.lens:visor.dot)
       }
     }
     for(const m of rig.children)m.castShadow=m.receiveShadow=true
     flash.position.set(0,id?.007:.01,-[.243,.73,.65,.72,.63,.76,.81,.93][id])
     glint.position.copy(flash.position);rig.add(flash,glint)
   }
   // Bring the harbour light and HDR horizon into the moving camera frame.
   inverse.copy(camera.quaternion).invert()
   overlay.environmentRotation.setFromQuaternion(new T.Quaternion().multiplyQuaternions(inverse,environment))
   sun.position.copy(sunDir).applyQuaternion(inverse).multiplyScalar(2).add(sun.target.position)
   if(probe.distanceToSquared(camera.position)>.35){
     probe.copy(camera.position)
     sunlight=trace(probe,sky.copy(probe).addScaledVector(sunDir,89))?.07:1
   }
   exposure+=(sunlight-exposure)*.22
   sun.intensity=3.76*exposure
   overlay.environmentIntensity=.34+.29*exposure
   fill.intensity=.76+.37*exposure
   flare(flash,burst,(id?.202:.117)*(1-.36*aim))
   if(flash.visible)flash.material.rotation=phase*19
   glint.visible=flash.visible
   glint.intensity=flash.visible?.44*(burst/flashTime)**2:0
   const t=aim*aim*(3-2*aim),mix=T.MathUtils.lerp
   const sway=Math.sin(phase)*pace*(1-t)
   const height=optic===11?.117:optic===10?.107:id?.08:.041
   const pull=optic===11?-.17:optic===10?-.21:id?-.297:-.222
   rig.position.set(mix(id?.127:.121,0,t)+sway*.013,
     mix(id?-.143:-.091,-height,t)+Math.cos(phase*2)*pace*.006*(1-t)+kick*.009-.25*dip,
     mix(id?-.49:-.468,pull,t)+kick*mix(.038,.006,t))
   rig.rotation.set(.078*(1-t)+kick*mix(.152,.028,t)-.49*dip,.155*(1-t)+.032*sway,-.09*(1-t)+.024*sway-.44*dip+kick*.017)
   // Keyframe the overlay and free hand separately, including a short
   // settling movement. Use game time so pauses freeze the whole pose.
   const ramp=(a,b)=>T.MathUtils.smoothstep(reload,a,b)
   const cant=ramp(0,.24)-ramp(.72,1)
   const reach=ramp(.12,.38)-ramp(.55,.78)
   const tap=ramp(.54,.62)-ramp(.62,.71)
   const settle=ramp(.74,.87)-ramp(.87,1)
   rig.rotation.z+=.64*cant-.07*settle
   rig.rotation.y+=.36*cant
   rig.rotation.x+=.14*cant+.045*tap-.026*settle
   rig.position.x+=.039*cant
   rig.position.z+=.051*cant-.009*tap
   rig.position.y-=.036*cant-.018*tap
   left.visible=!!id||reload>0
   left.position.set(-.073*reach-.022*cant,
     -.194*reach-.043*cant+.023*tap-(id?0:.45*(1-cant)),
     (id?-.28+.172*cant:-.068)+.07*reach)
   left.rotation.set(.38*reach,-.3*cant,-.53*cant+.13*tap)
   rig.position.y-=.004*air*(1-t)
   rig.rotation.x+=.012*air*(1-t)
   eye.aspect=camera.aspect;eye.updateProjectionMatrix()
   visor.update(renderer,camera,aim,optic===11,eye)
   renderer.autoClear=false;renderer.clearDepth();renderer.render(overlay,eye);renderer.autoClear=true
 }
 return {models,render,visor,rig}
}
