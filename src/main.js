import * as T from 'three'
import yard from '../data/yard.json'
import {cargo} from './yard.js'
import world from '../data/world.json'
import files from 'game-files'
import {scene,vec,at} from './geometry.js'
import {lightWorld,harbor} from './materials.js'
import {interiors} from './interiors.js'
import {terrain,architecture} from './city.js'
import {details} from './harbour.js'
import {streetLife} from './streetLife.js'
import {street} from './street.js'
import {landmarks} from './landmarks.js'
import {vehicles} from './vehicles.js'
import {smallDetails} from './smallDetails.js'
import {sounds} from './sound.js'
import {preferences,settings} from './settings.js'
import {instruments,places,el} from './ui.js'
import {focusPass} from './focus.js'
import {match} from './match.js'
import {play} from './play.js'
import {zipLines,station,board} from './zip.js'
import {traversal} from './traversal.js'
import {rooftops} from './roofs.js'
import {training} from './training.js'
import {library} from './library.js'
import {swimming} from './swim.js'
import {diagnostics} from './diagnostics.js'
import {navigation} from './physics.js'

const logs=diagnostics(el('view'))
async function start(){
 const canvas=el('view'),renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
 const cfg=preferences()
 const camera=new T.PerspectiveCamera(cfg.fov,innerWidth/innerHeight,.115,3700)
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04
 function resize(){
   camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
   renderer.setPixelRatio(Math.min(Math.min(1.5,devicePixelRatio)*cfg.resolution/100,4096/innerWidth));renderer.setSize(innerWidth,innerHeight)
 }
 resize();addEventListener('resize',resize)
 const updateShadow=await lightWorld(renderer,files)
 await document.fonts.ready
 world.yard=yard
 for(const [x,z,r] of world.gardens){
   world.trees.push([x,z])
   world.benches.push([...at([x,z],r,0,-1.47),r+Math.PI])
 }
 terrain(world);cargo(yard);architecture(world);const treeLOD=details(world);const bicycles=street(world)
 const clocks=landmarks(world)
 const cabins=vehicles(world)
 smallDetails(world)
 const furniture=interiors(world)
 library(furniture)
 const extras=streetLife(world,navigation(world,bicycles,cabins,furniture),places)
 world.streetProps=extras
 furniture.push(...extras)
 const roofs=rooftops()
 world.linesToRoof=zipLines(roofs,furniture)
 const water=harbor(),drawWorld=focusPass()
 const player={x:0,z:0,h:0,p:0,y:0,vy:0}
 const keys=new Set(),valid=navigation(world,bicycles,cabins,furniture),rad=Math.PI/180
 valid.roofs=roofs;valid.lines=world.linesToRoof
 const lastRoof={x:0,z:0,y:0}
 let roofLevel=0,vx=0,vz=0,steps=0,motion=0,travel=0
 const audio=sounds(cfg)
 let game,round,moves
 function pause(){game?.pause();keys.clear();vx=vz=motion=0}
 let scale=cfg.resolution
 const prefs=settings(cfg,()=>{audio.volume();if(scale!==cfg.resolution){scale=cfg.resolution;resize()}},pause,audio)
 function teleport(x,z,yaw,pitch){
   if(!valid(x,z))return false
   if(player.air)round.drop.reset()
   game?.pause()
   Object.assign(player,{x,z,swimming:false,zipBase:null,rooftop:false,h:yaw*rad,p:pitch*rad,y:valid.floor(x,z),vy:0,grounded:true,crouched:false,duck:0,tuck:0,crossing:null});vx=vz=motion=steps=0
   return true
 }
 teleport(...places[0].slice(1))
 const ui=instruments(world,player,valid,teleport,pause,()=>game?.state.vitals.zone)
 const playing=()=>!round?.ending&&el('map').hidden&&el('settings').hidden&&el('inventory').hidden&&el('matchMenu').hidden
 game=play({renderer,stop:pause,world,valid,places,water,player,camera,cfg,keys,audio,canvas,playing})
 const swim=valid.swim=swimming(world,player,valid,game,audio,water.position.y)
 moves=traversal(player,valid,game,audio)
 round=match({cfg,keys,game,valid,player,audio,canvas,trace:game.trace,stop:pause,resetIsland:()=>teleport(...places[0].slice(1))})
 const practice=training(player,game,audio)
 game.onSegment((...args)=>practice.intercept(...args)||round.intercept(...args))
 prefs.refresh()
 const look=(dx,dy,mouse=true)=>{
    const sensitivity=.0023*(mouse?cfg.sensitivity/100:1)/game.zoom()
    player.h+=dx*sensitivity;player.p=T.MathUtils.clamp(player.p-dy*sensitivity*(mouse&&cfg.invert?-1:1),-1.47,1.51)
 }
 canvas.addEventListener('click',()=>{
   canvas.focus()
   if(!document.pointerLockElement)canvas.requestPointerLock?.()?.catch(()=>{})
 })
 document.addEventListener('pointerlockchange',()=>el('look').hidden=!!document.pointerLockElement)
 document.addEventListener('mousemove',e=>{if(playing()&&(document.pointerLockElement===canvas||e.buttons===1&&e.target===canvas))look(e.movementX,e.movementY)})
 addEventListener('blur',pause)
 addEventListener('keyup',e=>keys.delete(e.code))
 addEventListener('keydown',e=>{
   if(round.ending||prefs.handle(e)||e.metaKey||e.altKey)return
   const b=cfg.bindings
   if(!el('matchMenu').hidden){
     if(e.target===el('matchCode')&&e.code!=='Escape'){
       if(!e.repeat&&e.key==='Enter'){e.preventDefault();round.start()}
       return
     }
     if(!e.repeat&&(e.code==='Escape'||e.code===b.mode)){e.preventDefault();round.close()}
     return
   }
   if(playing()&&e.code===b.mode){e.preventDefault();if(!e.repeat)round.show();return}
   if(!el('inventory').hidden){
     if(e.code===b.inventory||e.code==='Tab'||e.code==='Escape'){
       e.preventDefault();if(!e.repeat)game.bag.toggle(false)
     }
     return
   }
   if((player.air||player.crossing)&&(e.code===b.inventory||e.code==='Tab')){e.preventDefault();return}
   if(el('map').hidden&&(e.code===b.inventory||e.code==='Tab')){
     e.preventDefault();if(!e.repeat)game.bag.toggle(true);return
   }
   if(round.status.live&&(e.code===b.map&&!round.status.royale||e.code===b.reset)){e.preventDefault();return}
   if(e.code===b.map&&!e.repeat){e.preventDefault();ui.toggle();return}
   if(!el('map').hidden){if(e.code==='Escape'&&!e.repeat){e.preventDefault();ui.toggle(false)}return}
   if(Object.values(b).includes(e.code))e.preventDefault()
   if(e.repeat)return
   if(e.code===b.settings){prefs.toggle(true);return}
   if(player.air&&![b.sound,b.hud,b.fullscreen].includes(e.code)){
     if(e.code===b.jump)round.drop.jump()
     keys.add(e.code);return
   }
   if(player.swimming){
     if(e.code===b.vault)swim.climb()
     else if(e.code===b.reset)teleport(...places[0].slice(1))
     else keys.add(e.code)
     return
   }
   if(e.code===b.crouch&&!player.crossing)player.crouched=!player.crouched
   if(e.code===b.pickup){
     const line=station(player,valid.lines)
     if(line){board(player,line,game,audio);return}
   }
   if(e.code===b.vault&&!player.crossing&&!moves.begin(false,!player.grounded))game.say('Face a ledge or broken window')
   if(e.code===b.jump&&player.grounded&&(player.rooftop||!moves.begin(true))){
     if(player.rooftop)roofLevel=player.y
     player.vy=4.84;player.grounded=false
   }
   if(e.code===b.hud)el('hud').hidden=!el('hud').hidden
   if(e.code===b.sound){cfg.muted=!cfg.muted;prefs.save()}
   if(e.code===b.reset)teleport(...places[0].slice(1))
   if(e.code===b.fullscreen){
     if(document.fullscreenElement)document.exitFullscreen()
     else document.documentElement.requestFullscreen().catch(()=>{})
   }
   if(!player.crossing)game.press(e.code)
   keys.add(e.code)
 })
 // Compare surface heights, never the jump apex or the camera height.
 const glideDrop=5,epsilon=.0001
 function belowRoof(x,z){
   const roof=roofs.support(x,z,roofLevel)
   if(Number.isFinite(roof))return roof
   if(swim.open(x,z))return swim.surface
   const ground=valid.floor(x,z,player.y)
   return Number.isFinite(ground)&&!valid.building(x,z)&&valid(x,z,ground)?ground:-Infinity
 }
 // A gap can briefly put the street beneath a jump to a nearby terrace.
 // Defer opening while the current arc could still reach a short landing.
 function shortLandingAhead(){
   if(Math.hypot(vx,vz)<.1)return false
   for(let t=.04;t<1;t+=.04){
     const y=player.y+player.vy*t-4.905*t*t
     if(y<roofLevel-glideDrop-.24)break
     const floor=belowRoof(player.x+vx*t,player.z+vz*t)
     if(floor>y+.24)break
     if(roofLevel-floor<glideDrop-epsilon)return true
   }
   return false
 }
 function landFromRoof(floor){
   const drop=player.grounded?0:roofLevel-floor
   player.rooftop=Number.isFinite(roofs.support(player.x,player.z,roofLevel))
   roofLevel=player.y=floor
   player.vy=0;player.grounded=true
   return drop>0&&round.fall(drop)
 }
 function advance(dt){
   const key=k=>Number(keys.has(cfg.bindings[k]))
   look((key('lookRight')-key('lookLeft'))*740*dt,(key('lookDown')-key('lookUp'))*590*dt,false)
   if(player.air){vx=vz=motion=0;return 0}
   const running=key('run')||cfg.bindings.run==='ShiftLeft'&&!Object.values(cfg.bindings).includes('ShiftRight')&&keys.has('ShiftRight')
   if(player.swimming){
     vx=vz=motion=0
     return swim.move(dt,key('right')-key('left'),key('forward')-key('back'),running)
   }
   const low=player.crouched||!player.rooftop&&valid.ceiling(player.x,player.z,player.y)<player.y+1.86
   player.duck+=(Number(low)-player.duck)*(1-Math.exp(-dt*17))
   if(!player.rooftop&&!player.grounded&&player.y>=0&&key('forward')&&player.vy>-.8&&!player.crossing)moves.begin(true,true)
   if(player.crossing){
     const x=player.x,y=player.y,z=player.z,zip=player.crossing.zip
     vx=vz=motion=0;moves.update(dt)
     return zip?Math.hypot(x-player.x,y-player.y,z-player.z)/dt:0
   }
   if(player.rooftop&&player.grounded)roofLevel=player.y
   const height=1.85-.52*player.duck
   if(!player.grounded){
     player.y+=player.vy*dt-4.905*dt*dt;player.vy-=9.81*dt
     const above=player.rooftop?Infinity:valid.ceiling(player.x,player.z,player.y)
     if(player.y+height+.09>above){player.y=above-height-.09;player.vy=Math.min(0,player.vy)}
     const overSea=swim.open(player.x,player.z)
     if(overSea&&player.y<=swim.surface){swim.enter();vx=vz=motion=0;return 0}
     if(player.rooftop){
       const floor=belowRoof(player.x,player.z)
       if(player.y<=floor){
         if(landFromRoof(floor))return 0
       }else if(player.y<=0&&floor===-Infinity){
         // Blocked or enclosed gaps have no walkable surface below.
         Object.assign(player,lastRoof,{grounded:true,vy:0})
         roofLevel=player.y;vx=vz=motion=0
         return 0
       }
     }else if(!overSea){
       const floor=valid.floor(player.x,player.z,player.y)
       if(player.y<=floor){player.y=floor;player.vy=0;player.grounded=true}
     }
   }
   let x=key('right')-key('left'),z=key('back')-key('forward')
   const slow=low||game.slow()
   const speed=(low?1.19:!slow&&running?5.95:1.88)/Math.max(1,Math.hypot(x,z))
   const sn=Math.sin(player.h),cs=Math.cos(player.h),k=1-Math.exp((player.grounded?-14:-3.2)*dt)
   vx+=((x*cs-z*sn)*speed-vx)*k;vz+=((x*sn+z*cs)*speed-vz)*k
   if(slow){
     const cap=Math.min(1,(low?1.19:1.88)/Math.max(.001,Math.hypot(vx,vz)))
     vx*=cap;vz*=cap;motion=Math.min(motion,1.88)
   }
   // Don't let residual ground momentum carry a stopped player off a lip.
   if(player.rooftop&&player.grounded&&!x&&!z&&roofs.height(player.x+vx*.09,player.z+vz*.09)<player.y-1.6)vx=vz=0
   const n=Math.max(1,Math.ceil(Math.hypot(vx,vz)*dt/.09))
   const a=player.x,b=player.z
   for(let i=0;i<n;i++){
     const X=player.x+vx*dt/n,Z=player.z+vz*dt/n
     if(player.rooftop){
       const here=roofs.height(player.x,player.z)
       if(Math.abs(here-roofLevel)<.32){
         lastRoof.x=player.x;lastRoof.y=here;lastRoof.z=player.z
       }
       let next=belowRoof(X,Z)
       if(next<=player.y+.24){player.x=X;player.z=Z}
       else{
         if(belowRoof(X,player.z)<=player.y+.24)player.x=X
         else if(belowRoof(player.x,Z)<=player.y+.24)player.z=Z
         next=belowRoof(player.x,player.z)
       }
       if(player.vy<0&&player.y<roofLevel-.38&&(Number.isFinite(next)||roofLevel>=glideDrop-epsilon)&&
          roofLevel-next>=glideDrop-epsilon&&!shortLandingAhead()){
         round.drop.redeploy(vx,vz,roofLevel,lastRoof)
         vx=vz=motion=0
         return 0
       }
       if(player.grounded&&next>=player.y-.27||next>player.y){
         if(landFromRoof(next))return 0
       }else player.grounded=false
       continue
     }
     const maxY=player.y+(player.grounded?.085:0)
     // The walking mesh ends 32 cm inside the visible quay. Cross that
     // small margin without changing the dry navigation used by bots.
     const canStep=(x,z)=>valid(x,z,maxY,height)||swim.entry(x,z)&&
       (player.y<0?swim.open(x,z):valid.floor(x,z,player.y)<=maxY+.0001&&!valid.building(x,z))
     if(canStep(X,Z)){player.x=X;player.z=Z}
     else if(canStep(X,player.z))player.x=X
     else if(canStep(player.x,Z))player.z=Z
     const next=swim.open(player.x,player.z)?swim.surface:valid.floor(player.x,player.z,player.y)
     if(player.grounded&&Math.abs(player.y-next)<.09)player.y=next
     else if(player.y>next)player.grounded=false
   }
   const real=Math.hypot(player.x-a,player.z-b)/dt
   if(player.grounded){
     motion+=(real-motion)*k
     steps+=motion*dt*(motion>3?1.95:3.58)
     travel+=real*dt
   }else motion=0
   return real
 }
 const currentMode=()=>round.preparing?'preparing':round.status.live||round.ending?
   (round.status.royale?'royale':'bot match'):player.z>1050?'training':'exploration'
 const screen=()=>!el('matchMenu').hidden?'match menu':!el('map').hidden?'map':
   !el('inventory').hidden?'inventory':!el('settings').hidden?'settings':currentMode()
 logs.watch(()=>({
   mode:currentMode(),screenMode:screen(),seed:round.status.seed||null,phase:round.status.zone?.phase??null,
   level:round.status.level,activeSounds:audio.active,graphics:{...renderer.info.memory},
   bots:round.bots.length,position:[player.x,player.y,player.z].map(Math.round),
   movement:player.air||(player.swimming?'swimming':player.crossing?'traversal':player.rooftop?'roof':'ground'),
   resolution:cfg.resolution,headphones:cfg.headphones
 }))
 let last=0,frame=0,lastUi=0
 function tick(t){
   try{
     logs.frame(t,screen(),!logs.lost&&playing()&&!document.hidden)
     if(!logs.lost)renderFrame(t)
     requestAnimationFrame(tick)
   }catch(error){logs.fail('Game stopped',error)}
 }
 function renderFrame(t){
   const dt=T.MathUtils.clamp((t-last)/1000,.001,.083);last=t
   if(playing()||round.ending){
     const speed=round.ending?0:advance(dt)
     player.motion=player.grounded?speed:0
     audio.update(travel,speed,valid(player.x+12,player.z)&&valid(player.x-12,player.z)?.38:1,!player.grounded,!player.rooftop&&!!valid.building(player.x,player.z),player.crossing?.zip?'zip':player.air)
     const bob=player.grounded?Math.min(1,motion*.48)*.024*cfg.bob/100:0
     camera.position.set(player.x,1.72-Math.max(.52*player.duck,.65*player.tuck)+player.y+Math.sin(steps*2)*bob,player.z)
     const sway=game.sway()
     camera.rotation.set(Math.min(1.54,player.p+game.state.lift+sway.pitch),-player.h+game.state.drift+sway.yaw,Math.sin(steps)*bob*.11+.042*player.tuck,'YXZ')
     audio.listen(camera,game.trace)
     practice.update(dt)
     if(!round.ending&&!player.air)game.update(dt)
     round.update(dt)
     if(player.air)round.drop.view(camera)
     const zoom=game.viewZoom()
     const target=player.air?68:game.state.aim>.01?2*Math.atan(Math.tan(cfg.fov*rad*.5)/zoom)/rad:keys.has(cfg.bindings.focus)?cfg.fov*.34:cfg.fov+(motion>3?5:0)
     clocks()
     camera.fov+=(target-camera.fov)*(1-Math.exp(-(zoom>1.01?25:10)*dt));camera.updateProjectionMatrix()
     water.material.uniforms.time.value=t*.00058
     treeLOD(camera.position)
     updateShadow(camera.position)
     drawWorld(renderer,camera,game.state)
     if(!player.air&&!player.crossing?.zip&&!player.crossing?.fromWater&&!player.swimming)game.draw(renderer,motion,steps)
     if(t-lastUi>25){
       ui.update(speed,t);lastUi=t
       const windowReady=!player.rooftop&&player.grounded&&!player.air&&game.openings.length&&game.state.aim<.15&&moves.windowPath(true)
       el('windowHint').hidden=!windowReady
       if(windowReady)el('canVault').hidden=windowReady.opening.d>1.55
       el('hud').classList.toggle('swimming',!!player.swimming)
       const bank=swim.exit()
       const line=!player.swimming&&station(player,valid.lines)
       const climb=bank||!line&&!windowReady&&!player.rooftop&&player.grounded&&!player.air&&game.state.aim<.15&&moves.mantle(false)
       el('traverseHint').hidden=!line&&!climb
       el('rideKey').hidden=!line;el('climbKey').hidden=!!line
       el('hud').classList.toggle('atZip',!!line||!!player.crossing?.zip)
       if(line||climb)el('traverseLabel').textContent=line?(player.rooftop?'Zip line down':'Zip line up')+'  ·  '+line.name:bank?'Climb out of water':'Climb onto ledge'
     }
     if(!frame++)el('loading').hidden=true
   }
 }
 if(location.hash==='#test')window.testWorld={player,valid,teleport,places,renderer,advance,keys,scene,camera,cfg,world,game,round,practice,audio}
 requestAnimationFrame(tick)
}
start().catch(error=>logs.fail('Unable to load Aarhus Ø',error))

