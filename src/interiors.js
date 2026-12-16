import * as T from 'three'
import {Batch,box,post,metal,opaque,flush,at,edges} from './geometry.js'
import {dockCentre,dockAngle} from './physics.js'
import {surface} from './materials.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const charcoal=0x293337,oak=0xb28259,pine=0xe0bc8a,ink=0x273337
const seating=[0x476965,0x985e43,0x5c6873,0x767455,0xc0ad8e]
const book=[0xb7774d,0xc4bda4,0x595c5e,0x6f8380,0x9c4931,0x444a58]
export function interiors(w){
 const props=[]
 const rounded=new RoundedBoxGeometry(1,1,1,1,.115)
 const soft=new T.MeshStandardMaterial({roughness:.96})
 const lamp=new T.MeshBasicMaterial({color:0xfff0ce})
 const cyan=new T.MeshBasicMaterial({color:0x79ffe2})
 const glazing=new Batch(new T.MeshStandardMaterial({color:0x88afba,roughness:.19,metalness:.4,envMapIntensity:1.55,transparent:true,opacity:.32,side:T.DoubleSide,forceSinglePass:true,depthWrite:false}),false)
 const wall=new Batch(surface('concrete_wall_004',0xf3ecd9,.86,.27))
 const roof=new Batch(surface('concrete_wall_004',0xfbfafa,.96,.095))
 const woods=new Batch(surface('weathered_planks',0xfed395,.7,.41),false)
 const tiles=new Batch(surface('concrete_pavement_02',0xd6d5ca,.74,.34),false)
 const marble=new Batch(surface('granular_concrete',0xe8e5db,.71,.37),false)
 const brick=new Batch(surface('red_brick_03',0xd4b6a1))
 const trim=new Batch(surface('weathered_planks',0xa06848))
 for(const m of [wall,brick,trim,roof])m.mat.side=T.DoubleSide
 for(const m of [wall,brick,trim,roof,tiles,woods,marble]){
   m.mat.emissiveMap=m.mat.map
   m.mat.emissive.set(m===roof?0xb7af9b:0x847b6c)
 }
 const ash=surface('weathered_planks',0xffffff,.72,.28)
 const plaster=surface('concrete_wall_004',0xffffff,.9,.13)
 const lightMap=document.createElement('canvas');lightMap.width=3072;lightMap.height=4224
 const ctx=lightMap.getContext('2d')
 ctx.fillStyle='#4b4b4b';ctx.fillRect(0,0,3072,4224)
 ctx.scale(2,2);ctx.translate(800,570)
 function pool(x,z,r,alpha,shade=false){
   const f=ctx.createRadialGradient(x,z,0,x,z,r)
   const rgb=shade?'0,0,0':'255,255,255'
   f.addColorStop(0,'rgba('+rgb+','+alpha+')');f.addColorStop(1,'rgba('+rgb+',0)')
   ctx.fillStyle=f;ctx.fillRect(x-r,z-r,r*2,r*2)
 }
 for(const room of w.rooms){
   for(const [x,z] of room.slots)pool(x,z,4.2,.97)
   for(const [,,,x,z] of room.doors)pool(x,z,3,.8)
 }
 const bake=new T.CanvasTexture(lightMap);bake.flipY=false
 for(const m of [roof.mat,wall.mat,tiles.mat,marble.mat,woods.mat,ash,plaster,soft]){
   m.customProgramCacheKey=()=>m===roof.mat?'ceiling-light':'indoor-light'
   m.onBeforeCompile=s=>{
     s.uniforms.indoorLight={value:bake}
     s.vertexShader='varying vec3 roomPosition;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
       vec4 roomWorld=vec4(transformed,1.);
       #ifdef USE_INSTANCING
         roomWorld=instanceMatrix*roomWorld;
       #endif
       roomPosition=roomWorld.xyz;
     `)
     s.fragmentShader='varying vec3 roomPosition;uniform sampler2D indoorLight;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
       float light=texture2D(indoorLight,(roomPosition.xz+vec2(800.,570.))/vec2(1536.,2112.)).r;
       outgoingLight*=.45+light*1.24;
       outgoingLight+=diffuseColor.rgb*vec3(.42,.34,.235)*light;
       ${m===roof.mat?`
         vec2 grid=abs(fract(roomPosition.xz/1.26)-.5);
         float seam=smoothstep(.001,.009+fwidth(roomPosition.x*.7),min(grid.x,grid.y));
         outgoingLight=(.31+.28*light+outgoingLight*.22)*vec3(1.,.945,.84)*(.77+.23*seam);
       `:''}
       #include <opaque_fragment>`)
   }
 }
 const shade=new T.MeshBasicMaterial({transparent:true,opacity:.28,depthWrite:false})
 let seed=127
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(const [idx,room] of w.rooms.entries()){
   const block=w.blocks[idx],dock=!block,style=dock?'library':block[0]
   const rings=room.outline||block[3][0][2][0]
   const ceiling=room.ceiling,base=dock?.26:.078,high=ceiling-.115
   const floor=dock?tiles:style==='glass'?marble:idx%3===0?tiles:woods
   const outer=style==='clay'||style==='slate'?brick:style==='hut'?trim:wall
   floor.top(rings,base,3.8);roof.top(rings,high,3.25)
   const frame=style==='white'?0x566268:charcoal
   for(const [k,ring] of rings.entries())edges(ring,(a,b,L,r,j)=>{
     const u=(x,z=0)=>at(a,r,x,z)
     const door=room.doors.find(d=>d[0]===j&&(d[6]||0)===k)
     const segment=(lo,hi)=>{
       const length=hi-lo
       if(length<.015)return
       const n=Math.max(1,Math.round(length/4.15))
       function band(x,end,y,Y,mat=outer){
         if(Y<=y||end-x<.01)return
         mat.wall(u(x),u(end),y,Y,Y,(end-x)/3,3)
         if(mat!==wall)wall.wall(u(end,.038),u(x,.038),y,Y,Y,(end-x)/3,3)
       }
       for(let i=0;i<n;i++){
         const x=lo+length*i/n,t=lo+length*(i+1)/n,d=t-x,m=(x+t)/2
         const solid=d<1.6||(!dock&&style!=='glass'&&(i+idx+j)%4===0)
         if(solid){
           band(x,t,0,ceiling)
           if(d>2.9){
             box(u(m,.065),base+1.6,1.58,1.18,.067,r,ink)
             box(u(m,.104),base+1.6,1.49,1.08,.023,r,0xe3dbc1)
             box(u(m-.2,.12),base+1.6,.72,.84,.019,r,seating[idx%5])
             box(u(m+.24,.14),base+1.51,.49,.5,.021,r,0xbe7650)
           }
         }else{
           const sill=base+(dock||style==='glass'?.13:.49)
           const top=high-.23,edge=Math.min(.46,d*.14)
           band(x,t,0,sill);band(x,t,top,ceiling)
           band(x,x+edge,sill,top);band(t-edge,t,sill,top)
           // A frame separates the two lower panes and the two transoms.
           for(const [a,b] of [[x+edge,m],[m,t-edge]]){
             glazing.wall(u(a),u(b),sill,top-.43)
             glazing.wall(u(a),u(b),top-.43,top)
           }
           for(const b of [x+edge,m,t-edge])box(u(b),.5*(sill+top),.081,top-sill,.14,r,frame)
           for(const y of [sill,top,top-.43])box(u(m),y,d-edge*2,.089,.16,r,frame)
           box(u(m,.035),sill-.032,d-edge*2+.2,.08,.28,r,pine)
         }
         box(u(m,.074),base+.064,d,.128,.081,r,0x56493a)
         box(u(m,.08),high-.076,d,.15,.16,r,charcoal)
       }
     }
     if(!door){segment(0,L);return}
     const [,mid,h]=door
     segment(0,mid-h);segment(mid+h,L)
     wall.wall(u(mid-h),u(mid+h),base+2.52,ceiling,ceiling,1,3)
     for(const side of [-1,1]){
       box(u(mid+h*side),base+1.27,.14,2.54,.35,r,frame)
       box(u(mid+h*side,-.182),base+1.35,.037,2.35,.014,r,cyan)
     }
     box(u(mid),base+2.53,2*h+.15,.15,.38,r,frame)
     box(u(mid,-.16),base+2.59,h*1.35,.063,.12,r,cyan)
     box(u(mid,.57),base+.006,h*1.74,.013,.93,r,0x484745,opaque,undefined,false)
     box(u(mid),base,2*h,.025,.22,r,0x88867f,metal)
   })
   // Small utility rooms get wall fittings even where a seating group won't fit.
   const [,,h,x,z,a]=room.doors[0]
   box(at([x,z],a,0,.76),high-.045,Math.min(1.4,h*1.3),.08,.34,a,0xffefd7,lamp,undefined,false)
   if(!room.slots.length){
     box(at([x,z],a,.84,.32),base+.89,.21,1.73,.41,a,oak)
     box(at([x,z],a,.84,.32),base+1.77,.25,.07,.45,a,pine)
   }
   for(const [X,Z,r,type] of room.slots){
     if(dock){
       const x=X-dockCentre[0],z=Z-dockCentre[1],c=Math.cos(dockAngle),s=Math.sin(dockAngle)
       if(Math.min(Math.abs(x*c+z*s),Math.abs(z*c-x*s))<3.7)continue
     }
     const p=(u,v)=>at([X,Z],r,u,v)
     const b=(x,y,z,W,H,D,c,m=(c===oak||c===pine)?ash:opaque,g)=>box(p(x,z),base+y,W,H,D,r,c,m,g,false)
     const solid=(x,z,W,D,height)=>{
       pool(...p(x,z),Math.max(W,D)*.83,.56,true)
       props.push([p(x,z),r,W,D,base+height])
       b(x,.005,z,W+.13,.009,D+.13,0x181816,shade)
     }
     const lightHeight=high-base
     b(0,lightHeight-.025,0,1.75,.049,.29,ink)
     b(0,lightHeight-.06,0,1.66,.025,.21,0xffe6ba,lamp)
     if(type===5)continue
     if(dock&&rnd()<.29){b(0,.4,0,2.24,.75,.93,oak);b(0,.809,0,2.32,.081,1.04,pine);solid(0,0,2.32,1.04,.85);continue}
     const tone=seating[Math.floor(rnd()*5)]
     if((type===0||type===1)&&rnd()<.7){
       // A screen and short return split open floor plates into smaller bays.
       const height=lightHeight-.08
       b(0,height/2,1.22,2.95,height,.13,0xece7db,plaster)
       solid(0,1.22,2.95,.13,height)
       b(-1.39,height/2,.67,.13,height,1.05,0xece7db,plaster)
       solid(-1.39,.67,.13,1.05,height)
       b(0,.1,1.31,2.94,.18,.05,oak)
       b(0,height*.59,1.31,1.38,.94,.045,ink)
       b(0,height*.59,1.34,1.28,.85,.025,0xf5ebda)
       b(.11,height*.59,1.361,.63,.69,.02,tone)
       b(-.29,height*.59-.1,1.372,.32,.44,.02,0xc18a60)
       for(let j=0;j<7;j++)b(-1.34+.076*j,height/2,1.34,.039,height,.071,pine)
     }
     if(type===0){
       b(0,.012,0,2.96,.019,2.15,0x8c8272,soft)
       b(0,.023,0,2.78,.008,1.99,0xaea698,soft)
       b(0,.23,.69,2.42,.4,.85,tone,soft,rounded)
       b(0,.65,1,2.36,.71,.25,tone,soft,rounded)
       for(let i=-1;i<=1;i++)b(i*.68,.48,.599,.664,.175,.64,tone,soft,rounded)
       for(const s of [-1,1])b(s*1.117,.51,.684,.227,.43,.85,tone,soft,rounded)
       solid(0,.68,2.4,.85,.58);solid(0,1,2.36,.23,1.01)
       b(0,.39,-.44,1.28,.074,.69,oak)
       for(const s of [-1,1])b(s*.49,.21,-.44,.073,.38,.53,ink)
       b(.19,.45,-.49,.34,.044,.23,pine)
       solid(0,-.44,1.28,.69,.43)
     }else if(type===1||type===2){
       b(0,.75,0,1.97,.085,.92,pine)
       for(const s of [-1,1]){
         b(s*.79,.39,0,.084,.74,.71,charcoal)
         b(.21,.435,s*.85,.59,.107,.52,tone,soft,rounded)
         b(.21,.734,s*1.051,.57,.56,.091,tone,soft,rounded)
         for(const t of [-1,1])b(.21+.197*t,.225,.85*s,.046,.45,.42,ink)
         solid(.21,s*.85,.59,.52,1.01)
       }
       if(type===1){
         b(-.26,.94,.06,.084,.34,.065,ink)
         b(-.26,1.21,.06,.856,.49,.051,ink)
         b(-.26,1.21,.029,.813,.449,.018,0x396175,soft)
         b(-.26,.81,-.23,.56,.024,.185,ink)
       }else{
         b(0,lightHeight-.39,0,.018,.77,.018,ink)
         b(0,lightHeight-.78,0,.45,.21,.45,tone,soft,rounded)
         b(0,lightHeight-.885,0,.34,.028,.34,0xffe5b3,lamp)
       }
       b(.58,.872,.09,.13,.159,.13,0xefdfca,soft,rounded)
       solid(0,0,1.97,.92,.79)
     }else if(type===3){
       b(0,lightHeight*.5,.76,2.64,lightHeight,.14,0xe9e5d7,plaster)
       for(let j=0;j<3;j++){
         b(0,1.42+j*.41,.877,2.36,.063,.21,pine)
         for(let k=0;k<8;k++)b(-1.02+k*.29,1.57+j*.41,.897,.19,.23,.139,book[(idx+j+k)%book.length])
       }
       solid(0,.76,2.64,.14,3)
       b(0,.49,.25,2.46,.98,.79,oak)
       b(0,1.015,.25,2.52,.087,.83,0xddd4c6)
       for(let j=-4;j<=4;j++)b(j*.256,.53,-.154,.019,.88,.025,ink)
       b(-.66,1.258,.36,.43,.42,.46,ink)
       b(.41,1.073,.25,.45,.03,.35,0x968975)
       solid(0,.25,2.5,.83,1.065)
     }else{
       b(0,1.08,0,2.55,2.16,.11,oak)
       for(let j=0;j<6;j++){
         b(0,.1+j*.41,0,2.61,.045,.58,pine)
         if(j<5)for(let k=-6;k<=6;k++){
           const h=.19+rnd()*.16,tint=book[Math.floor(rnd()*book.length)]
           b(k*.181,.124+j*.41+h/2,0,.165,h,.474,tint,soft)
           if(k%2===0)b(k*.181,.167+j*.41,0,.14,.017,.482,0xd1bb93)
         }
       }
       for(const s of [-1,1])b(s*1.27,1.09,0,.079,2.18,.58,oak)
       solid(0,0,2.61,.58,2.18)
     }
   }
 }
 for(const g of [wall,roof,woods,tiles,marble,brick,trim])g.finish()
 glazing.finish().userData.solidGlass=true
 flush()
 return props
}
