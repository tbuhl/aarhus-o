import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {sunDir} from './materials.js'
import {vec} from './geometry.js'

// Original adult character rigs. All dimensions use the map's metre scale.
// Batch the clothing and trim for each moving part to share meshes across a round.
const textile=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.8})
textile.onBeforeCompile=s=>{
 s.vertexShader='varying vec3 fabric;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfabric=position;')
 s.fragmentShader='varying vec3 fabric;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 xy=(fabric.xy+fabric.zz*vec2(.73,.34));
   float noise=fract(sin(dot(floor(xy*640.),vec2(12.9898,78.233)))*43758.5);
   float thread=cos(xy.x*2600.)*sin(xy.y*2700.);
   float camo=sin(xy.x*106.+cos(xy.y*88.)*2.)*cos(xy.y*59.+sin(xy.x*44.));
   float d=1.-smoothstep(.004,.024,length(fwidth(xy)));
   diffuseColor.rgb*=1.+d*((noise-.5)*.24+thread*.095)+.16*smoothstep(-.4,.4,camo);
 `)
}
const visor=new T.MeshStandardMaterial({color:0x38505b,metalness:.61,roughness:.14,envMapIntensity:2.1})
const dark=0x202426,binding=0x333632,web=0x514f43,silver=0x99978c,tag=0xf07639
const looks=[
 [0x655f46,0x434a43,0x383e35,0x523c30],[0x555e61,0x37414a,0x30353a,0x996c51],
 [0x9b7854,0x4f4a3e,0x665d46,0xc68f6b],[0x63554a,0x303539,0x4a5141,0x794b37],
 [0x69735a,0x585644,0x40473c,0xcf9676],[0x83533a,0x3e4749,0x353931,0x825c48]
]
function tailor(index){
 const [coat,trousers,vest,skin]=looks[index]
 let parts=[]
 function add(g,c,x,y,z,rx=0,ry=0,rz=0){
   if(g.index)g=g.toNonIndexed()
   g.deleteAttribute('uv')
   const attr=new Float32Array(g.attributes.position.count*3),color=new T.Color(c)
   for(let i=0;i<attr.length;i+=3)color.toArray(attr,i)
   g.setAttribute('color',new T.BufferAttribute(attr,3))
   g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);parts.push(g)
 }
 function box(c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
   add(new RoundedBoxGeometry(w,h,d,1,Math.min(.027,.25*Math.min(w,h,d))),c,x,y,z,rx,ry,rz)
 }
 function oval(c,x,y,z,w,h,d,rx=0,rz=0){
   add(new T.SphereGeometry(1,14,10).scale(w,h,d),c,x,y,z,rx,0,rz)
 }
 // Elliptical sections with alternating folds along the sleeves and knees.
 function contour(c,rows,wrinkle=.02){
   const ps=[],is=[],n=20
   for(let k=0;k<rows.length;k++){
     const [y,w,d,z=0,x=0]=rows[k]
     for(let j=0;j<n;j++){
       const a=j*2*Math.PI/n,t=1+wrinkle*(Math.sin(k*2.7+a*3)+Math.sin(a*7+k*.8))
       ps.push(x+w*t*Math.sin(a),y+wrinkle*.14*Math.cos(a*3+k),z+d*t*Math.cos(a))
       if(k){
         const u=(k-1)*n+j,v=(k-1)*n+(j+1)%n
         is.push(u,v,u+n,v,v+n,u+n)
       }
     }
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setIndex(is);g.computeVertexNormals()
   add(g,c,0,0,0)
 }
 let zones=[]
 function region(name){
   zones.push([parts.reduce((n,g)=>n+g.attributes.position.count/3,0),name])
 }
 function finish(last='leg'){
   region(last)
   const mesh=new T.Mesh(mergeGeometries(parts),textile)
   mesh.userData.zones=zones;zones=[]
   mesh.receiveShadow=true
   for(const g of parts)g.dispose()
   parts=[];return mesh
 }
 const root=new T.Group(),body=new T.Group(),torso=new T.Group()
 root.add(body);body.name='hips';body.add(torso);torso.name='chest'
 oval(trousers,0,.005,-.014,.175,.149,.124)
 contour(coat,[[.016,.158,.121],[.065,.169,.118],[.1,.153,.106],[.18,.16,.113],[.31,.185,.126],[.397,.208,.122],[.49,.215,.106],[.51,.176,.093],[.541,.074,.073]])
 contour(vest,[[.112,.178,.139],[.13,.185,.143],[.35,.2,.153],[.464,.196,.134],[.48,.154,.116]],.009)
 box(dark,0,.07,0,.365,.061,.259)
 box(silver,0,.069,.136,.075,.038,.016)
 region('body')
 box(vest,0,.306,-.179,.313,.423,.157,-.07)
 box(binding,0,.273,-.27,.26,.199,.061,-.07)
 for(let i=0;i<4;i++)box(web,0,.197+i*.046,-.307,.224,.022,.013)
 region(null)
 for(const s of [-1,1]){
   box(binding,.123*s,.44,.088,.061,.194,.09,-.21,0,s*.14)
   box(web,.125*s,.432,.141,.04,.13,.024,0,0,s*.14)
   box(dark,.121*s,.397,.157,.046,.028,.019)
   box(binding,s*.175,.085,.018,.076,.134,.148)
   box(coat,s*.187,.116,.017,.065,.044,.154)
   box(vest,s*.156,.322,-.169,.078,.304,.14)
   box(web,s*.156,.416,-.183,.083,.05,.135)
 }
 for(let j=-1;j<2;j++){
   box(web,j*.098,.227,.157,.088,.15,.074)
   box(binding,j*.098,.26,.192,.086,.061,.019)
   box(vest,j*.098,.243,.203,.044,.063,.008)
 }
 box(dark,0,.36,.15,.14,.045,.02)
 for(let j=0;j<3;j++)box(tag,(j-1)*.025,.36,.163,.012,.03,.008,0,0,-.32)
 // Bent sleeves and a two-handed pose around a fictional pulse emitter.
 region('body')
 for(const side of [-1,1]){
   const elbow=side<0?.075:.125
   contour(coat,[[.183,.07,.07,elbow,side*.226],[.21,.084,.085,elbow,side*.226],
    [.239,.074,.081,elbow-.02,side*.23],[.273,.081,.084,elbow-.03,side*.234],
    [.31,.072,.077,.045,side*.235],[.38,.085,.086,.015,side*.232],
    [.455,.088,.098,0,side*.212],[.5,.073,.08,0,side*.199],[.519,.024,.027,0,side*.17]],.039)
   oval(coat,.213*side,.447,0,.085,.08,.096)
   oval(dark,.232*side,.211,elbow-.025,.078,.082,.08)
   box(tag,side*.303,.388,.013,.028,.043,.115)
   box(binding,side*.303,.441,.016,.027,.063,.097)
   box(silver,side*.318,.442,.014,.006,.014,.059)
   const start=vec(.228*side,.221,elbow),end=side<0?vec(-.049,.371,.244):vec(.042,.367,.407)
   const v=end.clone().sub(start),mid=start.clone().lerp(end,.5)
   function along(g,t,c){
     g.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1,0),v.clone().normalize()))
     add(g,c,...start.clone().lerp(end,t).toArray())
   }
   along(new T.CylinderGeometry(.056,.076,v.length(),16),.5,coat)
   for(let j=0;j<4;j++)along(new T.CylinderGeometry(.063,.068,.021,16),.46+j*.086,coat)
   along(new T.CylinderGeometry(.061,.058,.062,16),.89,dark)
   oval(binding,end.x,end.y,end.z,.06,.062,.083)
   for(let k=0;k<4;k++)box(dark,end.x+side*.031,end.y+.019-k*.013,end.z+.026,.036,.012,.061)
 }
 region('arm')
 box(dark,-.023,.43,.305,.093,.092,.426)
 box(0x454e50,-.023,.427,.421,.097,.083,.22)
 box(tag,-.023,.429,.534,.048,.025,.009)
 box(binding,-.023,.483,.279,.067,.042,.118)
 region(null)
 contour(binding,[[.495,.108,.088],[.532,.118,.098],[.568,.098,.091],[.603,.087,.078]],.05)
 torso.add(finish('body'))
 const head=new T.Group();head.name='head';head.position.set(0,.655,.029);torso.add(head)
 oval(skin,0,.018,.006,.094,.126,.109)
 contour(skin,[[-.103,.04,.041,.046],[-.086,.072,.075,.028],[-.049,.088,.091,.022],[.016,.094,.097,.021],[.075,.088,.09,.005]],0)
 oval(skin,0,-.017,.117,.018,.031,.023)
 for(const s of [-1,1]){
   oval(skin,s*.091,-.006,-.003,.015,.031,.021)
   box(dark,s*.103,-.012,-.01,.04,.089,.073)
   box(vest,s*.119,-.011,-.01,.026,.067,.052)
   oval(dark,s*.04,.013,.106,.057,.036,.024,0,s*.045)
   const lens=new T.Mesh(new T.SphereGeometry(1,18,12),visor)
   lens.scale.set(.05,.028,.021);lens.position.set(.04*s,.012,.114);head.add(lens)
 }
 box(binding,0,.015,.124,.024,.014,.011)
 contour(index%2?binding:vest,[[-.131,.071,.083,.012],[-.096,.089,.095,.023],[-.067,.089,.107,.019],[-.043,.093,.099,.022],[-.024,.09,.11,.015]],.027)
 for(let j=0;j<3;j++)box(dark,0,-.042-j*.015,.126-j*.004,.067-j*.009,.005,.009)
 const helmet=index%3===0?0x51564d:vest
 add(new T.SphereGeometry(1,26,12,0,Math.PI*2,0,1.58).scale(.116,.115,.138),helmet,0,.049,-.003)
 add(new T.TorusGeometry(.117,.007,7,32).scale(1,1.18,1),dark,0,.05,0,Math.PI/2)
 box(helmet,0,.056,.091,.201,.026,.104,-.055)
 for(const s of [-1,1])box(binding,s*.11,.068,-.006,.018,.038,.123)
 box(binding,0,.092,.116,.066,.059,.024,.35)
 box(silver,0,.089,.13,.036,.017,.009,.35)
 head.add(finish('head'))
 for(const s of [-1,1]){
   const hip=new T.Group(),knee=new T.Group(),foot=new T.Group()
   hip.name='leg'+s;knee.name='shin'+s;foot.name='boot'+s
   hip.position.set(.1*s,0,0);knee.position.y=-.419;foot.position.y=-.417
   body.add(hip);hip.add(knee);knee.add(foot)
   contour(trousers,[[-.428,.065,.065],[-.396,.078,.085],[-.369,.071,.08],[-.328,.088,.082],[-.294,.078,.084],[-.241,.089,.096],[-.14,.097,.111],[-.065,.104,.119],[-.008,.097,.109],[.041,.066,.082]],.044)
   box(vest,s*.084,-.203,.001,.079,.153,.155)
   box(binding,s*.09,-.159,.006,.08,.044,.151)
   hip.add(finish())
   contour(trousers,[[-.381,.064,.071],[-.34,.073,.078],[-.302,.064,.064],[-.257,.082,.079],[-.225,.07,.078],[-.157,.081,.084],[-.085,.08,.085],[-.046,.072,.076],[.025,.067,.08]],.049)
   oval(vest,0,-.012,.025,.081,.096,.081)
   box(binding,0,-.021,.096,.125,.146,.039)
   for(let j=0;j<3;j++)box(dark,0,.016-j*.035,.118,.103,.013,.008)
   knee.add(finish())
   box(dark,0,-.061,.048,.147,.05,.294)
   box(binding,0,-.019,.051,.143,.087,.281)
   box(dark,0,.031,-.009,.135,.152,.16)
   for(let j=0;j<4;j++)box(web,0,.016+.019*j,.07,.096,.009,.024,.18)
   foot.add(finish())
 }
 return root
}

export function runners(){
 const templates=looks.map((_,i)=>tailor(i))
 // A shared trolley and two harness straps keep riders visibly attached.
 const harness=new T.Group()
 const buckle=new T.MeshStandardMaterial({color:0xe9a635,metalness:.55,roughness:.36})
 const strap=new T.MeshStandardMaterial({color:0x262b2c,roughness:.8})
 const car=new T.Mesh(new T.BoxGeometry(.2,.19,.33),buckle)
 car.position.y=2.6;harness.add(car)
 for(const side of [-1,1]){
   const webbing=new T.Mesh(new T.CylinderGeometry(.016,.023,1.43,6),strap)
   webbing.position.set(side*.095,1.85,-.045)
   webbing.rotation.z=side*.128;webbing.rotation.x=.066
   harness.add(webbing)
 }
 // Project an articulated, soft-edged footprint along the sun direction.
 // The large world shadow map can remain cached while the characters run.
 const shadow=new T.PlaneGeometry(3,3.8).rotateX(-Math.PI/2).translate(0,0,-1)
 const contact=new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   uniforms:{left:{value:new T.Vector2()},right:{value:new T.Vector2()}},
   vertexShader:`varying vec2 p;
     void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 p;
     uniform vec2 left,right;
     float line(vec2 a,vec2 b,float radius,float blur){
       vec2 v=b-a;
       float t=clamp(dot(p-a,v)/max(dot(v,v),.001),0.,1.);
       return 1.-smoothstep(radius-blur,radius+blur,length(p-a-t*v));
     }
     float leg(vec2 f){
       float base=1.-smoothstep(.035,.31,length(p-f));
       return max(base*.57,line(f,vec2(f.x*.56,-1.16),.104,.087)*.34);
     }
     void main(){
       float a=max(leg(left),leg(right));
       a=max(a,.34*line(vec2(0.,-1.11),vec2(0.,-1.78),.264,.11));
       a=max(a,.34*line(vec2(0.,-1.84),vec2(0.,-2.054),.164,.106));
       gl_FragColor=vec4(.036,.052,.08,a);
     }`
 })
 const zero=new T.Vector2()
 const sunAngle=Math.atan2(sunDir.x,sunDir.z)
 return function create(index,random=Math.random){
   const mesh=templates[Math.max(0,index)%templates.length].clone()
   const body=mesh.getObjectByName('hips'),chest=mesh.getObjectByName('chest'),head=mesh.getObjectByName('head')
   const feet=[-1,1].map(s=>['leg','shin','boot'].map(n=>mesh.getObjectByName(n+s)))
   const scale=index<0?1.062:.965+random()*.073
   body.scale.set(index<0?1:scale*(.92+random()*.14),scale,scale)
   const blob=new T.Mesh(shadow,contact)
   blob.position.y=.075;blob.scale.setScalar(scale);mesh.add(blob)
   const prints=[new T.Vector2(),new T.Vector2()]
   blob.onBeforeRender=()=>{
     contact.uniforms.left.value.copy(prints[0])
     contact.uniforms.right.value.copy(prints[1])
     contact.uniformsNeedUpdate=true
   }
   let phase=index*2.73,motion=0
   function animate(dt,speed,t,fire,flinch,rest=0){
     motion+=(Math.min(1,speed/2.5)-motion)*(1-Math.exp(-dt*12))
     phase+=dt*(4.4+speed*2.71)
     const height=.899-.282*rest+.004*Math.sin(2.4*t+index)+motion*(.035*Math.cos(phase*2)-.048)
     body.position.y=scale*height+(mesh.position.y===0?.034:0)
     blob.rotation.y=sunAngle-mesh.rotation.y
     chest.rotation.x=.066+.103*motion+flinch*.17-fire*.076+rest*.32
     chest.rotation.y=.074*Math.sin(phase)*motion
     head.rotation.x=-chest.rotation.x+rest*.64+.024*Math.sin(t*2+index)
     head.rotation.y=-chest.rotation.y
     for(let j=0;j<2;j++){
       const [hip,knee,foot]=feet[j],a=phase+Math.PI*j
       // Solve both joints from the ankle trajectory. Only the returning
       // foot lifts, with a staggered stance as the character comes to rest.
       const z=(j===0?.13:-.11)*(1-motion)-motion*.34*Math.sin(a)
       const lift=motion*.226*Math.max(0,-Math.cos(a))**2
       const drop=height-.084-lift
       knee.rotation.x=2*Math.acos(Math.min(.998,Math.hypot(drop,z)/.836))
       hip.rotation.x=-Math.atan2(z,drop)-knee.rotation.x*.5
       hip.rotation.z=(j?1:-1)*.067
       foot.rotation.x=-hip.rotation.x-knee.rotation.x+lift*1.35
       foot.rotation.z=-hip.rotation.z
       prints[j].set((j?1:-1)*.153,z+.04).rotateAround(zero,blob.rotation.y)
     }
   }
   animate(0,0,0,0,0)
   // Collapse through the knees, roll the torso onto one hip, then settle.
   const side=index%2?1:-1
   let pose
   function fall(time){
     const ease=(a,b)=>T.MathUtils.smoothstep(time,a,b)
     const buckle=ease(0,.42),roll=ease(.17,.91),settle=ease(.81,1.14)
     const blend=T.MathUtils.lerp
     pose??={height:body.position.y,lean:chest.rotation.x,legs:feet.map(([h,k,f])=>[h.rotation.x,k.rotation.x,f.rotation.x])}
     body.position.y=blend(pose.height,.52*scale,buckle)-.352*scale*roll+.037*settle+.034
     body.position.x=-side*.14*roll
     body.rotation.z=side*roll*1.52
     body.rotation.y=side*(.21*buckle-.41*roll)
     chest.rotation.x=blend(pose.lean,.48,buckle)-.27*roll+.068*settle
     chest.rotation.z=side*(.21*buckle-.23*settle)
     head.rotation.x=.37*buckle-.21*roll
     head.rotation.z=side*(.18*buckle-.34*settle)
     for(const [j,[hip,knee,foot]] of feet.entries()){
       const [hx,kx,fx]=pose.legs[j]
       hip.rotation.x=blend(hx,-1.03,buckle)+(.34+j*.38)*roll
       knee.rotation.x=blend(kx,2.01,buckle)-(.81+j*.46)*roll
       hip.rotation.z=(j?1:-1)*.08*(1-roll)
       foot.rotation.x=blend(fx,-.74,buckle)+.52*roll
     }
     blob.scale.set(scale*(1+roll),scale,scale*(1-.48*roll))
     body.position.y-=.8*ease(1.16,1.55)
   }
   function airborne(t,open){
     blob.visible=false
     body.position.y=scale*(.86+.044*Math.sin(3*t+index))
     body.rotation.x=1.22*(1-open)
     chest.rotation.x=.07-.21*open
     head.rotation.x=-.19*(1-open)
     for(const [j,[hip,knee,foot]] of feet.entries()){
       hip.rotation.x=-.4*open+.12*Math.sin(t*4+j*3)
       hip.rotation.z=(j?1:-1)*(.36-.14*open)
       knee.rotation.x=.6+.19*Math.sin(t*3+j*2)
       foot.rotation.x=.31
     }
   }
   let trolley
   function unclip(){if(trolley)trolley.visible=false}
   function hanging(t){
     if(!trolley){trolley=harness.clone();mesh.add(trolley)}
     trolley.visible=true
     airborne(t,1)
     chest.rotation.x=-.19
     for(const [hip,knee] of feet){
       hip.rotation.x=-.74
       knee.rotation.x=1.09
     }
   }
   function landed(){unclip();blob.visible=true;body.rotation.x=0;animate(0,0,0,0,0)}
   const muzzle=out=>chest.localToWorld(out.set(-.023,.429,.559))
   return {mesh,animate,fall,airborne,landed,muzzle,hanging,unclip}
 }
}
