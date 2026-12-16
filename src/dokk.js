import * as T from 'three'
import {scene,box,post,metal,opaque,rod,vec,at,edges,Batch} from './geometry.js'
import {surface} from './materials.js'
import {bike} from './street.js'
import {dockMap,dockPoint,dockAngle,plazaY,deckY,plaza,outer,inner,stairWidth,stairRun} from './physics.js'

const aluminium=0xbfc4c6,steel=0x5a676c
function label(pos,r){
 const c=document.createElement('canvas');c.width=1024;c.height=192
 const g=c.getContext('2d')
 g.font='bold 174px Arial';g.fillStyle='#f8f8f4';g.textAlign='center'
 g.fillText('DOKK1',512,158)
 const sign=new T.Mesh(new T.PlaneGeometry(10.4,1.98),new T.MeshStandardMaterial({map:new T.CanvasTexture(c),emissive:0x777777,alphaTest:.45,side:T.DoubleSide}))
 sign.rotation.y=Math.PI-r;sign.position.set(pos[0],10.56,pos[1]);scene.add(sign)
}
function cladding(){
 const m=surface('concrete_wall_007',0xffffff,.48,.12)
 m.side=T.DoubleSide
 m.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec2 grid=vMapUv*vec2(1.0,1.45);
    vec2 seam=min(fract(grid),1.-fract(grid))/max(fwidth(grid),vec2(.0001));
    float joint=smoothstep(.04,.77,min(seam.x,seam.y));
    vec2 dots=vMapUv*vec2(36.,58.);
    dots.x+=.5*mod(floor(dots.y),2.);
    float hole=(1.-smoothstep(.24,.45,length(fract(dots)-.5)))*(1.-smoothstep(.35,1.2,fwidth(dots.y)));
    diffuseColor.rgb=mix(vec3(.77,.795,.81),diffuseColor.rgb,.09)*(.8+.2*joint)*(1.-.61*hole);
   `)
 }
 return m
}
function curtainWall(){
 const m=new T.MeshStandardMaterial({color:0x314d55,metalness:.4,roughness:.19,side:T.DoubleSide})
 m.userData.panes={width:1,height:1,band:true}
 m.onBeforeCompile=s=>{
   s.uniforms.harbourSky={value:scene.background}
   s.vertexShader='varying vec3 worldP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nworldP=position;')
   s.fragmentShader='varying vec3 worldP;uniform sampler2D harbourSky;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`
     vec3 V=normalize(cameraPosition-worldP);
     vec3 N=normalize(cross(dFdx(worldP),dFdy(worldP)));
     float seed=fract(sin(floor(vUv.x)*46.74)*2345.91);
     vec3 R=reflect(-V,N);
     R.y+=(seed-.5)*.021;
     float facing=abs(dot(N,V));
     vec3 sky=texture2D(harbourSky,equirectUv(normalize(R))-vec2(.2112,0.)).rgb;
     float silhouette=.12+.08*fract(sin(floor(atan(R.x,R.z)*19.))*467.83);
     float skyline=smoothstep(silhouette-.015,silhouette+.01,R.y+worldP.y*.003);
     vec3 horizon=mix(vec3(.015,.031,.038),vec3(.077,.13,.16),smoothstep(-.3,.09,R.y));
     vec3 refl=mix(horizon,min(sky,vec3(2.))*vec3(.35,.65,.82),skyline);
     vec2 room=vec2(vUv.x,worldP.y*.219)+vec2(dot(V,cross(N,vec3(0,1,0))),V.y)*.45/max(facing,.15);
     vec2 beams=abs(fract(room)-.5);
     float interior=smoothstep(.03,.07,beams.x)*smoothstep(.032,.065,beams.y);
     float ceiling=1.-smoothstep(.008,.015+fwidth(room.y),abs(fract(room.y)-.36));
     float slab=1.-.52*smoothstep(.35,.47,beams.y);
     float occlusion=.55+.45*smoothstep(0.,2.,min(abs(worldP.y-16.5),abs(worldP.y-5.8)));
     totalEmissiveRadiance+=refl*(.35+.31*(1.-facing)+seed*.13)*slab*occlusion;
     totalEmissiveRadiance+=interior*(vec3(.018,.022,.021)*(seed+.2)+ceiling*vec3(.34,.26,.15)*step(.26,seed)*step(.12,beams.x));
   `)
 }
 m.defines={USE_UV:''}
 return m
}
function pavement(deck=false){
 const m=surface('concrete_pavement_02',0xd6d9db,.71,.67)
 m.onBeforeCompile=s=>{
   s.uniforms.jointColour={value:deck?.8:1.04}
   s.vertexShader='varying vec2 dockLocal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ndockLocal=mat2(.95709,.28978,-.28978,.95709)*(position.xz-vec2(-589.31,1289.62));')
   s.fragmentShader='varying vec2 dockLocal;uniform float jointColour;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
     vec2 grid=abs(fract(vMapUv*vec2(4.,8.))-.5);
     float wear=texture2D(map,vMapUv*3.1).g;
     float seam=smoothstep(.002,.012+fwidth(vMapUv.y)*4.,min(grid.x,grid.y));
     vec2 local=abs(dockLocal);
     float r=max(local.x,local.y),s=min(local.x,local.y);
     float ao;
     if(jointColour>.9){
       float edge=abs(fract(s/8.+.5)-.5)*8.;
       float column=length(vec2(edge,min(abs(r-51.),abs(r-42.))));
       float bikeRack=length(vec2(abs(fract(s/4.)-.5)*4.,r-60.));
       ao=.26+.74*smoothstep(37.,55.,r);
       ao*=.38+.62*smoothstep(.22,1.35,column);
       if(s>12.&&s<40.)ao*=.51+.49*smoothstep(.04,1.12,bikeRack);
       if(r<69.8)ao*=.51+.49*smoothstep(0.,2.,s-8.5);
     }else{
       ao=(.52+.48*smoothstep(44.2,46.,r))*(.74+.26*smoothstep(0.,.61,53.-r));
     }
     diffuseColor.rgb=ao*mix(diffuseColor.rgb,vec3(.51,.52,.52),.31)*(.8+wear*.51)*(.78+.22*seam)*jointColour;
   `)
 }
 return m
}
export function dokk1(w){
 const cap=w.dokk.cap[0].slice().reverse()
 const alu=new Batch(cladding())
 const cement=new Batch(surface('granular_concrete',0xb6b8b9,.82,.6))
 const paving=new Batch(pavement())
 const granite=new Batch(pavement(true))
 const steps=new Batch(surface('granular_concrete',0xefefed,.72,.68))
 steps.mat.side=T.DoubleSide
 const blue=new Batch(curtainWall())
 const soffit=new Batch(surface('concrete_wall_007',0xfbfafa,.74,.24))
 soffit.mat.emissive.set(0x454541)
 soffit.mat.side=T.DoubleSide
 const roof=new Batch(new T.MeshStandardMaterial({color:0x616568,roughness:.79}))
 const lamp=new T.MeshBasicMaterial({color:0xfff0ce})
 const lights=new T.MeshStandardMaterial({emissive:0xffeece,emissiveIntensity:1})
 const ring=dockMap(outer)
 paving.top([dockMap(plaza)],plazaY,3.8)
 granite.top([ring,dockMap(inner).reverse()],deckY,3.2)
 soffit.top([ring],deckY-1.08,4)
 edges(dockMap(plaza),(a,b,L)=>cement.wall(a,b,-2,plazaY,plazaY,L/3,3))
 // Recessed entrance level, two storeys of blue curtain wall and mullions.
 function glazing(poly,lo,hi,spacing){
   edges(poly,(a,b,L,r,i)=>{
     const n=Math.max(1,Math.round(L/spacing))
     const mid=L/2
     // Open the centre bays onto the public gallery. The two levels share
     // a facade, with continuous glass above the entrance transom.
     const edge=x=>at(a,r,x)
     const left=mid-2*L/n,right=mid+2*L/n
     blue.wall(a,edge(left),lo,hi,hi,n/2-2,hi-lo)
     blue.wall(edge(right),b,lo,hi,hi,n/2-2,hi-lo)
     blue.wall(edge(left),edge(right),lo+3.45,hi,hi,4,hi-lo)
     for(let j=0;j<n;j++){
       const low=Math.abs(j-n/2)<2?lo+3.45:lo
       const p=at(a,r,j*L/n,-.09)
       box(p,(low+hi)/2,.077,hi-low,.19,r,steel,metal)
       if(j%5===1)box(at(p,r,.04,-.04),(low+hi)/2,.16,hi-low,.16,r,aluminium,metal)
     }
     for(const y of [lo+3.45,lo+4.42,lo+4.75,hi-.22])box(at(a,r,mid,-.11),y,L,.085,.136,r,steel,metal)
     label(at(a,r,mid,-.35),r)
     for(const x of [left,right]){
       box(edge(x),lo+1.75,.24,3.5,.52,r,steel,metal)
       box(at(a,r,x,-.28),lo+1.75,.08,3.5,.09,r,0x71ffe4,lamp)
     }
     box(edge(mid),lo+3.36,right-left,.18,.55,r,steel,metal)
     box(edge(mid),lo+.012,right-left,.024,2.4,r,0x323d40)
   })
 }
 // Ground floor, glazing and entry gaps supplied by interiors().
 glazing(dockMap(inner),deckY,16.55,1.72)
 // The cap follows the surveyed faceted plan. The lower metal edge folds
 // diagonally beneath the continuous thin strip of ribbon windows.
 const inset=cap.map(([x,z])=>[-589+(x+589)*.82,1290+(z-1290)*.82])
 soffit.top([inset],16.52,4)
 roof.top([cap],25.65)
 const bottom=cap.map(([x,z])=>16.53+2.42*Math.pow(Math.sin(Math.atan2(z-1290,x+589)*2+.52),4))
 edges(cap,(a,b,L,r,i)=>{
   const u=bottom[i],v=bottom[(i+1)%cap.length]
   const j=alu.p.length/3
   for(const [p,h,s] of [[a,u,0],[a,19.94,0],[b,19.94,L],[b,v,L]])alu.vert(p[0],h,p[1],s/1.53,h/2.5)
   alu.idx.push(j,j+1,j+2,j,j+2,j+3)
   alu.wall(a,b,22.58,25.65,25.65,L/1.53,2.5)
   blue.wall(a,b,19.94,22.58,22.58,L/2.23)
   for(let p=0;p<L;p+=2.23)box(at(a,r,p,-.028),21.26,.072,2.66,.08,r,aluminium,metal)
   for(const h of [19.94,22.58,25.64])box(at(a,r,L/2,-.04),h,L,.095,.135,r,aluminium,metal)
   const f=(a,h)=>vec(a[0],h,a[1])
   const A=inset[i],B=inset[(i+1)%cap.length]
   const k=soffit.p.length/3
   for(const pt of [f(a,u),f(b,v),f(A,16.52),f(B,16.52)])soffit.vert(...pt.toArray(),pt.x/4,-pt.z/4)
   for(const n of [0,1,2,2,1,3])soffit.idx.push(k+n)
   rod(f(a,u),f(b,v),.105,aluminium)
 })
 const half=stairWidth/2
 edges(ring,(a,b,L,r,i)=>{
   const edge=(x,z=0)=>at(a,r,L/2+x,z)
   alu.wall(a,b,deckY-1.09,deckY,deckY,L/1.5,2)
   for(let x=-48;x<=48;x+=8){
     if(Math.abs(x)>8)post(edge(x,2),plazaY,deckY-1,.37,0x9b9f9e,opaque)
     post(edge(x,11),plazaY,deckY-1,.46,0xaaa9a1,opaque)
     box(edge(x,5),deckY-1.12,2.4,.035,.11,r,0xffffff,lights)
     box(edge(x,5),16.46,.22,.07,.22,r,0xfff7dc,lamp)
   }
   for(const s of [-1,1]){
     const pt=edge(s*(outer+half)/2,.12),len=outer-half
     for(const h of [.11,1,1.16])box(pt,deckY+h,len,.049,.066,r,aluminium,metal)
     for(let n=half;n<outer;n+=.128)box(edge(s*n,.12),deckY+.56,.023,1.08,.035,r,steel,metal,undefined,false)
     for(let n=half;n<outer;n+=1.46)post(edge(s*n,.12),deckY,deckY+1.18,.041,aluminium)
   }
   const count=40
   for(let j=0;j<count;j++){
     const y=deckY-(deckY-plazaY)*(j+.5)/count
     const tread=stairRun/count
     const left=edge(-half,-j*tread),right=edge(half,-j*tread)
     const frontL=edge(-half,-(j+1)*tread),frontR=edge(half,-(j+1)*tread)
     steps.top([[left,right,frontR,frontL]],y,2.1)
     steps.wall(frontL,frontR,Math.max(plazaY-.02,y-.168),y,y,8,2.1)
     steps.wall(left,frontL,plazaY-.02,y,y,.2,2.1)
     steps.wall(frontR,right,plazaY-.02,y,y,.2,2.1)
     for(let q=-7;q<=7;q+=2)box(edge(q,-(j+.5)*tread),y+.002,.014,.006,tread,r,0x676863)
     box(edge(0,-(j+1)*stairRun/count+.037),y+.013,stairWidth,.023,.067,r,0xd4d3cb)
   }
   for(const s of [-1,1]){
     function v(t,h){const p=edge(s*half,-t*stairRun);return vec(p[0],deckY+h-(deckY-plazaY)*t,p[1])}
     for(const y of [.05,.91,1.12])rod(v(0,y),v(1,y),.057,steel)
     for(let j=0;j<=96;j++)rod(v(j/96,-.24),v(j/96,1.12),j%8===0?.077:.022,steel)
   }
   for(let t=-38;t<=38;t+=4){
     if(Math.abs(t)<12)continue
     const p=edge(t,-7)
     if(t%3!==0)bike(at(p,r,.08,-.25),r+1.57,plazaY)
     for(const x of [-.39,.39])post(at(p,r,x),plazaY,1.08,.028,steel)
     box(p,1.08,.81,.053,.05,r,steel,metal)
   }
 })
 for(const b of [cement,paving,granite,alu,blue,soffit,roof,steps])b.finish()
}
