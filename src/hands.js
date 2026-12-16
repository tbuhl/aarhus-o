import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {vec} from './geometry.js'

// Smooth connected cross-sections, with a transported frame along every
// finger and forearm. All of the stitching travels with the model.
const textile=new T.MeshStandardMaterial({roughness:.82,metalness:.015,vertexColors:true,side:T.DoubleSide})
textile.onBeforeCompile=s=>{
 s.vertexShader='attribute vec3 threadData; varying vec3 fabricUV; varying vec3 clothP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nclothP=position;fabricUV=threadData;')
 s.fragmentShader=`varying vec3 fabricUV; varying vec3 clothP;
 float fiber(vec2 p){
   vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
   q+=dot(q,q.yzx+33.33);
   return fract((q.x+q.y)*q.z);
 }
 `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 st=fabricUV.xy;
   float sleeve=step(1.5,fabricUV.z);
   float fabric=step(.5,fabricUV.z);
   vec2 yarn=mat2(.8,.6,-.6,.8)*st*1.35;
   float aa=1.-smoothstep(.55,2.4,length(fwidth(yarn)));
   float speck= fiber(floor(yarn*1.7))-.5;
   float weave=cos(yarn.x*3.14)*sin(yarn.y*3.14);
   float twill=sin(yarn.x*2.7+yarn.y*1.6);
   vec2 rip=abs(fract(st/6.)-.5);
   float check=(1.-smoothstep(.015,.071,min(rip.x,rip.y)))*(1.-smoothstep(1.,4.,length(fwidth(st))));
   float tooth=.45*speck+.24*weave+.17*twill;
   diffuseColor.rgb*=1.+aa*mix(.85*speck,tooth,fabric)+.24*fabric*check;
   float fold=sin(st.y*.42+sin(st.x*.25)*1.6+cos(st.x*.058)*4.);
   diffuseColor.rgb*=.82+.13*fold*sleeve+.17*smoothstep(-.2,.03,clothP.y);
   // Piping and interrupted double stitching along the glove and coat panels.
   float line=abs(st.x);
   float stitch=(1.-smoothstep(.19,.62,abs(line-2.1)))*step(.25,fract(st.y*.26));
   diffuseColor.rgb*=1.-.53*(1.-smoothstep(.3,1.3,line));
   diffuseColor.rgb+=vec3(.124,.114,.093)*stitch;
   float nearGrip=1.-smoothstep(.023,.055,abs(clothP.x));
   diffuseColor.rgb*=1.-.48*nearGrip*(1.-smoothstep(.045,.10,-clothP.y));
 `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=clamp(.56+.26*fabric+aa*(.28*speck+.12*weave),.32,.96);
 `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   normal=normalize(normal+aa*vec3(tooth,speck,0.)*.29);
 `)
}
export function gloves(support){
 const parts=[]
 // Profiles in millimetres, relative to the grip pose.
 function loft(color,profile,wrinkle=0,sides=24){
   const pts=profile.map(([x,y,z])=>vec(x,y,z))
   const path=new T.CatmullRomCurve3(pts),rings=(profile.length-1)*4
   const frame=path.computeFrenetFrames(rings,false)
   let length=0
   const textileType=color===cloth?2:color===pad?1:0
   const pos=[],col=[],thread=[],idx=[],tint=new T.Color(color)
   for(let i=0;i<=rings;i++){
     const k=Math.min(profile.length-2,Math.floor(i/4)),q=i/4-k
     const P=path.getPoint(i/rings),smooth=q*q*(3-2*q)
     const size=j=>T.MathUtils.lerp(profile[k][j]??profile[k][3],profile[k+1][j]??profile[k+1][3],smooth)
     if(i)length+=P.distanceTo(path.getPoint((i-1)/rings))
     for(let j=0;j<sides;j++){
       const a=j*Math.PI*2/sides
       const fold=Math.sin(i*1.6+1.6*Math.cos(a*2+i*.29))+.4*Math.sin(i*3-a)
       const pleat=Math.sin(i*1.17+2.35*Math.sin(a+i*.33)+.88*Math.cos(4*a))
       const dip=Math.pow(Math.max(0,pleat),4.)
       const f=1+wrinkle*(fold*.66-.87*dip)
       thread.push(((j/sides+.125)%.25-.125)*Math.PI*2*profile[1][3],length,textileType)
       const pt=P.clone().addScaledVector(frame.normals[i],Math.cos(a)*size(3)*f).addScaledVector(frame.binormals[i],Math.sin(a)*size(4)*f)
       pos.push(pt.x*.001,pt.y*.001,pt.z*.001)
       const ao=(.56+.44*Math.sin(i/rings*Math.PI)**.42)*(1+wrinkle*(fold*1.45-4.1*dip))
       col.push(tint.r*ao,tint.g*ao,tint.b*ao)
       if(i){
         const u=(i-1)*sides+j,v=(i-1)*sides+(j+1)%sides
         idx.push(u,v,u+sides,v,v+sides,u+sides)
       }
     }
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   g.setAttribute('color',new T.Float32BufferAttribute(col,3))
   g.setAttribute('threadData',new T.Float32BufferAttribute(thread,3))
   g.setIndex(idx);g.computeVertexNormals();parts.push(g)
 }
 const cloth=0x4c4a3c,leather=0x252524,pad=0x404039,seam=0x837765
 function stitches(points){
   const path=new T.CatmullRomCurve3(points.map(p=>vec(...p)))
   const N=Math.ceil(path.getLength()/3.6)
   for(let j=0;j<N;j++)loft(seam,[j/N,(j+.67)/N].map(t=>[...path.getPointAt(t).toArray(),.43]),0,6)
 }
 if(support){
   loft(cloth,[[-45,-82,36,32],[-80,-101,78,48],[-99,-106,96,55],[-114,-110,108,49],[-129,-114,121,59],[-144,-119,133,54],[-161,-124,149,62],[-235,-187,251,68],[-295,-252,356,83]],.069,32)
   loft(0x282e2d,[[-63,-91,53,43],[-74,-95,65,49],[-87,-98,78,52],[-95,-101,85,51]],.017,32)
   loft(0x787462,[[-85,-98,76,52],[-87,-99,78,52]],0,32)
   // Ribbed wrist closure and the reinforced pull tab.
   for(let j=0;j<5;j++)loft(0x191c1b,[[-66-j*4,-93-j*1.5,56+j*4,45+j*2],[-68-j*4,-94-j*1.5,58+j*4,46+j*2]],.01,32)
   loft(0x232422,[[-104,-72,35,3],[-97,-53,51,9],[-82,-44,67,10],[-65,-49,84,7],[-59,-56,90,2]],.012,24)
   stitches([[-106,-65,39],[-96,-48,51],[-82,-37,67],[-64,-45,86]])
   loft(leather,[[-34,-74,19,37],[-43,-80,32,49],[-58,-88,48,48],[-68,-94,60,44]],.013,32)
   loft(0x807d65,[[-54,-86,44,48],[-57,-88,47,49]],0,32)
   loft(pad,[[-47,-77,28,33],[-31,-58,7,44],[-11,-52,-5,42], [19,-46,-6,32],[31,-38,-9,4]],.02)
   for(let j=0;j<4;j++){
     const z=-42+j*22,h=[8,17,14,9][j],r=9.6+j*.4
     loft(leather,[[9,-59,z,7],[32,-51,z,r],[43,-34,z,r],[43,-7,z+1,r],[40,h,z+1,r*.8],[35,h+3,z+1,1]],.03)
     loft(pad,[[35,-47,z,6],[42,-38,z,9],[45,-29,z,8],[45,-25,z,2]])
   }
   loft(leather,[[-48,-55,19,20],[-52,-24,24,17],[-47,-5,17,15],[-45,3,-14,13],[-42,3,-40,10],[-42,1,-46,1]],.027)
   loft(pad,[[-62,-48,23,5],[-63,-24,22,10],[-59,-6,6,9],[-55,6,-18,6],[-51,5,-27,1]])
   stitches([[-65,-39,31],[-69,-17,27],[-60,2,6],[-56,8,-17]])
   for(let j=0;j<3;j++)loft(0x20201f,[[-62,-18+j*4,21,1],[-65,-18+j*4,12,1.3],[-62,-15+j*4,6,.4]])
   for(let j=0;j<4;j++)loft(0x353934,[[-46-j*4,-55-j*3,40+j*4,2],[-61-j*4,-65-j*3,20+j*4,3],[-69-j*4,-80-j*3,6+j*4,2]])
 }else{
   loft(cloth,[[31,-112,63,38],[42,-129,89,54],[65,-147,135,56],[106,-208,208,71],[160,-273,324,78]],.063,32)
   loft(leather,[[20,-94,46,38],[28,-105,55,47],[40,-127,83,48],[44,-134,91,41]],.016,28)
   loft(seam,[[34,-119,74,49],[35,-120,76,49]],0,28)
   loft(pad,[[28,-112,66,34],[26,-93,44,41],[27,-71,24,39],[22,-54,9,29],[14,-46,-6,12],[13,-48,-18,2]],.035,36)
   loft(leather,[[9,-109,59,19],[-6,-95,52,16],[-8,-81,41,12],[-4,-61,32,8]],.035)
   for(let j=0;j<4;j++){
     const x=5+j*11
     loft(0x292a26,[[x,-105,80,2],[x,-93,82,6],[x,-81,72,6],[x,-75,64,2]],.022)
   }
   for(let j=0;j<3;j++){
     const y=-59-j*20
     loft(leather,[[49,y,16,8],[39,y,-12,12],[23,y,-33,11],[-8,y,-37,10],[-27,y+3,-28,11],[-29,y+4,-16,10],[-25,y+4,-7,7],[-23,y+4,-4,1]],.026)
     loft(pad,[[48,y,9,2],[49,y,-6,9],[36,y,-26,9],[22,y,-37,4]])
   }
   loft(leather,[[26,-69,45,21],[8,-60,42,19],[-13,-46,27,17],[-28,-36,3,14],[-30,-33,-19,13],[-29,-34,-37,10],[-26,-34,-45,2]],.034,32)
   loft(pad,[[8,-55,56,4],[-14,-39,41,13],[-30,-26,14,10],[-36,-24,-10,8],[-34,-26,-29,4],[-33,-27,-34,1]],.025)
   loft(0x252520,[[-5,-83,66,5],[0,-72,63,12],[14,-62,56,10],[34,-55,49,6],[44,-50,36,1]],.016)
   for(let i=0;i<3;i++){
     const z=4+i*4
     loft(0x242521,[[-41,-33,z,1],[-39,-23,z,1.55],[-31,-17,z,1.4],[-25,-19,z,.4]])
   }
   stitches([[-6,-55,55],[-24,-39,35],[-39,-29,12],[-43,-27,-11],[-36,-28,-33]])
   stitches([[-11,-86,67],[1,-74,74],[16,-63,64],[37,-55,51]])
   for(let i=0;i<3;i++)loft(0x1e211f,[[3,-112+i*4,83,2],[20,-106+i*4,92,3],[40,-99+i*4,86,3],[55,-93+i*4,69,2]])
 }
 const mesh=new T.Mesh(mergeGeometries(parts),textile)
 for(const p of parts)p.dispose()
 return mesh
}
