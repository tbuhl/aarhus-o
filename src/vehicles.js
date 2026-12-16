import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {at,box,opaque,pick,flush,vec,Batch} from './geometry.js'

// Join rounded cross sections with a consistent vertex order along the car.
function shell(sections){
 const p=[],indices=[]
 for(const [x,b,t,w,u] of sections){
   const h=t-b
   for(const [width,y] of [[0,b],[w*.88,b],[w*.986,b+h*.1],[w,b+h*.4],[u*1.03,t-h*.125],[u*.95,t-h*.04],[u*.8,t-h*.008],[0,t],[-u*.8,t-h*.008],[-u*.95,t-h*.04],[-u*1.03,t-h*.125],[-w,b+h*.4],[-w*.986,b+h*.1],[-w*.88,b]])p.push(x,y,width)
 }
 const n=14
 for(let j=1;j<sections.length;j++)for(let i=0;i<n;i++){
   const a=(j-1)*n+i,b=(j-1)*n+(i+1)%n
   indices.push(a,a+n,b,b,a+n,b+n)
 }
 for(let i=1;i<n-1;i++){
   const o=(sections.length-1)*n
   indices.push(0,i,i+1,o,o+i+1,o+i)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(indices);g.computeVertexNormals()
 return g
}
const paint=new T.MeshPhysicalMaterial({roughness:.235,metalness:.48,clearcoat:.65,clearcoatRoughness:.14,side:T.DoubleSide,envMapIntensity:1.55})
const glass=new T.MeshStandardMaterial({roughness:.095,metalness:.57,side:T.DoubleSide,envMapIntensity:1.4,color:0x708796})
glass.userData.carGlass=true
const trim=new T.MeshStandardMaterial({roughness:.33,metalness:.28,vertexColors:true,side:T.DoubleSide})
const colors=[0xe8e8e4,0xcacdd0,0x959b9e,0x343d46,0x171d24,0x486074,0x202426,0x344263,0xf0f1ed,0x872d2b,0x747778,0x1e4d6e,0x37534a,0xb85a35,0x29414a,0xf6f6f1]
const dark=0x14191c,silver=0xc6cbcd,steel=0x515c64,red=0xb01016
// Roof height, rear roof edge, windscreen, belt height, centre pillar.
const styles=[
 ['Hatchback',1.525,-1.69,.29,.93,-.33],
 ['Fastback',1.365,-.86,.24,.895,-.49],
 ['Saloon',1.48,-1.14,.42,.951,-.27],
 ['Estate',1.59,-1.79,.44,.953,-.28],
 ['Crossover',1.735,-1.62,.39,1.08,-.29],
 ['Panel van',2.035,-2.066,.695,1.052,-.38]
]
// Combine fittings once per design. The material and meshes are shared
// by cars throughout the island, including the shaped wheel rims.
function fittings(){
 const parts=[]
 function add(g,color,x,y,z,rot=0){
   if(rot)g.rotateZ(rot)
   g.translate(x,y,z)
   const colors=new Float32Array(g.attributes.position.count*3),c=new T.Color(color)
   for(let j=0;j<colors.length;j+=3)c.toArray(colors,j)
   g.setAttribute('color',new T.BufferAttribute(colors,3));parts.push(g)
 }
 function block(x,y,z,w,h,d,c,rot){add(new T.BoxGeometry(w,h,d),c,x,y,z,rot)}
 function line(a,b,r,c){
   const v=vec(...b).sub(vec(...a))
   const g=new T.CylinderGeometry(r,r,v.length(),6)
   g.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1,0),v.normalize()))
   add(g,c,...vec(...a).lerp(vec(...b),.5).toArray())
 }
 return {add,block,line,finish:()=>mergeGeometries(parts)}
}
function wheel(style){
 const {add,block,finish}=fittings()
 const spokes=[6,5,8,7,5,9][style],size=[.211,.25,.225,.23,.222,.187][style]
 const disc=(r,z,w,c)=>add(new T.CylinderGeometry(r,r,w,24).rotateX(Math.PI/2),c,0,0,z)
 disc(.35,0,.19,0x151719)
 add(new T.TorusGeometry(.292,.065,6,26),0x1c1e21,0,0,.042)
 disc(size,.105,.021,silver);disc(size-.019,.117,.008,0x23282d)
 disc(size*.69,.122,.009,steel)
 for(let j=0;j<spokes;j++){
   const a=j*Math.PI*2/spokes
   const c=Math.cos(a),s=Math.sin(a)
   block(c*size*.53,s*size*.53,.134,size*.94,style===1?.051:.038,.021,silver,a+.075)
   if(style===1||style===4)block(c*size*.71-s*.042,s*size*.71+c*.042,.134,size*.54,.019,.018,silver,a+.26)
 }
 disc(.057,.142,.019,silver);disc(.031,.158,.014,dark)
 return finish()
}
function car([name,high,back,front,belt,pillar],style){
 const tall=style>=4,van=style===5,sport=style===1,wagon=style===3
 const rear=van?-2.13:-2.014,wind=van?1.365:1.23
 const waist=x=>belt-.019*x
 const top=van?.822:.714
 const sections=[[-2.2,.3,belt-.071,.726,.676],[-2.154,.227,belt+.002,.833,.785],[-2.02,.198,belt+.047,.903,.858]]
 // Recess the sills at each wheel instead of laying a tire across the body.
 for(const a of [-1.398,1.394]){
   for(const u of [-.51,-.398,-.371,-.3,-.17,0,.17,.3,.371,.398,.51]){
     const x=a+u,h=waist(x)-Math.max(0,x-1.11)*.103
     sections.push([x,tall?.224:.171,h,.928+.016*Math.max(0,1-Math.abs(u)*2),.862])
   }
 }
 sections.push([2.05,.222,belt-.16,.86,.776],[2.178,.276,belt-.206,.779,.727],[2.204,.335,belt-.237,.667,.59])
 const bottom=shell(sections),v=bottom.attributes.position
 for(let j=0;j<v.count;j++){
   const x=v.getX(j),d=Math.min(Math.abs(x+1.398),Math.abs(x-1.394)),y=v.getY(j)
   const arch=d>.397?.18:.36+Math.sqrt(Math.max(0,.397**2-d*d))
   if(y<arch&&Math.abs(v.getZ(j))>.65)v.setY(j,arch+(y-.2)*.12)
 }
 bottom.computeVertexNormals()
 const cabin=shell([[rear,waist(rear)-.045,waist(rear)+.028,.815,.784],
   [back,waist(back)-.05,high-.09,.87,top],[pillar,waist(pillar)-.045,high-.016,.872,top+.018],
   [front-.145,waist(front)-.045,high-.04,.876,top+.012],[front,waist(front)-.048,high-.099,.87,top],
   [wind,waist(wind)-.063,waist(wind)+.012,.857,.814]])
 const roof=shell([[back-.085,high-.121,high-.065,top+.011,top-.037],
   [back+.22,high-.054,high+.006,top+.028,top-.012],[pillar,high-.036,high+.034,top+.025,top-.01],
   [front-.154,high-.074,high+.006,top+.011,top-.017],[front+.062,high-.127,high-.077,top+.015,top-.02]])
 const {block,line,add,finish}=fittings()
 const body=fittings()
 block(0,.207,0,3.98,.11,1.56,dark)
 for(const s of [-1,1]){
   const z=t=>t*s
   block(0,tall?.271:.214,z(.92),2.02,tall?.123:.068,.043,dark)
   block(.015,tall?.31:.24,z(.944),1.85,.013,.012,silver)
   for(const x of [-1.398,1.394]){
     add(new T.TorusGeometry(.391,tall?.035:.018,4,22,Math.PI+0.46).rotateZ(-.23),tall?dark:steel,x,.358,z(.924))
     add(new T.CylinderGeometry(.378,.378,.035,24).rotateX(Math.PI/2),dark,x,.358,z(.88))
   }
   for(const a of sport?[pillar+.18]:[pillar+.14,-.877]){
     block(a,waist(a)-.132,z(.914),.205,.052,.025,steel)
     block(a,waist(a)-.122,z(.937),.169,.023,.027,silver)
   }
   for(const a of sport?[pillar,.957]:[-1.031,pillar,.957]){
     line([a,.29,z(.929)],[a-.024,belt-.12,z(.926)],.008,dark)
     line([a-.024,belt-.12,z(.926)],[a-.04,waist(a),z(.867)],.007,dark)
   }
   // Seals, pillars, lipped mirrors, seats and dash behind breakable glass.
   line([rear,waist(rear),z(.815)],[back,high-.083,z(top)],.077,dark)
   line([wind,waist(wind),z(.818)],[front,high-.089,z(top)],.059,dark)
   body.line([rear,waist(rear),z(.844)],[back,high-.083,z(top+.018)],.063,0xffffff)
   body.line([wind,waist(wind),z(.846)],[front,high-.089,z(top+.021)],.046,0xffffff)
   line([pillar,waist(pillar),z(.884)],[pillar,high-.054,z(top+.03)],.067,0x0c1319)
   line([rear+.08,waist(rear)+.011,z(.867)],[wind,waist(wind)+.01,z(.872)],.021,silver)
   line([.85,waist(.85),z(.882)],[.774,belt+.071,z(1.018)],.034,dark)
   add(new T.SphereGeometry(1,12,6).scale(.113,.066,.132),dark,.787,belt+.093,z(1.023))
   add(new T.SphereGeometry(1,10,5).scale(.017,.051,.098),0x818e95,.692,belt+.096,z(1.026))
   block(-.135,belt+.032,z(.399),.124,.34,.47,0x292d2d,.105)
   block(-.156,belt+.26,z(.399),.139,.165,.247,0x26292a)
   if(wagon||style===4){
     line([back+.12,high+.068,z(.589)],[front-.23,high+.068,z(.589)],.032,steel)
     for(const a of [back+.16,front-.3])block(a,high+.024,z(.589),.176,.095,.044,dark)
   }
   if(van){
     body.block(-1.26,(high+belt)/2,z(.876),1.66,high-belt-.073,.05,0xffffff)
     block(-1.26,belt+.28,z(.911),1.45,.039,.023,steel)
     block(-1.26,belt-.395,z(.943),1.72,.124,.036,dark)
     block(-2.123,1.56,z(.415),.093,.779,.827,0x343c42)
   }
   // Light clusters follow the curve around the front and back corners.
   const nose=belt-.304,tail=belt-.156
   block(2.164,nose,z(.588),.095,sport?.092:.15,.408,dark)
   block(2.21,nose,z(.571),.02,.073,.347,0x99a9b5)
   block(2.228,nose+.026,z(.557),.021,.028,.339,0xf4fcff)
   block(2.219,nose-.015,z(.746),.024,.066,.03,0xff963a)
   block(2.081,nose,z(.803),.218,.08,.063,0xc3d3de)
   block(-2.173,tail,z(.583),.097,.161,.405,0x690e14)
   block(-2.231,tail+.026,z(.576),.022,.052,.401,red)
   block(-2.231,tail-.038,z(.576),.022,.019,.283,0xffc7aa)
   block(-2.075,tail,z(.842),.235,.108,.056,red)
   if(wagon||tall){
     const x=van?-2.13:-2.018
     line([x,tail+.02,z(.815)],[back-.054,high-.19,z(top+.026)],.046,0x971c21)
   }
   block(s*2.186,.322,0,.067,.111,1.404,dark)
   block(s*2.237,.491,0,.035,.152,.542,dark)
 }
 if(wagon||van||tall){
   const f=.24
   const x=van?-2.18:rear+(back-rear)*f-.091,y=belt+.03+(high-.08-belt)*f
   line([x,y,.04],[x,y+.018,-.53],.016,0x17181a)
   line([x,y,.04],[x,y-.025,-.29],.018,0x17181a)
 }
 block(-2.214,belt-.19,0,.022,.056,.104,silver)
 block(-2.214,belt-.252,0,.018,.02,.165,0x25282b)
 for(const s of [-1,1]){
   block(s*2.225,.345,s*.518,.04,.021,.258,silver)
 }
 block(2.194,belt-.335,0,.062,.243,.786,dark)
 for(let j=0;j<4;j++)block(2.229,belt-.43+j*.054,0,.01,.012,.771,steel)
 block(2.242,belt-.29,0,.022,.059,.093,silver)
 block(.812,belt-.028,0,.345,.148,1.578,dark)
 if(sport||wagon||van)body.block(back-.033,high-.049,0,.35,.058,1.482,0xffffff)
 return {name,back,front,high,belt,wind,rear,bottom,cabin,roof,detail:finish(),accents:body.finish(),wheel:wheel(style)}
}
const fleet=styles.map(car)
// A single atlas keeps the fictional fleet tags legible up close.
function plates(){
 const c=document.createElement('canvas');c.width=2048;c.height=1024
 const g=c.getContext('2d')
 for(let i=0;i<32;i++){
   const x=i%4*512,y=Math.floor(i/4)*128
   g.fillStyle='#bc3029';g.fillRect(x,y,512,128)
   g.fillStyle='#e6e9e9';g.fillRect(x+5,y+5,502,118)
   g.fillStyle='#23549a';g.fillRect(x+5,y+5,53,118)
   g.fillStyle='#fff';g.font='bold 26px Arial';g.fillText('DK',x+13,y+107)
   g.fillStyle='#f6d855'
   for(let j=0;j<12;j++)g.fillRect(x+30+15*Math.cos(j*.524),y+36+15*Math.sin(j*.524),4,4)
   g.fillStyle='#1b2024';g.font='bold 94px Arial'
   g.fillText('Ø'+String.fromCharCode(65+i%23)+' '+String((41257+3373*i)%90000+10000),x+75,y+97,418)
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const batch=new Batch(new T.MeshStandardMaterial({map,roughness:.36,side:T.DoubleSide}),false)
 return {add(p,r,len,index){
   const j=index%32,u=(j%4)/4,v=1-Math.floor(j/4)/8
   for(const s of [-1,1]){
     const k=batch.p.length/3
     for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
       const [x,z]=at(p,r,s*len*2.261/4.4,s*(.259-.518*a))
       batch.vert(x,.569-.126*b,z,u+.003+.244*a,v-.003-.119*b)
     }
     batch.idx.push(k,k+1,k+2,k,k+2,k+3)
   }
 },finish:()=>batch.finish()}
}
export function vehicles(w){
 const tags=plates()
 const cabins=[]
 for(const [x,z,r] of w.slots){
   for(const side of [-1,1])box(at([x,z],r,0,side*1.385),.016,4.91,.013,.081,r,0xd4d0be,opaque,undefined,false)
 }
 const mix=[[0,0,1,0,4],[1,2,0,4,2],[2,3,4,1,3],[3,4,5,3,5]]
 for(const [i,[x,z,r,L]] of [...w.cars,...w.bankCars].entries()){
   const local=i<w.cars.length,ground=local?.015:-.096,scale=L/4.4
   const variant=pick(mix[L<4.2?0:L<4.5?1:L<4.6?2:3])
   const model=fleet[variant],color=pick(variant===5?[0xf5f2eb,0xf0ebdf,0x4c616c,0xe7e9ef]:colors)
   const {back,front,high,belt,wind,rear}=model
   if(local)cabins.push({back,front,high,belt,wind,rear,scale})
   const part=(g,c,m)=>box([x,z],ground,scale,1,1,r,c,m,g)
   part(model.bottom,color,paint);part(model.roof,color,paint)
   part(model.cabin,0x8c9da8,glass);part(model.accents,color,paint)
   if(local){part(model.detail,0xffffff,trim);tags.add([x,z],r,L,i)}
   for(const s of [-1,1])for(const a of [-1.398,1.394]){
     box(at([x,z],r,a*scale,.851*s),ground+.357,1,1,1,s===1?r:r+Math.PI,0xffffff,trim,model.wheel,false)
   }
 }
 flush();tags.finish()
 return cabins
}
