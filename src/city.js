import * as T from 'three'
import {Batch,box,post,metal,panel,opaque,vec,rod,rand,pick,angle,at,edges,dist,scene,tau,flush} from './geometry.js'
import {surface,facade,groundShade} from './materials.js'
const dark=0x323d40, steel=0x788081,white=0xe6e1d8
function fences(ring,y,height,closed=false){
 edges(ring,(a,b,len,r)=>{
   for(const h of [.14,.53,height])box(at(a,r,len/2),y+h,len,.048,.052,r,steel,metal)
   box(at(a,r,len/2),y+height+.043,len+.04,.063,.112,r,0x88694c)
   box(at(a,r,len/2),y+.081,len,.16,.104,r,0x333e44,metal)
   for(let j=.1;j<len;j+=.145)box(at(a,r,j),y+.65,.014,1,.014,r,0x515c60,metal,undefined,false)
   let n=Math.ceil(len/1.85)
   for(let i=0;i<=n;i++){
     const p=at(a,r,len*i/n)
     post(p,y,y+height,.044,steel)
     box(p,y+.115,.13,.22,.13,r,0x454e52,metal)
   }
 },closed)
}
export function terrain(w){
 const shade=groundShade(w)
 const quay=new Batch(surface('concrete_wall_004',0x979493,.87,.93))
 quay.mat.onBeforeCompile=s=>{
   s.vertexShader='varying float quayHeight;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nquayHeight=position.y;')
   s.fragmentShader='varying float quayHeight;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
     float stain=texture2D(map,vMapUv*vec2(4.5,.4)).r;
     float salt=smoothstep(-1.22,-.86,quayHeight+.42*stain);
     diffuseColor.rgb*=mix(vec3(.135,.175,.132),vec3(.95),salt)*(.79+.6*stain);
     diffuseColor.rgb*=.72+.28*smoothstep(.03,.24,-quayHeight);`)
 }
 const concrete=surface('concrete_pavement_02',0xdad7d0,.86,.54)
 const trim=new Batch(surface('concrete_wall_004',0xb7b2a7))
 const layers=[
   [w.islands,0,concrete,4.2,-4],
   [w.bridges,.018,surface('concrete_wall_004',0xbbbaba),3,-.48],
   [w.piers,.068,surface('weathered_planks',0xc6c7bf),2.6,-1.7],
   [w.bath,.068,surface('weathered_planks',0xffefcd),2.5,-1.64],
   [w.grass,.022,surface('grass_ground',0xadb775),4],
   [w.parking,.009,surface('asphalt_02',0xb6b8b9),5],
   [w.paths,.036,surface('concrete_pavers_02',0xc8dced),3.7],
   [w.roads,.049,surface('asphalt_02',0x888a90),5.5]]
 for(const [list,h,m,scale,low] of layers){
   const batch=new Batch(shade(m),false)
   for(const poly of list){
     batch.top(poly,h,scale)
     if(low!==undefined) for(const ring of poly)edges(ring,(a,b,len,r)=>{
       quay.wall(a,b,low,h,h,len/3.5,3.5)
       if(h!==0)return
       const n=Math.ceil(len/2.5)
       for(let j=0;j<n;j++){
         const pt=at(a,r,(j+.5)*len/n,.17)
         box(pt,.01,len/n-.012,.16,.46,r,0xaaa79f,opaque,undefined,false)
       }
       if(len>13){
         for(let j=6;j<len-2;j+=13){
           const pt=at(a,r,j,.59)
           post(pt,.06,.36,.115,dark);post(pt,.32,.39,.163,dark)
           box(pt,.072,.44,.08,.42,r,dark,metal)
           const pad=at(a,r,j,-.09)
           box(pad,-.89,.28,1.59,.22,r,0x232424)
         }
       }
     })
   }
   batch.finish()
 }
 for(const p of w.roads)for(const ring of p)edges(ring,(a,b,len,r)=>{
   trim.wall(a,b,0,.052,.052,len,1)
   if(len>1.5)box(at(a,r,len/2,-.088),.037,len,.05,.16,r,0x96948f,opaque,undefined,false)
 })
 trim.finish();quay.finish()
 for(const [a,b] of w.lines)box(at(a,angle(a,b),dist(a,b)/2),.053,dist(a,b),.008,.108,angle(a,b),0xd6d2c2,opaque,undefined,false)
 const deck=new Batch(shade(surface('weathered_planks',0xe6e1d9,.74,.87)),false)
 for(let i=0;i<w.rails.length;i+=2){
   const [a,b]=w.rails[i], [c,d]=w.rails[i+1]
   if(Math.abs(a[0]-9.69)<3)continue
   const L=dist(a,b),W=dist(a,c),r=angle(a,b)
   const p=at(a,r,-.09,-.12),q=at(b,r,.09,-.12),s=at(c,r,-.09,.12),t=at(d,r,.09,.12)
   const j=deck.p.length/3
   for(const [pt,u,v] of [[p,0,0],[q,0,L],[t,W,L],[s,W,0]])deck.vert(pt[0],.103,pt[1],u/2.5,v/2.5)
   deck.idx.push(j,j+2,j+1,j,j+3,j+2)
   for(const pt of [p,q])box(at(pt,r,0,W/2+.12),.065,.152,.096,W+.22,r,0x545e5d,metal)
 }
 deck.finish()
 for(const line of w.rails)fences(line,.062,1.18)
 const bath=w.bath[0][0]
 edges(bath,(a,b,l,r)=>{if(l>26)fences([a,b],0,1.08)})
 for(const ring of w.bath[0].slice(1)) edges(ring,(a,b,l,r)=>{
   if(l<6)return
   box(at(a,r,l/2,.12),.071,l,.102,.28,r,0xad8154)
   for(const d of [1.4,1.99]){
     post(at(a,r,d,.22),0,.76,.024,steel)
     post(at(a,r,d,-.19),-1.6,.76,.024,steel)
     box(at(a,r,d,.01),.76,.05,.05,.47,r,steel,metal)
   }
 })
}
function balcony(pt,r,L,y,width,glazing,ice=false,long=false){
 const u=(x,z)=>at(pt,r,x,z)
 box(u(0,-width/2+.055),y,L,.19,width+.14,r,ice?white:0xbebdb8)
 box(u(0,-width+.042),y+1.12,L,.044,.055,r,ice?0xc1cfcd:dark,metal)
 box(u(0,-width+.044),y+.63,L-.05,.94,.037,r,glazing,panel,undefined,false)
 if(!long)for(const x of [-L/2+.035,L/2-.035]){
   box(u(x,-width/2),y+.63,.04,.96,width-.07,r,glazing,panel,undefined,false)
   box(u(x,-width/2),y+1.12,.045,.045,width,r,steel,metal)
   box(u(x,-width+.046),y+.58,.052,1.09,.052,r,steel,metal)
 }
 if(long)for(let x=-L/2+.09;x<L/2;x+=2.75)box(u(x,-width+.045),y+.59,.04,1.05,.043,r,0xc0c6c8,metal,undefined,false)
}
export function architecture(w){
 const roof=new Batch(surface('concrete_wall_004',0x726f68))
 const snow=new Batch(new T.MeshStandardMaterial({color:0xf4f5f4,roughness:.7,side:T.DoubleSide}))
 const walls={}
 function get(style){return walls[style]??=new Batch(facade(style))}
 for(const [idx,[style,name,floor,levels]] of w.blocks.entries()){ 
  if(name==='Kampanilen')continue
  const tower=style==='tower',ice=style==='ice',glass=style==='glass',hut=style==='hut'
  const pale=style==='white'||tower||ice
  const bal=tower||style==='white'||style==='clay'||style==='slate'
  const rail=tower?0x73999f:style==='clay'?0x65594d:0x729298
  for(const [low,high,polys] of levels){
    const y0=low?low*floor:w.rooms[idx].ceiling,y1=high*floor
    for(const poly of polys){
     roof.top(poly,y1,4)
     for(const ring of poly)edges(ring,(a,b,L,r)=>{
       const n=Math.max(1,Math.round(L/(tower?2.45:glass?2.68:3.38))),pitch=L/n
       if(y1>y0+.005)get(style).wall(a,b,y0,y1,y1,n,floor)
       const mid=at(a,r,L/2)
       if(ice)return
       if(L>1.25){
         box(mid,y1,L+.07,.23,.33,r,pale?white:0x585350)
       }
       if((glass||tower)&&y1>y0){
         for(let i=0;i<n;i++)box(at(a,r,i*pitch,-.07),.5*(y0+y1),.115,y1-y0,.16,r,tower?white:dark,metal)
       }
       if(tower||glass||name==='AARhus'){
         for(let i=Math.max(1,low);i<high;i++){
           if(L>3&&tower)balcony(mid,r,L,i*floor,1.18,rail,false,true)
           else box(mid,i*floor,L+.04,.28,.59,r,pale?white:dark)
         }
       }else if(bal&&L>5.9&&pitch>2.36){
         const spacing=style==='clay'?3:2
         const start=Math.floor(rand()*Math.min(n,spacing))
         for(let i=start;i<n;i+=spacing){
           const pt=at(a,r,(i+.5)*pitch)
           for(let j=Math.max(1,low);j<high;j++){
             if(j===1&&i===1&&!low)continue
             balcony(pt,r,Math.min(3.12,pitch-.17),floor*j,1.44,rail)
             if(rand()<.18)box(at(pt,r,.66,-.999),floor*j+.32,.94,.43,.32,r,pick([0x82644b,0x57524d,0x8e8070]))
           }
         }
       }
       if(!hut&&!tower&&!low&&L>8&&y1>y0){
         post(at(a,r,.35,-.087),y0,y1,.065,steel)
       }
     })
     if(tower){
       const height=(x,z)=>y1+1.3+(x-472)*.139
       snow.top(poly,height,3)
       edges(poly[0],(a,b,l,r)=>get('glass').wall(a,b,y1,height(...a),height(...b),Math.max(1,Math.round(l/1.5)),floor))
     }
    }
  }
 }
 // The folded Iceberg roofs follow individually mapped gable and single-pitch segments.
 for(const [id,p,h,base,dir] of w.ice){
    function section(ring,ys){
      const blend=(x,z)=>ys[ring.findIndex(q=>q[0]===x&&q[1]===z)]
      snow.top([ring],blend,3.5)
      edges(ring,(a,b,L,r,i)=>{
        const h0=ys[i],h1=ys[(i+1)%ring.length],n=Math.max(1,Math.round(L/3.16))
        get('ice').wall(a,b,3.2,h0,h1,n,3.2)
        if(L<6)return
        rod(vec(a[0],h0,a[1]),vec(b[0],h1,b[1]),.22,white,opaque)
        for(let j=0;j<n;j++){
          const t=(j+.5)/n
          for(let y=3.2;y<h0+(h1-h0)*t-2.85;y+=3.2){
            if(j%2===0&&n>2)continue
            balcony(at(a,r,t*L),r,Math.min(L/n-.24,2.87),y,1.35,y<10?0x05799b:y<19?0x52adc2:0xb4e3ec,true)
          }
        }
      })
    }
    if(dir===-1){
      let [a,b,c,d]=p
      if(dist(a,b)>dist(b,c))[a,b,c,d]=[b,c,d,a]
      const e=[(a[0]+d[0])/2,(a[1]+d[1])/2],f=[(b[0]+c[0])/2,(b[1]+c[1])/2]
      section([a,b,f,e],[base,base,h,h]);section([e,f,c,d],[h,h,base,base])
    }else{
      const k=dir*tau/360
      const u=p.map(([x,z])=>-x*Math.sin(k)+z*Math.cos(k))
      section(p,u.map(v=>base+(h-base)*(v-Math.min(...u))/(Math.max(...u)-Math.min(...u))))
    }
 }
 for(const batch of [...Object.values(walls),roof,snow])batch.finish()
 flush()
}

