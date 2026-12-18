import * as T from 'three'
import {at,box,flush,metal,opaque,rod,vec} from './geometry.js'

// Ground and roof tie-ins, in metres in the island map. The last 4.8 m
// run along a cantilever so the rider clears balconies and the parapet.
const routes=[
 ['Mejlbryggen',-442.923,438.722,-424.029,419.999],
 ['Grundfos Kollegiet',37.703,22.131,19.017,3.2],
 ['AARhus',229.382,160.45,255.634,164.739],
 ['Havnehusene',154.431,-93.089,134.916,-111.165],
 ['Kanalhuset',449.488,-90.54,431.851,-70.627],
 ['Navitas',-576.109,691.902,-553.721,706.266],
 ['Nicolinehus',-29.983,6.552,-48.828,25.325],
 ['Shipping Huset',-232.676,204.836,-251.437,223.693],
 ['Hotelkarreen',150.049,165.831,147.479,144.384],
 ['P77',-45.146,468.934,-28.44,448.235],
 ['Bestseller',-446.825,682.592,-430.185,661.84],
 ['Z-huset',188.546,-174.564,189.993,-201.125],
 ['Sejlsportscenter',165.502,-394.563,142.391,-407.732],
 ['SHiP',73.444,-253.895,98.046,-243.781],
 ['Thitshus',271.218,-26.905,254.778,-5.994],
 ['Hængslet',-459.393,507.519,-469.176,482.783]
]
const amber=0xeaa425,dark=0x293338,steel=0x879597
const light=new T.MeshStandardMaterial({emissive:0x50ebdc,emissiveIntensity:1.55})
const stripe=new T.RingGeometry(.69,.75,48).rotateX(-Math.PI/2)
const {lerp,smoothstep}=T.MathUtils

export function zipLines(roofs,furniture){
 const lines=[]
 for(const [name,x,z,X,Z] of routes){
   const H=roofs.height(X,Z),D=Math.hypot(X-x,Z-z),angle=Math.atan2(Z-z,X-x)
   const xy=(u,v=0)=>at([x,z],angle,u,v)
   const pos=(u,y,v=0)=>{const [a,b]=xy(u,v);return vec(a,y,b)}
   const block=(u,y,v,w,h,d,c,m=metal)=>box(xy(u,v),y,w,h,d,angle,c,m)
   for(const [u,y] of [[0,0],[D,H]]){
     const surface=y+(u?.018:.074)
     box(xy(u),surface,1,1,1,angle,amber,opaque,stripe,false)
     // Two indented chevrons in the same colour as the map pins.
     for(const side of [-1,1]){
       for(const j of [-.14,.14])rod(pos(u+j,surface+.01,side*.26),pos(u+j+(u?-.19:.19),surface+.01),.044,0xbffff6,light)
       const v=side*1.12,q=xy(u,v)
       if(u)roofs.post(...q,H+2.94)
       else furniture.push([q,angle,.4,.4,2.94])
       block(u,y+.12,v,.44,.24,.44,dark)
       block(u,y+1.49,v,.16,2.84,.16,amber)
       block(u,y+.68,v,.204,.84,.21,dark)
       for(let i=0;i<3;i++)block(u,y+.4+i*.22,v,.215,.084,.219,amber)
       block(u,y+1.44,v,.202,.36,.225,dark)
       for(const s of [-1,1])block(u+s*.106,y+1.44,v,.026,.22,.094,0x71e9da,light)
       block(u,y+2.68,v,.24,.32,.25,steel)
       rod(pos(u,y+2.17,v),pos(u,y+2.83,v*.49),.087,dark)
       for(const s of [-1,1])block(u+s*.156,y+.25,v,.055,.047,.236,steel)
     }
     block(u,y+2.93,0,.24,.21,2.59,dark)
     block(u,y+2.68,0,.5,.37,.53,amber)
     block(u,y+2.44,0,.4,.129,.37,dark)
     for(const s of [-1,1])block(u+s*.126,y+2.929,0,.018,.074,1.58,0xb6fff4,light)
   }
   const end=D-4.8
   const cable=t=>pos(t*end,2.6+t*(H+.31)-.16*Math.sin(t*Math.PI))
   for(let j=0;j<20;j++)rod(cable(j/20),cable((j+1)/20),.063,dark)
   for(const j of [.08,.32,.56,.8,.93])rod(cable(j),cable(j+.012),.087,amber)
   block(D-2.4,H+2.94,0,4.87,.17,.22,dark)
   block(D-2.4,H+2.83,0,4.87,.07,.29,amber)
   block(end,H+2.91,0,.42,.49,.5,steel)
   for(const v of [-1.12,1.12])rod(pos(D,H+2.2,v),pos(end,H+2.91),.082,dark)
   const length=Math.hypot(end,H+.31)
   function ride(t){
     if(t<=length){
       const point=cable(t/length)
       point.y-=2.6
       return point
     }
     const u=(t-length)/4.8
     return pos(end+4.8*u,H+.31*(1-smoothstep(u,.45,1)))
   }
   lines.push({name,base:{x,z,y:0},top:{x:X,z:Z,y:H},yaw:angle+Math.PI/2,ride,length:length+4.8})
 }
 flush()
 return lines
}

export function station(player,lines){
 if(player.air||player.crossing||!player.grounded)return
 for(const line of lines){
   const a=player.rooftop?line.top:line.base
   if(Math.abs(player.y-a.y)<.22&&Math.hypot(player.x-a.x,player.z-a.z)<1.9)return line
 }
}

export function board(p,line,game,audio){
 if(line.rider){game.say('Zip line in use');return}
 game.pause();game.recovery.cancel()
 const down=p.rooftop
 p.zipBase=line.base
 p.crossing={zip:line,down,x0:p.x,z0:p.z,y0:p.y,time:0,duration:.72+line.length/10.5}
 p.crouched=false;p.grounded=false;p.vy=0
 audio.fx('clip')
}
export function ride(p,dt,audio){
 const o=p.crossing,line=o.zip
 const {point,t,tuck}=rideSample(o,dt)
 p.x=point.x;p.z=point.z;p.y=point.y;p.tuck=tuck
 if(t===1){
   Object.assign(p,o.down?line.base:line.top,{crossing:null,grounded:true,tuck:0,rooftop:!o.down})
   audio.fx('clip')
 }
}

export function rideSample(o,dt){
 const line=o.zip,t=Math.min(1,(o.time+=dt)/o.duration)
 const a=o.down?line.top:line.base
 // Briefly centre under the trolley, then ease into constant cable speed.
 const u=smoothstep(o.time,0,.24)
 const v=Math.max(0,(o.time-.24)/(o.duration-.24))
 const f=(v<.12?v*v/.24:v>.88?.88-(1-v)**2/.24:v-.06)/.88
 const point=line.ride((o.down?1-f:f)*line.length)
 point.x+=(o.x0-a.x)*(1-u)
 point.z+=(o.z0-a.z)*(1-u)
 return {point,t,tuck:.32*u*(1-smoothstep(v,.91,1))}
}
