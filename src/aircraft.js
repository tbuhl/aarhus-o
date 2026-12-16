import * as T from 'three'
import {vec} from './geometry.js'

// Local flight direction is -Z. Lofts allow the nose, tail and wing tips
// to taper independently, while preserving the stripe around the airframe.
export function aircraft(){
 const root=new T.Group(),spinners=[]
 const metal=color=>new T.MeshStandardMaterial({color,roughness:.48,metalness:.27,side:T.DoubleSide})
 const ivory=metal(0xe4e8e4),blue=metal(0x1d3948),stripe=metal(0xef9436),black=metal(0x172125)
 const glass=metal(0x254655);glass.metalness=.64;glass.roughness=.12
 function mesh(g,m,x=0,y=0,z=0,parent=root){
   const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o
 }
 function box(m,x,y,z,w,h,d,parent){return mesh(new T.BoxGeometry(w,h,d),m,x,y,z,parent)}
 function lathe(rows,axis,mat){
   const v=[],idx=[],N=32
   for(const [i,[x,y,z,a,b]] of rows.entries()){
     for(let j=0;j<N;j++){
       const t=2*Math.PI*j/N,u=a*Math.cos(t),w=b*Math.sin(t)
       if(axis==='x')v.push(x,y+u,z+w)
       else if(axis==='y')v.push(x+u,y,z+w)
       else v.push(x+u,y+w,z)
       const k=i*N+j,l=i*N+(j+1)%N
       if(i)idx.push(k-N,l-N,k,k,l-N,l)
     }
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals()
   return mesh(g,mat)
 }
 const body=[[-12.4,0,.03],[-12.2,0,.84],[-11.6,.02,1.35],[-10,.08,1.92],[-8,.1,2.09],[-4,.1,2.16],[4,.1,2.16],[7,.37,1.87],[11,.95,1.21],[14,1.49,.62],[16,1.62,.06]]
 lathe(body.map(([z,y,r])=>[0,y,z,r,r]),'z',ivory)
 const belly=lathe(body.map(([z,y,r])=>[0,y-r*.27,z,r*.988,r*.768]),'z',blue)
 belly.scale.x=1.018
 lathe([[0,1.42,10,.42,3.8],[0,2.4,11.44,.43,3.23],[0,7.45,14.05,.17,1.66],[0,7.6,14.07,.05,1.61]],'y',blue)
 lathe([[0,6.12,13.37,.27,2.13],[0,6.96,13.83,.24,1.91]],'y',stripe)
 for(const s of [-1,1]){
   const wing=(x,y,z,thick,chord)=>[s*x,y,z,thick,chord]
   lathe([wing(0,1.65,-1.7,.64,3.73),wing(5,1.76,-1.41,.57,3.45),wing(14,2.23,-.27,.32,2.43),wing(18,2.61,.39,.17,1.42),wing(18.45,2.7,.51,.02,1.01)],'x',ivory)
   lathe([wing(16.6,2.48,.16,.25,1.84),wing(18.09,2.62,.41,.19,1.47)],'x',stripe)
   lathe([wing(0,2.1,12.1,.36,2.5),wing(6.6,2.61,13.41,.14,1.35),wing(7,2.65,13.5,.02,1.11)],'x',blue)
   for(let i=0;i<7;i++)box(black,s*2.15,.39,-6.8+i*1.67,.074,.47,.59)
   box(stripe,s*2.083,.72,-.72,.05,.14,12.9)
   box(glass,1.07*s,1.07,-10.07,1.18,.81,1.18).rotation.y=-s*.51
   box(blue,s*1.81,.53,6.21,.17,2.07,1.45).rotation.y=-s*.13
   box(stripe,s*1.92,.6,6.22,.04,.17,1.16).rotation.y=-s*.13
   for(const d of [5.1,10.26]){
     const x=s*d,y=1.26+(d-5)*.064,z=-5.85+(d-5)*.19
     lathe([[x,y,z-.32,.11,.11],[x,y,z,.92,.92],[x,y,z+1,1,1],[x,y,z+4.9,.76,.76],[x,y,z+6,.22,.22]],'z',blue)
     lathe([[x,y,z+.21,.96,.96],[x,y,z+.46,.985,.985]],'z',stripe)
     const rotor=new T.Group();rotor.position.set(x,y,z-.39);root.add(rotor);spinners.push(rotor)
     mesh(new T.CircleGeometry(2.42,40),new T.MeshBasicMaterial({color:0x55606a,transparent:true,opacity:.18,side:T.DoubleSide,depthWrite:false}),0,0,0,rotor)
     for(let j=0;j<4;j++){
       const a=j*1.571
       box(black,Math.cos(a)*1.25,Math.sin(a)*1.25,0,2.29,.155,.09,rotor).rotation.z=a
       box(stripe,Math.cos(a)*2.22,Math.sin(a)*2.22,0,.22,.16,.1,rotor).rotation.z=a
     }
   }
   // Inset panel seams, service stripes and painted wing roundels.
   const seam=metal(0x7d919a)
   for(let i=0;i<6;i++){
     const x=5.8+i*1.94,y=2.36+(x-5.8)*.04
     box(seam,s*x,y,-.75+(x-5.8)*.16,.031,.023,3.7-.16*i).rotation.x=.028
   }
   for(const [radius,paint,dy] of [[1.24,blue,0],[.96,ivory,.012],[.64,stripe,.024]]){
     const dot=mesh(new T.CircleGeometry(radius,40),paint,s*12.98,2.573+dy,-.44)
     dot.rotation.set(-Math.PI/2,0,0)
     dot.rotateY(-s*.026)
   }
   for(let j=0;j<3;j++)box(blue,s*(7+j*3.25),1.68+j*.21,1.86,.18,.26,1.45)
   mesh(new T.SphereGeometry(.154,10,6),new T.MeshBasicMaterial({color:s>0?0x97ffbd:0xff4631}),s*18.36,2.69,.55)
 }
 return {root,spin(t){for(const [i,o] of spinners.entries())o.rotation.z=t*44+i*1.3}}
}

// Inflated cells, tapered tips and two banks of suspension lines.
export function parachute(color){
 const group=new T.Group(),v=[],colors=[],indices=[],lines=[]
 const at=(u,a)=>[u*3.84,5.75-u*u*1.26+.26*Math.cos(a)-.11*Math.sin(a),1.32*Math.sin(a)]
 const count=11,N=16
 for(let i=0;i<count;i++){
   const col=new T.Color(i===1||i===9?0xf9eed2:i===0||i===10||i===5?0x1a303d:color)
   for(let j=0;j<=4;j++){
     const u=2*(i+j/4)/count-1
     for(let k=0;k<N;k++){
       const a=k*Math.PI*2/N,p=at(u,a)
       p[1]+=.124*Math.cos(a)*Math.sin(j*.7854)
       const n=v.length/3,m=n+(k===N-1?1-N:1)
       v.push(...p);colors.push(...col.toArray())
       if(j)indices.push(n-N,m-N,n,n,m-N,m)
     }
   }
 }
 for(const s of [-1,1]){
   for(const f of [-1,1]){
     const riser=[s*.45,2.12,f*.13]
     lines.push(s*.214,1.33,.02,...riser)
     for(let j=0;j<=5;j++)lines.push(...riser,...at(s*(1-j*2/count),f*2.38))
   }
   const n=s<0?0:v.length/3-N
   for(let j=1;j<N-1;j++)indices.push(n,n+j,n+j+1)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(indices);g.computeVertexNormals()
 const fabric=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.86})
 group.add(new T.Mesh(g,fabric))
 const cords=new T.BufferGeometry()
 cords.setAttribute('position',new T.Float32BufferAttribute(lines,3))
 group.add(new T.LineSegments(cords,new T.LineBasicMaterial({color:0x273342,transparent:true,opacity:.77})))
 return group
}
