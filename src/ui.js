import {approach,tower,dockMap,plaza,outer,inner} from './physics.js'
import {edges,dist} from './geometry.js'
export const el=id=>document.getElementById(id)
export const places=[
 ['Isbjerget',367,88,43,-6],['Lighthouse',465,-30,31,34],['AARhus',317,345,336,15],['Havnebadet',55,135,55,8],['Nicolinehus',-121,22,125,7],['Marina',29,-160,301,4],['Sejlsportscenter',102,-480,155,8],['Pier 2',-360,400,61,5]
 ,['Kampanilen',170,85,143,39],['Dokk1 viewpoint',-506,778,189,1],['Dokk1 plaza',...approach],['Dokk1 walkway',...tower]
]
function marker(c,x,z,h,s){
 c.save();c.translate(x,z);c.scale(s,s);c.rotate(h)
 c.shadowColor='#081621';c.shadowBlur=6;c.lineWidth=1.5;c.strokeStyle='#293434'
 c.fillStyle='#ffcf61';c.beginPath();c.moveTo(0,-13);c.lineTo(9,10);c.lineTo(0,6);c.lineTo(-9,10);c.closePath();c.fill();c.stroke();c.restore()
}
export function instruments(w,player,valid,teleport,pause){
 const base=document.createElement('canvas');base.width=base.height=4096
 const extent=2112,ox=1070,oz=640
 const c=base.getContext('2d'),scale=4096/extent
 c.fillStyle='#102431';c.fillRect(0,0,4096,4096)
 c.scale(scale,scale);c.translate(ox,oz)
 function fill(polys,color,edge){
   for(const poly of polys){
     c.beginPath()
     for(const ring of poly){ring.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z));c.closePath()}
     c.fillStyle=color;c.fill('evenodd')
     if(edge){c.lineWidth=1.1;c.strokeStyle=edge;c.stroke()}
   }
 }
 fill(w.shore,'#1f333c')
 fill([...w.islands,...w.bath,...w.piers,...w.bridges,[dockMap(plaza)]],'#617373','#b7c3b9')
 fill([[dockMap(outer)]],'#9caaa8')
 fill([[dockMap(inner)]],'#445257')
 fill(w.grass,'#657c68');fill(w.roads,'#36484c');fill(w.paths,'#859290')
 for(const [x,z,r,L] of w.cars){
   c.save();c.translate(x,z);c.rotate(r);c.fillStyle='#445257';c.fillRect(-L/2,-.91,L,1.82);c.restore()
 }
 for(const [,,,tiers] of w.blocks)fill(tiers[0][2],'#b3bdb5','#c6ccc4')
 for(const room of w.rooms)for(const [,,,x,z] of room.doors){
   c.fillStyle='#153538';c.beginPath();c.arc(x,z,3.8,0,Math.PI*2);c.fill()
   c.fillStyle='#85ffdd';c.beginPath();c.arc(x,z,2.65,0,Math.PI*2);c.fill()
 }
 const chart=el('chart').getContext('2d'),map=el('map'),radar=el('radar').getContext('2d'),compass=el('compass').getContext('2d')
 function overview(){
   const c=chart,k=1800/extent
   c.drawImage(base,0,0,1800,1800)
   c.strokeStyle='#abc1c716';c.lineWidth=2
   for(let j=0;j<1800;j+=k*100){c.beginPath();c.moveTo(j,0);c.lineTo(j,1800);c.moveTo(0,j);c.lineTo(1800,j);c.stroke()}
   c.textAlign='center';c.fillStyle='#c1d9dc';c.font='42px Title'
   c.fillText('N',1660,146);c.fillRect(1658,64,4,36)
   c.fillRect(80,1710,200*k,4);c.font='32px Barlow';c.fillText('200 m',80+100*k,1696)
   places.forEach(([label,x,z],i)=>{
     const X=(x+ox)*k,Y=(z+oz)*k
     c.fillStyle='#091e26';c.beginPath();c.arc(X,Y,35,0,Math.PI*2);c.fill()
     c.strokeStyle='#ffcf61';c.lineWidth=3;c.stroke()
     c.fillStyle='#ffcf61';c.font='38px Title';c.fillText(String(i+1).padStart(2,'0'),X,Y+13)
   })
   const px=(player.x+ox)*k,pz=(player.z+oz)*k
   c.beginPath();c.arc(px,pz,42,0,Math.PI*2);c.strokeStyle='#ffffff';c.lineWidth=4;c.stroke()
   marker(c,px,pz,player.h,1.95)
 }
 function toggle(show=map.hidden){
   pause()
   map.hidden=!show
   if(!show)el('view').focus()
   if(show){document.exitPointerLock?.();el('mapHelp').textContent='Choose a landmark or click a walkable spot to move there.';overview()}
 }
 function jump(i){teleport(...places[i].slice(1));toggle(false)}
 places.forEach(([name],i)=>{
   const b=document.createElement('button');b.innerHTML='<b>'+String(i+1).padStart(2,'0')+'</b>'+name
   b.onclick=()=>jump(i);el('options').append(b)
 })
 el('open').onclick=el('radar').onclick=()=>toggle(true);el('close').onclick=()=>toggle(false)
 el('chart').onclick=e=>{
   const rect=e.target.getBoundingClientRect(),x=(e.clientX-rect.left)*extent/rect.width-ox,z=(e.clientY-rect.top)*extent/rect.height-oz
   const i=places.findIndex(([,a,b])=>Math.hypot(a-x,b-z)<30)
   if(i>=0)jump(i)
   else if(valid(x,z)){teleport(x,z,player.h*180/Math.PI,0);toggle(false)}
   else el('mapHelp').textContent='Pick an open street, path or quay on the islands.'
 }
 let lastPlaceCheck=-1000
 function update(speed,t){
   const {x,z,h}=player
   radar.clearRect(0,0,340,340);radar.save();radar.translate(170,170)
   radar.beginPath();radar.arc(0,0,157,0,Math.PI*2);radar.clip()
   radar.globalAlpha=.91;radar.fillStyle='#102431';radar.fillRect(-170,-170,340,340)
   radar.drawImage(base,scale*(x+ox)-215,scale*(z+oz)-215,430,430,-170,-170,340,340)
   radar.globalAlpha=1
   radar.save();radar.rotate(h);radar.fillStyle='#ffdf8233';radar.beginPath();radar.moveTo(0,0);radar.arc(0,0,130,-2.16,-.98);radar.fill();radar.restore()
   radar.lineWidth=5;radar.strokeStyle='#e9f4f3c9';radar.stroke(new Path2D('M155 0 A155 155 0 1 1 -155 0 A155 155 0 1 1 155 0'))
   marker(radar,0,0,h,1.94);radar.fillStyle='white';radar.font='bold 27px Barlow';radar.textAlign='center';radar.shadowColor='black';radar.shadowBlur=5;radar.fillText('N',0,-119);radar.restore()
   compass.clearRect(0,0,720,106);compass.save();compass.translate(360,0)
   compass.shadowColor='#0c161b99';compass.shadowBlur=5;compass.textAlign='center'
   const bearing=((h*180/Math.PI)%360+360)%360
   for(let i=Math.floor(bearing/5)*5-55;i<bearing+57;i+=5){
     const x=(i-bearing)*6.5
     compass.globalAlpha=Math.min(1,Math.max(0,(353-Math.abs(x))/95));compass.fillStyle='white'
     if(i%15===0){
       compass.font=i%45===0?'32px Title':'21px Barlow'
       compass.fillText(i%45===0?['N','NE','E','SE','S','SW','W','NW'][((i+360)%360)/45]:(i+360)%360,x,42)
     }
     compass.fillRect(x-1,58,i%15===0?3:2,i%15===0?15:8)
   }
   compass.globalAlpha=1;compass.fillStyle='#ffcf61';compass.beginPath();compass.moveTo(-8,96);compass.lineTo(0,80);compass.lineTo(8,96);compass.fill();compass.restore()
   if(t-lastPlaceCheck<120)return
   lastPlaceCheck=t
   el('speed').textContent=(speed*3.6).toFixed(1)+' KM/H'
   el('gait').textContent=!player.grounded?'JUMPING':speed>3.1?'RUNNING':speed>.12?'WALKING':'ON FOOT'
   let name='Aarhus Ø',min=Infinity
   for(const [street,p] of w.streets)edges(p,(a,b,len)=>{
     let u=Math.min(1,Math.max(0,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/(len*len)))
     let d=Math.hypot(x-a[0]-(b[0]-a[0])*u,z-a[1]-(b[1]-a[1])*u)
     if(d<min){min=d;name=street}
   },false)
   min=Math.max(52,Math.min(140,min*1.35))
   for(const [label,a,b] of [...places,['Navitas',-516,714],['Z-huset',187,-208],['SHiP',150,-290],['Bassin 7',125,180],['Pakhusene',277,-91],['Lighthouse',490,-80],['Isbjerget',380,3],['AARhus',279,215]]){
     const d=dist([x,z],[a,b]);if(d<min){min=d;name=label}
   }
   const inside=valid.building(x,z)
   el('place').textContent=inside?((w.blocks[inside.i]?.[1]||((z>1050)?'Dokk1':'Aarhus Ø'))+' · Ground floor'):z>1050?(player.y>=6.8?'Dokk1 walkway':'Dokk1 plaza'):name
 }
 return {toggle,update}
}

