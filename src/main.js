import * as T from 'three'
import yard from '../data/yard.json'
import {cargo} from './yard.js'
import world from '../data/world.json'
import files from 'game-files'
import {scene,vec} from './geometry.js'
import {lightWorld,harbor} from './materials.js'
import {interiors} from './interiors.js'
import {terrain,architecture} from './city.js'
import {details} from './harbour.js'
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
import {traversal} from './traversal.js'
import {navigation} from './physics.js'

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
 terrain(world);cargo(yard);architecture(world);const treeLOD=details(world);const bicycles=street(world)
 const clocks=landmarks(world)
 const cabins=vehicles(world)
 smallDetails(world)
 const furniture=interiors(world)
 const water=harbor(),drawWorld=focusPass()
 const player={x:0,z:0,h:0,p:0,y:0,vy:0}
 const keys=new Set(),valid=navigation(world,bicycles,cabins,furniture),rad=Math.PI/180
 let vx=0,vz=0,steps=0,motion=0,travel=0
 const audio=sounds(cfg)
 let game,round,moves
 function pause(){game?.pause();keys.clear();vx=vz=motion=0}
 let scale=cfg.resolution
 const prefs=settings(cfg,()=>{audio.volume();if(scale!==cfg.resolution){scale=cfg.resolution;resize()}},pause)
 function teleport(x,z,yaw,pitch){
   if(!valid(x,z))return false
   game?.pause()
   Object.assign(player,{x,z,h:yaw*rad,p:pitch*rad,y:valid.floor(x,z),vy:0,grounded:true,crouched:false,duck:0,tuck:0,crossing:null});vx=vz=motion=steps=0
   return true
 }
 teleport(...places[0].slice(1))
 const ui=instruments(world,player,valid,teleport,pause,()=>game?.state.vitals.zone)
 const playing=()=>!round?.ending&&el('map').hidden&&el('settings').hidden&&el('inventory').hidden&&el('matchMenu').hidden
 game=play({renderer,stop:pause,world,valid,places,water,player,camera,cfg,keys,audio,canvas,playing})
 moves=traversal(player,valid,game,audio)
 round=match({cfg,keys,game,valid,player,audio,canvas,trace:game.trace,stop:pause,resetIsland:()=>teleport(...places[0].slice(1))})
 game.onSegment(round.intercept)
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
   if(e.code===b.crouch)player.crouched=!player.crouched
   if(e.code===b.vault&&player.grounded&&!moves.begin(false))game.say('Move closer and face a low obstacle or broken window')
   if(e.code===b.jump&&player.grounded&&!moves.begin(true)){player.vy=4.84;player.grounded=false}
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
 function advance(dt){
   const key=k=>Number(keys.has(cfg.bindings[k]))
   look((key('lookRight')-key('lookLeft'))*740*dt,(key('lookDown')-key('lookUp'))*590*dt,false)
   if(player.air){vx=vz=motion=0;return 0}
   const low=player.crouched||valid.ceiling(player.x,player.z,player.y)<player.y+1.86
   player.duck+=(Number(low)-player.duck)*(1-Math.exp(-dt*17))
   if(!player.grounded&&key('forward')&&player.vy>-.8&&!player.crossing)moves.begin(true,true)
   if(player.crossing){
     vx=vz=motion=0;moves.update(dt);return 0
   }
   const height=1.85-.52*player.duck
   if(!player.grounded){
     player.y+=player.vy*dt-4.905*dt*dt;player.vy-=9.81*dt
     const above=valid.ceiling(player.x,player.z,player.y)
     if(player.y+height+.09>above){player.y=above-height-.09;player.vy=Math.min(0,player.vy)}
     const floor=valid.floor(player.x,player.z,player.y)
     if(player.y<=floor){player.y=floor;player.vy=0;player.grounded=true}
   }
   let x=key('right')-key('left'),z=key('back')-key('forward')
   const altRun=cfg.bindings.run==='ShiftLeft'&&!Object.values(cfg.bindings).includes('ShiftRight')&&keys.has('ShiftRight')
   const slow=low||game.slow()
   const speed=(low?1.19:!slow&&(key('run')||altRun)?5.95:1.88)/Math.max(1,Math.hypot(x,z))
   const sn=Math.sin(player.h),cs=Math.cos(player.h),k=1-Math.exp((player.grounded?-14:-3.2)*dt)
   vx+=((x*cs-z*sn)*speed-vx)*k;vz+=((x*sn+z*cs)*speed-vz)*k
   if(slow){
     const cap=Math.min(1,(low?1.19:1.88)/Math.max(.001,Math.hypot(vx,vz)))
     vx*=cap;vz*=cap;motion=Math.min(motion,1.88)
   }
   const n=Math.max(1,Math.ceil(Math.hypot(vx,vz)*dt/.09))
   const a=player.x,b=player.z
   for(let i=0;i<n;i++){
     const X=player.x+vx*dt/n,Z=player.z+vz*dt/n
     const maxY=player.y+(player.grounded?.085:0)
     if(valid(X,Z,maxY,height)){player.x=X;player.z=Z}
     else if(valid(X,player.z,maxY,height))player.x=X
     else if(valid(player.x,Z,maxY,height))player.z=Z
     const next=valid.floor(player.x,player.z,player.y)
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
 let last=0,frame=0,lastUi=0
 function tick(t){
   const dt=T.MathUtils.clamp((t-last)/1000,.001,.083);last=t
   if(playing()||round.ending){
     const speed=round.ending?0:advance(dt)
     player.motion=player.grounded?speed:0
     audio.update(travel,speed,valid(player.x+12,player.z)&&valid(player.x-12,player.z)?.38:1,!player.grounded,!!valid.building(player.x,player.z),player.air)
     const bob=player.grounded?Math.min(1,motion*.48)*.024*cfg.bob/100:0
     camera.position.set(player.x,1.72-Math.max(.52*player.duck,.65*player.tuck)+player.y+Math.sin(steps*2)*bob,player.z)
     const sway=game.sway()
     camera.rotation.set(Math.min(1.54,player.p+game.state.lift+sway.pitch),-player.h+game.state.drift+sway.yaw,Math.sin(steps)*bob*.11+.042*player.tuck,'YXZ')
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
     if(!player.air)game.draw(renderer,motion,steps)
     if(t-lastUi>25){
       ui.update(speed,t);lastUi=t
       const windowReady=player.grounded&&!player.air&&game.openings.length&&game.state.aim<.15&&moves.windowPath(true)
       el('windowHint').hidden=!windowReady
       if(windowReady)el('canVault').hidden=windowReady.opening.d>1.55
     }
     if(!frame++)el('loading').hidden=true
   }
   requestAnimationFrame(tick)
 }
 if(location.hash==='#test')window.testWorld={player,valid,teleport,places,renderer,advance,keys,scene,camera,cfg,world,game,round}
 requestAnimationFrame(tick)
}
start().catch(e=>{console.error(e);el('loading').querySelector('span').textContent='Unable to load Aarhus Ø. '+e.message})

