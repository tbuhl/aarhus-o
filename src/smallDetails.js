import * as T from 'three'
import {at,box,flush,metal,opaque,rand,pick,tau} from './geometry.js'

function blades(){
  const p=[],col=[]
  for(let i=0;i<99;i++){
    const angle=rand()*tau,distance=.08+rand()*.32
    const x=Math.sin(angle)*distance,z=Math.cos(angle)*distance
    const h=(.19+rand()*.36)*(1.2-distance),dx=x*.036,dz=z*.036
    p.push(x+dz,0,z-dx,x-dz,0,z+dx,x*1.35,h,z*1.35)
    const tint=pick([0x829254,0x939856,0x606735,0xa48d50])
    const c=new T.Color(tint)
    col.push(...c.clone().multiplyScalar(.24).toArray(),...c.clone().multiplyScalar(.43).toArray(),...c.toArray())
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
  geo.computeVertexNormals()
  return geo
}
export function smallDetails(w){
 const grass=blades(),grassMat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.89})
 const grate=new T.CylinderGeometry(.5,.5,1,24)
 const hoop=new T.TorusGeometry(.5,.013,4,36).rotateX(Math.PI/2)
 const leaf=new T.CircleGeometry(.5,6).rotateX(-Math.PI/2)
 for(const p of w.trees){
   const foliage=rand()<.52
   box(p,.045,1.26,.036,1.26,0,0x4a4640,opaque,grate,false)
   box(p,.066,1.28,1.28,1.28,0,0x454648,metal,hoop,false)
   if(foliage){
     box(p,.062,1.28,.018,1.28,0,0x382e23,opaque,grate,false)
     box(p,.061,1.43,.68+rand()*.64,1.43,rand()*tau,0xdbdebc,grassMat,grass,false)
   }else{
     for(let i=0;i<4;i++)box(p,.065,.42+i*.204,.66,.42+i*.204,0,0x242729,metal,hoop,false)
   }
   for(let j=0;j<11;j++){
     const a=rand()*tau,v=at(p,a,.66+rand()**2*1.35)
     box(v,.057+rand()*.006,.055+rand()*.081,1,.031+rand()*.052,a+rand(),pick([0x907345,0x99713b,0x777135,0x574833]),opaque,leaf,false)
   }
 }
 for(const [x,z,r] of w.lamps){
   if(rand()>.51)continue
   const c=at([x,z],r,0,-1.09)
   box(c,.053,.51,.015,.384,r,0x353534,metal,undefined,false)
   for(let j=-4;j<=4;j++)box(at(c,r,j*.05),.063,.028,.009,.29,r,0x131515,opaque,undefined,false)
 }
 for(let i=0;i<w.lines.length;i+=7){
   const p=w.lines[i][0]
   box(p,.057,.69,.018,.69,0,0x464746,metal,grate,false)
   for(const s of [.35,.58])box(p,.067,s,.62,s,0,0x282e2d,metal,hoop,false)
   for(let j=-3;j<=3;j++)box(at(p,.65,j*.057),.071,.015,.011,.445-Math.abs(j)*.045,.65,0x292c2d,metal,undefined,false)
 }
 // Striped mooring posts and reinforcement collars.
 for(let i=1;i<w.bollards.length;i+=4){
   const a=w.bollards[i]
   box(a,.283,.239,.05,.239,0,0xad8a42,metal,grate,false)
 }
 flush()
}
