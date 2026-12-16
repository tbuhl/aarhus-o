import {approach,tower,dockMap,plaza,outer,inner} from './physics.js'
import {edges,dist} from './geometry.js'
export const el=id=>document.getElementById(id)
export const places=[
 ['Isbjerget',367,88,43,-6],['Lighthouse',465,-30,31,34],['AARhus',317,345,336,15],['Havnebadet',55,135,55,8],['Nicolinehus',-121,22,125,7],['Marina',29,-160,301,4],['Sejlsportscenter',102,-480,155,8],['Pier 2',-360,400,61,5]
 ,['Kampanilen',170,85,143,39],['Dokk1 viewpoint',-506,778,189,1],['Dokk1 · Training',...approach],['Dokk1 · Library',...tower]
]
function marker(c,x,z,h,s){
 c.save();c.translate(x,z);c.scale(s,s);c.rotate(h)
 c.shadowColor='#081621';c.shadowBlur=6;c.lineWidth=1.5;c.strokeStyle='#293434'
 c.fillStyle='#ffcf61';c.beginPath();c.moveTo(0,-13);c.lineTo(9,10);c.lineTo(0,6);c.lineTo(-9,10);c.closePath();c.fill();c.stroke();c.restore()
}
export function instruments(w,player,valid,teleport,pause,getZone){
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
 c.save();c.setLineDash([6,5]);fill(w.swimLimit,'#1a455380','#7bbfc8');c.restore()
 fill(w.shore,'#1f333c')
 fill([...w.islands,...w.bath,...w.piers,...w.bridges,[dockMap(plaza)]],'#617373','#b7c3b9')
 fill([[dockMap(outer)]],'#9caaa8')
 fill([[dockMap(inner)]],'#445257')
 fill(w.grass,'#657c68');fill(w.roads,'#36484c');fill(w.paths,'#859290')
 for(const [x,z,r,L,d,type] of w.yard){
   c.save();c.translate(x,z);c.rotate(r);c.fillStyle=type?'#937a58':'#c68b59'
   c.fillRect(-L/2,-d/2,L,d);c.restore()
 }
 for(const [x,z,r,L] of w.cars){
   c.save();c.translate(x,z);c.rotate(r);c.fillStyle='#445257';c.fillRect(-L/2,-.91,L,1.82);c.restore()
 }
 for(const [,,,tiers] of w.blocks)fill(tiers[0][2],'#b3bdb5','#c6ccc4')
 for(const room of w.rooms)for(const [,,,x,z] of room.doors){
   c.fillStyle='#153538';c.beginPath();c.arc(x,z,3.8,0,Math.PI*2);c.fill()
   c.fillStyle='#85ffdd';c.beginPath();c.arc(x,z,2.65,0,Math.PI*2);c.fill()
 }
 const chart=el('chart').getContext('2d'),map=el('map'),radar=el('radar').getContext('2d'),compass=el('compass').getContext('2d')
 function rings(c,z,X,Z,k,mini){
   const x=o=>X+o.x*k,y=o=>Z+o.z*k
   c.save()
   c.beginPath()
   c.rect(-200,-200,2200,2200)
   c.moveTo(x(z)+z.r*k,y(z));c.arc(x(z),y(z),z.r*k,0,Math.PI*2)
   c.fillStyle='#116ec977';c.fill('evenodd')
   c.shadowColor='#081b23';c.shadowBlur=5
   function outline(o,color,dashed=false){
     c.beginPath();c.arc(x(o),y(o),o.r*k,0,Math.PI*2)
     c.lineWidth=mini?4:6;c.strokeStyle=color
     c.setLineDash(dashed?[mini?9:17,mini?6:9]:[]);c.stroke()
   }
   outline(z,'#74daff')
   if(z.next.r)outline(z.next,'#fff',true)
   c.setLineDash([])
   let a=x(z.end),b=y(z.end)
   if(mini){
     const f=Math.min(1,139/Math.max(1,Math.hypot(a,b)));a*=f;b*=f
   }
   c.fillStyle='#a2ffcd';c.strokeStyle='#1d6458';c.lineWidth=mini?3:5
   c.beginPath();c.arc(a,b,mini?9:16,0,Math.PI*2);c.fill();c.stroke()
   c.restore()
 }
 function zipPins(ctx,X,Z,k,mini=false){
   ctx.save()
   ctx.lineCap=ctx.lineJoin='round'
   for(const {base,top} of w.linesToRoof){
     const x=X+k*base.x,z=Z+k*base.z
     if(mini&&Math.hypot(x,z)>200)continue
     ctx.strokeStyle='#6bffe3';ctx.lineWidth=mini?3:5
     ctx.beginPath();ctx.moveTo(x,z);ctx.lineTo(X+k*top.x,Z+k*top.z);ctx.stroke()
     ctx.save();ctx.translate(x,z)
     if(mini)ctx.scale(.58,.58)
     ctx.fillStyle='#103036';ctx.lineWidth=4
     ctx.beginPath();ctx.arc(0,0,22,0,Math.PI*2);ctx.fill();ctx.stroke()
     ctx.beginPath()
     for(const y of [-3,8]){ctx.moveTo(-10,y);ctx.lineTo(0,y-8);ctx.lineTo(10,y)}
     ctx.stroke();ctx.restore()
   }
   ctx.restore()
 }
 function island(z){
   const k=1800/1540,X=900+30*k,Z=900-130*k,c=chart
   c.drawImage(base,(ox-800)*scale,(oz-640)*scale,1540*scale,1540*scale,0,0,1800,1800)
   c.save();c.lineWidth=2;c.strokeStyle='#b8f5ff24'
   for(let i=0;i<1800;i+=100*k){
     c.beginPath();c.moveTo(i,0);c.lineTo(i,1800);c.moveTo(0,i);c.lineTo(1800,i);c.stroke()
   }
   c.font='32px Barlow';c.textAlign='center';c.shadowColor='#061720';c.shadowBlur=6
   for(const [name,x,y] of places.slice(0,8)){
     c.fillStyle='#f1f8ff';c.fillText(name,X+x*k,Z+y*k-22)
   }
   c.fillStyle='white';c.fillText('N',1700,135);c.fillRect(1698,58,4,36)
   c.fillRect(65,1720,200*k,4);c.fillText('200 m',65+100*k,1703)
   c.restore()
   rings(c,z,X,Z,k,false)
   if(player.route){
     const {a,b,site}=player.route
     c.save();c.lineWidth=6;c.strokeStyle='#ffcf61';c.setLineDash([22,16])
     c.beginPath();c.moveTo(X+a.x*k,Z+a.z*k);c.lineTo(X+b.x*k,Z+b.z*k);c.stroke()
     c.setLineDash([])
     if(site){c.beginPath();c.arc(X+site.x*k,Z+site.z*k,23,0,2*Math.PI);c.stroke()}
     c.restore()
   }
   zipPins(c,X,Z,k)
   marker(c,X+player.x*k,Z+player.z*k,player.h,2.38)
   el('zoneDetails').textContent='Phase '+z.phase+' / 6   ·   '+Math.round(Math.hypot(z.end.x-player.x,z.end.z-player.z))+' m to finish'
 }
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
   zipPins(c,ox*k,oz*k,k)
   const px=(player.x+ox)*k,pz=(player.z+oz)*k
   c.beginPath();c.arc(px,pz,42,0,Math.PI*2);c.strokeStyle='#ffffff';c.lineWidth=4;c.stroke()
   marker(c,px,pz,player.h,1.95)
 }
 let recapture=false
 function toggle(show=map.hidden){
   if(show===!map.hidden)return
   pause()
   map.hidden=!show
   const canvas=el('view')
   if(!show){
     canvas.focus()
     if(recapture&&document.pointerLockElement!==canvas)canvas.requestPointerLock?.()?.catch(()=>{})
     recapture=false
   }
   if(show){
     recapture=document.pointerLockElement===canvas
     document.exitPointerLock?.()
     const zone=getZone()
     el('zoneLegend').hidden=!zone;map.classList.toggle('inMatch',!!zone)
     el('mapHelp').textContent=zone?'Match paused. Stay inside the blue circle as it shrinks toward the green point.':'Choose a landmark or click a walkable spot to move there.'
     el('mapHelp').textContent+=zone?' Teal chevrons mark zip lines.':' Click a teal chevron to visit a zip line.'
     if(zone)island(zone)
     else overview()
   }
 }
 function jump(i){if(getZone())return;teleport(...places[i].slice(1));toggle(false)}
 places.forEach(([name],i)=>{
   const b=document.createElement('button');b.innerHTML='<b>'+String(i+1).padStart(2,'0')+'</b>'+name
   b.onclick=()=>jump(i);el('options').append(b)
 })
 el('open').onclick=el('radar').onclick=()=>toggle(true);el('close').onclick=()=>toggle(false)
 el('chart').onclick=e=>{
   if(getZone())return
   const rect=e.target.getBoundingClientRect(),x=(e.clientX-rect.left)*extent/rect.width-ox,z=(e.clientY-rect.top)*extent/rect.height-oz
   const line=w.linesToRoof.find(({base})=>Math.hypot(base.x-x,base.z-z)<28)
   if(line){
     const {base,yaw}=line
     if(!teleport(base.x-1.72*Math.sin(yaw),base.z+1.72*Math.cos(yaw),yaw*180/Math.PI,19))
       teleport(base.x,base.z,yaw*180/Math.PI,19)
     toggle(false);return
   }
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
   const zone=getZone()
   if(zone){
     const k=scale*340/430
     rings(radar,zone,-x*k,-z*k,k,true)
   }
   const k=scale*340/430
   zipPins(radar,-x*k,-z*k,k,true)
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
   if(zone){
     const dir=Math.atan2(zone.end.x-x,z-zone.end.z)-h
     const offset=Math.atan2(Math.sin(dir),Math.cos(dir))*180/Math.PI*6.5
     compass.save();compass.translate(360+Math.max(-335,Math.min(335,offset)),68)
     compass.rotate(Math.PI*.25);compass.fillStyle='#a2ffcd';compass.fillRect(-6,-6,12,12)
     compass.restore()
   }
   if(t-lastPlaceCheck<120)return
   lastPlaceCheck=t
   el('speed').textContent=((player.air==='plane'?84.14:player.air?-player.vy:speed)*3.6).toFixed(1)+' KM/H'
   el('gait').textContent=player.swimming?'SWIMMING':player.air?player.air.toUpperCase():player.crossing?.zip?'ZIP LINE':player.crossing?.climb?'CLIMBING':player.crossing&&!player.crossing.jumping?'VAULTING':!player.grounded?'JUMPING':player.crouched?'CROUCHED':speed>3.1?'RUNNING':speed>.12?'WALKING':'ON FOOT'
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
   const inside=valid.building(x,z),court=valid.court(x,z)
   el('place').textContent=z>1050&&player.y>=6.8?(inside?'Dokk1 · Library':'Dokk1 · Gallery'):player.swimming?'Aarhus Harbour':player.air?'Aarhus Ø':player.rooftop?((w.blocks[inside?.i]?.[1]||name)+' · Rooftop'):court?court+' · Courtyard':inside?((w.blocks[inside.i]?.[1]||((z>1050)?'Dokk1':'Aarhus Ø'))+' · Ground floor'):z>1050?(player.y>=6.8?'Dokk1 walkway':'Dokk1 plaza'):name
 }
 return {toggle,update}
}

