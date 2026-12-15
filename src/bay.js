import * as T from 'three'
import {scene,vec,at,box,post,rod,rand,opaque,metal} from './geometry.js'

// A low, non-playable horizon keeps the city in the haze. It carries no nav surface.
export function bay(){
 // Keep distant land below the natural horizon through the open bay.
 const hull=new T.LatheGeometry([new T.Vector2(.03,-.57),new T.Vector2(.66,-.32),new T.Vector2(1,.34),new T.Vector2(.9,.48),new T.Vector2(.03,.51)],24)
 for(const [x,z,r,L] of [[525,46,1.9,12],[635,-66,.94,9],[735,112,1.24,14],[668,312,.6,11],[502,-347,.36,9],[311,-560,-.78,13],[541,430,-.61,8]]){
    const pt=(u,v=0)=>at([x,z],r,u*L,v*L)
    const v=(u,y,o=0)=>{const a=pt(u,o);return vec(a[0],y*L-.98,a[1])}
    box([x,z],-.98,L*.5,1.31,L*.15,r,0x293d4b,opaque,hull)
    box([x,z],-.64,L*.495,1,L*.146,r,0xdedbcf,opaque,hull)
    post(pt(0),-.4,L*1.38-.98,.075,0xb7b5aa)
    box(pt(-.18),L*.182-.98,L*.36,.12,.12,r,0x5b5950,metal)
    rod(v(0,1.38),v(.47,.1),.033,0x424443);rod(v(0,1.36),v(-.47,.1),.033,0x424443)
    for(const k of [-1,1]){
      const P=[],F=[]
      for(let j=0;j<=16;j++){
        const u=j/16
        const base=k<0?.195:.127
        const x1=k*.018,x2=k*(.4*(1-u)+.018),y=base+u*(k<0?1.16:.96)
        P.push(...v(x1,y).toArray(),...v((x2+x1)*.5,y,.074*(1-u)).toArray(),...v(x2,y).toArray())
        if(j>0)for(let i=0;i<2;i++){
          let b=j*3+i;F.push(b-3,b-2,b,b,b-2,b+1)
        }
      }
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(F);g.computeVertexNormals()
      scene.add(new T.Mesh(g,new T.MeshStandardMaterial({color:k>0?0xe8e5de:0xf9f6ec,side:T.DoubleSide})))
    }
 }
}
