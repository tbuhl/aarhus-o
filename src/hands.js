import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {vec} from './geometry.js'

// Smooth connected cross-sections, with a transported frame along every
// finger and forearm. All of the stitching travels with the model.
const textile=new T.MeshStandardMaterial({roughness:.82,metalness:.015,vertexColors:true,side:T.DoubleSide})
textile.onBeforeCompile=s=>{
 s.vertexShader='varying vec3 clothP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nclothP=position;')
 s.fragmentShader='varying vec3 clothP;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 st=(clothP.xy+clothP.z*vec2(.55,.78))*1350.;
   float n=fract(sin(dot(floor(st),vec2(12.9898,78.233)))*43758.5);
   float thread=sin(st.x*3.1)*cos(st.y*3.1);
   float coverage=1.-smoothstep(.6,2.,length(fwidth(st)));
   diffuseColor.rgb*=1.+coverage*((n-.5)*.51+thread*.21);
   float grain=sin(clothP.y*530.+sin(clothP.x*133.)+clothP.z*418.);
   vec3 grid=floor(clothP*345.);
   float patches=sin(grid.x*.35+sin(grid.z*.6)+grid.y*.54)+sin(grid.z*.62+cos(grid.y*.72));
   float fabric=smoothstep(.053,.108,vColor.g);
   diffuseColor.rgb*=1.+fabric*(.32*smoothstep(-.4,.4,patches)-.23+.065*grain);
   diffuseColor.rgb*=.89+.14*smoothstep(-.2,.02,clothP.y);
 `)
}
export function gloves(support){
 const parts=[]
 // Profiles in millimetres, relative to the grip pose.
 function loft(color,profile,wrinkle=0,sides=16){
   const pts=profile.map(([x,y,z])=>vec(x,y,z))
   const path=new T.CatmullRomCurve3(pts),rings=(profile.length-1)*4
   const frame=path.computeFrenetFrames(rings,false)
   const pos=[],col=[],idx=[],tint=new T.Color(color)
   for(let i=0;i<=rings;i++){
     const k=Math.min(profile.length-2,Math.floor(i/4)),q=i/4-k
     const P=path.getPoint(i/rings),smooth=q*q*(3-2*q)
     const size=j=>T.MathUtils.lerp(profile[k][j]??profile[k][3],profile[k+1][j]??profile[k+1][3],smooth)
     for(let j=0;j<sides;j++){
       const a=j*Math.PI*2/sides
       const fold=Math.sin(i*1.6+1.6*Math.cos(a*2+i*.29))+.4*Math.sin(i*3-a)
       const f=1+wrinkle*fold
       const pt=P.clone().addScaledVector(frame.normals[i],Math.cos(a)*size(3)*f).addScaledVector(frame.binormals[i],Math.sin(a)*size(4)*f)
       pos.push(pt.x*.001,pt.y*.001,pt.z*.001)
       const ao=(.85+.15*Math.sin(i/rings*Math.PI))*(1+wrinkle*fold)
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
   g.setIndex(idx);g.computeVertexNormals();parts.push(g)
 }
 const cloth=0x575746,leather=0x292d2e,pad=0x414442,seam=0x787462
 if(support){
   loft(cloth,[[-45,-82,36,32],[-80,-101,78,48],[-99,-106,96,55],[-114,-110,108,49],[-129,-114,121,59],[-144,-119,133,54],[-161,-124,149,62],[-235,-187,251,68],[-295,-252,356,83]],.069,32)
   loft(0x282e2d,[[-63,-91,53,43],[-74,-95,65,49],[-87,-98,78,52],[-95,-101,85,51]],.017,32)
   loft(0x787462,[[-85,-98,76,52],[-87,-99,78,52]],0,32)
   loft(0x363b3e,[[-78,-56,78,12],[-82,-50,63,18],[-90,-51,54,16]],.012,24)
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
   loft(seam,[[-63,-39,31,1],[-65,-17,27,1],[-59,2,6,1],[-56,8,-17,.5]])
   for(let j=0;j<4;j++)loft(0x353934,[[-46-j*4,-55-j*3,40+j*4,2],[-61-j*4,-65-j*3,20+j*4,3],[-69-j*4,-80-j*3,6+j*4,2]])
 }else{
   loft(cloth,[[31,-112,63,38],[42,-129,89,54],[65,-147,135,56],[106,-208,208,71],[160,-273,324,78]],.063,32)
   loft(leather,[[20,-94,46,38],[28,-105,55,47],[40,-127,83,48],[44,-134,91,41]],.016,28)
   loft(seam,[[34,-119,74,49],[35,-120,76,49]],0,28)
   loft(pad,[[29,-109,65,41],[27,-87,34,41],[28,-64,10,37],[20,-48,-8,24],[13,-48,-18,3]],.026)
   for(let j=0;j<3;j++){
     const y=-59-j*21
     loft(leather,[[49,y,16,8],[39,y,-12,12],[23,y,-33,11],[-8,y,-37,10],[-25,y+3,-29,9],[-27,y+4,-19,1]],.026)
     loft(pad,[[48,y,9,2],[49,y,-6,9],[36,y,-26,9],[22,y,-37,4]])
   }
   loft(leather,[[25,-63,36,19],[2,-51,31,16],[-18,-38,18,12],[-30,-33,-9,13],[-31,-31,-42,10],[-29,-31,-49,1]],.023)
   loft(0x484944,[[-7,-45,39,4],[-20,-35,31,11],[-30,-28,11,8],[-36,-25,-22,5],[-33,-25,-39,1]])
   for(let j=0;j<4;j++)loft(0x3e403d,[[j*8-3,-82,62,4],[j*8,-71,62,5],[j*8+9,-58,51,4]])
   loft(seam,[[-9,-39,43,.9],[-24,-30,29,.9],[-35,-26,10,.9],[-36,-24,-23,.45]])
   for(let i=0;i<5;i++)loft(0x272b2c,[[4+i*4,-70-i*5,59+i*4,2],[24+i*4,-57-i*5,53+i*4,3],[47+i*4,-63-i*5,40+i*4,2]])
 }
 const mesh=new T.Mesh(mergeGeometries(parts),textile)
 for(const p of parts)p.dispose()
 return mesh
}
